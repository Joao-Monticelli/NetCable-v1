// Front panel of a device drawn on a canvas (used as the texture of the 3D box).
// Returns where each port was drawn (0..1 of the panel), so cables plug into the right spot.
import { portasDoEquipamento, ehTorre } from '../rackUtils'
import { portasNaFoto } from '../fotoModelo'
import { classeStatus } from '../../../utils/mapa'

export const PX_POR_U = 92
export const LARGURA_TEXTURA = 1024

const CORES_LED = { online: '#22c55e', offline: '#ef4444', inalcancavel: '#f59e0b', visual: '#475569' }

// Panel colour by type: switches light grey, servers dark, patch panels black.
export function corDoPainel(tipo) {
  switch (tipo) {
    case 'Switch Gerenciável': case 'Switch Não Gerenciável': return ['#aab2bd', '#8c95a1']
    case 'Patch Panel': case 'Organizador de Cabos': return ['#1d2026', '#15171b']
    case 'Nobreak': return ['#2a2d33', '#1d2025']
    case 'Firewall': case 'Roteador': return ['#2b4a6f', '#203a59']
    default: return ['#3a414c', '#2a3039']
  }
}

function retArredondado(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath()
}

// foto: { img, area } when the model has a loaded front photo (see fotoModelo).
// largura: share of the rack width (%); a narrower face keeps its proportions.
export function desenharFrente(canvas, data, modelo, usos, foto = null, largura = 100) {
  const alturaU = data.alturaU || 1
  const W = LARGURA_TEXTURA, H = Math.round(PX_POR_U * alturaU * 100 / largura)
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d')
  if (foto?.img) return desenharFrenteFoto(ctx, W, H, data, modelo, usos, foto)
  if (ehTorre(modelo)) return desenharTorre(ctx, W, H, data, modelo, usos)
  const [c1, c2] = corDoPainel(data.tipo)
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, c1); g.addColorStop(1, c2)
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
  // Ears with screws (only gear screwed to the rails has them).
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, 0, 34, H); ctx.fillRect(W - 34, 0, 34, H)
  ctx.fillStyle = '#cbd5e1'
  for (const x of largura < 100 ? [] : [17, W - 17]) for (let i = 0; i < alturaU; i++) {
    ctx.beginPath(); ctx.arc(x, PX_POR_U * i + PX_POR_U / 2, 6, 0, Math.PI * 2); ctx.fill()
  }
  ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, W - 2, H - 2)

  const claro = data.tipo?.startsWith('Switch')
  const texto = claro ? '#0f172a' : '#e5e7eb'
  const textoSuave = claro ? '#334155' : '#94a3b8'
  const status = classeStatus(data)
  const online = status === 'online'

  // Name tag.
  const nomeX = 52
  ctx.fillStyle = claro ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.28)'
  retArredondado(ctx, nomeX - 8, Math.min(14, H * 0.14), 250, Math.min(H - 28, 64), 6); ctx.fill()
  ctx.fillStyle = texto; ctx.font = `700 ${alturaU > 1 ? 30 : 26}px "Segoe UI", Arial, sans-serif`
  ctx.textBaseline = 'middle'
  const meioNome = Math.min(14, H * 0.14) + Math.min(H - 28, 64) / 2
  ctx.fillText(cortar(ctx, data.label || '', 232), nomeX, meioNome - 12)
  ctx.font = '500 18px Consolas, monospace'; ctx.fillStyle = textoSuave
  const sub = data.status === 'visual' ? (modelo?.nome || data.tipo || '') : (data.ip || '')
  ctx.fillText(cortar(ctx, sub, 232), nomeX, meioNome + 14)

  const area = { x: 330, w: W - 330 - 60 }
  const portas = []
  const info = portasDoEquipamento(data, modelo)
  const temPortas = info.rj45 + info.sfp > 0

  const desenharPortas = (x0, largura) => {
    if (!temPortas) return x0
    const linhas = info.linhas
    const porLinha = Math.max(1, Math.ceil(info.rj45 / linhas))
    const colunasSfp = info.sfp ? Math.ceil(info.sfp / Math.min(2, info.sfp)) : 0
    const larguraSfp = colunasSfp * 34 + (colunasSfp ? 16 : 0)
    const passo = Math.min(30, (largura - larguraSfp) / Math.max(1, porLinha + Math.floor(porLinha / 6) * 0.4))
    const alturaPorta = Math.min(22, (H - 20) / linhas - 6)
    const totalAltura = linhas * (alturaPorta + 6)
    const y0 = (H - totalAltura) / 2
    let x = x0
    for (let i = 0; i < info.rj45; i++) {
      const col = i % porLinha, lin = Math.floor(i / porLinha)
      const px = x0 + col * passo + Math.floor(col / 6) * passo * 0.4
      const py = y0 + lin * (alturaPorta + 6)
      const id = `p:${i + 1}`
      const emUso = usos.has(id)
      ctx.fillStyle = '#05070a'; ctx.fillRect(px, py, passo - 5, alturaPorta)
      ctx.strokeStyle = emUso ? '#60a5fa' : (claro ? '#475569' : '#6b7280'); ctx.lineWidth = 2; ctx.strokeRect(px, py, passo - 5, alturaPorta)
      ctx.fillStyle = online && emUso ? '#22c55e' : '#1f2937'
      ctx.fillRect(px + 2, py - 5, 6, 3)
      portas.push({ id, u: (px + (passo - 5) / 2) / W, v: (py + alturaPorta / 2) / H })
      x = Math.max(x, px + passo)
    }
    const xs = x + 16
    for (let i = 0; i < info.sfp; i++) {
      const linhasSfp = Math.min(2, info.sfp)
      const col = Math.floor(i / linhasSfp), lin = i % linhasSfp
      const px = xs + col * 34, py = H / 2 - (linhasSfp * 30) / 2 + lin * 30 + 3
      const id = `s:${i + 1}`
      ctx.fillStyle = '#05070a'; ctx.fillRect(px, py, 28, 22)
      ctx.strokeStyle = usos.has(id) ? '#facc15' : '#9ca3af'; ctx.lineWidth = 2; ctx.strokeRect(px, py, 28, 22)
      portas.push({ id, u: (px + 14) / W, v: (py + 11) / H })
    }
    return xs + colunasSfp * 34
  }

  switch (data.tipo) {
    case 'Servidor': case 'Storage/NAS': {
      const baias = data.tipo === 'Storage/NAS' ? 4 : (temPortas ? 2 : 4)
      const linhas = Math.min(alturaU, 4)
      const bw = Math.min(110, (area.w * (temPortas ? 0.45 : 0.9)) / baias)
      const bh = (H - 16) / linhas - 4
      for (let l = 0; l < linhas; l++) for (let b = 0; b < baias; b++) {
        const x = area.x + b * (bw + 6), y = 8 + l * (bh + 4)
        ctx.fillStyle = '#111827'; ctx.fillRect(x, y, bw, bh)
        ctx.strokeStyle = '#4b5563'; ctx.strokeRect(x, y, bw, bh)
        ctx.fillStyle = online ? '#3b82f6' : '#334155'; ctx.fillRect(x + bw - 12, y + bh / 2 - 3, 6, 6)
      }
      desenharPortas(area.x + baias * (bw + 6) + 20, area.w - baias * (bw + 6) - 20)
      break
    }
    case 'Nobreak': {
      ctx.fillStyle = online ? '#0c2a1b' : '#1f2937'; ctx.fillRect(area.x, H / 2 - 22, 260, 44)
      ctx.fillStyle = online ? '#4ade80' : '#64748b'; ctx.font = '600 24px Consolas, monospace'
      ctx.fillText(online ? 'ON-LINE 100%' : 'UPS', area.x + 14, H / 2)
      desenharPortas(area.x + 300, area.w - 300)
      break
    }
    case 'Organizador de Cabos': {
      ctx.fillStyle = '#0b0d10'; ctx.fillRect(area.x - 280, H * 0.25, area.w + 280, H * 0.5)
      ctx.strokeStyle = '#2a2f37'; ctx.lineWidth = 2
      for (let x = area.x - 280; x < area.x + area.w; x += 6) { ctx.beginPath(); ctx.moveTo(x, H * 0.25); ctx.lineTo(x, H * 0.75); ctx.stroke() }
      break
    }
    default: {
      if (temPortas) desenharPortas(area.x, area.w)
      else {
        // Vent holes.
        ctx.fillStyle = 'rgba(0,0,0,.55)'
        for (let x = area.x; x < area.x + Math.min(area.w, 420); x += 12) for (let y = 14; y < H - 14; y += 12) { ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill() }
      }
    }
  }
  // Status LED area (the lit LED itself is a small 3D object so it can blink).
  ctx.fillStyle = '#0b0f17'; ctx.beginPath(); ctx.arc(W - 70, H / 2, 10, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = CORES_LED[status]; ctx.beginPath(); ctx.arc(W - 70, H / 2, 6, 0, Math.PI * 2); ctx.fill()
  return { portas, led: { u: (W - 70) / W, v: 0.5 } }
}

// Tower case (e.g. a Dell T610 standing on a shelf): name at the top, drive bays, the grille,
// the front ports (if any) near the bottom and the power button.
function desenharTorre(ctx, W, H, data, modelo, usos) {
  const g = ctx.createLinearGradient(0, 0, W, 0)
  g.addColorStop(0, '#1b2029'); g.addColorStop(0.15, '#2d3543'); g.addColorStop(0.85, '#2d3543'); g.addColorStop(1, '#1b2029')
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, W - 6, H - 6)
  const status = classeStatus(data)
  const online = status === 'online'
  const m = W * 0.07

  // Name tag.
  ctx.fillStyle = 'rgba(0,0,0,.32)'; retArredondado(ctx, m, m, W - 2 * m, 150, 14); ctx.fill()
  ctx.fillStyle = '#e5e7eb'; ctx.textBaseline = 'middle'; ctx.font = '700 58px "Segoe UI", Arial, sans-serif'
  ctx.fillText(cortar(ctx, data.label || '', W - 2 * m - 150), m + 30, m + 52)
  ctx.font = '500 38px Consolas, monospace'; ctx.fillStyle = '#94a3b8'
  ctx.fillText(cortar(ctx, data.status === 'visual' ? (modelo?.nome || data.tipo || '') : (data.ip || ''), W - 2 * m - 150), m + 30, m + 108)
  const led = { x: W - m - 60, y: m + 75 }
  ctx.fillStyle = '#0b0f17'; ctx.beginPath(); ctx.arc(led.x, led.y, 26, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = CORES_LED[status]; ctx.beginPath(); ctx.arc(led.x, led.y, 16, 0, Math.PI * 2); ctx.fill()

  // Drive bays.
  let y = m + 190
  for (let i = 0; i < 2 && y + 90 < H * 0.45; i++, y += 110) {
    ctx.fillStyle = '#0b0f17'; ctx.fillRect(m, y, W - 2 * m, 90)
    ctx.strokeStyle = '#4b5563'; ctx.lineWidth = 4; ctx.strokeRect(m, y, W - 2 * m, 90)
    ctx.fillStyle = '#4b5563'; ctx.fillRect(W - m - 90, y + 40, 60, 10)
  }

  // Ports near the bottom, then the power button.
  const info = portasDoEquipamento(data, modelo)
  const portas = []
  const total = info.rj45 + info.sfp
  const yPortas = H - m - 190
  if (total) {
    const passo = Math.min(120, (W - 2 * m) / total)
    const x0 = (W - passo * total) / 2
    for (let i = 0; i < total; i++) {
      const sfp = i >= info.rj45
      const id = sfp ? `s:${i - info.rj45 + 1}` : `p:${i + 1}`
      const px = x0 + i * passo + 8, pw = passo - 16, ph = 70
      ctx.fillStyle = '#05070a'; ctx.fillRect(px, yPortas, pw, ph)
      ctx.strokeStyle = usos.has(id) ? (sfp ? '#facc15' : '#60a5fa') : '#6b7280'; ctx.lineWidth = 5; ctx.strokeRect(px, yPortas, pw, ph)
      if (online && usos.has(id)) { ctx.fillStyle = '#22c55e'; ctx.fillRect(px + 6, yPortas - 14, 18, 8) }
      portas.push({ id, u: (px + pw / 2) / W, v: (yPortas + ph / 2) / H })
    }
  }
  const topoGrade = Math.min(y + 20, H * 0.5), fimGrade = (total ? yPortas : H - m - 110) - 30
  ctx.fillStyle = 'rgba(0,0,0,.55)'
  for (let gy = topoGrade; gy < fimGrade; gy += 26) for (let gx = m + 13; gx < W - m; gx += 26) {
    ctx.beginPath(); ctx.arc(gx, gy, 7, 0, Math.PI * 2); ctx.fill()
  }
  ctx.strokeStyle = online ? '#60a5fa' : '#9ca3af'; ctx.lineWidth = 6
  ctx.beginPath(); ctx.arc(W / 2, H - m - 50, 30, 0, Math.PI * 2); ctx.stroke()
  return { portas, led: { u: led.x / W, v: led.y / H } }
}

// The model's photo fills the face; the ports in use are outlined where the rack view puts
// them (same layout), and a small tag carries the name.
function desenharFrenteFoto(ctx, W, H, data, modelo, usos, foto) {
  ctx.fillStyle = '#1a1d22'; ctx.fillRect(0, 0, W, H) // behind transparent cut-outs
  ctx.drawImage(foto.img, 0, 0, W, H)
  const online = classeStatus(data) === 'online'
  const portas = portasNaFoto(portasDoEquipamento(data, modelo), foto.area, data.alturaU || 1)
  for (const p of portas) {
    if (!usos.has(p.id)) continue
    const w = p.w * W, h = p.h * H, x = p.u * W - w / 2, y = p.v * H - h / 2
    ctx.strokeStyle = p.id.startsWith('s:') ? '#facc15' : '#60a5fa'; ctx.lineWidth = 3
    ctx.strokeRect(x + 2, y + 2, w - 4, h - 4)
    if (online) { ctx.fillStyle = '#22c55e'; ctx.fillRect(x + 4, y + 4, 7, 4) }
  }
  ctx.font = '700 20px "Segoe UI", Arial, sans-serif'; ctx.textBaseline = 'middle'
  const nome = cortar(ctx, data.label || '', W * 0.3)
  const largura = ctx.measureText(nome).width + 22, altura = 30
  ctx.fillStyle = 'rgba(2,6,23,.72)'; retArredondado(ctx, 46, H - altura - 6, largura, altura, 6); ctx.fill()
  ctx.fillStyle = '#e2e8f0'; ctx.fillText(nome, 57, H - altura / 2 - 6)
  return { portas: portas.map(({ id, u, v }) => ({ id, u, v })), led: { u: (W - 48) / W, v: 0.5 } }
}

function cortar(ctx, texto, largura) {
  if (ctx.measureText(texto).width <= largura) return texto
  let s = texto
  while (s.length > 1 && ctx.measureText(s + '…').width > largura) s = s.slice(0, -1)
  return s + '…'
}

// Text label on a transparent canvas (rack names, devices beside the racks).
export function desenharRotulo(canvas, texto, { cor = '#0f172a', fundo = 'rgba(255,255,255,.92)', tamanho = 44, subtexto = '' } = {}) {
  const ctx = canvas.getContext('2d')
  ctx.font = `700 ${tamanho}px "Segoe UI", Arial, sans-serif`
  const largura = Math.ceil(Math.max(ctx.measureText(texto).width, subtexto ? ctx.measureText(subtexto).width * 0.62 : 0)) + 40
  const altura = Math.round(tamanho * (subtexto ? 2.1 : 1.5))
  canvas.width = largura; canvas.height = altura
  ctx.fillStyle = fundo; retArredondado(ctx, 0, 0, largura, altura, 12); ctx.fill()
  ctx.fillStyle = cor; ctx.textBaseline = 'middle'
  ctx.font = `700 ${tamanho}px "Segoe UI", Arial, sans-serif`
  ctx.fillText(texto, 20, subtexto ? altura * 0.36 : altura / 2)
  if (subtexto) {
    ctx.font = `500 ${Math.round(tamanho * 0.6)}px "Segoe UI", Arial, sans-serif`; ctx.fillStyle = '#475569'
    ctx.fillText(subtexto, 20, altura * 0.74)
  }
  return { largura, altura }
}
