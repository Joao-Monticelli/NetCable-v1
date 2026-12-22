// Data shared by the rack view (2D) and the 3D room: racks, mounted devices and cables,
// derived from the same nodes/edges as the map. Nothing here changes the saved map.
import { classeStatus, TIPO_ATALHO } from '../../../utils/mapa'
import { ehPorta, nomeDaPorta, portasDoEquipamento } from '../rackUtils'

// Racks in the order they appear on the map (left to right, then top to bottom).
export function listarRacksOrdenados(nodes) {
  return nodes.filter(n => n.type === 'rack')
    .sort((a, b) => (a.position.x - b.position.x) || (a.position.y - b.position.y))
}

// Devices mounted in a rack, from the top U down.
export const equipamentosDoRack = (nodes, rackId) => nodes
  .filter(n => n.parentNode === rackId)
  .sort((a, b) => (b.data.rackU + b.data.alturaU) - (a.data.rackU + a.data.alturaU))

// Devices outside every rack (desk, wall, other rooms), shortcuts to other maps left out.
export const equipamentosSoltos = (nodes) => nodes.filter(n => n.type === 'custom' && n.data?.tipo !== TIPO_ATALHO)

// A cable is fiber when one of its ends is an SFP port.
export const ehFibra = (e) => /^s:/.test(e.sourceHandle || '') || /^s:/.test(e.targetHandle || '')

// Cable state, the same rule as the map: red when the far device is down, amber when the
// near one is, grey for passive devices (patch panels...).
export function estadoDoCabo(origem, destino) {
  if (!origem || !destino) return 'passivo'
  const a = classeStatus(origem.data), b = classeStatus(destino.data)
  if (a === 'offline' || b === 'offline') return 'offline'
  if (a === 'inalcancavel' || b === 'inalcancavel') return 'inalcancavel'
  if (a === 'visual' && b === 'visual') return 'passivo'
  return 'online'
}

export const CORES_ESTADO = { online: '#22c55e', offline: '#ef4444', inalcancavel: '#f59e0b', passivo: '#64748b' }
// Colours by cable kind, as found in a real rack: yellow single-mode fiber, blue copper.
export const CORES_TIPO = { fibra: '#facc15', cobre: '#3b82f6', lateral: '#a78bfa' }

export function corDoCabo(cabo, modoCor) {
  if (modoCor === 'tipo') return cabo.fibra ? CORES_TIPO.fibra : (cabo.porPorta ? CORES_TIPO.cobre : CORES_TIPO.lateral)
  return CORES_ESTADO[cabo.estado]
}

// Readable name of one end of a cable ("SW-01 · Port 3").
export function rotuloPonta(node, handle, modelos) {
  if (!node) return '?'
  const porta = nomeDaPorta(handle, portasDoEquipamento(node.data, modelos?.get(node.data.modeloId)))
  return porta ? `${node.data.label} · ${porta}` : node.data.label
}

// Every cable with its two ends resolved: node, handle, whether the end is a drawn port.
export function listarCabos(nodes, edges) {
  const porId = new Map(nodes.map(n => [n.id, n]))
  const cabos = []
  for (const e of edges) {
    const a = porId.get(e.source), b = porId.get(e.target)
    if (!a || !b || a.type === 'rack' || b.type === 'rack') continue
    cabos.push({
      id: e.id, label: e.label || '',
      a: { node: a, handle: e.sourceHandle || 'right', porta: ehPorta(e.sourceHandle) && a.type === 'rackDevice' },
      b: { node: b, handle: e.targetHandle || 'left', porta: ehPorta(e.targetHandle) && b.type === 'rackDevice' },
      fibra: ehFibra(e), porPorta: ehPorta(e.sourceHandle) || ehPorta(e.targetHandle),
      estado: estadoDoCabo(a, b),
    })
  }
  return cabos
}

// Ports in use on one device: handle -> "Other device · port".
export function usosDoEquipamento(id, cabos, modelos) {
  const usos = new Map()
  for (const c of cabos) {
    if (c.a.node.id === id && ehPorta(c.a.handle)) usos.set(c.a.handle, rotuloPonta(c.b.node, c.b.handle, modelos))
    if (c.b.node.id === id && ehPorta(c.b.handle)) usos.set(c.b.handle, rotuloPonta(c.a.node, c.a.handle, modelos))
  }
  return usos
}

// Status changes taken from the periodic checks of the history (newest last).
export function transicoesDoHistorico(historico) {
  const ordenado = [...historico].sort((x, y) => new Date(x.criado_em) - new Date(y.criado_em))
  const ultimo = new Map()
  const eventos = []
  for (const h of ordenado) {
    if (ultimo.get(h.equipamento_id) === h.status) continue
    ultimo.set(h.equipamento_id, h.status)
    eventos.push({ quando: new Date(h.criado_em), id: h.equipamento_id, nome: h.equipamento_nome || h.equipamento_id, status: h.status, ms: h.tempo_ms })
  }
  return eventos
}

// Signature of what is drawn (layout only), so the 3D room is rebuilt only when it changes
// and not every 5 s when the status poll brings new latencies.
export function assinaturaEstrutura(nodes, edges) {
  return JSON.stringify([
    nodes.map(n => [n.id, n.type, n.parentNode || null, n.data.rackU || null, n.data.alturaU || null, n.data.rackX || null, n.data.rackLargura || null, n.data.us || null,
      n.data.label, n.data.tipo, n.data.modeloId || null, Math.round(n.position.x), Math.round(n.position.y)]),
    edges.map(e => [e.id, e.source, e.target, e.sourceHandle || null, e.targetHandle || null]),
  ])
}

// Browser can draw WebGL (checked once; the 3D view is only offered when it can).
let webglCache
export function suportaWebGL() {
  if (webglCache !== undefined) return webglCache
  try {
    const c = document.createElement('canvas')
    webglCache = !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
  } catch { webglCache = false }
  return webglCache
}

const CHAVE_3D = 'netcable_vista_3d'
export function preferencia3D() {
  try { return localStorage.getItem(CHAVE_3D) !== '0' } catch { return true }
}
export function salvarPreferencia3D(ativo) {
  try { localStorage.setItem(CHAVE_3D, ativo ? '1' : '0') } catch { /* private mode */ }
}
