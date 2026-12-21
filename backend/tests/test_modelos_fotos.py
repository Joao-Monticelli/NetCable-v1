import base64
import hashlib
import json

from app import crud, models, imagens_modelo

BYTES_PNG = b"\x89PNG\r\n\x1a\n" + b"\0" * 64
PNG = "data:image/png;base64," + base64.b64encode(BYTES_PNG).decode()
JPEG = "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff\xe0" + b"\0" * 64).decode()
URL_PNG = "/api/fotos/" + hashlib.sha256(BYTES_PNG).hexdigest()
BASE = {"nome": "Dell R740", "fabricante": "Dell", "tipo": "Servidor", "altura_u": 2, "portas_rj45": 4, "portas_sfp": 2, "prefixo_porta": ""}


def _fotos_guardadas(db):
    db.expire_all()
    return db.query(models.ImagemModelo).count()


def test_modelo_com_fotos_e_area_das_portas(cliente):
    c, db = cliente
    r = c.post("/api/modelos", json={**BASE, "imagem_frente": PNG, "imagem_traseira": JPEG, "area_portas": [55, 20, 40, 60]})
    assert r.status_code == 200, r.text
    m = r.json()
    # The API gives addresses, never the image itself (a map refreshed every 10 s stays light).
    assert m["imagem_frente"] == URL_PNG and m["imagem_traseira"].startswith("/api/fotos/") and m["area_portas"] == [55, 20, 40, 60]
    assert "base64" not in c.get("/api/modelos").text

    foto = c.get(URL_PNG, headers={"Authorization": ""})  # no login needed: the TV loads it with <img>
    assert foto.status_code == 200 and foto.content == BYTES_PNG and foto.headers["content-type"] == "image/png"
    assert "immutable" in foto.headers["cache-control"] and foto.headers["x-content-type-options"] == "nosniff"
    assert c.get("/api/fotos/" + "0" * 64).status_code == 404 and c.get("/api/fotos/../etc").status_code == 404

    # Sending the address back keeps the photo; without a front photo the ports area is dropped.
    r = c.put(f"/api/modelos/{m['id']}", json={**BASE, "imagem_frente": URL_PNG, "imagem_traseira": m["imagem_traseira"], "area_portas": [1, 2, 3, 4]})
    assert r.status_code == 200 and r.json()["imagem_frente"] == URL_PNG and r.json()["area_portas"] == [1, 2, 3, 4]
    assert _fotos_guardadas(db) == 2
    r = c.put(f"/api/modelos/{m['id']}", json={**BASE, "imagem_frente": None, "imagem_traseira": m["imagem_traseira"], "area_portas": [55, 20, 40, 60]})
    assert r.status_code == 200 and r.json()["imagem_frente"] is None and r.json()["area_portas"] is None
    assert _fotos_guardadas(db) == 1, "a photo no model uses is deleted"
    assert c.get(URL_PNG).status_code == 404

    # The same photo on two models is stored once.
    c.post("/api/modelos", json={**BASE, "nome": "R740 A", "imagem_frente": PNG})
    c.post("/api/modelos", json={**BASE, "nome": "R740 B", "imagem_frente": PNG})
    assert _fotos_guardadas(db) == 2
    c.delete(f"/api/modelos/{m['id']}")
    assert _fotos_guardadas(db) == 1


def test_rejeita_imagem_invalida_ou_grande(cliente):
    c, db = cliente
    falsa = "data:image/png;base64," + base64.b64encode(b"<svg onload=alert(1)>").decode()
    for imagem in ("javascript:alert(1)", "data:image/svg+xml;base64,PHN2Zz4=", falsa, "data:image/png;base64,@@@",
                   "/api/fotos/" + "a" * 64, "https://example.com/x.png"):
        r = c.post("/api/modelos", json={**BASE, "imagem_frente": imagem})
        assert r.status_code == 400 and "Imagem inválida" in r.json()["detail"], imagem
    grande = "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff" + b"\0" * (imagens_modelo.MAX_BYTES + 1)).decode()
    r = c.post("/api/modelos", json={**BASE, "imagem_frente": grande})
    assert r.status_code == 400 and "muito grande" in r.json()["detail"]
    for area in ([90, 0, 20, 50], [0, 0, 0, 10], [1, 2, 3]):
        r = c.post("/api/modelos", json={**BASE, "imagem_frente": PNG, "area_portas": area})
        assert r.status_code == 400, area
    # A valid front with a broken rear: nothing saved, nothing left behind.
    r = c.post("/api/modelos", json={**BASE, "imagem_frente": PNG, "imagem_traseira": falsa})
    assert r.status_code == 400
    assert crud.get_modelo_por_nome(db, "Dell R740") is None and _fotos_guardadas(db) == 0


def test_fotos_vao_no_arquivo_do_mapa(cliente):
    c, db = cliente
    modelo = c.post("/api/modelos", json={**BASE, "imagem_frente": PNG, "area_portas": [50, 10, 45, 80]}).json()
    pid = c.post("/api/projetos", params={"nome": "Fotos"}).json()["id"]
    eq = {"id": "srv", "nome": "SRV", "ip": "10.0.0.9", "tipo": "Servidor", "status": "online", "posX": 0, "posY": 0, "width": 200, "height": 80, "modeloId": modelo["id"]}
    assert c.post(f"/api/projetos/{pid}/salvar", json={"equipamentos": [eq], "conexoes": []}).status_code == 200
    assert c.get(f"/api/projetos/{pid}/dados").json()["modelos"][0]["imagem_frente"] == URL_PNG

    # The map file is self-contained: the photo goes as a data URL.
    arquivo = c.get(f"/api/projetos/{pid}/exportar").json()
    assert arquivo["modelos"][0]["imagem_frente"] == PNG
    crud.salvar_mapa(db, pid, [], [])
    crud.deletar_projeto(db, pid)
    c.delete(f"/api/modelos/{modelo['id']}")
    assert _fotos_guardadas(db) == 0

    arquivo["modelos"][0]["imagem_traseira"] = "data:text/html;base64,PGI+"  # tampered file: the photo is dropped
    r = c.post("/api/projetos/importar", files={"arquivo": ("mapa.json", json.dumps(arquivo).encode(), "application/json")})
    assert r.status_code == 200, r.text
    novo = crud.get_modelo_por_nome(db, "Dell R740")
    assert imagens_modelo.url(novo.imagem_frente) == URL_PNG and novo.imagem_traseira is None and novo.area_portas == "50,10,45,80"
    assert c.get(URL_PNG).content == BYTES_PNG
