import * as THREE from 'three'
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js'
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js'
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import physical from '../data/physical.json'
import registers from '../data/registers.json'
import * as S from './shaders'
import {H, W, type P} from './ink'

/*
 * The 3D picture.  Everything placed on the chip is read from the signed-off layout of commit 1290ce4 (run
 * 44727701671): the layer sheets and the die surface are its GDS masks, the cells and the flip-flop of every
 * register bit stand at their placed positions, and the clock tree follows its routed topology.  Colours, light,
 * the height of a cell and the distance between separated layers are invented.
 */
const DIE_W = 1724.16, DIE_H = 710.64, U = 0.01
export const onDie = (x: number, y: number, h = 0): [number, number, number] => [(x - DIE_W / 2) * U, h, -(y - DIE_H / 2) * U]
/** Centre of the placed logic on the die. */
export const LOGIC = onDie(280, 445)
export const LAYERS: [name: string, label: string, color: string][] = [
  ['nwell', 'N-well', '#33266b'], ['activ', 'Active', '#1f8092'], ['gatpoly', 'Gate poly', '#8a4ff0'], ['cont', 'Contact', '#a9bbd0'], ['metal1', 'Metal 1', '#22abd0'],
  ['via1', 'Via 1', '#d7e3ef'], ['metal2', 'Metal 2', '#3be0ff'], ['via2', 'Via 2', '#eef4fa'], ['metal3', 'Metal 3', '#9a74ff'], ['via3', 'Via 3', '#ffffff'], ['metal4', 'Metal 4', '#ffb454']]
const GROUPS: [string, string, string[]][] = [
  ['memory', '#2fc4ea', ['prog_mem']],
  ['sequencer', '#eef6ff', ['ir', 'pc', 'state', 'loop_active', 'loop_pc', 'loop_remaining', 'loop_target']],
  ['timing', '#a883ff', ['wait_count']],
  ['inputs', '#ffb454', ['pin_sync_1', 'pin_sync_2', 'pin_prev']],
  ['datapath', '#eef6ff', ['shift_reg', 'sample_reg']],
  ['outputs', '#4fe8ff', ['pin_out', 'pin_oe']],
  ['capture', '#a883ff', ['trace_events', 'trace_event_count', 'trace_overflow', 'trace_primed', 'trace_ticks']]]
export type Group = 'memory' | 'sequencer' | 'timing' | 'inputs' | 'datapath' | 'outputs' | 'capture'
const REG = registers.registers as Record<string, number[][]>

export interface Shot {
  sky: {dawn: number; horizon: number; cloud: number; tall: number; stars: number; alpha: number; sea: number; pan: number; sun: [number, number]; glow: number; tint: [number, number, number]}
  cam: {pos: number[]; look: number[]; fov: number; roll: number; shift: [number, number]}
  chip: {
    show: boolean; pos: number[]; s: number; rx: number; ry: number; rz: number; lum: number; opacity: number; rise: number; cells: number; lit: number; height: number
    tree: number; phase: number; explode: number; sheets: number; sheetGain: number; sweep: number; scan: number; focus: Group | null; focusBy: number; key: [number, number, number]; keyGain: number
  }
  lattice: {show: boolean; opacity: number; cuts: number[]; grow: number; survivors: number; pulse: number; ry: number; rx: number; s: number; pos: number[]}
  post: {bloom: number; streak: number; exposure: number; fade: number; grain: number; vignette: number; warm: number; flash: number; mirror: number; ink: number; dim: number}
}
export const shot = (): Shot => ({
  sky: {dawn: 0, horizon: 0.36, cloud: 0, tall: 1, stars: 0, alpha: 1, sea: 0, pan: 0, sun: [0.5, 0.36], glow: 0, tint: [0, 0, 0]},
  cam: {pos: [0, 8, 14], look: [0, 0, 0], fov: 32, roll: 0, shift: [0, 0]},
  chip: {show: false, pos: [0, 0, 0], s: 1, rx: 0, ry: 0, rz: 0, lum: 1, opacity: 1, rise: 0, cells: 1, lit: 0, height: 1, tree: 0, phase: -1, explode: 0, sheets: 0, sheetGain: 0.6, sweep: 1.2,
    scan: -1, focus: null, focusBy: 0, key: [-0.62, 0.62, -0.5], keyGain: 1},
  lattice: {show: false, opacity: 1, cuts: [0, 0, 0, 0, 0, 0], grow: 1, survivors: 0, pulse: 0, ry: 0, rx: 0, s: 1, pos: [0, 0, 0]},
  post: {bloom: 0.55, streak: 0.6, exposure: 1, fade: 1, grain: 0.035, vignette: 0.75, warm: 0, flash: 0, mirror: 0, ink: 1.25, dim: 0},
})

const v3 = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2])
const uni = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([k, value]) => [k, {value}]))

export class World {
  readonly renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(32, W / H, 0.05, 400)
  private composer: EffectComposer
  private sky: THREE.ShaderMaterial
  private inkPass: ShaderPass
  private grade: ShaderPass
  private bloom: UnrealBloomPass
  private inkTex: THREE.CanvasTexture
  private chip = new THREE.Group()
  private lattice = new THREE.Group()
  private die!: THREE.ShaderMaterial
  private sheets: {mesh: THREE.Mesh; mat: THREE.ShaderMaterial}[] = []
  private cells!: THREE.ShaderMaterial
  private bits!: THREE.ShaderMaterial
  private tree!: THREE.ShaderMaterial
  private points!: THREE.ShaderMaterial
  private slab!: THREE.MeshBasicMaterial
  private glow!: THREE.InstancedBufferAttribute
  private first: Record<string, number> = {}
  readonly glowOf: Float32Array
  ready: Promise<void>

  constructor(canvas: HTMLCanvasElement | OffscreenCanvas, ink: HTMLCanvasElement | OffscreenCanvas, width: number, height: number) {
    this.renderer = new THREE.WebGLRenderer({canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false})
    this.renderer.setPixelRatio(1); this.renderer.setSize(width, height, false); this.renderer.toneMapping = THREE.NoToneMapping
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    const software = this.software = /swiftshader|llvmpipe|basic render/i.test(this.gpu())

    this.sky = new THREE.ShaderMaterial({vertexShader: S.quadVert, fragmentShader: S.skyFrag, depthTest: false, depthWrite: false,
      uniforms: uni({time: 0, horizon: 0.36, dawn: 0, cloud: 0, tall: 1, stars: 0, alpha: 1, sea: 0, pan: 0, sun: new THREE.Vector2(0.5, 0.4), glow: 0, tint: new THREE.Vector3(), aspect: W / H})})
    const back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.sky)
    back.frustumCulled = false; back.renderOrder = -100; this.scene.add(back)

    const loads: Promise<void>[] = [], manager = new THREE.TextureLoader()
    const tex = (file: string) => {
      let done = () => {}, fail = (_: unknown) => {}
      loads.push(new Promise((a, b) => { done = a; fail = b }))
      const t = manager.load(import.meta.env.BASE_URL + 'layers/' + file, () => done(), undefined, () => fail(new Error('could not load ' + file)))
      t.colorSpace = THREE.NoColorSpace; t.anisotropy = software ? 1 : 8
      return t
    }
    this.buildDie(tex); this.buildCells(); this.glowOf = this.buildBits(); this.buildTree(); this.buildLattice()
    this.scene.add(this.chip, this.lattice)
    this.ready = Promise.all(loads).then(() => {})

    this.inkTex = new THREE.CanvasTexture(ink as HTMLCanvasElement)
    this.inkTex.colorSpace = THREE.NoColorSpace; this.inkTex.premultiplyAlpha = true; this.inkTex.generateMipmaps = false
    this.inkTex.minFilter = THREE.LinearFilter; this.inkTex.wrapS = this.inkTex.wrapT = THREE.ClampToEdgeWrapping
    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(width, height, {type: THREE.HalfFloatType, samples: software ? 0 : 4}))
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.inkPass = new ShaderPass(new THREE.ShaderMaterial({vertexShader: S.quadVert, fragmentShader: S.inkFrag, uniforms: uni({tDiffuse: null, tInk: this.inkTex, horizon: 0.36, mirror: 0, gain: 1.2, time: 0, dim: 0})}))
    this.composer.addPass(this.inkPass)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.55, 0.62, 0.5)
    this.composer.addPass(this.bloom)
    this.grade = new ShaderPass(new THREE.ShaderMaterial({vertexShader: S.quadVert, fragmentShader: S.gradeFrag,
      uniforms: uni({tDiffuse: null, exposure: 1, streak: 0.5, fade: 1, grain: 0.035, seed: 0, vignette: 0.7, warm: 0, aspect: W / H, flash: 0})}))
    this.composer.addPass(this.grade)
    this.composer.setSize(width, height)
  }
  readonly software: boolean
  resize(width: number, height: number) { this.renderer.setSize(width, height, false); this.composer.setSize(width, height); this.inkTex.dispose() }
  gpu() {
    const gl = this.renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info')
    return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  }

  private buildDie(tex: (f: string) => THREE.Texture) {
    const w = DIE_W * U, h = DIE_H * U, p = [0, 1, 2, 3].map(i => tex(`die-${i}.webp`))
    this.die = new THREE.ShaderMaterial({vertexShader: S.sheetVert, fragmentShader: S.dieFrag, transparent: true,
      uniforms: uni({p0: p[0], p1: p[1], p2: p[2], p3: p[3], opacity: 1, lum: 1, scan: -1, key: new THREE.Vector3(-0.62, 0.62, -0.5), keyGain: 1})})
    const top = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.die)
    top.rotation.x = -Math.PI / 2; this.chip.add(top)
    this.slab = new THREE.MeshBasicMaterial({color: 0x05080d, transparent: true})
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, h), this.slab)
    body.position.y = -0.155; this.chip.add(body)
    // layer sheets over the logic region: 0…560 × 180…710.64 µm
    const q = [0, 1, 2, 3].map(i => tex(`logic-${i}.webp`)), sw = 560 * U, sh = (DIE_H - 180) * U, c = onDie(280, (180 + DIE_H) / 2)
    const pack: Record<string, [number, number]> = {nwell: [0, 0], activ: [0, 1], gatpoly: [0, 2], cont: [1, 0], metal1: [1, 1], via1: [1, 2], metal2: [2, 0], via2: [2, 1], metal3: [2, 2], via3: [3, 0], metal4: [3, 1]}
    LAYERS.forEach(([name, , color], i) => {
      const mat = new THREE.ShaderMaterial({vertexShader: S.sheetVert, fragmentShader: S.layerFrag, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: uni({map: q[pack[name][0]], channel: pack[name][1], color: new THREE.Color(color).convertSRGBToLinear(), opacity: 0, gain: 0.6, sweep: 1.2})})
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), mat)
      mesh.rotation.x = -Math.PI / 2; mesh.position.set(c[0], 0.01, c[2]); mesh.renderOrder = 10 + i
      this.chip.add(mesh); this.sheets.push({mesh, mat})
    })
  }

  private instanced(n: number) {
    const g = new THREE.InstancedBufferGeometry(), b = new THREE.BoxGeometry(1, 1, 1)
    g.index = b.index; g.setAttribute('position', b.getAttribute('position')); g.instanceCount = n
    return g
  }
  private fill(g: THREE.InstancedBufferGeometry, name: string, a: Float32Array, k: number) {
    const x = new THREE.InstancedBufferAttribute(a, k); g.setAttribute(name, x); return x
  }
  private buildCells() {
    const kinds = physical.kinds, ff = new Set(['program_memory', 'capture_buffer', 'capture_control', 'sequencer', 'input_synchronizer', 'datapath', 'gpio_output', 'timing_engine'])
    const tone: Record<string, [string, number]> = {buffer: ['#2b6f93', 0.05], mux: ['#3a9cc4', 0.11], tie: ['#26415a', 0.015], logic: ['#7a5fd6', 0.14], clock_tree: ['#59d8f2', 0.19], antenna: ['#444444', 0.01]}
    const list = (physical.cells as number[][]).filter(c => !ff.has(kinds[c[3]])), n = list.length, g = this.instanced(n)
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), w = new Float32Array(n), h = new Float32Array(n)
    list.forEach(([x, y, width, k], i) => {
      const [c, high] = tone[kinds[k]], t = new THREE.Color(c).convertSRGBToLinear()
      pos.set(onDie(x, y, 0.004), i * 3); col.set([t.r, t.g, t.b], i * 3); w[i] = width * U * 0.94
      h[i] = high * (0.45 + 0.9 * (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1)
    })
    this.fill(g, 'iPos', pos, 3); this.fill(g, 'iColor', col, 3); this.fill(g, 'iW', w, 1); this.fill(g, 'iH', h, 1)
    this.fill(g, 'iGlow', new Float32Array(n), 1); this.fill(g, 'iGroup', new Float32Array(n).fill(-1), 1)
    this.cells = this.cityMaterial()
    const m = new THREE.Mesh(g, this.cells); m.frustumCulled = false; m.renderOrder = 4; this.chip.add(m)
  }
  private cityMaterial() {
    return new THREE.ShaderMaterial({vertexShader: S.cellVert, fragmentShader: S.cellFrag, transparent: true, uniforms: uni({rise: 0, focusGroup: -9, focus: 0, opacity: 1, lit: 0, hScale: 1})})
  }
  private buildBits() {
    const pos: number[] = [], col: number[] = [], grp: number[] = []
    GROUPS.forEach(([, c, regs], k) => {
      const t = new THREE.Color(c).convertSRGBToLinear()
      for (const r of regs) { this.first[r] = grp.length; for (const [x, y] of REG[r]) { pos.push(...onDie(x, y, 0.006)); col.push(t.r, t.g, t.b); grp.push(k) } }
    })
    const n = grp.length, g = this.instanced(n), glow = new Float32Array(n)
    this.fill(g, 'iPos', new Float32Array(pos), 3); this.fill(g, 'iColor', new Float32Array(col), 3); this.fill(g, 'iW', new Float32Array(n).fill(0.1296), 1)
    this.fill(g, 'iH', new Float32Array(n).fill(0.07), 1); this.fill(g, 'iGroup', new Float32Array(grp), 1)
    this.glow = this.fill(g, 'iGlow', glow, 1); this.glow.setUsage(THREE.DynamicDrawUsage)
    this.bits = this.cityMaterial()
    const m = new THREE.Mesh(g, this.bits); m.frustumCulled = false; m.renderOrder = 5; this.chip.add(m)
    return glow
  }
  /** Light of one register, bit 0 first. */
  reg(name: string, value: number, width: number, high = 1, low = 0) {
    const f = this.first[name]
    for (let b = 0; b < width; b++) this.glowOf[f + b] = (value >>> b) & 1 ? high : low
  }
  memory(word: number, value: number, high = 0.5, low = 0) { const f = this.first.prog_mem + word * 16; for (let b = 0; b < 16; b++) this.glowOf[f + b] = (value >>> b) & 1 ? high : low }
  dark() { this.glowOf.fill(0) }
  /** Where a register bit stands, in the chip's own coordinates. */
  place(name: string, bit: number, h = 0.1) { const [x, y] = REG[name][bit]; return onDie(x, y, h) }

  private buildTree() {
    const edges = physical.clockEdges as number[][], key = (x: number, y: number) => x.toFixed(1) + ',' + y.toFixed(1)
    const kids = new Map<string, number[]>(), ends = new Set<string>()
    edges.forEach(([a, b, c, d], i) => { const k = key(a, b); (kids.get(k) ?? kids.set(k, []).get(k)!).push(i); ends.add(key(c, d)) })
    const depth = new Float32Array(edges.length).fill(-1), queue: [string, number][] = [...kids.keys()].filter(k => !ends.has(k)).map(k => [k, 0])
    let max = 1
    for (let q = 0; q < queue.length; q++) for (const i of kids.get(queue[q][0]) ?? []) if (depth[i] < 0) {
      depth[i] = queue[q][1]; max = Math.max(max, depth[i] + 1); queue.push([key(edges[i][2], edges[i][3]), depth[i] + 1])
    }
    const pos = new Float32Array(edges.length * 6), dep = new Float32Array(edges.length * 2)
    edges.forEach(([a, b, c, d], i) => { pos.set([...onDie(a, b, 0.07), ...onDie(c, d, 0.07)], i * 6); dep.set([Math.max(0, depth[i]) / max, (Math.max(0, depth[i]) + 1) / max], i * 2) })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('depth', new THREE.BufferAttribute(dep, 1))
    this.tree = new THREE.ShaderMaterial({vertexShader: S.treeVert, fragmentShader: S.treeFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: uni({phase: -1, opacity: 0})})
    const m = new THREE.LineSegments(g, this.tree); m.renderOrder = 6; this.chip.add(m)
  }
  private buildLattice() {
    const pos: number[] = [], k: number[] = []
    for (let x = 0; x <= 32; x++) for (let y = 0; y <= 32; y++) for (let z = 0; z <= 32; z++) { pos.push(x, y, z); k.push(+feasible(x, y, z)) }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('iK', new THREE.Float32BufferAttribute(k, 1))
    this.points = new THREE.ShaderMaterial({vertexShader: S.latVert, fragmentShader: S.latFrag, transparent: true, depthWrite: true,
      uniforms: uni({size: 60, cuts: [0, 0, 0, 0, 0, 0], grow: 1, survivors: 0, pulse: 0, opacity: 1})})
    const m = new THREE.Points(g, this.points); m.frustumCulled = false; this.lattice.add(m)
  }

  private aim(s: Shot) {
    const c = this.camera
    c.fov = s.cam.fov; c.position.copy(v3(s.cam.pos)); c.up.set(0, 1, 0); c.lookAt(v3(s.cam.look)); c.rotateZ(s.cam.roll)
    c.setViewOffset(W, H, -s.cam.shift[0], -s.cam.shift[1], W, H)
    c.updateProjectionMatrix(); c.updateMatrixWorld(true)
    this.chip.position.copy(v3(s.chip.pos)); this.chip.rotation.set(s.chip.rx, s.chip.ry, s.chip.rz); this.chip.scale.setScalar(s.chip.s); this.chip.updateMatrixWorld(true)
    this.lattice.position.copy(v3(s.lattice.pos)); this.lattice.rotation.set(s.lattice.rx, s.lattice.ry, 0); this.lattice.scale.setScalar(s.lattice.s); this.lattice.updateMatrixWorld(true)
  }
  /** Where a point appears on the drawing sheet. */
  private project(p: THREE.Vector3): P { p.project(this.camera); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H] }
  chipPoint(p: readonly number[]): P { return this.project(v3(p as number[]).applyMatrix4(this.chip.matrixWorld)) }
  latticePoint(x: number, y: number, z: number): P { return this.project(new THREE.Vector3((x - 16) * 0.1, (y - 16) * 0.1, (z - 16) * 0.1).applyMatrix4(this.lattice.matrixWorld)) }
  sheetHeight(i: number, explode: number) { return 0.02 + i * 0.004 + i * 0.62 * explode }

  /** Set up the camera first, so that the drawing can be placed on it; then draw; then show. */
  prepare(s: Shot) { this.aim(s) }
  show(s: Shot, t: number) {
    const u = this.sky.uniforms, k = s.sky
    u.time.value = t; u.horizon.value = k.horizon; u.dawn.value = k.dawn; u.cloud.value = k.cloud; u.tall.value = k.tall; u.stars.value = k.stars; u.alpha.value = k.alpha; u.sea.value = k.sea
    u.pan.value = k.pan; u.sun.value.set(...k.sun); u.glow.value = k.glow; u.tint.value.set(...k.tint)
    const c = s.chip
    this.chip.visible = c.show && c.opacity > 0.003
    if (this.chip.visible) {
      const d = this.die.uniforms; d.opacity.value = c.opacity; d.lum.value = c.lum; d.scan.value = c.scan; d.key.value.set(...c.key); d.keyGain.value = c.keyGain
      this.slab.opacity = c.opacity
      const g = c.focus ? GROUPS.findIndex(x => x[0] === c.focus) : -9
      for (const m of [this.cells, this.bits]) {
        m.uniforms.rise.value = c.rise; m.uniforms.opacity.value = c.opacity * c.cells; m.uniforms.lit.value = c.lit; m.uniforms.focusGroup.value = g; m.uniforms.focus.value = c.focusBy; m.uniforms.hScale.value = c.height
        m.depthWrite = c.opacity * c.cells > 0.5
      }
      this.glow.needsUpdate = true
      this.tree.uniforms.opacity.value = c.tree * c.opacity; this.tree.uniforms.phase.value = c.phase
      this.sheets.forEach(({mesh, mat}, i) => {
        mesh.visible = c.sheets > 0.003; mesh.position.y = this.sheetHeight(i, c.explode)
        mat.uniforms.opacity.value = c.sheets * c.opacity * (i === 2 || i === 4 ? 0.6 : 0.95); mat.uniforms.gain.value = c.sheetGain; mat.uniforms.sweep.value = c.sweep
      })
    }
    const l = s.lattice, q = this.points.uniforms
    this.lattice.visible = l.show && l.opacity > 0.003
    q.cuts.value = l.cuts; q.grow.value = l.grow; q.survivors.value = l.survivors; q.pulse.value = l.pulse; q.opacity.value = l.opacity
    q.size.value = 0.075 * l.s * this.renderer.domElement.height / (2 * Math.tan(this.camera.fov * Math.PI / 360))
    const p = s.post, i = this.inkPass.uniforms, g = this.grade.uniforms
    i.horizon.value = k.horizon; i.mirror.value = p.mirror; i.gain.value = p.ink; i.time.value = t; i.dim.value = p.dim
    this.bloom.strength = p.bloom
    g.exposure.value = p.exposure; g.streak.value = p.streak; g.fade.value = p.fade; g.grain.value = p.grain; g.seed.value = (Math.floor(t * 24) * 0.618) % 7; g.vignette.value = p.vignette; g.warm.value = p.warm; g.flash.value = p.flash
    this.inkTex.needsUpdate = true
    this.composer.render()
  }
}

/** The WS2812B windows of the certificate, for the three waits x, y, z of its template. */
export const WINDOWS: {n: [number, number, number]; c: number; lo: number; hi: number}[] = [
  {n: [1, 0, 0], c: 4, lo: 13, hi: 27}, {n: [1, 0, 1], c: 8, lo: 33, hi: 47}, {n: [0, 1, 1], c: 10, lo: 35, hi: 50},
  {n: [0, 1, 1], c: 12, lo: 35, hi: 50}, {n: [0, 1, 0], c: 6, lo: 15, hi: 30}, {n: [0, 1, 0], c: 8, lo: 15, hi: 30}]
export const feasible = (x: number, y: number, z: number) => WINDOWS.every(w => { const v = w.n[0] * x + w.n[1] * y + w.n[2] * z + w.c; return v >= w.lo && v <= w.hi })
