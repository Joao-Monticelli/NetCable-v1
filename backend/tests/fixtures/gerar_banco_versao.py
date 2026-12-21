"""Build the database of a released NetCable version, for the upgrade tests.

Run it on every release, against a checkout of the tag that was just released:

    git worktree add --detach ../nc-1.3.0 v1.3.0
    python tests/fixtures/gerar_banco_versao.py ../nc-1.3.0 tests/fixtures/v1.3.0
    git worktree remove ../nc-1.3.0

It starts that version's API on a temporary data folder, builds a complete network through the
API (users, models, racks, port-to-port cables, SNMPv3 credentials, history...) exactly as a
user would, stops it and keeps `netcable.db` and `secret.key`. test_atualizacao.py then upgrades
every kept database to the current code and checks that nothing was lost.

The secret key in the fixture is test data only (it encrypts the fake SNMP passwords below).
"""

import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.parse
import urllib.request

ADMIN = ("admin", "senha-antiga-123")
EDITOR = ("tecnico", "senha-tecnico-123")
SNMP = {"username": "noc", "authPassword": "auth-secreta-1", "privPassword": "priv-secreta-1",
        "authProtocol": "SHA", "privProtocol": "AES", "port": 161}

MODELO = {"nome": "Switch 24 SFP", "fabricante": "Acme", "tipo": "Switch Gerenciável", "altura_u": 1,
          "portas_rj45": 24, "portas_sfp": 4, "prefixo_porta": "Gi1/0/"}


def mapa(modelo_id):
    base = {"status": "offline", "width": 380, "height": 28, "posX": 0, "posY": 0}
    return {
        "equipamentos": [
            {**base, "id": "rack1", "nome": "Rack Principal", "ip": "Sem IP", "tipo": "Rack", "status": "visual",
             "monitorMode": "visual", "width": 440, "height": 384, "alturaU": 12},
            {**base, "id": "sw1", "nome": "Core Switch", "ip": "127.0.0.1", "tipo": "Switch Gerenciável",
             "rackId": "rack1", "rackU": 11, "alturaU": 1, "modeloId": modelo_id},
            {**base, "id": "srv1", "nome": "Hypervisor", "ip": "127.0.0.2", "tipo": "Servidor", "height": 56,
             "rackId": "rack1", "rackU": 7, "alturaU": 2, "monitorMode": "snmpv3", "monitorConfig": SNMP,
             "notificar": False, "observacoes": "Garantia até 2028"},
            {**base, "id": "pp1", "nome": "Patch Panel", "ip": "Sem IP", "tipo": "Patch Panel", "status": "visual",
             "monitorMode": "visual", "rackId": "rack1", "rackU": 12, "alturaU": 1},
            {**base, "id": "ap1", "nome": "AP Recepção", "ip": "192.0.2.50", "tipo": "Roteador",
             "posX": 620, "posY": 40, "width": 200, "height": 80, "dependeDe": "sw1"},
        ],
        "conexoes": [
            {"id": "c1", "source": "sw1", "target": "srv1", "label": "10G", "sourceHandle": "s:1", "targetHandle": "p:1"},
            {"id": "c2", "source": "sw1", "target": "pp1", "sourceHandle": "p:2", "targetHandle": "p:2"},
            {"id": "c3", "source": "sw1", "target": "ap1", "label": "PoE", "sourceHandle": "p:14", "targetHandle": "left"},
        ],
    }


def porta_livre():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def chamar(base, metodo, caminho, corpo=None, token=None, form=None):
    dados = urllib.parse.urlencode(form).encode() if form else (json.dumps(corpo).encode() if corpo is not None else None)
    req = urllib.request.Request(base + caminho, data=dados, method=metodo)
    req.add_header("Content-Type", "application/x-www-form-urlencoded" if form else "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.loads(r.read() or b"{}")


def main(checkout, saida):
    dados = tempfile.mkdtemp(prefix="netcable-fixture-")
    porta = porta_livre()
    base = f"http://127.0.0.1:{porta}/api"
    env = {**os.environ, "NETCABLE_DATA_DIR": dados, "MONITOR_INTERVAL": "1", "ADMIN_PASSWORD": "", "SECRET_KEY": "",
           "PYTHONDONTWRITEBYTECODE": "1", "NETCABLE_STATIC_DIR": os.path.join(dados, "sem-interface")}
    servidor = subprocess.Popen([sys.executable, "-m", "uvicorn", "app.main:app", "--port", str(porta)],
                                cwd=os.path.join(checkout, "backend"), env=env)
    try:
        for _ in range(120):
            try:
                chamar(base, "GET", "/health")
                break
            except OSError:
                time.sleep(0.5)
        else:
            raise SystemExit("the API did not start")
        chamar(base, "POST", "/setup", {"username": ADMIN[0], "senha": ADMIN[1], "idioma": "pt"})
        token = chamar(base, "POST", "/login", form={"username": ADMIN[0], "password": ADMIN[1]})["access_token"]
        chamar(base, "POST", "/usuarios", {"username": EDITOR[0], "senha": EDITOR[1], "papel": "editor"}, token)
        modelo = chamar(base, "POST", "/modelos", MODELO, token)
        matriz = chamar(base, "POST", "/projetos?nome=Matriz", None, token)["id"]
        chamar(base, "POST", f"/projetos/{matriz}/salvar", mapa(modelo["id"]), token)
        filial = chamar(base, "POST", "/projetos?nome=Filial%20Centro", None, token)["id"]
        chamar(base, "POST", f"/projetos/{filial}/salvar", {"equipamentos": [
            {"id": "fw-f", "nome": "Firewall Filial", "ip": "127.0.0.3", "tipo": "Firewall", "status": "offline",
             "posX": 10, "posY": 10, "width": 200, "height": 80}], "conexoes": []}, token)
        time.sleep(5)  # a few monitor rounds: status history and latency samples
    finally:
        servidor.terminate()
        servidor.wait(timeout=20)
    os.makedirs(saida, exist_ok=True)
    for arquivo in ("netcable.db", "secret.key"):
        shutil.copy(os.path.join(dados, arquivo), os.path.join(saida, arquivo))
    shutil.rmtree(dados, ignore_errors=True)
    print(f"fixture written to {saida}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    main(os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]))
