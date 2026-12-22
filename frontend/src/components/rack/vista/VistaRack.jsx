// Rack view: one rack at a time, front and rear side by side, the cables drawn between the
// real ports, the devices connected from outside the rack beside it, an inventory, an
// inspector and the event log. It is a view of the same map: editing opens the usual windows.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Server, Cable, Boxes, ArrowRightLeft, Plug, Waves, Rows3, Palette, Image } from 'lucide-react'
import { FrenteEstatica, EspacoBandeja } from '../RackNodes'
import { fotoDoModelo, useFotosLigadas, definirFotosLigadas } from '../fotoModelo'
import { U_PX, TRILHO, RACK_LARGURA, alturaRackPx, ocupados, TIPOS_PASSIVOS, xDe, larguraDe, xPx, larguraPx, ehBandeja, ehTorre, compartimento, ladoNoRack } from '../rackUtils'
import { classeStatus } from '../../../utils/mapa'
import {
  listarRacksOrdenados, equipamentosDoRack, listarCabos, usosDoEquipamento, corDoCabo, CORES_ESTADO, CORES_TIPO,
} from './modeloRack'
import { caminhoPendurado, caminhoOrganizado, caminhoPenduradoExterno, caminhoEnergia } from './caminhosCabo'
import { InspetorEquipamento, InspetorCabo, InspetorVazio, PontoStatus } from './Inspetor'
import LogEventos from './LogEventos'
import { t, useI18n } from '../../../i18n'
import './vistaRack.css'

const ESPACO = 70          // gap between front, rear and the "beside the rack" column
const LARGURA_LADO = 230   // "beside the rack" column
const TITULO = 26          // FRONT / REAR caption above each rack
const CHAVE_PREFS = 'netcable_vista_rack'

function lerPrefs() {
  const padrao = { cabos: 'pendurado', cor: 'status', lados: 'ambos' }
  try { return { ...padrao, ...JSON.parse(localStorage.getItem(CHAVE_PREFS) || '{}') } }
  catch { return padrao }
}

// Power supplies drawn at the back of each device.
function fontesDe(tipo, alturaU) {
  if (TIPOS_PASSIVOS.includes(tipo)) return 0
  if (tipo === 'Nobreak') return 1
  return ['Servidor', 'Storage/NAS'].includes(tipo) && alturaU >= 2 ? 2 : 1
}

function Traseira({ node, modelo, selecionado, fotos }) {
  const d = node.data
  const LARGURA_EQUIP = larguraPx(larguraDe(node))
  if (ehBandeja(node)) {
    return (
      <div className={`rack-equip rack-bandeja vr-traseira ${selecionado ? 'rack-equip-selecionado' : ''}`} style={{ width: LARGURA_EQUIP, height: d.alturaU * U_PX }} data-dev={node.id}>
        <span className="rack-orelha"><i /><i /></span>
        <div className="bandeja-placa"><span className="bandeja-nome">{d.label} · {t('traseira')}</span></div>
        <span className="rack-orelha"><i /><i /></span>
      </div>
    )
  }
  const torre = ehTorre(modelo) || larguraDe(node) < 100
  const classe = classeStatus(d)
  const fontes = fontesDe(d.tipo, d.alturaU)
  const foto = fotoDoModelo(modelo, 'traseira', fotos)
  if (foto) {
    // Rear photo: the power inlets (where the cords plug in) stay at the right edge.
    return (
      <div className={`rack-equip vr-traseira eq-${classe === 'visual' ? 'passivo' : classe} ${selecionado ? 'rack-equip-selecionado' : ''}`}
        style={{ width: LARGURA_EQUIP, height: d.alturaU * U_PX }} data-dev={node.id}>
        <div className="rack-foto" style={{ backgroundImage: `url("${foto.imagem}")` }}>
          <div className="vr-foto-pontos">
            {d.tipo === 'Nobreak' && Array.from({ length: 8 }, (_, i) => <span key={i} className="vr-foto-ponto" data-saida={i} />)}
            {Array.from({ length: fontes }, (_, i) => <span key={i} className="vr-foto-ponto" data-fonte={i} />)}
          </div>
          <div className="rack-foto-etiqueta">
            <span className={`led-status eq-${classe === 'visual' ? 'passivo' : classe}`} />
            <span className="rack-foto-nome">{d.label} · {t('traseira')}</span>
          </div>
        </div>
      </div>
    )
  }
  const ventoinhas = ['Servidor', 'Storage/NAS', 'Switch Gerenciável', 'Firewall', 'Roteador'].includes(d.tipo) ? Math.min(torre ? 2 : 4, 1 + d.alturaU) : 0
  return (
    <div className={`rack-equip vr-traseira eq-${classe === 'visual' ? 'passivo' : classe} ${torre ? 'rack-torre vr-traseira-torre' : ''} ${selecionado ? 'rack-equip-selecionado' : ''}`}
      style={{ width: LARGURA_EQUIP, height: d.alturaU * U_PX }} data-dev={node.id}>
      {!torre && <span className="rack-orelha"><i /><i /></span>}
      <div className="vr-tras-corpo">
        <div className="vr-tras-id">
          <b>{d.label}</b>
          <small>{modelo?.nome || t(d.tipo)} · {t('traseira')}</small>
        </div>
        {d.tipo === 'Patch Panel' && <div className="vr-tras-keystone" />}
        {d.tipo === 'Organizador de Cabos' && <div className="face-escova" />}
        {d.tipo === 'Nobreak' && (
          <div className="vr-tras-saidas">
            {Array.from({ length: 8 }, (_, i) => <span key={i} className="vr-saida" data-saida={i} />)}
          </div>
        )}
        {ventoinhas > 0 && (
          <div className="vr-tras-ventoinhas">
            {Array.from({ length: ventoinhas }, (_, i) => <span key={i} className={`vr-ventoinha ${classe === 'online' ? 'gira' : ''}`} />)}
          </div>
        )}
        {Array.from({ length: fontes }, (_, i) => (
          <span key={i} className={`vr-fonte ${classe === 'online' ? 'on' : ''}`}><i className="vr-tomada" data-fonte={i} /></span>
        ))}
      </div>
      {!torre && <span className="rack-orelha"><i /><i /></span>}
    </div>
  )
}

function Gabinete({ rack, titulo, lado, children }) {
  const us = rack.data.us
  const numeros = Array.from({ length: us }, (_, i) => us - i)
  const trilho = (l) => (
    <div className={`rack-trilho rack-trilho-${l}`}>
      {numeros.map(u => (
        <div key={u} className="rack-trilho-u" style={{ height: U_PX }}>
          <span className="rack-furo" /><span className="rack-numero">{u}</span><span className="rack-furo" />
        </div>
      ))}
    </div>
  )
  return (
    <div className="vr-rack" style={{ width: RACK_LARGURA }} data-lado={lado}>
      <div className="vr-rack-titulo" style={{ height: TITULO }}>{titulo}</div>
      <div className="rack-gabinete vr-gabinete" style={{ height: alturaRackPx(us) }}>
        <div className="rack-topo"><Server size={14} color="#94a3b8" /><span className="rack-nome">{rack.data.label}</span><span className="rack-badge">{us}U</span></div>
        <div className="rack-corpo" style={{ height: us * U_PX, position: 'relative' }}>
          {trilho('esq')}
          <div className="rack-vao">{numeros.map(u => <div key={u} className="rack-vao-u" style={{ height: U_PX }} />)}</div>
          {trilho('dir')}
          {children}
        </div>
        <div className="rack-base"><span /><span /></div>
      </div>
    </div>
  )
}

const posicaoTopo = (n, us) => (us - (n.data.rackU + n.data.alturaU - 1)) * U_PX
// Across the rack: seen from the back, what is on the left at the front is on the right.
const posicaoEsquerda = (n, traseira = false) => TRILHO + xPx(traseira ? 100 - xDe(n) - larguraDe(n) : xDe(n))

export default function VistaRack({ nodes, edges, modelos, readOnly, projectId, monitor, onEditarNo, onEditarCabo, onMetricas, rackInicial, foco }) {
  useI18n()
  const racks = useMemo(() => listarRacksOrdenados(nodes), [nodes])
  const [rackId, setRackId] = useState(rackInicial || null)
  const rack = racks.find(r => r.id === rackId) || racks[0] || null
  const [prefs, setPrefs] = useState(lerPrefs)
  const mudarPref = (chave, valor) => setPrefs(p => {
    const novo = { ...p, [chave]: valor }
    try { localStorage.setItem(CHAVE_PREFS, JSON.stringify(novo)) } catch { /* private mode */ }
    return novo
  })
  const fotos = useFotosLigadas()
  const [selecao, setSelecao] = useState(null) // { tipo: 'no' | 'cabo', id }
  const [hoverId, setHoverId] = useState(null)
  const [abaInventario, setAbaInventario] = useState('equipamentos')

  const cabos = useMemo(() => listarCabos(nodes, edges), [nodes, edges])
  const montados = useMemo(() => rack ? equipamentosDoRack(nodes, rack.id) : [], [nodes, rack])
  const idsMontados = useMemo(() => new Set(montados.map(n => n.id)), [montados])
  // Cables touching this rack, split into internal ones and those leaving it.
  const cabosDoRack = useMemo(() => cabos.filter(c => idsMontados.has(c.a.node.id) || idsMontados.has(c.b.node.id)), [cabos, idsMontados])
  const externos = useMemo(() => {
    const vistos = new Map()
    for (const c of cabosDoRack) {
      for (const [dentro, fora] of [[c.a, c.b], [c.b, c.a]]) {
        if (idsMontados.has(dentro.node.id) && !idsMontados.has(fora.node.id) && !vistos.has(fora.node.id)) vistos.set(fora.node.id, fora.node)
      }
    }
    return [...vistos.values()]
  }, [cabosDoRack, idsMontados])
  const nomeDoRack = useMemo(() => new Map(racks.map(r => [r.id, r.data.label])), [racks])

  // Left to right: devices connected from outside (only when the front is shown, since the
  // ports are at the front), the front, the rear. Their cables never cross the rear.
  const comFrente = prefs.lados !== 'traseira'
  const comTraseira = prefs.lados !== 'frente'
  const comLado = comFrente && externos.length > 0
  const xFrente = comLado ? LARGURA_LADO + ESPACO : 0
  const xTraseira = comFrente ? xFrente + RACK_LARGURA + ESPACO : 0
  const alturaCena = rack ? Math.max(TITULO + alturaRackPx(rack.data.us) + 60, TITULO + 40 + externos.length * 64) : 0
  const larguraCena = (comTraseira ? xTraseira : xFrente) + RACK_LARGURA + 20

  // ---- fit the scene to the stage ---------------------------------------------------
  const palco = useRef(null)
  const cena = useRef(null)
  const [escala, setEscala] = useState(1)
  useLayoutEffect(() => {
    const el = palco.current
    if (!el || !rack) return
    const ajustar = () => {
      const s = Math.min((el.clientWidth - 40) / larguraCena, (el.clientHeight - 30) / alturaCena)
      setEscala(Math.max(0.45, Math.min(1.7, s)))
    }
    ajustar()
    const ro = new ResizeObserver(ajustar)
    ro.observe(el)
    return () => ro.disconnect()
  }, [larguraCena, alturaCena, rack])

  // ---- measured positions of ports, power supplies and the cards beside the rack --------
  const [pontos, setPontos] = useState({ portas: new Map(), fontes: [], saidas: [], externos: new Map(), devs: new Map() })
  const estrutura = JSON.stringify([rack?.id, prefs.lados, fotos, montados.map(n => { const m = modelos.get(n.data.modeloId); return [n.id, n.data.rackU, n.data.alturaU, xDe(n), larguraDe(n), n.data.modeloId, n.data.tipo, m?.imagem_frente, m?.area_portas?.join()] }), externos.map(n => n.id), escala])
  const medir = useCallback(() => {
    const raiz = cena.current
    if (!raiz) return
    const base = raiz.getBoundingClientRect()
    const centro = (el) => {
      const r = el.getBoundingClientRect()
      return { x: (r.left + r.width / 2 - base.left) / escala, y: (r.top + r.height / 2 - base.top) / escala }
    }
    const portas = new Map(), devs = new Map(), externosPos = new Map()
    raiz.querySelectorAll('[data-lado="frente"] [data-dev]').forEach(dev => {
      const id = dev.dataset.dev
      const r = dev.getBoundingClientRect()
      devs.set(id, { x: (r.left - base.left) / escala, y: (r.top - base.top) / escala, w: r.width / escala, h: r.height / escala })
      dev.querySelectorAll('[data-porta]').forEach(p => portas.set(`${id}|${p.dataset.porta}`, centro(p)))
    })
    const fontes = [], saidas = []
    raiz.querySelectorAll('[data-lado="traseira"] [data-dev]').forEach(dev => {
      dev.querySelectorAll('[data-fonte]').forEach(f => fontes.push({ dev: dev.dataset.dev, ...centro(f) }))
      dev.querySelectorAll('[data-saida]').forEach(s => saidas.push({ dev: dev.dataset.dev, ...centro(s) }))
    })
    raiz.querySelectorAll('[data-externo]').forEach(el => externosPos.set(el.dataset.externo, centro(el)))
    setPontos({ portas, fontes, saidas, externos: externosPos, devs })
  }, [escala])
  // Measure after the fronts are drawn (and again once fonts are ready).
  useLayoutEffect(() => { medir() }, [estrutura, medir])
  useEffect(() => { document.fonts?.ready?.then(medir) }, [medir])

  // ---- where each cable end is drawn -------------------------------------------------
  const pontoDaPonta = (ponta) => {
    const id = ponta.node.id
    if (idsMontados.has(id)) {
      if (!comFrente) return null
      const p = pontos.portas.get(`${id}|${ponta.handle}`)
      if (p) return p
      const d = pontos.devs.get(id)
      if (!d) return null
      return ponta.handle === 'left' ? { x: d.x + 4, y: d.y + d.h / 2 } : { x: d.x + d.w - 4, y: d.y + d.h / 2 }
    }
    return pontos.externos.get(id) || null
  }

  const canalEsq = xFrente - 14, canalDir = xFrente + RACK_LARGURA + 14
  const desenhados = cabosDoRack.map((c, i) => {
    const p = pontoDaPonta(c.a), q = pontoDaPonta(c.b)
    if (!p || !q) return null
    const externo = !idsMontados.has(c.a.node.id) || !idsMontados.has(c.b.node.id)
    const [de, para] = externo && !idsMontados.has(c.a.node.id) ? [q, p] : [p, q]
    let d
    if (prefs.cabos === 'organizado') d = caminhoOrganizado(de, para, { canalEsq, canalDir, faixa: i, externo })
    else d = externo ? caminhoPenduradoExterno(de, para) : caminhoPendurado(de, para)
    return { cabo: c, d, de, para }
  }).filter(Boolean)

  // Power cords at the back: each supply to the next free UPS outlet, or down to the floor.
  const cordoes = useMemo(() => {
    if (!comTraseira || !rack) return []
    const saidas = [...pontos.saidas]
    const chao = { x: xTraseira + RACK_LARGURA - 40, y: TITULO + alturaRackPx(rack.data.us) + 30 }
    return pontos.fontes.map((f, i) => {
      const saida = saidas.find(s => s.dev !== f.dev)
      if (saida) saidas.splice(saidas.indexOf(saida), 1)
      const destino = saida || { x: chao.x - (i % 5) * 7, y: chao.y }
      return { id: `${f.dev}-${i}`, d: caminhoEnergia(f, destino) }
    })
  }, [pontos, comTraseira, rack, xTraseira])

  // ---- selection and highlight -------------------------------------------------------
  const noSelecionado = selecao?.tipo === 'no' ? nodes.find(n => n.id === selecao.id) : null
  const caboSelecionado = selecao?.tipo === 'cabo' ? cabos.find(c => c.id === selecao.id) : null
  const destacado = hoverId || (noSelecionado?.id) || null
  const caboLigado = (c) => caboSelecionado ? c.id === caboSelecionado.id : (!destacado || c.a.node.id === destacado || c.b.node.id === destacado)
  const selecionarNo = (id) => {
    const n = nodes.find(x => x.id === id)
    if (!n) return
    if (n.parentNode && n.parentNode !== rack?.id) setRackId(n.parentNode)
    setSelecao({ tipo: 'no', id })
  }
  // Search in the header: open the device's rack and select it.
  const abertoEm = useRef(Date.now())
  useEffect(() => {
    if (foco?.id && foco.n >= abertoEm.current) selecionarNo(foco.id)
  }, [foco]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!rack) {
    return (
      <div className="vr vr-sem-rack">
        <Server size={40} />
        <b>{t('Este mapa ainda não tem racks.')}</b>
        <span>{t('Adicione um equipamento do tipo Rack no mapa e monte os equipamentos nele para vê-los aqui.')}</span>
      </div>
    )
  }

  const livres = rack.data.us - ocupados(nodes, rack.id).size
  // Open space above each tray (where a tower can still stand).
  const espacos = montados.filter(ehBandeja).map(b => ({ id: b.id, ...compartimento(nodes, rack, b, modelos) }))
  const temFotos = montados.some(n => { const m = modelos.get(n.data.modeloId); return m && (m.imagem_frente || m.imagem_traseira) })

  return (
    <div className="vr">
      <div className="vr-barra">
        <div className="vr-abas" role="tablist">
          {racks.map(r => {
            const alerta = nodes.some(n => n.parentNode === r.id && classeStatus(n.data) === 'offline')
            return (
              <button key={r.id} role="tab" aria-selected={r.id === rack.id} className={`vr-aba ${r.id === rack.id ? 'ativa' : ''}`}
                onClick={() => { setRackId(r.id); setSelecao(null) }}>
                <Server size={13} /> {r.data.label} {alerta && <span className="vr-ponto vr-ponto-offline" />}
              </button>
            )
          })}
        </div>
        <span className="vr-resumo">{t('{us}U · {n} equipamento(s) · {l}U livres', { us: rack.data.us, n: montados.length, l: livres })}</span>
        <div className="vr-grupo" role="group" aria-label={t('Lados')}>
          {[['frente', 'Frente'], ['ambos', 'Ambos'], ['traseira', 'Traseira']].map(([v, r]) => (
            <button key={v} className={prefs.lados === v ? 'ativo' : ''} onClick={() => mudarPref('lados', v)}>{t(r)}</button>
          ))}
        </div>
        <div className="vr-grupo" role="group" aria-label={t('Cabos')}>
          <button className={prefs.cabos === 'pendurado' ? 'ativo' : ''} onClick={() => mudarPref('cabos', 'pendurado')} title={t('Cabos pendurados')}><Waves size={13} /> {t('Pendurados')}</button>
          <button className={prefs.cabos === 'organizado' ? 'ativo' : ''} onClick={() => mudarPref('cabos', 'organizado')} title={t('Cabos pelos organizadores laterais')}><Rows3 size={13} /> {t('Organizados')}</button>
        </div>
        <div className="vr-grupo" role="group" aria-label={t('Cor dos cabos')}>
          <button className={prefs.cor === 'status' ? 'ativo' : ''} onClick={() => mudarPref('cor', 'status')} title={t('Cor pelo estado do link')}><Palette size={13} /> {t('Estado')}</button>
          <button className={prefs.cor === 'tipo' ? 'ativo' : ''} onClick={() => mudarPref('cor', 'tipo')} title={t('Cor pelo tipo de cabo (fibra, cobre)')}>{t('Tipo')}</button>
        </div>
        {temFotos && (
          <div className="vr-grupo" role="group" aria-label={t('Fotos')}>
            <button className={fotos ? 'ativo' : ''} aria-pressed={fotos} onClick={() => definirFotosLigadas(!fotos)}
              title={t('Mostrar as fotos dos modelos no lugar do desenho')}><Image size={13} /> {t('Fotos')}</button>
          </div>
        )}
      </div>

      <div className="vr-corpo">
        <div className="vr-palco" ref={palco} onClick={(e) => { if (e.target === e.currentTarget) setSelecao(null) }}>
          <div style={{ width: larguraCena * escala, height: alturaCena * escala, margin: 'auto' }}>
            <div className="vr-cena" ref={cena} style={{ width: larguraCena, height: alturaCena, transform: `scale(${escala})` }}>
              {comFrente && (
                <div style={{ position: 'absolute', left: xFrente, top: 0 }}>
                  <Gabinete rack={rack} titulo={t('FRENTE')} lado="frente">
                    {espacos.map(c => (
                      <div key={c.id} className="vr-espaco" style={{ top: (rack.data.us - c.base + 1) * U_PX, left: TRILHO + xPx(c.x), width: larguraPx(c.w) }}>
                        <EspacoBandeja altura={c.altura} livre={c.livre} largura={c.w} />
                      </div>
                    ))}
                    {montados.map(n => (
                      <div key={n.id} className="vr-montado" data-dev={n.id}
                        style={{ top: posicaoTopo(n, rack.data.us), left: posicaoEsquerda(n) }}
                        onMouseEnter={() => setHoverId(n.id)} onMouseLeave={() => setHoverId(null)}
                        onClick={(e) => { e.stopPropagation(); setSelecao({ tipo: 'no', id: n.id }) }}>
                        <FrenteEstatica data={n.data} modelo={modelos.get(n.data.modeloId)} usos={usosDoEquipamento(n.id, cabos, modelos)}
                          largura={larguraPx(larguraDe(n))} selecionado={noSelecionado?.id === n.id} fotos={fotos}
                          className={destacado && destacado !== n.id && !cabosDoRack.some(c => caboLigado(c) && (c.a.node.id === n.id || c.b.node.id === n.id)) ? 'vr-apagado' : ''} />
                      </div>
                    ))}
                  </Gabinete>
                </div>
              )}
              {comTraseira && (
                <div style={{ position: 'absolute', left: xTraseira, top: 0 }}>
                  <Gabinete rack={rack} titulo={t('TRASEIRA')} lado="traseira">
                    {montados.map(n => (
                      <div key={n.id} className="vr-montado" style={{ top: posicaoTopo(n, rack.data.us), left: posicaoEsquerda(n, true) }}
                        onMouseEnter={() => setHoverId(n.id)} onMouseLeave={() => setHoverId(null)}
                        onClick={(e) => { e.stopPropagation(); setSelecao({ tipo: 'no', id: n.id }) }}>
                        <Traseira node={n} modelo={modelos.get(n.data.modeloId)} selecionado={noSelecionado?.id === n.id} fotos={fotos} />
                      </div>
                    ))}
                  </Gabinete>
                </div>
              )}

              {comLado && (
                <div className="vr-lado" style={{ left: 0, top: TITULO, width: LARGURA_LADO }}>
                  <div className="vr-lado-titulo">{t('LIGADOS DE FORA DO RACK')}</div>
                  {externos.map(n => (
                    <div key={n.id} className={`vr-externo ${noSelecionado?.id === n.id ? 'selecionado' : ''}`}
                      onMouseEnter={() => setHoverId(n.id)} onMouseLeave={() => setHoverId(null)}
                      onClick={(e) => { e.stopPropagation(); setSelecao({ tipo: 'no', id: n.id }) }}>
                      <span className="vr-externo-conector" data-externo={n.id} />
                      <PontoStatus data={n.data} />
                      <div style={{ minWidth: 0 }}>
                        <div className="vr-externo-nome">{n.data.label}</div>
                        <div className="vr-externo-sub">{n.parentNode ? `${nomeDoRack.get(n.parentNode)} · U${n.data.rackU}` : (n.data.ip && n.data.ip !== 'Sem IP' ? n.data.ip : t(n.data.tipo))}</div>
                      </div>
                      {n.parentNode && <ArrowRightLeft size={12} className="vr-externo-ir" title={t('Abrir o rack')} />}
                    </div>
                  ))}
                </div>
              )}

              <svg className="vr-cabos" width={larguraCena} height={alturaCena}>
                {cordoes.map(c => <path key={c.id} d={c.d} className="vr-cordao" />)}
                {desenhados.map(({ cabo, d, de, para }) => {
                  const cor = corDoCabo(cabo, prefs.cor)
                  const ligado = caboLigado(cabo)
                  const selecionado = caboSelecionado?.id === cabo.id
                  return (
                    <g key={cabo.id} className={`vr-cabo ${ligado ? '' : 'apagado'} ${selecionado ? 'selecionado' : ''} ${cabo.estado === 'offline' ? 'caido' : ''}`}
                      onClick={(e) => { e.stopPropagation(); setSelecao({ tipo: 'cabo', id: cabo.id }) }}>
                      <path d={d} className="vr-cabo-sombra" />
                      <path d={d} className="vr-cabo-linha" stroke={cor} strokeWidth={cabo.fibra ? 2.4 : 2.8} />
                      <path d={d} className="vr-cabo-alvo" />
                      <rect x={de.x - 2.5} y={de.y - 3} width={5} height={6} rx={1} fill={cor} className="vr-plugue" />
                      <rect x={para.x - 2.5} y={para.y - 3} width={5} height={6} rx={1} fill={cor} className="vr-plugue" />
                      <title>{`${cabo.label ? cabo.label + '\n' : ''}${cabo.a.node.data.label} ↔ ${cabo.b.node.data.label}`}</title>
                    </g>
                  )
                })}
              </svg>
            </div>
          </div>
          <div className="vr-legenda">
            {prefs.cor === 'status'
              ? [['online', 'Ativo'], ['inalcancavel', 'Inalcançável'], ['offline', 'Caído'], ['passivo', 'Passivo']].map(([k, r]) => <span key={k}><i style={{ background: CORES_ESTADO[k] }} />{t(r)}</span>)
              : [['fibra', 'Fibra'], ['cobre', 'Cobre'], ['lateral', 'Sem porta']].map(([k, r]) => <span key={k}><i style={{ background: CORES_TIPO[k] }} />{t(r)}</span>)}
          </div>
        </div>

        <aside className="vr-lateral">
          <section className="vr-painel">
            <div className="vr-painel-titulo"><Boxes size={13} /> {t('INVENTÁRIO')}</div>
            <div className="vr-subabas">
              {[['equipamentos', 'Equipamentos', montados.length], ['cabos', 'Cabos', cabosDoRack.length], ['fora', 'Fora do rack', externos.length]].map(([v, r, n]) => (
                <button key={v} className={abaInventario === v ? 'ativa' : ''} onClick={() => setAbaInventario(v)}>{t(r)} <small>{n}</small></button>
              ))}
            </div>
            <div className="vr-inventario">
              {abaInventario === 'equipamentos' && montados.map(n => (
                <button key={n.id} className={`vr-item ${noSelecionado?.id === n.id ? 'ativo' : ''}`} onClick={() => setSelecao({ tipo: 'no', id: n.id })}
                  onMouseEnter={() => setHoverId(n.id)} onMouseLeave={() => setHoverId(null)}>
                  <PontoStatus data={n.data} /> <span className="vr-item-nome">{n.data.label}</span>
                  <small>U{n.data.rackU}{n.data.alturaU > 1 ? `-${n.data.rackU + n.data.alturaU - 1}` : ''}{larguraDe(n) < 100 ? ` · ${ladoNoRack(n.data)}` : ''}</small>
                </button>
              ))}
              {abaInventario === 'cabos' && cabosDoRack.map(c => (
                <button key={c.id} className={`vr-item ${caboSelecionado?.id === c.id ? 'ativo' : ''}`} onClick={() => setSelecao({ tipo: 'cabo', id: c.id })}>
                  <span className="vr-amostra-cabo" style={{ background: corDoCabo(c, prefs.cor) }} />
                  <span className="vr-item-nome">{c.a.node.data.label} ↔ {c.b.node.data.label}</span>
                  {c.fibra ? <small>SFP</small> : c.porPorta ? <small>RJ45</small> : <Plug size={11} />}
                </button>
              ))}
              {abaInventario === 'fora' && externos.map(n => (
                <button key={n.id} className={`vr-item ${noSelecionado?.id === n.id ? 'ativo' : ''}`} onClick={() => setSelecao({ tipo: 'no', id: n.id })}>
                  <PontoStatus data={n.data} /> <span className="vr-item-nome">{n.data.label}</span>
                  <small>{n.parentNode ? nomeDoRack.get(n.parentNode) : t(n.data.tipo)}</small>
                </button>
              ))}
              {((abaInventario === 'equipamentos' && !montados.length) || (abaInventario === 'cabos' && !cabosDoRack.length) || (abaInventario === 'fora' && !externos.length)) &&
                <div className="vr-inventario-vazio">{t('Nada aqui ainda.')}</div>}
            </div>
          </section>

          <section className="vr-painel vr-painel-inspetor">
            <div className="vr-painel-titulo"><Cable size={13} /> {t('INSPETOR')}</div>
            {noSelecionado
              ? <InspetorEquipamento node={noSelecionado} cabos={cabos} modelos={modelos} rackNome={nomeDoRack.get(noSelecionado.parentNode)}
                  readOnly={readOnly} onEditar={onEditarNo} onMetricas={onMetricas} onSelecionarCabo={(id) => setSelecao({ tipo: 'cabo', id })} />
              : caboSelecionado
                ? <InspetorCabo cabo={caboSelecionado} modelos={modelos} modoCor={prefs.cor} readOnly={readOnly}
                    onEditar={onEditarCabo} onSelecionarNo={selecionarNo} />
                : <InspetorVazio />}
          </section>
        </aside>
      </div>

      <LogEventos projectId={projectId} nodes={nodes} monitor={monitor} onSelecionar={selecionarNo} />
    </div>
  )
}
