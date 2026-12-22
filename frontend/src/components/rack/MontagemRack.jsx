// Where a device goes in a rack (the "Mount in rack" part of the add and edit windows):
// height, width across the rack and the free place, the places on a tray listed first for
// narrow devices (tower servers stand on a shelf).
import { useMemo, useState } from 'react'
import { ALTURAS_EQUIP, LARGURAS, vagas, primeiraVaga, cabe, ladoNoRack } from './rackUtils'
import { t } from '../../i18n'

const faixaU = (u, a) => a > 1 ? `U${u}–U${u + a - 1}` : `U${u}`
const chave = (v) => v ? `${v.u}:${v.x}` : ''

export function rotuloVaga(v, alturaU, largura) {
  const lado = largura < 100 ? ` · ${ladoNoRack({ rackX: v.x, rackLargura: largura })}` : ''
  const sobre = v.sobre ? ` · ${t('sobre {nome}', { nome: v.sobre.data.label })}` : ''
  return `${faixaU(v.u, alturaU)}${lado}${sobre}`
}

// State of the mounting fields. `inicial`: { rackId, alturaU, largura, u, x } of the device.
export function useMontagem({ nodes, racks, inicial = {}, ignorarId = null }) {
  const [rackId, setRackId] = useState(inicial.rackId || '')
  const [alturaU, setAlturaU] = useState(inicial.alturaU || 1)
  const [largura, setLargura] = useState(inicial.largura || 100)
  const [vaga, setVaga] = useState(inicial.u ? { u: inicial.u, x: inicial.x || 0 } : null)
  const rack = racks.find(r => r.id === rackId) || null
  const lista = useMemo(() => vagas(nodes, rack, alturaU, largura, ignorarId), [nodes, rack, alturaU, largura, ignorarId])
  const valida = !rack || (vaga && lista.some(v => v.u === vaga.u && v.x === vaga.x))

  // Keeps the current place when the device still fits there (or where it was); otherwise the first free one.
  const reposicionar = (r, a, l) => {
    if (!r) { setVaga(null); return }
    const candidatas = [vaga, r.id === inicial.rackId && inicial.u ? { u: inicial.u, x: inicial.x || 0 } : null].filter(Boolean)
    setVaga(candidatas.find(v => cabe(nodes, r, v.u, a, ignorarId, v.x, l)) || primeiraVaga(nodes, r, a, l, ignorarId))
  }
  return {
    rack, rackId, alturaU, largura, vaga, lista, valida,
    escolherRack: (id) => { setRackId(id); reposicionar(racks.find(r => r.id === id), alturaU, largura) },
    escolherTamanho: (a, l = largura) => { setAlturaU(a); setLargura(l); reposicionar(rack, a, l) },
    escolherVaga: (k) => { const v = lista.find(x => chave(x) === k); if (v) setVaga(v) },
    // Fields for the save: whole-width devices keep x and width empty.
    dados: () => rack
      ? { rackId: rack.id, rackU: vaga?.u ?? null, alturaU, rackX: largura < 100 ? vaga?.x ?? 0 : null, rackLargura: largura < 100 ? largura : null }
      : { rackId: null, rackU: null, alturaU: null, rackX: null, rackLargura: null },
  }
}

// Height, width and position selects. `modelo` locks height and width (they come from it).
export function CamposMontagem({ m, modelo, estilo, rotulo }) {
  if (!m.rack) return null
  const naBandeja = m.largura < 100 ? m.lista.filter(v => v.sobre) : []
  const outras = m.lista.filter(v => !naBandeja.includes(v))
  const alturas = [...new Set([...ALTURAS_EQUIP, m.alturaU])].filter(a => a <= m.rack.data.us).sort((a, b) => a - b)
  const travado = { disabled: !!modelo, title: modelo ? t('Definida pelo modelo') : '', style: { ...estilo, opacity: modelo ? 0.6 : 1 } }
  const opcao = (v) => <option key={chave(v)} value={chave(v)}>{rotuloVaga(v, m.alturaU, m.largura)}</option>
  return (
    <div style={{ display: 'grid', gap: '8px' }}>
      <div style={{ display: 'flex', gap: '8px' }}>
        <label style={{ ...rotulo, flex: 1 }}>{t('Altura')}
          <select aria-label={t('Altura')} value={m.alturaU} onChange={e => m.escolherTamanho(Number(e.target.value))} {...travado}>
            {alturas.map(a => <option key={a} value={a}>{a}U</option>)}
          </select>
        </label>
        <label style={{ ...rotulo, flex: 2 }}>{t('Largura')}
          <select aria-label={t('Largura')} value={m.largura} onChange={e => m.escolherTamanho(m.alturaU, Number(e.target.value))} {...travado}>
            {[...new Set([...LARGURAS.map(([v]) => v), m.largura])].map(v => {
              const nome = LARGURAS.find(([x]) => x === v)?.[1]
              return <option key={v} value={v}>{nome ? t(nome) : `${v}%`}</option>
            })}
          </select>
        </label>
      </div>
      <label style={rotulo}>{t('Posição')}
        <select aria-label={t('Posição')} value={m.valida ? chave(m.vaga) : ''} onChange={e => m.escolherVaga(e.target.value)} style={estilo}>
          {!m.valida && <option value="">{t('Sem espaço para {u}U', { u: m.alturaU })}</option>}
          {naBandeja.length > 0
            ? <>
                <optgroup label={t('Sobre uma bandeja')}>{naBandeja.map(opcao)}</optgroup>
                {outras.length > 0 && <optgroup label={t('Outras posições')}>{outras.map(opcao)}</optgroup>}
              </>
            : outras.map(opcao)}
        </select>
      </label>
      {m.largura < 100 && !m.lista.some(v => v.sobre) && (
        <span style={{ fontSize: '11px', color: '#94a3b8' }}>{t('Dica: monte uma Bandeja no rack para apoiar este equipamento; ele fica sobre ela.')}</span>
      )}
    </div>
  )
}
