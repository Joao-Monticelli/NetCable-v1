// Model editor section: front and rear photos, and the box on the front photo where the
// ports are (the cables of the rack view plug into the ports laid out in that box).
import { useRef, useState } from 'react'
import { ImagePlus, Trash2, Loader2, Crop } from 'lucide-react'
import toast from 'react-hot-toast'
import { U_PX, larguraPx } from './rackUtils'
import { prepararFoto, AREA_PADRAO, urlDaFoto } from './fotoModelo'
import { t, useI18n } from '../../i18n'

const LARGURA = 380 // same width as the front in the rack, so what is drawn here is what the rack shows

// Size of the photo slots: rack-mount fronts as wide as the rack; a tower keeps its own shape.
const tamanhoMiniatura = (altura, largura, k) => largura < 100
  ? { width: larguraPx(largura) * k, height: altura * U_PX * k }
  : { height: Math.max(24, altura * U_PX * 0.55) }

function Envio({ rotulo, imagem: valor, altura, largura = 100, onChange }) {
  const imagem = urlDaFoto(valor)
  const entrada = useRef(null)
  const [lendo, setLendo] = useState(false)
  const escolher = async (arquivo) => {
    if (!arquivo) return
    setLendo(true)
    try { onChange(await prepararFoto(arquivo)) } catch (e) { toast.error(e.message) } finally { setLendo(false) }
  }
  return (
    // Click the slot and paste (Ctrl+V) an image copied from another program, or drop a file on it.
    <div className="fm-envio" tabIndex={0} aria-label={rotulo}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); escolher(e.dataTransfer.files?.[0]) }}
      onPaste={(e) => {
        const arquivo = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith('image/'))
        if (arquivo) { e.preventDefault(); escolher(arquivo) }
      }}>
      <span className="fm-rotulo">{rotulo}</span>
      {imagem
        ? <div className="fm-miniatura" style={{ backgroundImage: `url("${imagem}")`, ...tamanhoMiniatura(altura, largura, 0.55) }} />
        : <div className="fm-miniatura fm-vazia" style={tamanhoMiniatura(altura, largura, 0.55)}>{t('Arraste ou cole (Ctrl+V) uma imagem')}</div>}
      <div className="fm-acoes">
        <button type="button" className="fm-botao" onClick={() => entrada.current?.click()} disabled={lendo}>
          {lendo ? <Loader2 size={13} className="spin" /> : <ImagePlus size={13} />} {imagem ? t('Trocar') : t('Escolher imagem')}
        </button>
        {imagem && <button type="button" className="fm-botao fm-remover" onClick={() => onChange(null)} title={t('Remover imagem')}><Trash2 size={13} /></button>}
      </div>
      <input ref={entrada} type="file" accept="image/png,image/jpeg,image/webp" hidden
        onChange={(e) => { escolher(e.target.files?.[0]); e.target.value = '' }} />
    </div>
  )
}

// Drag on the photo to draw the ports box.
function AreaPortas({ imagem, altura, largura = 100, area, onChange }) {
  const caixa = useRef(null)
  const [arrasto, setArrasto] = useState(null)
  const atual = arrasto || area || AREA_PADRAO
  const pct = (e) => {
    const r = caixa.current.getBoundingClientRect()
    return [Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)), Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100))]
  }
  const inicio = useRef(null)
  const descer = (e) => {
    e.preventDefault()
    caixa.current.setPointerCapture(e.pointerId)
    inicio.current = pct(e)
    setArrasto([...inicio.current, 0, 0])
  }
  const mover = (e) => {
    if (!inicio.current) return
    const [x0, y0] = inicio.current, [x1, y1] = pct(e)
    setArrasto([Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)])
  }
  const soltar = () => {
    if (!inicio.current) return
    inicio.current = null
    if (arrasto && arrasto[2] >= 2 && arrasto[3] >= 5) onChange(arrasto.map(n => Math.round(n * 10) / 10))
    setArrasto(null)
  }
  const [x, y, w, h] = atual
  return (
    <div className="fm-area">
      <span className="fm-rotulo"><Crop size={12} /> {t('Onde ficam as portas na foto')}</span>
      <div ref={caixa} className="fm-area-foto" style={{ ...(largura < 100 ? tamanhoMiniatura(altura, largura, 1.6) : { width: LARGURA, height: altura * U_PX * 2 }), backgroundImage: `url("${urlDaFoto(imagem)}")` }}
        onPointerDown={descer} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}
        role="img" aria-label={t('Área das portas')}>
        <div className="fm-area-caixa" style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }} />
      </div>
      <span className="fm-dica">
        {t('Arraste sobre a foto para marcar o bloco de portas. Os cabos da vista de rack se ligam nas portas desenhadas dentro dele.')}
        {area && <button type="button" className="fm-link" onClick={() => onChange(null)}>{t('Voltar ao padrão')}</button>}
      </span>
    </div>
  )
}

export default function FotosModelo({ form, setForm }) {
  useI18n()
  const altura = form.altura_u || 1
  const largura = form.largura_rack || 100
  const temPortas = (form.portas_rj45 || 0) + (form.portas_sfp || 0) > 0
  return (
    <div className="fm">
      <div className="fm-titulo">{t('Fotos do equipamento')} <small>{t('opcional · PNG, JPEG ou WebP')}</small></div>
      <div className="fm-envios">
        <Envio rotulo={t('Frente')} imagem={form.imagem_frente} altura={altura} largura={largura}
          onChange={(imagem) => setForm(f => ({ ...f, imagem_frente: imagem, area_portas: imagem ? f.area_portas : null }))} />
        <Envio rotulo={t('Traseira')} imagem={form.imagem_traseira} altura={altura} largura={largura}
          onChange={(imagem) => setForm(f => ({ ...f, imagem_traseira: imagem }))} />
      </div>
      {form.imagem_frente && temPortas && (
        <AreaPortas imagem={form.imagem_frente} altura={altura} largura={largura} area={form.area_portas}
          onChange={(area) => setForm(f => ({ ...f, area_portas: area }))} />
      )}
    </div>
  )
}
