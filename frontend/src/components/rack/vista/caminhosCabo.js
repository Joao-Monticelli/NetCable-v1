// SVG paths of the cables in the rack view.
// "Hanging": the cable droops between the two ports, as when just plugged in.
// "Tidy": it drops under the port row, runs to a vertical cable manager at the side of the
// rack and comes back at the height of the other port (each cable gets its own lane).

export function caminhoPendurado(p, q) {
  const dx = Math.abs(q.x - p.x), dy = Math.abs(q.y - p.y)
  const queda = 14 + Math.min(70, dx * 0.16 + dy * 0.06)
  const baixo = Math.max(p.y, q.y) + queda
  return `M${p.x},${p.y} C${p.x},${baixo} ${q.x},${baixo} ${q.x},${q.y}`
}

// Polyline with rounded corners.
export function polilinhaArredondada(pontos, raio = 6) {
  const limpos = pontos.filter((p, i) => i === 0 || p.x !== pontos[i - 1].x || p.y !== pontos[i - 1].y)
  if (limpos.length < 2) return ''
  let d = `M${limpos[0].x},${limpos[0].y}`
  for (let i = 1; i < limpos.length - 1; i++) {
    const a = limpos[i - 1], b = limpos[i], c = limpos[i + 1]
    const r1 = Math.min(raio, dist(a, b) / 2), r2 = Math.min(raio, dist(b, c) / 2)
    const p1 = rumo(b, a, r1), p2 = rumo(b, c, r2)
    d += ` L${p1.x},${p1.y} Q${b.x},${b.y} ${p2.x},${p2.y}`
  }
  const fim = limpos[limpos.length - 1]
  return `${d} L${fim.x},${fim.y}`
}

const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y)
const rumo = (de, para, r) => {
  const d = dist(de, para) || 1
  return { x: de.x + ((para.x - de.x) / d) * r, y: de.y + ((para.y - de.y) / d) * r }
}

// canalEsq / canalDir: x of the side cable managers; faixa: lane of this cable (0..n).
export function caminhoOrganizado(p, q, { canalEsq, canalDir, faixa = 0, externo = false }) {
  const desce = 6 + (faixa % 4) * 2
  const y1 = p.y + desce
  if (externo) { // the devices from outside are in a column to the left of the rack
    const canal = canalEsq - (faixa % 6) * 3
    return polilinhaArredondada([p, { x: p.x, y: y1 }, { x: canal, y: y1 }, { x: canal, y: q.y }, q])
  }
  const y2 = q.y + desce
  // Ports side by side in the same row: a short loop under them is enough.
  if (Math.abs(p.y - q.y) < 4 && Math.abs(p.x - q.x) < 120) {
    const baixo = Math.max(y1, y2) + 4
    return polilinhaArredondada([p, { x: p.x, y: baixo }, { x: q.x, y: baixo }, q], 4)
  }
  const meio = (p.x + q.x) / 2
  const ladoEsq = Math.abs(meio - canalEsq) <= Math.abs(canalDir - meio)
  const canal = ladoEsq ? canalEsq - (faixa % 6) * 3 : canalDir + (faixa % 6) * 3
  return polilinhaArredondada([p, { x: p.x, y: y1 }, { x: canal, y: y1 }, { x: canal, y: y2 }, { x: q.x, y: y2 }, q])
}

// Cable from a port to a device beside the rack (a card to the left of it).
export function caminhoPenduradoExterno(p, q) {
  const queda = 24 + Math.min(80, Math.abs(q.y - p.y) * 0.15)
  return `M${p.x},${p.y} C${p.x},${p.y + queda} ${q.x + 110},${q.y + queda * 0.4} ${q.x},${q.y}`
}

// Power cord at the back: droops from the power supply to the UPS outlet (or the floor).
export function caminhoEnergia(p, q) {
  const baixo = Math.max(p.y, q.y) + 18
  return `M${p.x},${p.y} C${p.x + 26},${p.y + 4} ${p.x + 40},${baixo} ${(p.x + q.x) / 2 + 30},${baixo} S${q.x + 18},${q.y + 2} ${q.x},${q.y}`
}
