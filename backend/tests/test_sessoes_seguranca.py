"""Hardening: public health check without internals, session revocation and per-IP login limit."""
import pytest

from app import models


@pytest.fixture()
def sem_bloqueio():
    from app import main
    main.login_failures.clear()
    yield
    main.login_failures.clear()


def _token(c, usuario, senha):
    r = c.post("/api/login", data={"username": usuario, "password": senha})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_health_publico_nao_mostra_detalhes(cliente):
    c, _ = cliente
    from fastapi.testclient import TestClient
    from app import main
    anonimo = TestClient(main.app)
    r = anonimo.get("/api/health")
    assert r.status_code == 200
    assert set(r.json()) == {"status", "api", "version"}
    assert anonimo.get("/api/health/details").status_code == 401
    detalhes = c.get("/api/health/details").json()
    assert detalhes["database"]["connected"] and "database_path" in detalhes and "alerts" in detalhes


def test_trocar_a_senha_encerra_as_outras_sessoes(cliente, sem_bloqueio):
    c, db = cliente
    outra_aba = _token(c, "backup-admin", "senha-forte-1")
    assert c.get("/api/me", headers=outra_aba).status_code == 200
    r = c.put("/api/me/perfil", json={"senha_atual": "senha-forte-1", "nova_senha": "senha-forte-2"})
    assert r.status_code == 200 and r.json()["access_token"]
    # Old tokens (this client's fixture token and the other tab) stop working; the new one works.
    assert c.get("/api/me", headers=outra_aba).status_code == 401
    assert c.get("/api/me").status_code == 401
    assert c.get("/api/me", headers={"Authorization": f"Bearer {r.json()['access_token']}"}).status_code == 200
    # Changing only the e-mail keeps the sessions
    novo = {"Authorization": f"Bearer {r.json()['access_token']}"}
    r2 = c.put("/api/me/perfil", json={"email": "a@b.c"}, headers=novo)
    assert r2.status_code == 200 and "access_token" not in r2.json()
    assert c.get("/api/me", headers=novo).status_code == 200


def test_admin_redefine_senha_ou_desativa_e_a_sessao_cai(cliente, sem_bloqueio):
    c, db = cliente
    from app import main, crud
    u = crud.criar_usuario(db, "sessao-editor", main.pwd_context.hash("senha-forte-1"), papel="editor")
    try:
        dele = _token(c, "sessao-editor", "senha-forte-1")
        assert c.put(f"/api/usuarios/{u.id}", json={"email": "x@y.z"}).status_code == 200
        assert c.get("/api/me", headers=dele).status_code == 200  # e-mail change keeps the session
        assert c.put(f"/api/usuarios/{u.id}", json={"nova_senha": "senha-forte-9"}).status_code == 200
        assert c.get("/api/me", headers=dele).status_code == 401
        dele = _token(c, "sessao-editor", "senha-forte-9")
        assert c.put(f"/api/usuarios/{u.id}", json={"ativo": False}).status_code == 200
        assert c.put(f"/api/usuarios/{u.id}", json={"ativo": True}).status_code == 200
        # Re-enabling does not bring the old token back
        assert c.get("/api/me", headers=dele).status_code == 401
    finally:
        db.query(models.Auditoria).delete()
        db.delete(db.get(models.Usuario, u.id))
        db.commit()


def test_limite_de_tentativas_por_ip(cliente, sem_bloqueio, monkeypatch):
    c, _ = cliente
    from app.rotas import contas
    monkeypatch.setattr(contas, "LOGIN_MAX_FAILURES_IP", 6)
    # Many different (non-existent) user names from the same address
    for i in range(6):
        r = c.post("/api/login", data={"username": f"nao-existe-{i}", "password": "x"})
        assert r.status_code == 400
    # Now even a correct login from this address waits
    assert c.post("/api/login", data={"username": "backup-admin", "password": "senha-forte-1"}).status_code == 429
    # A typed user name can never be mistaken for the per-IP counter
    assert all(isinstance(k, (str, tuple)) for k in contas.login_failures)


def test_migracao_cria_a_versao_da_sessao():
    from app.database import engine
    with engine.connect() as conexao:
        colunas = {c[1] for c in conexao.exec_driver_sql("PRAGMA table_info(usuarios)")}
        versao = conexao.exec_driver_sql("SELECT MAX(versao) FROM schema_versao").fetchone()[0]
    assert "sessao_versao" in colunas and versao >= 6
