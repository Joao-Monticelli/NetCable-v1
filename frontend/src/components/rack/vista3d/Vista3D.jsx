// 3D room (optional, loaded on demand): the racks of the map with their devices and cables.
// Three.js is only downloaded when this view is opened.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Box, Eye, RotateCcw, Sun, SunDim, Palette, X, Image } from 'lucide-react'
import { Sala3D } from './sala3d'
import { fotoDoModelo, carregarImagem, useFotosLigadas, definirFotosLigadas } from '../fotoModelo'
import { listarCabos, assinaturaEstrutura, CORES_ESTADO, CORES_TIPO } from '../vista/modeloRack'
import { InspetorEquipamento, InspetorCabo } from '../vista/Inspetor'
import { t, useI18n } from '../../../i18n'
import '../vista/vistaRack.css'
import './vista3d.css'

const CHAVE_PREFS = 'netcable_vista_3d_prefs'
const lerPrefs = () => { try { return { sombras: true, cor: 'status', ...JSON.parse(localStorage.getItem(CHAVE_PREFS) || '{}') } } catch { return { sombras: true, cor: 'status' } } }

export default function Vista3D({ nodes, edges, modelos, readOnly, onEditarNo, onEditarCabo, onMetricas, foco }) {
  useI18n()
  const caixa = useRef(null)
  const sala = useRef(null)
  const [erro, setErro] = useState(null)
  const [selecao, setSelecao] = useState(null)
  const [dica, setDica] = useState(null)
  const [prefs, setPrefs] = useState(lerPrefs)
  const mudarPref = (k, v) => setPrefs(p => { const n = { ...p, [k]: v }; try { localStorage.setItem(CHAVE_PREFS, JSON.stringify(n)) } catch { /* private mode */ } return n })
  const temRacks = nodes.some(n => n.type === 'rack')

  const construido = useRef(null)
  // Create the renderer once (a new renderer starts empty: the room is built again).
  useEffect(() => {
    if (!caixa.current || !temRacks) return
    construido.current = null
    try {
      sala.current = new Sala3D(caixa.current, {
        onSelecionar: (alvo) => setSelecao(alvo),
        onPassar: (alvo, e) => {
          if (!alvo) { setDica(null); return }
          const r = caixa.current.getBoundingClientRect()
          setDica({ ...alvo, x: e.clientX - r.left, y: e.clientY - r.top })
        },
      })
    } catch (e) {
      console.error(e)
      setErro(t('Não foi possível iniciar o 3D neste navegador (WebGL indisponível ou desativado).'))
    }
    return () => { sala.current?.destruir(); sala.current = null }
  }, [temRacks])

  // Model photos used by the mounted devices: load them first, the room is rebuilt once they are in.
  const fotos = useFotosLigadas()
  const urlsFotos = useMemo(() => {
    if (!fotos) return []
    const urls = new Set()
    for (const n of nodes) {
      if (!n.parentNode) continue
      const m = modelos.get(n.data.modeloId)
      for (const lado of ['frente', 'traseira']) { const f = fotoDoModelo(m, lado); if (f) urls.add(f.imagem) }
    }
    return [...urls].sort()
  }, [nodes, modelos, fotos])
  const chaveFotos = urlsFotos.join('|')
  const [fotosProntas, setFotosProntas] = useState('')
  useEffect(() => {
    let ativo = true
    Promise.all(urlsFotos.map(carregarImagem)).then(() => { if (ativo) setFotosProntas(chaveFotos) })
    return () => { ativo = false }
  }, [chaveFotos]) // eslint-disable-line react-hooks/exhaustive-deps

  // Rebuild only when the layout changes; status changes just recolour.
  const estrutura = useMemo(() => assinaturaEstrutura(nodes, edges), [nodes, edges])
  const assinaturaModelos = useMemo(() => [...modelos.values()].map(m => `${m.id}:${m.imagem_frente}:${m.imagem_traseira}:${m.area_portas}`).join(','), [modelos])
  useEffect(() => {
    const s = sala.current
    if (!s) return
    const chave = `${estrutura}|${prefs.cor}|${assinaturaModelos}|${fotos}|${fotosProntas}`
    if (construido.current !== chave) {
      const primeiraVez = construido.current === null
      s.construir(nodes, edges, modelos, prefs.cor, fotos)
      construido.current = chave
      if (primeiraVez) s.enquadrar('perspectiva', false)
      s.selecionar(selecao)
    } else {
      s.atualizarStatus(nodes, edges, prefs.cor)
    }
  }, [nodes, edges, modelos, estrutura, prefs.cor, assinaturaModelos, fotos, fotosProntas]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { sala.current?.selecionar(selecao) }, [selecao])
  // Search in the header: select the device and fly the camera to it.
  const abertoEm = useRef(Date.now())
  useEffect(() => {
    if (!foco?.id || foco.n < abertoEm.current) return // a search made before this view was opened
    setSelecao({ tipo: 'no', id: foco.id })
    sala.current?.focar(foco.id)
  }, [foco])
  useEffect(() => { sala.current?.definirSombras(prefs.sombras) }, [prefs.sombras])

  const cabos = useMemo(() => listarCabos(nodes, edges), [nodes, edges])
  const noSelecionado = selecao?.tipo === 'no' ? nodes.find(n => n.id === selecao.id) : null
  const caboSelecionado = selecao?.tipo === 'cabo' ? cabos.find(c => c.id === selecao.id) : null
  const nomeDoRack = new Map(nodes.filter(n => n.type === 'rack').map(r => [r.id, r.data.label]))
  const selecionarNo = (id) => { setSelecao({ tipo: 'no', id }); sala.current?.focar(id) }

  const rotuloDica = () => {
    if (!dica) return null
    if (dica.tipo === 'no') {
      const n = nodes.find(x => x.id === dica.id)
      return n ? `${n.data.label}${n.data.ip && n.data.ip !== 'Sem IP' ? ` · ${n.data.ip}` : ''}` : null
    }
    const c = cabos.find(x => x.id === dica.id)
    return c ? `${c.a.node.data.label} ↔ ${c.b.node.data.label}` : null
  }

  if (!temRacks) {
    return (
      <div className="vr vr-sem-rack">
        <Box size={40} />
        <b>{t('Este mapa ainda não tem racks.')}</b>
        <span>{t('Adicione um equipamento do tipo Rack no mapa e monte os equipamentos nele para vê-los aqui.')}</span>
      </div>
    )
  }

  return (
    <div className="v3d">
      <div className="v3d-tela" ref={caixa} />
      {erro && <div className="v3d-erro">{erro}</div>}

      <div className="v3d-barra">
        <div className="vr-grupo">
          <button onClick={() => sala.current?.enquadrar('perspectiva')} title={t('Vista em perspectiva')}><RotateCcw size={13} /> {t('Centralizar')}</button>
          <button onClick={() => sala.current?.enquadrar('frente')}><Eye size={13} /> {t('Frente')}</button>
          <button onClick={() => sala.current?.enquadrar('traseira')}>{t('Traseira')}</button>
          <button onClick={() => sala.current?.enquadrar('cima')}>{t('De cima')}</button>
        </div>
        <div className="vr-grupo">
          <button className={prefs.cor === 'status' ? 'ativo' : ''} onClick={() => mudarPref('cor', 'status')}><Palette size={13} /> {t('Estado')}</button>
          <button className={prefs.cor === 'tipo' ? 'ativo' : ''} onClick={() => mudarPref('cor', 'tipo')}>{t('Tipo')}</button>
        </div>
        <div className="vr-grupo">
          <button className={prefs.sombras ? 'ativo' : ''} onClick={() => mudarPref('sombras', !prefs.sombras)} title={t('Sombras (desligue em computadores mais fracos)')}>
            {prefs.sombras ? <Sun size={13} /> : <SunDim size={13} />} {t('Sombras')}
          </button>
          {[...modelos.values()].some(m => m.imagem_frente || m.imagem_traseira) && (
            <button className={fotos ? 'ativo' : ''} aria-pressed={fotos} onClick={() => definirFotosLigadas(!fotos)}
              title={t('Mostrar as fotos dos modelos no lugar do desenho')}><Image size={13} /> {t('Fotos')}</button>
          )}
        </div>
      </div>

      <div className="v3d-legenda">
        {prefs.cor === 'status'
          ? [['online', 'Ativo'], ['inalcancavel', 'Inalcançável'], ['offline', 'Caído'], ['passivo', 'Passivo']].map(([k, r]) => <span key={k}><i style={{ background: CORES_ESTADO[k] }} />{t(r)}</span>)
          : [['fibra', 'Fibra'], ['cobre', 'Cobre'], ['lateral', 'Sem porta']].map(([k, r]) => <span key={k}><i style={{ background: CORES_TIPO[k] }} />{t(r)}</span>)}
        <span className="v3d-ajuda">{t('Arraste para girar · roda do mouse para zoom · botão direito para mover')}</span>
      </div>

      {dica && rotuloDica() && <div className="v3d-dica" style={{ left: dica.x + 14, top: dica.y + 10 }}>{rotuloDica()}</div>}

      {(noSelecionado || caboSelecionado) && (
        <aside className="v3d-inspetor vr-painel">
          <div className="vr-painel-titulo" style={{ justifyContent: 'space-between' }}>
            <span>{t('INSPETOR')}</span>
            <button className="v3d-fechar" onClick={() => setSelecao(null)} aria-label={t('Fechar')}><X size={14} /></button>
          </div>
          {noSelecionado
            ? <InspetorEquipamento node={noSelecionado} cabos={cabos} modelos={modelos} rackNome={nomeDoRack.get(noSelecionado.parentNode)}
                readOnly={readOnly} onEditar={onEditarNo} onMetricas={onMetricas} onSelecionarCabo={(id) => setSelecao({ tipo: 'cabo', id })} />
            : <InspetorCabo cabo={caboSelecionado} modelos={modelos} modoCor={prefs.cor} readOnly={readOnly} onEditar={onEditarCabo} onSelecionarNo={selecionarNo} />}
        </aside>
      )}
    </div>
  )
}
