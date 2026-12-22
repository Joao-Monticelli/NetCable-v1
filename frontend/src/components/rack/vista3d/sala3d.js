// The 3D room: racks in a row, the mounted devices with their real fronts, the cables between
// ports and, on a cart beside the racks, the devices plugged in from outside.
// Units are metres; the racks face +z.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { desenharFrente, desenharRotulo } from './frente3d'
import { fotoDoModelo, imagemCarregada } from '../fotoModelo'
import { classeStatus } from '../../../utils/mapa'
import { listarRacksOrdenados, equipamentosDoRack, listarCabos, usosDoEquipamento, corDoCabo } from '../vista/modeloRack'
import { xDe, larguraDe, ehBandeja, ehTorre } from '../rackUtils'

const U = 0.04445
const LARGURA_19 = 0.4826
const LARGURA_RACK = 0.6
const PROFUNDIDADE_RACK = 0.8
const BASE = 0.07
const ESPACO_RACKS = 0.45
const Z_FRENTE = PROFUNDIDADE_RACK / 2 - 0.06   // front mounting rails
const Z_CARRINHO = 0.1                            // carts stand in line with the racks

const PROFUNDIDADE_TIPO = {
  'Patch Panel': 0.06, 'Organizador de Cabos': 0.08, 'Switch Gerenciável': 0.3, 'Switch Não Gerenciável': 0.25,
  'Roteador': 0.3, 'Firewall': 0.35, 'Servidor': 0.68, 'Storage/NAS': 0.6, 'Nobreak': 0.55, 'Bandeja': 0.6,
}
const PROFUNDIDADE_TORRE = 0.62 // a Dell T610 is about 63 cm deep
const COR_LED = { online: 0x22c55e, offline: 0xef4444, inalcancavel: 0xf59e0b, visual: 0x475569 }

export class Sala3D {
  constructor(container, { onSelecionar, onPassar }) {
    this.container = container
    this.onSelecionar = onSelecionar
    this.onPassar = onPassar
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    container.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0xdfe3e8)
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.05, 80)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.08
    this.controls.maxPolarAngle = Math.PI * 0.495
    this.controls.minDistance = 0.4
    this.controls.maxDistance = 18

    this.raycaster = new THREE.Raycaster()
    this.ponteiro = new THREE.Vector2()
    this.relogio = new THREE.Clock()
    this.dinamicos = new THREE.Group() // rebuilt when the map changes
    this.scene.add(this.dinamicos)
    this.criarSala()

    this.equipamentos = new Map() // id -> { mesh, led, canvas, textura, node, modelo }
    this.cabos = new Map()        // id -> { mesh, cabo }
    this.ventoinhas = []
    this.selecionado = null
    this.realce = null

    this.redimensionar = this.redimensionar.bind(this)
    this.ro = new ResizeObserver(this.redimensionar)
    this.ro.observe(container)
    this.redimensionar()

    const el = this.renderer.domElement
    this.aoMover = (e) => this.mover(e)
    this.aoPressionar = (e) => { this.inicioClique = [e.clientX, e.clientY] }
    this.aoSoltar = (e) => this.clicar(e)
    this.aoDuploClique = (e) => { const alvo = this.objetoNoPonteiro(e); if (alvo?.tipo === 'no') this.focar(alvo.id) }
    el.addEventListener('pointermove', this.aoMover)
    el.addEventListener('pointerdown', this.aoPressionar)
    el.addEventListener('pointerup', this.aoSoltar)
    el.addEventListener('dblclick', this.aoDuploClique)

    this.loop = this.loop.bind(this)
    this.quadro = requestAnimationFrame(this.loop)
  }

  criarSala() {
    const hemi = new THREE.HemisphereLight(0xffffff, 0xb8bcc4, 1.15)
    this.scene.add(hemi)
    const sol = new THREE.DirectionalLight(0xffffff, 1.6)
    sol.position.set(3, 6, 4)
    sol.castShadow = true
    sol.shadow.mapSize.set(2048, 2048)
    sol.shadow.camera.near = 0.5; sol.shadow.camera.far = 20
    Object.assign(sol.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 })
    sol.shadow.bias = -0.0004
    this.sol = sol
    this.scene.add(sol, sol.target)

    const chao = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0xd8d6d1, roughness: 0.92 }))
    chao.rotation.x = -Math.PI / 2
    chao.receiveShadow = true
    this.scene.add(chao)
    this.paredes = new THREE.Group()
    this.scene.add(this.paredes)
  }

  // Walls follow the size of the room (number of racks and carts).
  montarParedes(minX, maxX) {
    this.limpar(this.paredes)
    const mat = new THREE.MeshStandardMaterial({ color: 0xeceeef, roughness: 0.95 })
    const rodape = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, roughness: 0.8 })
    const largura = maxX - minX + 12
    const zFundo = -PROFUNDIDADE_RACK / 2 - 0.9
    const fundo = new THREE.Mesh(new THREE.PlaneGeometry(largura, 3.2), mat)
    fundo.position.set((minX + maxX) / 2, 1.6, zFundo)
    fundo.receiveShadow = true
    const esquerda = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.2), mat)
    esquerda.rotation.y = Math.PI / 2
    esquerda.position.set(minX - 1.2, 1.6, zFundo + 4)
    esquerda.receiveShadow = true
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(largura, 0.1, 0.02), rodape)
    r1.position.set((minX + maxX) / 2, 0.05, zFundo + 0.01)
    const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 8), rodape)
    r2.position.set(minX - 1.19, 0.05, zFundo + 4)
    this.paredes.add(fundo, esquerda, r1, r2)
  }

  redimensionar() {
    const w = this.container.clientWidth || 1, h = this.container.clientHeight || 1
    this.renderer.setSize(w, h)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  definirSombras(ativo) {
    this.renderer.shadowMap.enabled = ativo
    this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true })
  }

  // ---- building the room from the map ------------------------------------------------
  // fotos: use the models' photos (only those already loaded, see Vista3D).
  construir(nodes, edges, modelos, modoCor, fotos = true) {
    this.modelos = modelos
    this.fotos = fotos
    this.modoCor = modoCor
    this.limpar(this.dinamicos)
    this.equipamentos.clear(); this.cabos.clear(); this.ventoinhas = []
    this.selecionado = null; this.realce = null

    const racks = listarRacksOrdenados(nodes)
    const cabos = listarCabos(nodes, edges)
    this.listaCabos = cabos
    const materiais = this.materiais()
    let x = 0
    const posRack = new Map()
    this.alturasRacks = [] // [x, height]: inter-rack cables pass over the racks in between
    for (const rack of racks) {
      const altura = rack.data.us * U + BASE + 0.06
      this.alturasRacks.push([x, altura])
      const grupo = this.criarGabinete(rack, altura, materiais)
      grupo.position.x = x
      this.dinamicos.add(grupo)
      posRack.set(rack.id, x)
      for (const n of equipamentosDoRack(nodes, rack.id)) this.criarEquipamento(n, x, cabos, materiais)
      x += LARGURA_RACK + ESPACO_RACKS
    }
    const ultimoX = x - ESPACO_RACKS - LARGURA_RACK / 2

    // Devices outside the racks that are cabled to a mounted one go on carts beside the racks.
    const montados = new Set(nodes.filter(n => n.type === 'rackDevice').map(n => n.id))
    const ligados = new Map()
    for (const c of cabos) {
      for (const [a, b] of [[c.a, c.b], [c.b, c.a]]) {
        if (montados.has(a.node.id) && !montados.has(b.node.id) && b.node.type !== 'rackDevice') ligados.set(b.node.id, b.node)
      }
    }
    const soltos = [...ligados.values()].slice(0, 18)
    const porCarrinho = 6
    let xCarrinho = ultimoX + 1.1
    for (let i = 0; i < soltos.length; i += porCarrinho) {
      this.criarCarrinho(soltos.slice(i, i + porCarrinho), xCarrinho, materiais)
      xCarrinho += 1.15
    }
    const maxX = soltos.length ? xCarrinho - 0.6 : ultimoX
    this.montarParedes(-LARGURA_RACK / 2, maxX)
    this.limites = { minX: -LARGURA_RACK / 2, maxX, alturaMax: Math.max(0.3, ...racks.map(r => r.data.us * U + BASE + 0.06)) }
    this.sol.position.set((maxX) / 2 + 2.5, 6, 4)
    this.sol.target.position.set(maxX / 2, 0, 0)

    for (const c of cabos) this.criarCabo(c, posRack)
  }

  materiais() {
    return {
      quadro: new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.55, metalness: 0.45 }),
      trilho: new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.5, metalness: 0.6 }),
      metalClaro: new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.45, metalness: 0.55 }),
      metalEscuro: new THREE.MeshStandardMaterial({ color: 0x30353d, roughness: 0.5, metalness: 0.5 }),
      preto: new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.7 }),
      carrinho: new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.6, metalness: 0.2 }),
      inox: new THREE.MeshStandardMaterial({ color: 0xb8bec6, roughness: 0.35, metalness: 0.8 }),
    }
  }

  criarGabinete(rack, altura, m) {
    const g = new THREE.Group()
    const caixa = (w, h, d, mat, x, y, z) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
      mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true
      g.add(mesh)
      return mesh
    }
    const hw = LARGURA_RACK / 2, hd = PROFUNDIDADE_RACK / 2, poste = 0.032
    // Four posts, top and base frames (open-frame floor rack).
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) caixa(poste, altura, poste, m.quadro, sx * (hw - poste / 2), altura / 2, sz * (hd - poste / 2))
    for (const [y, alt] of [[BASE - 0.02, 0.04], [altura - 0.02, 0.04]]) {
      caixa(LARGURA_RACK, alt, poste, m.quadro, 0, y, hd - poste / 2)
      caixa(LARGURA_RACK, alt, poste, m.quadro, 0, y, -hd + poste / 2)
      caixa(poste, alt, PROFUNDIDADE_RACK, m.quadro, -hw + poste / 2, y, 0)
      caixa(poste, alt, PROFUNDIDADE_RACK, m.quadro, hw - poste / 2, y, 0)
    }
    // Mounting rails (front and rear) and vertical cable managers on the sides.
    const altUtil = rack.data.us * U
    for (const z of [Z_FRENTE, -Z_FRENTE]) for (const sx of [-1, 1]) {
      caixa(0.022, altUtil, 0.012, m.trilho, sx * (LARGURA_19 / 2 + 0.006), BASE + altUtil / 2, z)
    }
    for (const sx of [-1, 1]) {
      const org = caixa(0.03, altUtil, 0.09, m.preto, sx * (hw - 0.02), BASE + altUtil / 2, Z_FRENTE - 0.02)
      org.castShadow = false
      for (let u = 0; u < rack.data.us; u += 2) caixa(0.035, 0.008, 0.07, m.quadro, sx * (hw - 0.02), BASE + u * U + U, Z_FRENTE + 0.03)
    }
    // Feet.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const pe = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, BASE - 0.04, 12), m.preto)
      pe.position.set(sx * (hw - 0.03), (BASE - 0.04) / 2, sz * (hd - 0.03)); g.add(pe)
    }
    // Name on top.
    const rotulo = this.criarRotulo(rack.data.label, { subtexto: `${rack.data.us}U`, tamanho: 40 })
    rotulo.position.set(0, altura + 0.1, 0)
    g.add(rotulo)
    return g
  }

  // A rack shelf: a perforated plate with a front lip, where tower cases stand.
  criarBandeja(n, xRack, m) {
    const d = n.data
    const w = LARGURA_19 * larguraDe(n) / 100
    const xc = xRack - LARGURA_19 / 2 + (xDe(n) + larguraDe(n) / 2) / 100 * LARGURA_19
    const prof = PROFUNDIDADE_TIPO.Bandeja
    const yBase = BASE + (d.rackU - 1) * U
    const g = new THREE.Group()
    g.userData = { tipo: 'no', id: n.id }
    const parte = (geo, x, y, z) => {
      const mesh = new THREE.Mesh(geo, m.metalClaro)
      mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true
      g.add(mesh)
    }
    parte(new THREE.BoxGeometry(w, 0.003, prof), xc, yBase + 0.004, Z_FRENTE - prof / 2)       // plate
    parte(new THREE.BoxGeometry(w, U * 0.9, 0.003), xc, yBase + U * 0.45, Z_FRENTE + 0.001)   // front lip
    this.dinamicos.add(g)
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.001, 4, 4), new THREE.MeshBasicMaterial({ color: COR_LED.visual }))
    led.visible = false
    this.equipamentos.set(n.id, {
      mesh: g, led, node: n, solto: false, bandeja: true, portas: new Map(), y: yBase + U / 2, h: U, xRack, xCentro: xc, largura: w,
      assinatura: assinaturaVisual(d),
    })
  }

  criarEquipamento(n, xRack, cabos, m) {
    const d = n.data
    if (ehBandeja(n)) return this.criarBandeja(n, xRack, m)
    const alturaU = d.alturaU || 1
    const h = alturaU * U - 0.0025
    const canvas = document.createElement('canvas')
    const modelo = this.modelos.get(d.modeloId)
    const torre = ehTorre(modelo)
    const prof = torre ? PROFUNDIDADE_TORRE : (PROFUNDIDADE_TIPO[d.tipo] || 0.35)
    // Across the rack: towers side by side on a shelf take part of the width.
    const w = LARGURA_19 * larguraDe(n) / 100 - (larguraDe(n) < 100 ? 0.004 : 0)
    const xc = xRack - LARGURA_19 / 2 + (xDe(n) + larguraDe(n) / 2) / 100 * LARGURA_19
    const fotoFrente = this.fotoCarregada(modelo, 'frente')
    const fotoTraseira = this.fotoCarregada(modelo, 'traseira')
    const desenho = desenharFrente(canvas, d, modelo, usosDoEquipamento(n.id, cabos, this.modelos), fotoFrente, larguraDe(n))
    const textura = new THREE.CanvasTexture(canvas)
    textura.colorSpace = THREE.SRGBColorSpace
    textura.anisotropy = this.renderer.capabilities.getMaxAnisotropy()
    const lateral = torre ? m.metalEscuro : d.tipo?.startsWith('Switch') ? m.metalClaro : (d.tipo === 'Patch Panel' || d.tipo === 'Organizador de Cabos' ? m.preto : m.metalEscuro)
    const frente = new THREE.MeshStandardMaterial({ map: textura, roughness: 0.55, metalness: 0.25 })
    const fundo = new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.7 })
    if (fotoTraseira) {
      const tex = new THREE.Texture(fotoTraseira.img)
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy()
      tex.needsUpdate = true
      fundo.map = tex; fundo.color.setHex(0xffffff); fundo.roughness = 0.6; fundo.metalness = 0.2
    }
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, prof), [lateral, lateral, lateral, lateral, frente, fundo])
    const y = BASE + (d.rackU - 1) * U + alturaU * U / 2
    mesh.position.set(xc, y, Z_FRENTE - prof / 2 + (torre ? -0.01 : 0.004))
    mesh.castShadow = true; mesh.receiveShadow = true
    mesh.userData = { tipo: 'no', id: n.id }
    this.dinamicos.add(mesh)

    // Status LED: a small glowing dot that blinks when the device is down.
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 12, 8), new THREE.MeshBasicMaterial({ color: COR_LED[classeStatus(d)] }))
    const zFace = Z_FRENTE + (torre ? -0.008 : 0.006)
    led.position.set(xc - w / 2 + desenho.led.u * w, y + h / 2 - desenho.led.v * h, zFace)
    this.dinamicos.add(led)

    // Fans at the back of active equipment.
    if (!fotoTraseira && ['Servidor', 'Storage/NAS', 'Switch Gerenciável', 'Firewall'].includes(d.tipo)) {
      const helice = new THREE.Mesh(new THREE.CircleGeometry(Math.min(0.018, h / 2.4), 5), new THREE.MeshStandardMaterial({ color: 0x0f1115, side: THREE.DoubleSide }))
      helice.position.set(xc + Math.min(0.12, w / 4), y, Z_FRENTE - prof - 0.002)
      helice.rotation.y = Math.PI
      this.dinamicos.add(helice)
      this.ventoinhas.push({ mesh: helice, id: n.id })
    }

    const portas = new Map(desenho.portas.map(p => [p.id, new THREE.Vector3(
      xc - w / 2 + p.u * w, y + h / 2 - p.v * h, zFace + 0.004)]))
    this.equipamentos.set(n.id, { mesh, led, canvas, textura, node: n, modelo, fotoFrente, portas, y, h, xRack, xCentro: xc, largura: w, assinatura: assinaturaVisual(d) })
  }

  fotoCarregada(modelo, lado) {
    const foto = fotoDoModelo(modelo, lado, this.fotos)
    const img = foto && imagemCarregada(foto.imagem)
    return img ? { img, area: foto.area } : null
  }

  criarCarrinho(nos, x, m) {
    const g = new THREE.Group()
    g.position.set(x, 0, Z_CARRINHO)
    const tampo = (y) => {
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.035, 0.55), m.carrinho)
      t.position.y = y; t.castShadow = true; t.receiveShadow = true; g.add(t)
    }
    tampo(0.86); tampo(0.3)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const perna = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.86, 10), m.inox)
      perna.position.set(sx * 0.44, 0.45, sz * 0.25); perna.castShadow = true; g.add(perna)
      const roda = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.025, 14), m.preto)
      roda.rotation.z = Math.PI / 2; roda.position.set(sx * 0.44, 0.035, sz * 0.25); g.add(roda)
    }
    const alca = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 8, 20, Math.PI), m.preto)
    alca.position.set(-0.5, 0.92, 0); alca.rotation.y = Math.PI / 2; g.add(alca)
    this.dinamicos.add(g)

    nos.forEach((n, i) => {
      const col = i % 3, lin = Math.floor(i / 3)
      const px = x - 0.3 + col * 0.3, pz = Z_CARRINHO - 0.12 + lin * 0.24
      const objeto = this.criarAparelho(n, m)
      objeto.position.set(px, 0.88, pz)
      this.dinamicos.add(objeto)
      const rotulo = this.criarRotulo(n.data.label, { tamanho: 34, subtexto: n.data.ip && n.data.ip !== 'Sem IP' ? n.data.ip : '' })
      rotulo.position.set(px, 1.12, pz)
      rotulo.scale.multiplyScalar(0.75)
      this.dinamicos.add(rotulo)
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), new THREE.MeshBasicMaterial({ color: COR_LED[classeStatus(n.data)] }))
      led.position.set(px + 0.1, 0.9, pz + 0.08)
      this.dinamicos.add(led)
      const ponto = new THREE.Vector3(px, 0.9, pz - 0.08)
      this.equipamentos.set(n.id, { mesh: objeto, led, node: n, solto: true, ponto, assinatura: assinaturaVisual(n.data) })
    })
  }

  // Simple shape for a device outside the rack: laptop for PCs, a box for the rest.
  criarAparelho(n, m) {
    const g = new THREE.Group()
    const marca = (mesh) => { mesh.userData = { tipo: 'no', id: n.id }; mesh.castShadow = true; g.add(mesh); return mesh }
    if (n.data.tipo === 'PC') {
      marca(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.012, 0.18), m.inox)).position.y = 0.006
      const tela = marca(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.17, 0.008), m.metalEscuro))
      tela.position.set(0, 0.09, -0.09); tela.rotation.x = -0.25
      const brilho = marca(new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.15), new THREE.MeshBasicMaterial({ color: 0x1e3a8a })))
      brilho.position.set(0, 0.09, -0.084); brilho.rotation.x = -0.25
    } else if (n.data.tipo === 'Access Point') {
      marca(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.03, 24), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 }))).position.y = 0.015
    } else {
      const alturas = { 'Impressora': 0.16, 'Câmera': 0.07, 'Storage/NAS': 0.18, 'Servidor': 0.2 }
      const h = alturas[n.data.tipo] || 0.06
      marca(new THREE.Mesh(new THREE.BoxGeometry(0.22, h, 0.16), m.metalEscuro)).position.y = h / 2
    }
    return g
  }

  criarRotulo(texto, opcoes) {
    const canvas = document.createElement('canvas')
    const { largura, altura } = desenharRotulo(canvas, texto, opcoes)
    const textura = new THREE.CanvasTexture(canvas)
    textura.colorSpace = THREE.SRGBColorSpace
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: textura, depthWrite: false }))
    const escala = 0.0014
    sprite.scale.set(largura * escala, altura * escala, 1)
    return sprite
  }

  pontoDaPonta(ponta) {
    const eq = this.equipamentos.get(ponta.node.id)
    if (!eq) return null
    if (eq.solto) return eq.ponto.clone()
    const p = eq.portas.get(ponta.handle)
    if (p) return p.clone()
    const lado = ponta.handle === 'left' ? -1 : 1
    return new THREE.Vector3(eq.xCentro + lado * (eq.largura / 2 - 0.02), eq.y, Z_FRENTE + 0.01)
  }

  criarCabo(cabo, posRack) {
    const p = this.pontoDaPonta(cabo.a), q = this.pontoDaPonta(cabo.b)
    if (!p || !q) return
    const a = this.equipamentos.get(cabo.a.node.id), b = this.equipamentos.get(cabo.b.node.id)
    let pontos
    if (a.solto || b.solto) {
      // To a cart: out of the port, down to the floor in front of the rack, along the floor, up the cart.
      const [r, s] = a.solto ? [q, p] : [p, q]
      const frente = Z_FRENTE + 0.16
      const trasCarrinho = Z_CARRINHO - 0.3 // the cable climbs the back edge of the cart
      pontos = [r, new THREE.Vector3(r.x, r.y - 0.02, frente - 0.08), new THREE.Vector3(r.x + 0.04, Math.max(0.03, r.y * 0.3), frente),
        new THREE.Vector3(r.x + 0.2, 0.01, frente + 0.06), new THREE.Vector3(s.x - 0.12, 0.01, trasCarrinho - 0.04),
        new THREE.Vector3(s.x - 0.1, 0.45, trasCarrinho - 0.03), new THREE.Vector3(s.x - 0.06, 0.9, trasCarrinho), s]
      if (a.solto) pontos.reverse()
    } else if (Math.abs(a.xRack - b.xRack) > 0.01) {
      // Between racks: up the front, over the top through a ladder tray, down the other rack.
      const [x1, x2] = [Math.min(a.xRack, b.xRack), Math.max(a.xRack, b.xRack)]
      const noCaminho = this.alturasRacks.filter(([xr]) => xr >= x1 - 0.01 && xr <= x2 + 0.01).map(([, h]) => h)
      const topo = Math.max(...noCaminho) + 0.1 + (this.cabos.size % 5) * 0.012
      const lado = Math.sign(q.x - p.x)
      const canal = (x) => x + lado * (LARGURA_19 / 2 + 0.02) // vertical cable manager on the side
      pontos = [p, new THREE.Vector3(p.x, p.y - 0.01, p.z + 0.05), new THREE.Vector3(canal(a.xRack), p.y, Z_FRENTE + 0.03),
        new THREE.Vector3(canal(a.xRack), topo - 0.05, Z_FRENTE), new THREE.Vector3(canal(a.xRack) + lado * 0.1, topo, Z_FRENTE - 0.1),
        new THREE.Vector3(b.xRack - lado * (LARGURA_19 / 2 + 0.12), topo, Z_FRENTE - 0.1), new THREE.Vector3(b.xRack - lado * (LARGURA_19 / 2 + 0.02), topo - 0.05, Z_FRENTE),
        new THREE.Vector3(b.xRack - lado * (LARGURA_19 / 2 + 0.02), q.y, Z_FRENTE + 0.03), new THREE.Vector3(q.x, q.y - 0.01, q.z + 0.05), q]
    } else {
      // Same rack: a patch cord that droops in front of the devices.
      const queda = 0.03 + Math.min(0.2, p.distanceTo(q) * 0.35)
      const meio = new THREE.Vector3((p.x + q.x) / 2, Math.min(p.y, q.y) - queda, Z_FRENTE + 0.06 + Math.min(0.08, p.distanceTo(q) * 0.15))
      pontos = [p, new THREE.Vector3(p.x, p.y - 0.006, p.z + 0.035), meio, new THREE.Vector3(q.x, q.y - 0.006, q.z + 0.035), q]
    }
    const curva = new THREE.CatmullRomCurve3(pontos, false, 'centripetal')
    const raio = cabo.fibra ? 0.0024 : 0.0032
    const geo = new THREE.TubeGeometry(curva, Math.max(40, Math.round(curva.getLength() * 90)), raio, 7, false)
    const mat = new THREE.MeshStandardMaterial({ color: corDoCabo(cabo, this.modoCor), roughness: 0.55, emissive: 0x000000 })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.castShadow = true
    mesh.userData = { tipo: 'cabo', id: cabo.id }
    this.dinamicos.add(mesh)
    this.cabos.set(cabo.id, { mesh, cabo })
  }

  // ---- live updates (every status poll) --------------------------------------------
  atualizarStatus(nodes, edges, modoCor) {
    this.modoCor = modoCor
    const cabos = listarCabos(nodes, edges)
    this.listaCabos = cabos
    const porId = new Map(nodes.map(n => [n.id, n]))
    for (const [id, eq] of this.equipamentos) {
      const n = porId.get(id)
      if (!n) continue
      eq.node = n
      eq.led.material.color.setHex(COR_LED[classeStatus(n.data)])
      const assinatura = assinaturaVisual(n.data)
      if (!eq.solto && !eq.bandeja && assinatura !== eq.assinatura) {
        desenharFrente(eq.canvas, n.data, eq.modelo, usosDoEquipamento(id, cabos, this.modelos), eq.fotoFrente, larguraDe(n))
        eq.textura.needsUpdate = true
      }
      eq.assinatura = assinatura
    }
    for (const c of cabos) {
      const atual = this.cabos.get(c.id)
      if (!atual) continue
      atual.cabo = c
      atual.mesh.material.color.set(corDoCabo(c, modoCor))
    }
  }

  // ---- selection, hover and camera ---------------------------------------------------
  selecionar(sel) {
    if (this.realce) { this.dinamicos.remove(this.realce); this.realce.geometry.dispose(); this.realce.material.dispose(); this.realce = null }
    for (const { mesh } of this.cabos.values()) mesh.material.emissive.setHex(0x000000)
    this.selecionado = sel
    if (!sel) return
    if (sel.tipo === 'cabo') {
      this.cabos.get(sel.id)?.mesh.material.emissive.setHex(0x555555)
      return
    }
    const eq = this.equipamentos.get(sel.id)
    if (!eq) return
    const caixa = new THREE.Box3().setFromObject(eq.mesh).expandByScalar(0.006)
    this.realce = new THREE.Box3Helper(caixa, 0x3b82f6)
    this.realce.material.linewidth = 2
    this.dinamicos.add(this.realce)
  }

  objetoNoPonteiro(e) {
    const r = this.renderer.domElement.getBoundingClientRect()
    this.ponteiro.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    this.raycaster.setFromCamera(this.ponteiro, this.camera)
    const alvos = []
    for (const eq of this.equipamentos.values()) alvos.push(eq.mesh)
    for (const c of this.cabos.values()) alvos.push(c.mesh)
    const hit = this.raycaster.intersectObjects(alvos, true)[0]
    if (!hit) return null
    let o = hit.object
    while (o && !o.userData?.tipo) o = o.parent
    return o ? { tipo: o.userData.tipo, id: o.userData.id } : null
  }

  mover(e) {
    if (e.buttons) return
    const alvo = this.objetoNoPonteiro(e)
    this.renderer.domElement.style.cursor = alvo ? 'pointer' : 'grab'
    const chave = alvo ? `${alvo.tipo}:${alvo.id}` : null
    if (chave !== this.chavePassando) {
      this.chavePassando = chave
      this.onPassar?.(alvo, e)
    } else if (alvo) this.onPassar?.(alvo, e)
  }

  clicar(e) {
    if (!this.inicioClique) return
    const [x0, y0] = this.inicioClique
    this.inicioClique = null
    if (Math.hypot(e.clientX - x0, e.clientY - y0) > 5) return // it was a drag (orbit)
    this.onSelecionar?.(this.objetoNoPonteiro(e))
  }

  enquadrar(vista = 'perspectiva', animar = true) {
    const { minX = 0, maxX = 1, alturaMax = 1.5 } = this.limites || {}
    const cx = (minX + maxX) / 2
    const largura = Math.max(1.4, maxX - minX)
    const alvo = new THREE.Vector3(cx, Math.min(1.1, alturaMax * 0.5 + 0.1), 0)
    const dist = Math.max(1.6, largura * 0.78 + alturaMax * 0.35)
    const posicoes = {
      perspectiva: new THREE.Vector3(cx + largura * 0.12 + 0.3, alturaMax * 0.8 + 0.5, dist),
      frente: new THREE.Vector3(cx, alvo.y + 0.1, dist),
      traseira: new THREE.Vector3(cx, alvo.y + 0.2, -dist * 0.8),
      cima: new THREE.Vector3(cx, dist * 1.4, 0.6),
    }
    this.animacaoCamera = { de: this.camera.position.clone(), para: posicoes[vista] || posicoes.perspectiva,
      alvoDe: this.controls.target.clone(), alvoPara: alvo, t: animar ? 0 : 1 }
  }

  focar(id) {
    const eq = this.equipamentos.get(id)
    if (!eq) return
    const centro = new THREE.Box3().setFromObject(eq.mesh).getCenter(new THREE.Vector3())
    const saida = eq.solto ? new THREE.Vector3(0.35, 0.45, 1.0) : new THREE.Vector3(0.25, 0.12, 0.85)
    this.animacaoCamera = { de: this.camera.position.clone(), para: centro.clone().add(saida),
      alvoDe: this.controls.target.clone(), alvoPara: centro, t: 0 }
  }

  loop() {
    this.quadro = requestAnimationFrame(this.loop)
    const dt = Math.min(0.1, this.relogio.getDelta())
    const tempo = this.relogio.elapsedTime
    const a = this.animacaoCamera
    if (a) {
      a.t = Math.min(1, a.t + dt * 1.6)
      const k = 1 - Math.pow(1 - a.t, 3)
      this.camera.position.lerpVectors(a.de, a.para, k)
      this.controls.target.lerpVectors(a.alvoDe, a.alvoPara, k)
      if (a.t >= 1) this.animacaoCamera = null
    }
    // Down devices blink; fans of online ones spin.
    const piscar = Math.sin(tempo * 7) > 0
    for (const eq of this.equipamentos.values()) {
      if (classeStatus(eq.node.data) === 'offline') eq.led.visible = piscar
      else eq.led.visible = true
    }
    for (const v of this.ventoinhas) {
      if (this.equipamentos.get(v.id)?.node.data.status === 'online') v.mesh.rotation.z += dt * 18
    }
    this.controls.update()
    this.renderer.render(this.scene, this.camera)
  }

  limpar(grupo) {
    grupo.traverse(o => {
      o.geometry?.dispose?.()
      const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : [])
      for (const m of mats) { m.map?.dispose?.(); m.dispose?.() }
    })
    grupo.clear()
  }

  destruir() {
    cancelAnimationFrame(this.quadro)
    this.ro.disconnect()
    const el = this.renderer.domElement
    el.removeEventListener('pointermove', this.aoMover)
    el.removeEventListener('pointerdown', this.aoPressionar)
    el.removeEventListener('pointerup', this.aoSoltar)
    el.removeEventListener('dblclick', this.aoDuploClique)
    this.controls.dispose()
    this.limpar(this.scene)
    this.renderer.dispose()
    this.renderer.forceContextLoss?.()
    el.remove()
  }
}

// What changes the drawn front (status, IP, name...): redraw only when it changes.
const assinaturaVisual = (d) => `${d.status}|${d.inalcancavelPor || ''}|${d.label}|${d.ip}|${(d.snmp?.portas || []).map(p => p[1] ? 1 : 0).join('')}`
