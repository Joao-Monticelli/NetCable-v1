// Inspector of the rack view and the 3D room: what is selected (a device or a cable),
// its state, ports and cables, with shortcuts to edit it.
import { Search, Pencil, Activity, Thermometer, Cpu, Cable, MemoryStick, Wrench, Hand } from 'lucide-react'
import { classeStatus } from '../../../utils/mapa'
import { formatarUptime, formatarVelocidade, resumoPorta } from '../../../utils/formatar'
import { portasDoEquipamento, listarPortas, ehPorta } from '../rackUtils'
import { rotuloPonta, corDoCabo } from './modeloRack'
import { t } from '../../../i18n'

const ROTULO_STATUS = { online: 'Online', offline: 'Offline', inalcancavel: 'Inalcançável', visual: 'Passivo' }

export function PontoStatus({ data, tamanho = 8 }) {
  return <span className={`vr-ponto vr-ponto-${classeStatus(data)}`} style={{ width: tamanho, height: tamanho }} />
}

function Linha({ rotulo, children }) {
  if (children == null || children === '') return null
  return <div className="vr-insp-linha"><span>{rotulo}</span><b>{children}</b></div>
}

export function InspetorVazio() {
  return (
    <div className="vr-insp-vazio">
      <Search size={30} />
      <b>{t('Nada selecionado')}</b>
      <span>{t('Clique num equipamento, numa porta ou num cabo para ver o estado, as portas e os cabos dele.')}</span>
    </div>
  )
}

export function InspetorEquipamento({ node, cabos, modelos, rackNome, readOnly, onEditar, onMetricas, onSelecionarCabo }) {
  const d = node.data
  const modelo = modelos.get(d.modeloId)
  const classe = classeStatus(d)
  const meus = cabos.filter(c => c.a.node.id === node.id || c.b.node.id === node.id)
  // Port -> cable, to list every port with what is plugged into it.
  const porPorta = new Map()
  for (const c of meus) {
    const [eu, outro] = c.a.node.id === node.id ? [c.a, c.b] : [c.b, c.a]
    if (ehPorta(eu.handle)) porPorta.set(eu.handle, { cabo: c, outro })
  }
  const info = node.type === 'rackDevice' ? portasDoEquipamento(d, modelo) : { rj45: 0, sfp: 0 }
  const portas = listarPortas(info)
  const links = new Map((d.snmp?.portas || []).map(p => [p[0], p]))
  const ordemDe = (id) => id.startsWith('p:') ? Number(id.slice(2)) : info.rj45 + Number(id.slice(2))
  const semPorta = meus.filter(c => !ehPorta((c.a.node.id === node.id ? c.a : c.b).handle))

  return (
    <div className="vr-insp">
      <div className="vr-insp-cabecalho">
        <PontoStatus data={d} tamanho={10} />
        <div style={{ minWidth: 0 }}>
          <div className="vr-insp-nome">{d.label}</div>
          <div className="vr-insp-sub">{modelo?.nome || t(d.tipo)}</div>
        </div>
        <span className={`vr-etiqueta vr-etiqueta-${classe}`}>{t(ROTULO_STATUS[classe])}</span>
      </div>

      <div className="vr-insp-bloco">
        <Linha rotulo={t('IP')}>{d.ip && d.ip !== 'Sem IP' ? d.ip : null}</Linha>
        <Linha rotulo={t('Local')}>{rackNome ? `${rackNome} · U${d.rackU}${d.alturaU > 1 ? `-${d.rackU + d.alturaU - 1}` : ''}` : t('Fora do rack')}</Linha>
        <Linha rotulo={t('Latência')}>{d.status === 'online' && d.pingTime != null ? `${d.pingTime} ms` : null}</Linha>
        {d.snmp && <>
          <Linha rotulo={<><Cpu size={11} /> CPU</>}>{d.snmp.cpu != null ? `${Math.round(d.snmp.cpu)}%` : null}</Linha>
          <Linha rotulo={<><MemoryStick size={11} /> {t('Memória')}</>}>{d.snmp.mem != null ? `${Math.round(d.snmp.mem)}%` : null}</Linha>
          <Linha rotulo={<><Thermometer size={11} /> {t('Temperatura')}</>}>{d.snmp.temp != null ? `${Math.round(d.snmp.temp)} °C` : null}</Linha>
          <Linha rotulo={t('Ligado há')}>{d.snmp.uptime != null ? formatarUptime(d.snmp.uptime) : null}</Linha>
        </>}
        {d.manutencaoAte && <div className="vr-insp-aviso vr-aviso-manutencao"><Wrench size={12} /> {t('Em manutenção')}</div>}
        {d.reconhecido && <div className="vr-insp-aviso"><Hand size={12} /> {t('{nome} está cuidando disso', { nome: d.reconhecido.usuario || '?' })}</div>}
        {d.inalcancavelPor && <div className="vr-insp-aviso vr-aviso-inalcancavel">{t('Inalcançável: {nome} (uplink) está offline', { nome: d.inalcancavelNome })}</div>}
      </div>

      <div className="vr-insp-acoes">
        {!readOnly && <button onClick={() => onEditar(node)}><Pencil size={13} /> {t('Editar')}</button>}
        {d.monitorMode === 'snmpv3' && onMetricas && <button onClick={() => onMetricas(node)}><Activity size={13} /> {t('Métricas')}</button>}
      </div>

      {portas.length > 0 && (
        <div className="vr-insp-secao">
          <div className="vr-insp-titulo">{t('Portas')} <small>{porPorta.size}/{portas.length} {t('em uso')}</small></div>
          <div className="vr-insp-portas">
            {portas.map(p => {
              const uso = porPorta.get(p.id)
              const link = links.get(ordemDe(p.id))
              return (
                <button key={p.id} className={`vr-insp-porta ${uso ? 'em-uso' : ''}`} disabled={!uso}
                  onClick={() => uso && onSelecionarCabo(uso.cabo.id)} title={link ? resumoPorta(link) : ''}>
                  <i className={link ? (link[1] ? 'vr-link on' : 'vr-link') : (uso && d.status === 'online' ? 'vr-link on' : 'vr-link')} />
                  <span className="vr-insp-porta-nome">{p.nome}</span>
                  <span className="vr-insp-porta-destino">{uso ? rotuloPonta(uso.outro.node, uso.outro.handle, modelos) : (link?.[5] || '—')}</span>
                  {link?.[1] && link[6] ? <small>{formatarVelocidade(link[6])}</small> : null}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {semPorta.length > 0 && (
        <div className="vr-insp-secao">
          <div className="vr-insp-titulo">{t('Ligações sem porta definida')}</div>
          {semPorta.map(c => {
            const outro = c.a.node.id === node.id ? c.b : c.a
            return <button key={c.id} className="vr-insp-porta em-uso" onClick={() => onSelecionarCabo(c.id)}>
              <Cable size={12} /> <span className="vr-insp-porta-destino">{rotuloPonta(outro.node, outro.handle, modelos)}</span>
            </button>
          })}
        </div>
      )}
    </div>
  )
}

export function InspetorCabo({ cabo, modelos, modoCor, readOnly, onEditar, onSelecionarNo }) {
  const cor = corDoCabo(cabo, modoCor)
  return (
    <div className="vr-insp">
      <div className="vr-insp-cabecalho">
        <span className="vr-amostra-cabo" style={{ background: cor }} />
        <div style={{ minWidth: 0 }}>
          <div className="vr-insp-nome">{cabo.label || t('Cabo')}</div>
          <div className="vr-insp-sub">{cabo.fibra ? t('Fibra (SFP)') : cabo.porPorta ? t('Cobre (RJ45)') : t('Ligação lógica')}</div>
        </div>
        <span className={`vr-etiqueta vr-etiqueta-${cabo.estado === 'passivo' ? 'visual' : cabo.estado}`}>{t(cabo.estado === 'online' ? 'Ativo' : ROTULO_STATUS[cabo.estado === 'passivo' ? 'visual' : cabo.estado])}</span>
      </div>
      <div className="vr-insp-bloco">
        {[cabo.a, cabo.b].map((ponta, i) => (
          <button key={i} className="vr-insp-ponta" onClick={() => onSelecionarNo(ponta.node.id)}>
            <PontoStatus data={ponta.node.data} />
            <span>{rotuloPonta(ponta.node, ponta.handle, modelos)}</span>
          </button>
        ))}
      </div>
      {!readOnly && <div className="vr-insp-acoes"><button onClick={() => onEditar(cabo.id)}><Pencil size={13} /> {t('Editar cabo')}</button></div>}
    </div>
  )
}
