"""Upgrading from every released version keeps all the data.

tests/fixtures/v*/ holds databases built by the released versions themselves (see
gerar_banco_versao.py, run on every release). Each one is upgraded to the current code and checked:
no row and no value lost, old passwords still work, encrypted SNMP credentials still open, the copy
taken before migrating is intact, and the current API starts on it and serves the network.
"""
import base64
import glob
import json
import logging
import os
import shutil
import socket
import sqlite3
import subprocess
import sys
import time
import urllib.parse
import urllib.request

import pytest
from passlib.context import CryptContext
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app import backup, migracoes, models, segredos

AQUI = os.path.dirname(__file__)
FIXTURES = sorted(glob.glob(os.path.join(AQUI, "fixtures", "v*", "netcable.db")))
ULTIMA = migracoes.MIGRACOES[-1][0]
ADMIN, EDITOR = ("admin", "senha-antiga-123"), ("tecnico", "senha-tecnico-123")


def _versao(caminho):
    return os.path.basename(os.path.dirname(caminho))


def _copiar(fixture, destino):
    os.makedirs(destino, exist_ok=True)
    for arquivo in ("netcable.db", "secret.key"):
        shutil.copy(os.path.join(os.path.dirname(fixture), arquivo), destino)
    return os.path.join(destino, "netcable.db")


def _conteudo(caminho):
    """{table: sorted rows} of every table, as the old version left them."""
    con = sqlite3.connect(caminho)
    try:
        tabelas = [r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")]
        dados = {}
        for t in tabelas:
            colunas = [c[1] for c in con.execute(f'PRAGMA table_info("{t}")')]
            linhas = con.execute(f'SELECT {", ".join(chr(34) + c + chr(34) for c in colunas)} FROM "{t}"').fetchall()
            dados[t] = (colunas, sorted(linhas, key=repr))
        return dados
    finally:
        con.close()


def _esquema(caminho):
    con = sqlite3.connect(caminho)
    try:
        return {t: [tuple(c) for c in con.execute(f'PRAGMA table_info("{t}")')]
                for (t,) in con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    finally:
        con.close()


def _migrar(caminho):
    engine = create_engine(f"sqlite:///{caminho}")
    return engine, migracoes.aplicar(engine, caminho, models.Base.metadata)  # as the app does at start-up


def test_ha_bancos_das_versoes_lancadas():
    versoes = [_versao(f) for f in FIXTURES]
    assert {"v1.1.0", "v1.2.0", "v1.3.0"} <= set(versoes), versoes


@pytest.mark.parametrize("fixture", FIXTURES, ids=_versao)
def test_atualizar_mantem_todos_os_dados(fixture, tmp_path):
    caminho = _copiar(fixture, tmp_path)
    antes = _conteudo(caminho)
    engine, versao = _migrar(caminho)
    assert versao == ULTIMA
    depois = _conteudo(caminho)

    # Not a row, not a value lost: every old column of every old table is as it was.
    for tabela, (colunas, linhas) in antes.items():
        if tabela == "schema_versao":
            continue
        colunas_novas, linhas_novas = depois[tabela]
        indices = [colunas_novas.index(c) for c in colunas]
        assert sorted((tuple(l[i] for i in indices) for l in linhas_novas), key=repr) == linhas, f"{tabela} changed"
    registradas = [r[0] for r in sqlite3.connect(caminho).execute("SELECT versao FROM schema_versao ORDER BY versao")]
    assert registradas == list(range(1, ULTIMA + 1))

    # The copy taken before migrating is the old database, untouched (the way back).
    copias = glob.glob(str(tmp_path / "backups" / "pre-migracao-v*.db"))
    assert len(copias) == 1 and _conteudo(copias[0]) == antes

    with Session(engine) as db:
        senhas = CryptContext(schemes=["bcrypt"], deprecated="auto")
        usuarios = {u.username: u for u in db.query(models.Usuario)}
        assert senhas.verify(ADMIN[1], usuarios["admin"].password_hash) and usuarios["admin"].papel == "admin"
        assert senhas.verify(EDITOR[1], usuarios["tecnico"].password_hash) and usuarios["tecnico"].papel == "editor"

        # Encrypted SNMP credentials still open with the installation's key.
        fernet = segredos.fernet_de(open(tmp_path / "secret.key", encoding="utf-8").read().strip())
        srv = db.get(models.Equipamento, "srv1")
        snmp = json.loads(fernet.decrypt(srv.monitor_config.encode()))
        assert snmp["authPassword"] == "auth-secreta-1" and snmp["privPassword"] == "priv-secreta-1"

        # The network itself: devices in the rack, the model, port-to-port cables.
        matriz = next(p for p in db.query(models.Projeto) if p.nome == "Matriz")
        arquivo = backup.exportar_projeto(db, matriz, lambda v: {})
        por_id = {e["id"]: e for e in arquivo["equipamentos"]}
        assert set(por_id) == {"rack1", "sw1", "srv1", "pp1", "ap1"}
        assert por_id["sw1"]["rack_id"] == "rack1" and por_id["sw1"]["rack_u"] == 11 and por_id["sw1"]["modelo"] == "Switch 24 SFP"
        assert por_id["srv1"]["notificar"] is False and por_id["ap1"]["depende_de"] == "sw1"
        assert {(c["source"], c["source_handle"], c["target"], c["target_handle"]) for c in arquivo["conexoes"]} == {
            ("sw1", "s:1", "srv1", "p:1"), ("sw1", "p:2", "pp1", "p:2"), ("sw1", "p:14", "ap1", "left")}
        assert arquivo["modelos"][0]["prefixo_porta"] == "Gi1/0/" and arquivo["modelos"][0]["imagem_frente"] is None
        # Old models stay rack-mount gear, whole width; old devices keep the whole width of the rack.
        assert (arquivo["modelos"][0]["formato"], arquivo["modelos"][0]["largura_rack"]) == ("rack", 100)
        assert all(e["rack_x"] is None and e["rack_largura"] is None for e in arquivo["equipamentos"])
        assert db.query(models.HistoricoStatus).count() == len(antes["historico_status"][1]) > 0
    engine.dispose()

    # Starting again changes nothing and takes no second copy.
    engine, versao = _migrar(caminho)
    engine.dispose()
    assert versao == ULTIMA and _conteudo(caminho) == depois and len(glob.glob(str(tmp_path / "backups" / "*.db"))) == 1


def test_migracoes_podem_rodar_de_novo(tmp_path):
    """A migration that stops half-way finishes on the next start: running any of them again
    on an up-to-date database must not fail nor change anything."""
    caminho = _copiar(FIXTURES[0], tmp_path)
    engine, _ = _migrar(caminho)
    esquema = _esquema(caminho)
    for versao, descricao, funcao in migracoes.MIGRACOES:
        with engine.begin() as conexao:
            funcao(conexao)
        assert _esquema(caminho) == esquema, f"migration {versao} ({descricao}) is not repeatable"
    engine.dispose()


def test_falha_no_meio_avisa_e_termina_na_proxima_vez(tmp_path, monkeypatch, caplog):
    caminho = _copiar(FIXTURES[-1], tmp_path)
    _migrar(caminho)[0].dispose()
    feitas = list(migracoes.MIGRACOES)

    def quebra(conexao):
        migracoes._adicionar(conexao, "projetos", [("teste_coluna", "VARCHAR")])
        raise RuntimeError("disco cheio")

    def certa(conexao):
        migracoes._adicionar(conexao, "projetos", [("teste_coluna", "VARCHAR")])

    monkeypatch.setattr(migracoes, "MIGRACOES", feitas + [(ULTIMA + 1, "teste", quebra)])
    engine = create_engine(f"sqlite:///{caminho}")
    with caplog.at_level(logging.ERROR, logger="netcable.migracoes"), pytest.raises(RuntimeError):
        migracoes.aplicar(engine, caminho)
    assert "pre-migracao" in caplog.text and "start the previous version" in caplog.text
    assert migracoes.versao_atual(engine.connect()) == ULTIMA  # not marked as done

    monkeypatch.setattr(migracoes, "MIGRACOES", feitas + [(ULTIMA + 1, "teste", certa)])
    assert migracoes.aplicar(engine, caminho) == ULTIMA + 1
    engine.dispose()


def test_banco_de_versao_mais_nova_avisa(tmp_path, monkeypatch, caplog):
    caminho = _copiar(FIXTURES[-1], tmp_path)
    engine, _ = _migrar(caminho)
    monkeypatch.setattr(migracoes, "MIGRACOES", migracoes.MIGRACOES[:-1])  # an older NetCable
    with caplog.at_level(logging.WARNING, logger="netcable.migracoes"):
        assert migracoes.aplicar(engine, caminho) == ULTIMA
    assert "newer NetCable" in caplog.text
    engine.dispose()


# --------------------------------------------------------------------- the real app on an old database
def _porta_livre():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _chamar(base, metodo, caminho, corpo=None, token=None, form=None):
    dados = urllib.parse.urlencode(form).encode() if form else (json.dumps(corpo).encode() if corpo is not None else None)
    req = urllib.request.Request(base + caminho, data=dados, method=metodo)
    req.add_header("Content-Type", "application/x-www-form-urlencoded" if form else "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.loads(r.read() or b"{}")


@pytest.mark.parametrize("fixture", FIXTURES, ids=_versao)
def test_netcable_atual_sobe_no_banco_antigo(fixture, tmp_path):
    _copiar(fixture, tmp_path)
    porta = _porta_livre()
    base = f"http://127.0.0.1:{porta}/api"
    env = {**os.environ, "NETCABLE_DATA_DIR": str(tmp_path), "MONITOR_INTERVAL": "0", "SNMP_METRICS_INTERVAL": "0",
           "SECRET_KEY": "", "ADMIN_PASSWORD": "", "PYTHONDONTWRITEBYTECODE": "1", "NETCABLE_STATIC_DIR": str(tmp_path / "x")}
    servidor = subprocess.Popen([sys.executable, "-m", "uvicorn", "app.main:app", "--port", str(porta)],
                                cwd=os.path.dirname(AQUI), env=env, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    try:
        for _ in range(80):
            try:
                _chamar(base, "GET", "/health")
                break
            except OSError:
                if servidor.poll() is not None:
                    pytest.fail(servidor.stderr.read().decode(errors="replace")[-3000:])
                time.sleep(0.25)
        assert _chamar(base, "GET", "/setup")["necessario"] is False, "an upgraded install must not ask for a new admin"
        token = _chamar(base, "POST", "/login", form={"username": ADMIN[0], "password": ADMIN[1]})["access_token"]
        projetos = {p["nome"]: p["id"] for p in _chamar(base, "GET", "/projetos", token=token)}
        assert set(projetos) == {"Matriz", "Filial Centro"}
        dados = _chamar(base, "GET", f"/projetos/{projetos['Matriz']}/dados", token=token)
        assert len(dados["equipamentos"]) == 5 and len(dados["conexoes"]) == 3
        srv = next(e for e in dados["equipamentos"] if e["id"] == "srv1")
        assert srv["monitor_config"]["username"] == "noc" and "authPassword" not in srv["monitor_config"]

        # The new features work on the upgraded database (model photos, migration 8).
        modelo = dados["modelos"][0]
        png = "data:image/png;base64," + base64.b64encode(b"\x89PNG\r\n\x1a\n" + b"\0" * 32).decode()
        salvo = _chamar(base, "PUT", f"/modelos/{modelo['id']}", {**modelo, "imagem_frente": png, "area_portas": [40, 10, 55, 80]}, token)
        assert salvo["imagem_frente"].startswith("/api/fotos/") and salvo["portas_rj45"] == 24
    finally:
        servidor.terminate()
        servidor.wait(timeout=20)
