// Event log at the bottom of the rack view: status changes from the history (loaded once)
// plus the ones seen live while the view is open.
import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, ScrollText } from 'lucide-react'
import { api } from '../../../services/api'
import { transicoesDoHistorico } from './modeloRack'
import { classeStatus } from '../../../utils/mapa'
import { t, localeAtual } from '../../../i18n'

const CHAVE_ABERTO = 'netcable_log_aberto'
const FILTROS = ['online', 'offline', 'inalcancavel']
const MAXIMO = 300

const hora = (d) => d.toLocaleTimeString(localeAtual(), { hour: '2-digit', minute: '2-digit', second: '2-digit' })
const dia = (d) => d.toLocaleDateString(localeAtual(), { day: '2-digit', month: '2-digit' })

function mensagem(ev) {
  if (ev.status === 'online') return ev.ms != null ? t('Respondeu em {ms} ms (online).', { ms: Math.round(ev.ms) }) : t('Voltou a responder (online).')
  if (ev.status === 'inalcancavel') return t('Inalcançável: o uplink {nome} está offline.', { nome: ev.causa || '?' })
  return t('Parou de responder (offline).')
}

export default function LogEventos({ projectId, nodes, monitor, onSelecionar }) {
  const [aberto, setAberto] = useState(() => { try { return localStorage.getItem(CHAVE_ABERTO) !== '0' } catch { return true } })
  const [eventos, setEventos] = useState([])
  const [filtros, setFiltros] = useState(() => new Set(FILTROS))
  const [seguir, setSeguir] = useState(true)
  const anteriores = useRef(null)
  const lista = useRef(null)

  const alternarAberto = () => setAberto(v => {
    try { localStorage.setItem(CHAVE_ABERTO, v ? '0' : '1') } catch { /* private mode */ }
    return !v
  })

  // History of the last checks, turned into status changes.
  useEffect(() => {
    if (!monitor || !projectId || projectId === 'novo') return
    let ativo = true
    api.historicoProjeto(projectId, 500)
      .then(h => { if (ativo) setEventos(evs => [...transicoesDoHistorico(h).slice(-150), ...evs].slice(-MAXIMO)) })
      .catch(() => {})
    return () => { ativo = false }
  }, [projectId, monitor])

  // Live changes: compares the status of each device with the previous poll.
  useEffect(() => {
    const atual = new Map()
    for (const n of nodes) if (n.type !== 'rack' && n.data.status !== 'visual') atual.set(n.id, classeStatus(n.data))
    const antes = anteriores.current
    anteriores.current = atual
    if (!antes) return
    const novos = []
    for (const n of nodes) {
      const s = atual.get(n.id)
      if (!s || !antes.has(n.id) || antes.get(n.id) === s) continue
      novos.push({ quando: new Date(), id: n.id, nome: n.data.label, status: s, ms: n.data.pingTime, causa: n.data.inalcancavelNome, aoVivo: true })
    }
    if (novos.length) setEventos(evs => [...evs, ...novos].slice(-MAXIMO))
  }, [nodes])

  const visiveis = eventos.filter(e => filtros.has(e.status))
  useEffect(() => {
    if (seguir && aberto && lista.current) lista.current.scrollTop = lista.current.scrollHeight
  }, [visiveis.length, seguir, aberto])

  const alternarFiltro = (f) => setFiltros(s => { const n = new Set(s); n.has(f) ? n.delete(f) : n.add(f); return n })
  const contagem = (f) => eventos.filter(e => e.status === f).length

  return (
    <div className={`vr-log ${aberto ? 'aberto' : ''}`}>
      <div className="vr-log-barra">
        <button className="vr-log-titulo" onClick={alternarAberto}>
          {aberto ? <ChevronDown size={14} /> : <ChevronUp size={14} />} <ScrollText size={14} /> {t('Log de eventos')}
        </button>
        <div className="vr-log-filtros">
          {FILTROS.map(f => (
            <button key={f} className={`vr-chip vr-chip-${f} ${filtros.has(f) ? 'ativo' : ''}`} onClick={() => alternarFiltro(f)}>
              <i /> {t(f === 'online' ? 'Online' : f === 'offline' ? 'Offline' : 'Inalcançável')} <small>{contagem(f)}</small>
            </button>
          ))}
        </div>
        <label className="vr-log-seguir"><input type="checkbox" checked={seguir} onChange={e => setSeguir(e.target.checked)} /> {t('Seguir')}</label>
      </div>
      {aberto && (
        <div className="vr-log-lista" ref={lista}>
          {visiveis.length === 0 && <div className="vr-log-vazio">{monitor ? t('Nenhuma mudança de status registrada ainda.') : t('O log aparece no mapa salvo e monitorado.')}</div>}
          {visiveis.map((ev, i) => (
            <div key={`${ev.id}-${+ev.quando}-${i}`} className={`vr-log-linha ${ev.aoVivo ? 'ao-vivo' : ''}`} onClick={() => onSelecionar(ev.id)}>
              <span className="vr-log-hora">{dia(ev.quando)} {hora(ev.quando)}</span>
              <span className={`vr-log-tipo vr-chip-${ev.status}`}><i /> {ev.status === 'online' ? 'Ping' : t('Alerta')}</span>
              <span className="vr-log-no">{ev.nome}</span>
              <span className="vr-log-msg">{mensagem(ev)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
