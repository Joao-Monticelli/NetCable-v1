"""Front and rear photos of the device models, and where the ports sit on the front photo.

Each photo is stored once in `imagens_modelo`, keyed by the SHA-256 of its bytes; the model only
keeps that hash. The API gives the photo as `/api/fotos/<hash>`: the address changes whenever the
content changes, so browsers cache it for good and a map refreshed every few seconds (TV mode)
never downloads it again. The hash is not guessable without the image itself, so the route needs
no login, like the public map link (and the TV's `<img>` tags could not send one anyway).

Clients send a new photo as a data URL (the browser shrinks it first) or send back the
`/api/fotos/<hash>` address they got to keep it unchanged. Map files and backups carry the
photos as data URLs, so they stay self-contained.
"""

import base64
import binascii
import hashlib
import re

from sqlalchemy import or_

from . import models

MAX_BYTES = 450 * 1024  # the browser sends ~1600 px wide, well under this
PREFIXO_URL = "/api/fotos/"
_DATA_URL = re.compile(r"^data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$")
_HASH = re.compile(r"^[0-9a-f]{64}$")
_ASSINATURAS = {"png": b"\x89PNG\r\n\x1a\n", "jpeg": b"\xff\xd8\xff", "webp": b"RIFF"}
INVALIDA = "Imagem inválida (use PNG, JPEG ou WebP)."


def decodificar(valor):
    """Data URL -> (mime type, bytes). Raises ValueError (Portuguese message, translated by i18n)."""
    achado = _DATA_URL.match(valor) if isinstance(valor, str) else None
    if not achado:
        raise ValueError(INVALIDA)
    try:
        bruto = base64.b64decode(achado.group(2), validate=True)
    except (binascii.Error, ValueError):
        raise ValueError(INVALIDA)
    if len(bruto) > MAX_BYTES:
        raise ValueError("Imagem muito grande (máx. 450 KB).")
    formato = achado.group(1)
    if not bruto.startswith(_ASSINATURAS[formato]) or (formato == "webp" and bruto[8:12] != b"WEBP"):
        raise ValueError(INVALIDA)
    return f"image/{formato}", bruto


def hash_da_url(valor):
    if isinstance(valor, str) and valor.startswith(PREFIXO_URL):
        resto = valor[len(PREFIXO_URL):]
        if _HASH.match(resto):
            return resto
    return None


def url(hash_):
    return f"{PREFIXO_URL}{hash_}" if hash_ else None


def obter(db, hash_):
    return db.get(models.ImagemModelo, hash_) if hash_ and _HASH.match(hash_) else None


def guardar(db, valor):
    """Photo sent by a client -> hash to store in the model (None to remove). Raises ValueError."""
    if valor is None or valor == "":
        return None
    existente = hash_da_url(valor)
    if existente:
        if not obter(db, existente):
            raise ValueError(INVALIDA)
        return existente
    tipo, bruto = decodificar(valor)
    hash_ = hashlib.sha256(bruto).hexdigest()
    if not obter(db, hash_):
        db.add(models.ImagemModelo(hash=hash_, tipo=tipo, dados=bruto))
        db.commit()
    return hash_


def data_url(db, hash_):
    imagem = obter(db, hash_)
    return f"data:{imagem.tipo};base64,{base64.b64encode(imagem.dados).decode()}" if imagem else None


def remover_orfas(db):
    """Delete the photos no model uses any more (replaced, removed, or from a failed save)."""
    usados = {h for par in db.query(models.ModeloEquipamento.imagem_frente, models.ModeloEquipamento.imagem_traseira)
              .filter(or_(models.ModeloEquipamento.imagem_frente.isnot(None), models.ModeloEquipamento.imagem_traseira.isnot(None)))
              for h in par if h}
    orfas = db.query(models.ImagemModelo).filter(models.ImagemModelo.hash.notin_(usados)) if usados else db.query(models.ImagemModelo)
    if orfas.delete(synchronize_session=False):
        db.commit()


def limpar_area(valor):
    """Ports area on the front photo: [left, top, width, height] in % of the photo, or None.

    Stored as "x,y,w,h". Accepts a list or that string."""
    if valor is None or valor == "" or valor == []:
        return None
    try:
        numeros = [float(v) for v in (valor.split(",") if isinstance(valor, str) else valor)]
    except (TypeError, ValueError):
        raise ValueError("Área das portas inválida.")
    if len(numeros) != 4:
        raise ValueError("Área das portas inválida.")
    x, y, w, h = numeros
    if not (0 <= x < 100 and 0 <= y < 100 and 1 <= w <= 100 - x + 0.01 and 1 <= h <= 100 - y + 0.01):
        raise ValueError("Área das portas inválida.")
    return ",".join(f"{round(n, 2):g}" for n in numeros)


def area_como_lista(texto):
    if not texto:
        return None
    try:
        return [float(v) for v in texto.split(",")]
    except ValueError:
        return None
