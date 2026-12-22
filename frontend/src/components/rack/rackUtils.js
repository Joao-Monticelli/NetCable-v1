import { t } from '../../i18n'

// Geometria e regras dos racks.
// U são numerados de baixo para cima (U1 = base), como nos racks reais.
// Um equipamento montado ocupa de rackU (U mais baixo) até rackU + alturaU - 1.

export const U_PX = 28          // altura de 1U na tela
export const RACK_LARGURA = 440 // largura total do gabinete
export const TRILHO = 30        // largura de cada trilho lateral (numeração dos U)
export const TOPO = 34          // cabeçalho com o nome do rack
export const BASE = 14          // rodapé do gabinete
export const LARGURA_EQUIP = RACK_LARGURA - 2 * TRILHO

export const TAMANHOS_RACK = [4, 6, 9, 12, 16, 20, 24, 32, 42, 44, 48]
export const ALTURAS_EQUIP = [1, 2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 20]
// Rack-mount gear goes up to 8U; a tower case standing on a shelf is taller (a Dell T610
// upright is about 10U).
export const ALTURAS_MODELO = { rack: [1, 2, 3, 4, 5, 6, 7, 8], torre: Array.from({ length: 20 }, (_, i) => i + 1) }
// Share of the rack width (between the rails) a device takes.
export const LARGURAS = [[100, 'Largura inteira'], [50, 'Metade (2 lado a lado)'], [33, 'Um terço (3 lado a lado)'], [25, 'Um quarto (4 lado a lado)']]

export const TIPO_BANDEJA = 'Bandeja'

export const TIPOS = [
  'Roteador', 'Switch Gerenciável', 'Switch Não Gerenciável', 'Firewall', 'Servidor',
  'Storage/NAS', 'Patch Panel', 'Nobreak', 'Organizador de Cabos', TIPO_BANDEJA, 'PC',
  'Access Point', 'Impressora', 'Câmera', 'Outro',
]

// Altura padrão (em U) de cada tipo ao montar no rack.
const ALTURA_PADRAO = {
  'Servidor': 2, 'Storage/NAS': 2, 'Nobreak': 2, 'PC': 4,
}
export const alturaPadrao = (tipo) => ALTURA_PADRAO[tipo] || 1

// Tipos "passivos" não têm IP para monitorar por padrão.
export const TIPOS_PASSIVOS = ['Patch Panel', 'Organizador de Cabos', TIPO_BANDEJA]

export const alturaRackPx = (us) => TOPO + us * U_PX + BASE

// Across the rack (in % of the space between the rails): where a mounted device starts, from
// the left seen from the front, and how wide it is. Devices saved before 1.4 take it all.
export const xDe = (n) => n.data.rackX || 0
export const larguraDe = (n) => n.data.rackLargura || 100
export const larguraPx = (largura) => Math.round((largura / 100) * LARGURA_EQUIP)
export const xPx = (x) => Math.round((x / 100) * LARGURA_EQUIP)
export const ehBandeja = (n) => n?.data?.tipo === TIPO_BANDEJA
export const ehTorre = (modelo) => modelo?.formato === 'torre'

// Where a narrow device stands across the rack, seen from the front.
export function ladoNoRack(data) {
  const x = data.rackX || 0, w = data.rackLargura || 100
  if (w >= 100) return ''
  if (x === 0) return t('à esquerda')
  if (x + w >= 99) return t('à direita')
  return t('no meio ({x}%)', { x })
}

// Posição (relativa ao rack) de um equipamento montado.
export const posicaoNoRack = (rackU, alturaU, us, x = 0) => ({
  x: TRILHO + xPx(x),
  y: TOPO + (us - (rackU + alturaU - 1)) * U_PX,
})

// Start across the rack (%) for an x on the map (relative to the rack), kept inside the rails.
export function xPelaPosicao(px, largura) {
  const x = Math.round(((px - TRILHO) / LARGURA_EQUIP) * 100)
  return Math.max(0, Math.min(100 - largura, x))
}

// U mais baixo correspondente a uma coordenada y (relativa ao rack), já limitado ao rack.
export function uPelaPosicao(y, alturaU, us) {
  const indiceTopo = Math.round((y - TOPO) / U_PX)
  const u = us - indiceTopo - alturaU + 1
  return Math.max(1, Math.min(us - alturaU + 1, u))
}

// What each mounted device takes in a rack: U from u to u + a - 1, across from x to x + w (%).
export function ocupacoes(nodes, rackId, ignorarId = null) {
  return nodes.filter(n => n.parentNode === rackId && n.id !== ignorarId)
    .map(n => ({ id: n.id, u: n.data.rackU, a: n.data.alturaU, x: xDe(n), w: larguraDe(n), node: n }))
}

// Conjunto de U ocupados em um rack (ignorando um equipamento, ex.: o que está sendo movido).
// A U shared by two towers side by side counts once.
export function ocupados(nodes, rackId, ignorarId = null) {
  const set = new Set()
  for (const n of nodes) {
    if (n.parentNode !== rackId || n.id === ignorarId) continue
    for (let u = n.data.rackU; u < n.data.rackU + n.data.alturaU; u++) set.add(u)
  }
  return set
}

// Menor tamanho que o rack pode ter sem tirar nenhum equipamento: a faixa entre o U
// mais baixo e o mais alto ocupados (os U vazios acima e abaixo podem ser removidos).
export function menorTamanhoRack(nodes, rackId) {
  const usados = [...ocupados(nodes, rackId)]
  return usados.length ? Math.max(...usados) - Math.min(...usados) + 1 : 1
}

// Ao reduzir o rack, quanto descer cada equipamento: primeiro some o espaço vazio de baixo
// (os equipamentos continuam na mesma distância do topo); se não bastar, o de cima.
export function deslocamentoAoReduzir(nodes, rackId, usAtual, usNovo) {
  const usados = [...ocupados(nodes, rackId)]
  if (!usados.length || usNovo >= usAtual) return 0
  return Math.min(usAtual - usNovo, Math.min(...usados) - 1)
}

const cruza = (a, b) => a.u < b.u + b.a && b.u < a.u + a.a && a.x < b.x + b.w && b.x < a.x + a.w

export function cabe(nodes, rack, rackU, alturaU, ignorarId = null, x = 0, largura = 100) {
  if (!rack || rackU < 1 || rackU + alturaU - 1 > rack.data.us || x < 0 || x + largura > 100) return false
  const alvo = { u: rackU, a: alturaU, x, w: largura }
  return !ocupacoes(nodes, rack.id, ignorarId).some(o => cruza(o, alvo))
}

// Where a device of this width may start across the rack: against either side or right next
// to another device (plus `desejado`, when dragging).
function inicios(lista, largura, desejado = null) {
  const set = new Set([0, 100 - largura])
  for (const o of lista) { set.add(o.x + o.w); set.add(o.x - largura) }
  if (desejado != null) set.add(desejado)
  return [...set].filter(x => x >= 0 && x + largura <= 100).sort((a, b) => a - b)
}

// The shelf a device rests on: a tray right below it covering its whole width.
export function bandejaSob(nodes, rackId, u, x, largura, ignorarId = null) {
  return nodes.find(n => n.parentNode === rackId && n.id !== ignorarId && ehBandeja(n)
    && n.data.rackU + n.data.alturaU === u && xDe(n) <= x && xDe(n) + larguraDe(n) >= x + largura) || null
}

// Every free place {u, x} for a device, from the top down and left to right (for the
// position list in the device windows). `sobre` says the tray it would stand on.
export function vagas(nodes, rack, alturaU, largura = 100, ignorarId = null) {
  if (!rack) return []
  const lista = ocupacoes(nodes, rack.id, ignorarId)
  const resultado = []
  for (let u = rack.data.us - alturaU + 1; u >= 1; u--) {
    for (const x of inicios(lista, largura)) {
      if (cabe(nodes, rack, u, alturaU, ignorarId, x, largura)) {
        resultado.push({ u, x, sobre: bandejaSob(nodes, rack.id, u, x, largura, ignorarId) })
      }
    }
  }
  return resultado
}

// First free place, from the top down (as a rack is filled). A narrow device (a tower)
// prefers to stand on a tray when there is room on one.
export function primeiraVaga(nodes, rack, alturaU, largura = 100, ignorarId = null) {
  const todas = vagas(nodes, rack, alturaU, largura, ignorarId)
  return (largura < 100 && todas.find(v => v.sobre)) || todas[0] || null
}

// Primeira posição livre (só o U), procurando de cima para baixo.
export function primeiraPosicaoLivre(nodes, rack, alturaU, ignorarId = null, largura = 100) {
  return primeiraVaga(nodes, rack, alturaU, largura, ignorarId)?.u ?? null
}

// Free place closest to where the device was dropped (snap when dragging). Close to a tray,
// a narrow device lands on it; near a side or a neighbour it snaps against it.
export function vagaMaisProxima(nodes, rack, uDesejado, xDesejado, alturaU, largura = 100, ignorarId = null) {
  if (!rack) return null
  const lista = ocupacoes(nodes, rack.id, ignorarId)
  const encostes = inicios(lista, largura)
  const perto = encostes.find(x => Math.abs(x - xDesejado) <= 6)
  const xAlvo = perto ?? Math.max(0, Math.min(100 - largura, xDesejado))
  const candidatos = inicios(lista, largura, xAlvo)
  const distancia = (v) => Math.abs(v.u - uDesejado) * U_PX + Math.abs(xPx(v.x) - xPx(xAlvo))
  let melhor = null
  for (let u = 1; u <= rack.data.us - alturaU + 1; u++) {
    for (const x of candidatos) {
      if (!cabe(nodes, rack, u, alturaU, ignorarId, x, largura)) continue
      const v = { u, x, sobre: bandejaSob(nodes, rack.id, u, x, largura, ignorarId) }
      v.d = distancia(v)
      if (!melhor || v.d < melhor.d) melhor = v
    }
  }
  if (largura < 100 && melhor && !melhor.sobre) {
    // A tower dropped a little above or below a tray goes onto it.
    const naBandeja = vagas(nodes, rack, alturaU, largura, ignorarId).filter(v => v.sobre)
      .map(v => ({ ...v, d: distancia(v) })).sort((a, b) => a.d - b.d)[0]
    if (naBandeja && Math.abs(naBandeja.u - uDesejado) <= 2) melhor = naBandeja
  }
  return melhor
}

// Posição livre mais próxima de um U desejado (para o encaixe ao arrastar).
export function posicaoLivreMaisProxima(nodes, rack, uDesejado, alturaU, ignorarId = null) {
  return vagaMaisProxima(nodes, rack, uDesejado, 0, alturaU, 100, ignorarId)?.u ?? null
}

// The open space above a tray, up to the next thing that is not standing on it (another
// tray, rack-mount gear or the top of the rack): what the user can put there. A device stands
// on it when it starts right above it and is narrower than the rack or a tower model.
export function compartimento(nodes, rack, bandeja, modelos = null) {
  const base = bandeja.data.rackU + bandeja.data.alturaU
  const x = xDe(bandeja), w = larguraDe(bandeja)
  const lista = ocupacoes(nodes, rack.id, bandeja.id).filter(o => o.x < x + w && x < o.x + o.w && o.u + o.a > base)
  let topo = rack.data.us
  const apoiados = []
  for (const o of lista.sort((a, b) => a.u - b.u)) {
    const emCima = o.u === base && !ehBandeja(o.node) && (o.w < 100 || ehTorre(modelos?.get(o.node.data.modeloId)))
    if (emCima) apoiados.push(o)
    else if (o.u <= topo) topo = Math.min(topo, o.u - 1)
  }
  // Towers taller than the space still count as standing on it.
  const altura = Math.max(0, topo - base + 1)
  const usada = apoiados.reduce((s, o) => s + o.w, 0)
  return { base, altura, x, w, apoiados, livre: Math.max(0, w - usada) }
}

// Devices standing on a tray move with it (all or none).
export function moverComBandeja(nodes, rack, bandeja, novoU, modelos = null) {
  const delta = novoU - bandeja.data.rackU
  if (!delta) return null
  const { apoiados } = compartimento(nodes, rack, bandeja, modelos)
  const ids = new Set([bandeja.id, ...apoiados.map(o => o.id)])
  const movidos = nodes.map(n => ids.has(n.id) ? { ...n, data: { ...n.data, rackU: n.data.rackU + delta } } : n)
  const resto = movidos.filter(n => !ids.has(n.id))
  for (const n of movidos.filter(n => ids.has(n.id))) {
    if (!cabe(resto, rack, n.data.rackU, n.data.alturaU, null, xDe(n), larguraDe(n))) return null
  }
  return { nodes: movidos, levados: apoiados.length }
}

// --- Conversões de nó --------------------------------------------------------

export function noRack(base) {
  const us = base.data.us || 12
  return {
    ...base,
    type: 'rack',
    parentNode: undefined,
    extent: undefined,
    // Gabinete abaixo dos cabos; os equipamentos montados (filhos) ficam acima deles.
    zIndex: -1,
    style: { width: RACK_LARGURA, height: alturaRackPx(us) },
    data: { ...base.data, us, status: 'visual', monitorMode: 'visual', ip: 'Sem IP', tipo: 'Rack' },
  }
}

export function noMontado(base, rack, rackU, alturaU, x = 0, largura = 100) {
  const rackX = largura < 100 ? x : undefined
  const rackLargura = largura < 100 ? largura : undefined
  return {
    ...base,
    type: 'rackDevice',
    parentNode: rack.id,
    extent: 'parent',
    position: posicaoNoRack(rackU, alturaU, rack.data.us, rackX || 0),
    style: { width: larguraPx(largura), height: alturaU * U_PX },
    data: { ...base.data, rackU, alturaU, rackX, rackLargura },
  }
}

export function noLivre(base, rack) {
  const absoluto = rack ? { x: rack.position.x + RACK_LARGURA + 40, y: rack.position.y + (base.position?.y || 0) } : base.position
  const { rackU, alturaU, rackX, rackLargura, ...data } = base.data
  return { ...base, type: 'custom', parentNode: undefined, extent: undefined, position: absoluto, style: { width: 200, height: 80 }, data }
}

// Garante as regras do React Flow (rack antes dos filhos) e recalcula a
// geometria dos equipamentos montados a partir de rackU/alturaU.
export function normalizarRacks(nodes) {
  const racks = new Map(nodes.filter(n => n.type === 'rack').map(n => [n.id, n]))
  const ajustados = nodes.map(n => {
    if (n.type === 'rack') return { ...n, style: { ...n.style, width: RACK_LARGURA, height: alturaRackPx(n.data.us) } }
    if (n.parentNode) {
      const rack = racks.get(n.parentNode)
      if (!rack) return noLivre(n, null) // rack removido: solta o equipamento
      return { ...n, position: posicaoNoRack(n.data.rackU, n.data.alturaU, rack.data.us, xDe(n)), style: { ...n.style, width: larguraPx(larguraDe(n)), height: n.data.alturaU * U_PX } }
    }
    return n
  })
  return [...ajustados.filter(n => n.type === 'rack'), ...ajustados.filter(n => n.type !== 'rack')]
}

// Rack cujo retângulo contém o ponto (coordenadas absolutas do mapa).
export function rackNoPonto(nodes, ponto) {
  return nodes.find(n => n.type === 'rack'
    && ponto.x >= n.position.x && ponto.x <= n.position.x + RACK_LARGURA
    && ponto.y >= n.position.y && ponto.y <= n.position.y + alturaRackPx(n.data.us))
}

export const listarRacks = (nodes) => nodes.filter(n => n.type === 'rack').map(n => ({
  id: n.id, nome: n.data.label, us: n.data.us,
  livres: n.data.us - ocupados(nodes, n.id).size,
}))

// Posição livre à direita de tudo que já está no mapa (para racks novos não nascerem por cima).
export function posicaoADireita(nodes, margem = 80) {
  const soltos = nodes.filter(n => !n.parentNode)
  if (!soltos.length) return null
  const direita = Math.max(...soltos.map(n => n.position.x + (n.style?.width || n.width || 200)))
  const topo = Math.min(...soltos.map(n => n.position.y))
  return { x: direita + margem, y: topo }
}

// --- Portas -------------------------------------------------------------------
// Sem modelo, cada tipo usa uma quantidade padrão de portas.
function portasPadrao(tipo, alturaU = 1) {
  switch (tipo) {
    case 'Switch Gerenciável': return { rj45: alturaU >= 2 ? 48 : 24, sfp: 4 }
    case 'Switch Não Gerenciável': return { rj45: alturaU >= 2 ? 48 : 24, sfp: 0 }
    case 'Patch Panel': return { rj45: 24 * Math.min(alturaU, 2), sfp: 0 }
    case 'Roteador': return { rj45: 8, sfp: 2 }
    case 'Firewall': return { rj45: 6, sfp: 0 }
    default: return { rj45: 0, sfp: 0 }
  }
}

// Portas de um equipamento: do modelo (se houver) ou o padrão do tipo.
export function portasDoEquipamento(data, modelo) {
  const alturaU = data.alturaU || modelo?.altura_u || 1
  const { rj45, sfp } = modelo ? { rj45: modelo.portas_rj45, sfp: modelo.portas_sfp } : portasPadrao(data.tipo, alturaU)
  // Até 8 portas numa fileira; acima disso, 2 fileiras por U (até 24 por fileira).
  const linhas = rj45 <= 8 ? 1 : Math.min(2 * alturaU, Math.max(2, Math.ceil(rj45 / 24)))
  return { rj45, sfp, linhas, prefixo: modelo?.prefixo_porta || '' }
}

export const nomePortaRj45 = (n, prefixo) => prefixo ? `${prefixo}${n}` : t('Porta {n}', { n })
export const nomePortaSfp = (n) => `SFP${n}`

export function listarPortas(info) {
  return [
    ...Array.from({ length: info.rj45 }, (_, i) => ({ id: `p:${i + 1}`, nome: nomePortaRj45(i + 1, info.prefixo) })),
    ...Array.from({ length: info.sfp }, (_, i) => ({ id: `s:${i + 1}`, nome: nomePortaSfp(i + 1) })),
  ]
}

export const ehPorta = (handle) => typeof handle === 'string' && /^[ps]:\d+$/.test(handle)

export function nomeDaPorta(handle, info) {
  if (!ehPorta(handle)) return null
  const [t, n] = handle.split(':')
  return t === 'p' ? nomePortaRj45(Number(n), info.prefixo) : nomePortaSfp(Number(n))
}

// Pontos de conexão que existem num nó (as portas só existem nos equipamentos montados em rack).
export function handlesDoNo(node, modelos) {
  if (!node || node.type === 'rack') return new Set()
  const laterais = ['top', 'left', 'right', 'bottom']
  if (node.type !== 'rackDevice') return new Set(laterais)
  const info = portasDoEquipamento(node.data, modelos?.get(node.data.modeloId))
  return new Set([...laterais, ...listarPortas(info).map(p => p.id)])
}
