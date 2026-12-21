// Photos of the real faceplates of a model: shrunk in the browser before they are sent
// (the server takes up to 450 KB each), keeping transparency when the cut-out has it.
// The API gives saved photos as /api/fotos/<sha256> (cached by the browser for good).
import { useEffect, useState } from 'react'
import { U_PX, LARGURA_EQUIP } from './rackUtils'
import { t } from '../../i18n'

const LIMITE = 440 * 1024          // bytes of the encoded image (a bit under the server's 450 KB)
const LARGURA_MAX = 1600, ALTURA_MAX = 900

// Ports area on the front photo, in % [left, top, width, height], when none was drawn yet.
export const AREA_PADRAO = [45, 15, 52, 70]

const bytesDe = (dataUrl) => Math.floor((dataUrl.length - dataUrl.indexOf(',') - 1) * 3 / 4)

// Saved photos come as "/api/fotos/…": point them at the API when it lives elsewhere.
export const urlDaFoto = (valor) => (valor && valor.startsWith('/api/') ? `${import.meta.env.VITE_API_URL || ''}${valor}` : valor)

function carregarArquivo(arquivo) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(arquivo)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(t('Não foi possível ler esta imagem. Use PNG, JPEG ou WebP.'))) }
    img.src = url
  })
}

function temTransparencia(ctx, w, h) {
  const { data } = ctx.getImageData(0, 0, w, h)
  for (let i = 3; i < data.length; i += 4 * 7) if (data[i] < 250) return true
  return false
}

// File -> data URL ready for the API.
export async function prepararFoto(arquivo) {
  if (!arquivo.type.startsWith('image/')) throw new Error(t('Escolha um arquivo de imagem (PNG, JPEG ou WebP).'))
  const img = await carregarArquivo(arquivo)
  let escala = Math.min(1, LARGURA_MAX / img.naturalWidth, ALTURA_MAX / img.naturalHeight)
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  for (let tentativa = 0; tentativa < 8; tentativa++) {
    canvas.width = Math.max(1, Math.round(img.naturalWidth * escala))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * escala))
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    let dataUrl
    if (temTransparencia(ctx, canvas.width, canvas.height)) {
      // WebP keeps the alpha and is small; browsers that cannot encode it give back PNG.
      dataUrl = canvas.toDataURL('image/webp', 0.88)
      if (!dataUrl.startsWith('data:image/webp')) dataUrl = canvas.toDataURL('image/png')
    } else {
      dataUrl = canvas.toDataURL('image/jpeg', 0.86)
    }
    if (bytesDe(dataUrl) <= LIMITE) return dataUrl
    escala *= 0.8
  }
  throw new Error(t('A imagem continua grande demais mesmo reduzida.'))
}

// ---- "Photos" switch, shared by the map, the rack view and the 3D room (per browser) ----
const CHAVE_FOTOS = 'netcable_fotos'
const EVENTO = 'netcable-fotos'
export const fotosLigadas = () => { try { return localStorage.getItem(CHAVE_FOTOS) !== '0' } catch { return true } }
export function definirFotosLigadas(ligadas) {
  try { localStorage.setItem(CHAVE_FOTOS, ligadas ? '1' : '0') } catch { /* private mode */ }
  window.dispatchEvent(new Event(EVENTO))
}
export function useFotosLigadas() {
  const [ligadas, setLigadas] = useState(fotosLigadas)
  useEffect(() => {
    const atualizar = () => setLigadas(fotosLigadas())
    window.addEventListener(EVENTO, atualizar)
    window.addEventListener('storage', atualizar) // another tab
    return () => { window.removeEventListener(EVENTO, atualizar); window.removeEventListener('storage', atualizar) }
  }, [])
  return ligadas
}

// Photo to draw for a model on one side, or null (no photo, or photos turned off).
export function fotoDoModelo(modelo, lado, ligadas = true) {
  if (!ligadas || !modelo) return null
  const imagem = urlDaFoto(lado === 'traseira' ? modelo.imagem_traseira : modelo.imagem_frente)
  if (!imagem) return null
  return { imagem, area: lado === 'frente' ? (modelo.area_portas || AREA_PADRAO) : null }
}

// ---- ports over the photo ----------------------------------------------------------------
// Share of the box taken by the SFP block when the model has both kinds (the CSS of the
// rack view uses the same numbers: .rack-foto-portas .face-sfp { flex: 0 0 22% }, gap 4%).
const SFP_LARGURA = 0.22, SFP_ESPACO = 0.04

// Rows of RJ45 ports: the count whose cells come closest to the shape of a real RJ45 jack
// (a bit wider than tall) inside the box. Uses the rack view's slot so every view agrees.
export function linhasNaFoto(info, area, alturaU) {
  if (!info.rj45) return info.linhas
  const [, , w, h] = area
  const largura = (w / 100) * LARGURA_EQUIP * (info.sfp ? 1 - SFP_LARGURA - SFP_ESPACO : 1)
  const altura = (h / 100) * alturaU * U_PX
  let melhor = 1, erro = Infinity
  for (let linhas = 1; linhas <= Math.min(4, info.rj45); linhas++) {
    const celula = (largura / Math.ceil(info.rj45 / linhas)) / (altura / linhas)
    const e = Math.abs(Math.log(celula / 1.2))
    if (e < erro) { erro = e; melhor = linhas }
  }
  return melhor
}

// Centre of each port on the photo (0..1 of the whole face), as the rack view lays them out:
// a grid of RJ45 filling the box, the SFP block at its right.
export function portasNaFoto(info, area, alturaU) {
  const [x, y, w, h] = area.map(n => n / 100)
  const portas = []
  const sfpW = info.rj45 && info.sfp ? w * SFP_LARGURA : w
  const rj45W = info.sfp ? w - sfpW - (info.rj45 ? w * SFP_ESPACO : 0) : w
  if (info.rj45) {
    const linhas = linhasNaFoto(info, area, alturaU)
    const colunas = Math.ceil(info.rj45 / linhas)
    for (let i = 0; i < info.rj45; i++) {
      const c = i % colunas, l = Math.floor(i / colunas)
      portas.push({ id: `p:${i + 1}`, u: x + rj45W * (c + 0.5) / colunas, v: y + h * (l + 0.5) / linhas, w: rj45W / colunas, h: h / linhas })
    }
  }
  if (info.sfp) {
    const colunas = Math.ceil(info.sfp / Math.min(2, info.sfp))
    const linhas = Math.ceil(info.sfp / colunas)
    const x0 = x + w - sfpW
    for (let i = 0; i < info.sfp; i++) {
      const c = i % colunas, l = Math.floor(i / colunas)
      portas.push({ id: `s:${i + 1}`, u: x0 + sfpW * (c + 0.5) / colunas, v: y + h * (l + 0.5) / linhas, w: sfpW / colunas, h: h / linhas })
    }
  }
  return portas
}

// ---- images for the 3D textures (loaded once per address) ------------------------------
const imagens = new Map() // url -> { promessa, img }
export function carregarImagem(url) {
  if (!imagens.has(url)) {
    const item = { img: null }
    item.promessa = new Promise((resolve) => {
      const img = new Image()
      img.crossOrigin = 'anonymous' // keeps the WebGL texture usable when the API is on another host
      img.onload = () => { item.img = img; resolve(img) }
      img.onerror = () => resolve(null)
      img.src = url
    })
    imagens.set(url, item)
  }
  return imagens.get(url).promessa
}
export const imagemCarregada = (url) => imagens.get(url)?.img || null
