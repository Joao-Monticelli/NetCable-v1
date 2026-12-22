"""Tower servers standing on a rack shelf, side by side (1.4)."""
import json

from app import crud

T610 = {"nome": "Dell T610", "fabricante": "Dell", "tipo": "Servidor", "altura_u": 10, "portas_rj45": 2, "portas_sfp": 0,
        "prefixo_porta": "", "formato": "torre", "largura_rack": 50}


def _eq(id_, nome, tipo="Servidor", **extra):
    base = {"id": id_, "nome": nome, "ip": "Sem IP", "tipo": tipo, "status": "visual", "monitorMode": "visual",
            "posX": 0, "posY": 0, "width": 200, "height": 80}
    return {**base, **extra}


def _rack():
    return _eq("r1", "Rack 1", "Rack", alturaU=24)


def _salvar(c, pid, equipamentos):
    return c.post(f"/api/projetos/{pid}/salvar", json={"equipamentos": equipamentos, "conexoes": []})


def test_modelo_torre(cliente):
    c, _ = cliente
    r = c.post("/api/modelos", json=T610)
    assert r.status_code == 200, r.text
    assert r.json()["formato"] == "torre" and r.json()["largura_rack"] == 50 and r.json()["altura_u"] == 10
    # Models saved before 1.4 (no shape given) stay rack-mount, whole width.
    r = c.post("/api/modelos", json={"nome": "Switch", "tipo": "Switch Gerenciável", "altura_u": 1, "portas_rj45": 24})
    assert r.json()["formato"] == "rack" and r.json()["largura_rack"] == 100

    for erro, motivo in (({"formato": "parede"}, "Formato"), ({"largura_rack": 5}, "Largura"),
                         ({"largura_rack": 101}, "Largura"), ({"altura_u": 21}, "20U")):
        r = c.post("/api/modelos", json={**T610, "nome": "Torre X", **erro})
        assert r.status_code == 400 and motivo in r.json()["detail"], (erro, r.text)
    # 10U is fine for a tower but still too tall for rack-mount gear.
    r = c.post("/api/modelos", json={**T610, "nome": "Torre Y", "formato": "rack"})
    assert r.status_code == 400 and "8U" in r.json()["detail"]


def test_duas_torres_lado_a_lado_na_bandeja(cliente):
    c, _ = cliente
    pid = c.post("/api/projetos", params={"nome": "Torres"}).json()["id"]
    bandeja = _eq("b1", "Bandeja", "Bandeja", rackId="r1", rackU=4, alturaU=1)
    esquerda = _eq("t1", "T610 A", rackId="r1", rackU=5, alturaU=10, rackX=0, rackLargura=50)
    direita = _eq("t2", "T610 B", rackId="r1", rackU=5, alturaU=10, rackX=50, rackLargura=50)
    switch = _eq("sw", "Switch", "Switch Gerenciável", rackId="r1", rackU=24, alturaU=1)
    assert _salvar(c, pid, [_rack(), bandeja, esquerda, direita, switch]).status_code == 200

    dados = {e["id"]: e for e in c.get(f"/api/projetos/{pid}/dados").json()["equipamentos"]}
    assert (dados["t1"]["rack_x"], dados["t1"]["rack_largura"]) == (None, 50)  # 0 is stored as empty
    assert (dados["t2"]["rack_x"], dados["t2"]["rack_largura"]) == (50, 50)
    assert (dados["sw"]["rack_x"], dados["sw"]["rack_largura"]) == (None, None), "whole-width gear is saved as before"

    # Overlapping across the rack is refused, like two devices in the same U.
    sobreposta = {**direita, "rackX": 40}
    r = _salvar(c, pid, [_rack(), bandeja, esquerda, sobreposta])
    assert r.status_code == 400 and "U5" in r.json()["detail"]
    # Neither half may cross the rack side.
    for fora in ({"rackX": 60}, {"rackX": -1}, {"rackLargura": 5}, {"rackLargura": 120}):
        r = _salvar(c, pid, [_rack(), {**direita, **fora}])
        assert r.status_code == 400, fora
    # A whole-width device over the towers collides with both.
    r = _salvar(c, pid, [_rack(), esquerda, _eq("x", "Servidor", rackId="r1", rackU=14, alturaU=2)])
    assert r.status_code == 400

    # Export and import keep where each tower stands.
    c.post("/api/modelos", json=T610)
    arquivo = c.get(f"/api/projetos/{pid}/exportar").json()
    r = c.post("/api/projetos/importar", files={"arquivo": ("mapa.json", json.dumps(arquivo).encode(), "application/json")})
    assert r.status_code == 200, r.text
    novo = c.get(f"/api/projetos/{r.json()['importados'][0]['id']}/dados").json()
    por_nome = {e["nome"]: e for e in novo["equipamentos"]}
    assert (por_nome["T610 B"]["rack_x"], por_nome["T610 B"]["rack_largura"], por_nome["T610 B"]["rack_u"]) == (50, 50, 5)
    assert por_nome["Bandeja"]["tipo"] == "Bandeja"


def test_arquivos_antigos_e_modelo_importado(cliente):
    c, db = cliente
    # A map file from 1.3 (no shape, no place across the rack) imports as whole-width gear.
    antigo = {"formato": "netcable-mapa", "versao": 2, "projeto": {"nome": "Antigo"},
              "modelos": [{"nome": "R740", "tipo": "Servidor", "altura_u": 2, "portas_rj45": 4, "portas_sfp": 0, "prefixo_porta": ""},
                          {"nome": "Torre ruim", "tipo": "Servidor", "altura_u": 8, "portas_rj45": 0, "portas_sfp": 0, "prefixo_porta": "",
                           "formato": "nave", "largura_rack": "metade"}],
              "equipamentos": [{"id": "r", "nome": "Rack", "tipo": "Rack", "altura_u": 12},
                               {"id": "s", "nome": "Srv", "tipo": "Servidor", "rack_id": "r", "rack_u": 1, "altura_u": 2, "modelo": "R740"}],
              "conexoes": []}
    r = c.post("/api/projetos/importar", files={"arquivo": ("old.json", json.dumps(antigo).encode(), "application/json")})
    assert r.status_code == 200, r.text
    modelos = {m.nome: m for m in crud.listar_modelos(db)}
    assert (modelos["R740"].formato, modelos["R740"].largura_rack) == ("rack", 100)
    assert (modelos["Torre ruim"].formato, modelos["Torre ruim"].largura_rack) == ("rack", 100), "bad values fall back to the safe default"
    dados = c.get(f"/api/projetos/{r.json()['importados'][0]['id']}/dados").json()
    srv = next(e for e in dados["equipamentos"] if e["nome"] == "Srv")
    assert (srv["rack_x"], srv["rack_largura"]) == (None, None)
