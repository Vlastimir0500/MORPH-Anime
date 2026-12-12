import data from './equations.json'
import {clamp, inOut, mix, out, smooth} from './timeline'

/**
 * The drawn layer: lines, waveforms, lettering and mathematics on a 1920 × 1080 sheet.  The compositor adds
 * its light to the 3D image, so a bright stroke glows and is mirrored by the sea.
 */
export const W = 1920, H = 1080
export type P = readonly [number, number]
export const C = {
  white: '#f4f9ff', silver: '#b9c6d8', steel: '#6f8098', dim: '#3a4658', cyan: '#4fe8ff', amber: '#ffb454', violet: '#a883ff',
  rose: '#ff6f8f', deep: '#05070c', green: '#8affc7',
}
export const SERIF = '"Shippori Mincho", serif', SANS = '"Chakra Petch", sans-serif', MONO = '"JetBrains Mono", monospace'

interface Glyph {c: string; p?: number; r?: number[]; x: number; y: number; s: number}
const EQ = (data as unknown as {eqs: Record<string, {w: number; g: Glyph[]}>}).eqs
const GLYPHS = (data as unknown as {paths: string[]}).paths
const path2d: Path2D[] = []
const glyphPath = (i: number) => path2d[i] ??= new Path2D(GLYPHS[i])

export interface Stroke {color?: string; w?: number; a?: number; from?: number; to?: number; glow?: number; dash?: number[]; core?: boolean; cap?: CanvasLineCap}
export interface Lettering {size?: number; font?: string; weight?: number; color?: string; a?: number; align?: CanvasTextAlign; track?: number; reveal?: number; base?: CanvasTextBaseline; glow?: number}
export interface Tex {a?: number; color?: string; write?: number; align?: 'left' | 'center' | 'right'; tint?: (c: string, i: number) => string | undefined; glow?: number}

export const len = (p: readonly P[]) => { let n = 0; for (let i = 1; i < p.length; i++) n += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return n }
/** The part of a polyline between two fractions of its length. */
export function cut(p: readonly P[], from: number, to: number): P[] {
  if (from <= 0 && to >= 1) return p as P[]
  const L = len(p), a = clamp(from) * L, b = clamp(to) * L, o: P[] = []
  if (b <= a) return o
  let s = 0
  for (let i = 1; i < p.length; i++) {
    const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), e = s + d
    if (e >= a && s <= b && d > 0) {
      const u = clamp((a - s) / d), v = clamp((b - s) / d)
      if (!o.length) o.push([mix(p[i - 1][0], p[i][0], u), mix(p[i - 1][1], p[i][1], u)])
      o.push([mix(p[i - 1][0], p[i][0], v), mix(p[i - 1][1], p[i][1], v)])
    }
    s = e
  }
  return o
}
export const along = (p: readonly P[], u: number): P => { const c = cut(p, 0, Math.max(u, 1e-5)); return c[c.length - 1] ?? p[0] }
/** n points at equal distances along a polyline, so that two outlines can be blended point by point. */
export function resample(p: readonly P[], n: number): P[] {
  const L = len(p), o: P[] = []
  let i = 1, s = 0
  for (let k = 0; k < n; k++) {
    const want = L * k / (n - 1)
    let d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])
    while (s + d < want - 1e-9 && i < p.length - 1) { s += d; i++; d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) }
    const u = d ? clamp((want - s) / d) : 0
    o.push([mix(p[i - 1][0], p[i][0], u), mix(p[i - 1][1], p[i][1], u)])
  }
  return o
}
export function morph(a: readonly P[], b: readonly P[], u: number, n = 240): P[] {
  if (u <= 0) return a as P[]
  if (u >= 1) return b as P[]
  const A = resample(a, n), B = resample(b, n)
  return A.map((p, i) => [mix(p[0], B[i][0], u), mix(p[1], B[i][1], u)])
}
export const rect = (x: number, y: number, w: number, h: number): P[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]
export const circle = (x: number, y: number, r: number, n = 64, a0 = -Math.PI / 2): P[] => Array.from({length: n + 1}, (_, i) => [x + r * Math.cos(a0 + i / n * 2 * Math.PI), y + r * Math.sin(a0 + i / n * 2 * Math.PI)])

/** A two-level signal: edges are [time, level]; each edge leans by `slope` pixels, as a real one does. */
export function wave(edges: readonly (readonly [number, number])[], t0: number, t1: number, X: (t: number) => number, hi: number, lo: number, slope = 5): P[] {
  const o: P[] = [], Y = (v: number) => mix(lo, hi, v)
  let v = 0, i = 0
  while (i < edges.length && edges[i][0] <= t0) v = edges[i++][1]
  o.push([X(t0), Y(v)])
  for (; i < edges.length && edges[i][0] < t1; i++) {
    const x = X(edges[i][0]), n = edges[i][1]
    if (n === v) continue
    o.push([x - slope / 2, Y(v)], [x + slope / 2, Y(n)]); v = n
  }
  o.push([X(t1), Y(v)])
  return o
}

export class Ink {
  private ctx: CanvasRenderingContext2D
  constructor(readonly canvas: HTMLCanvasElement | OffscreenCanvas, private scale: number) {
    this.ctx = canvas.getContext('2d', {alpha: true}) as CanvasRenderingContext2D
  }
  resize(width: number, height: number) { this.canvas.width = width; this.canvas.height = height; this.scale = width / W }
  begin() {
    const c = this.ctx
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none'
    c.clearRect(0, 0, this.canvas.width, this.canvas.height)
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0)
    c.lineJoin = 'round'; c.lineCap = 'round'
  }
  get raw() { return this.ctx }
  /** Draw with a transformation about a point. */
  group(o: {x?: number; y?: number; s?: number; r?: number; a?: number; ox?: number; oy?: number}, f: () => void) {
    const c = this.ctx
    if ((o.a ?? 1) <= 0.003) return
    c.save()
    c.translate((o.x ?? 0) + (o.ox ?? 0), (o.y ?? 0) + (o.oy ?? 0)); c.rotate(o.r ?? 0); c.scale(o.s ?? 1, o.s ?? 1); c.translate(-(o.ox ?? 0), -(o.oy ?? 0))
    const before = this.alpha; this.alpha *= o.a ?? 1
    f()
    this.alpha = before; c.restore()
  }
  private alpha = 1
  clip(x: number, y: number, w: number, h: number, f: () => void) {
    const c = this.ctx; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); f(); c.restore()
  }

  line(p: readonly P[], s: Stroke = {}) {
    const c = this.ctx, a = (s.a ?? 1) * this.alpha, q = cut(p, s.from ?? 0, s.to ?? 1)
    if (a <= 0.003 || q.length < 2) return
    const path = new Path2D()
    path.moveTo(q[0][0], q[0][1])
    for (let i = 1; i < q.length; i++) path.lineTo(q[i][0], q[i][1])
    const w = s.w ?? 3, g = s.glow ?? 1
    c.strokeStyle = s.color ?? C.cyan; c.setLineDash(s.dash ?? []); c.lineCap = s.cap ?? 'round'
    if (g > 0) {
      c.globalAlpha = a * 0.07 * g; c.lineWidth = w * 7; c.stroke(path)
      c.globalAlpha = a * 0.16 * g; c.lineWidth = w * 3; c.stroke(path)
    }
    c.globalAlpha = a; c.lineWidth = w; c.stroke(path)
    if (s.core ?? g >= 1) { c.globalAlpha = a * 0.75; c.strokeStyle = '#ffffff'; c.lineWidth = w * 0.42; c.stroke(path) }
    c.setLineDash([])
  }
  fill(p: readonly P[], color: string | CanvasGradient, a = 1) {
    const c = this.ctx
    a *= this.alpha
    if (a <= 0.003 || p.length < 3) return
    c.globalAlpha = a; c.fillStyle = color; c.beginPath(); c.moveTo(p[0][0], p[0][1])
    for (let i = 1; i < p.length; i++) c.lineTo(p[i][0], p[i][1])
    c.closePath(); c.fill()
  }
  /** Light hanging from a signal down to its baseline. */
  curtain(p: readonly P[], base: number, color: string, a = 0.25, top?: number) {
    if (p.length < 2) return
    const ys = p.map(q => q[1]), y0 = top ?? Math.min(...ys)
    const g = this.ctx.createLinearGradient(0, y0, 0, base)
    g.addColorStop(0, color); g.addColorStop(1, color + '00')
    this.fill([...p, [p[p.length - 1][0], base], [p[0][0], base]], g, a)
  }
  dot(x: number, y: number, r: number, color = C.white, a = 1, glow = 1) {
    const c = this.ctx
    a *= this.alpha
    if (a <= 0.003 || r <= 0) return
    if (glow > 0) {
      const g = c.createRadialGradient(x, y, 0, x, y, r * 6)
      g.addColorStop(0, color + 'b0'); g.addColorStop(0.25, color + '38'); g.addColorStop(1, color + '00')
      c.globalAlpha = a * glow; c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 6, 0, 7); c.fill()
    }
    c.globalAlpha = a; c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill()
    if (glow > 0) { c.fillStyle = '#ffffff'; c.globalAlpha = a * 0.85; c.beginPath(); c.arc(x, y, r * 0.62, 0, 7); c.fill() }
  }
  width(s: string, o: Lettering = {}) {
    this.ctx.font = `${o.weight ?? 500} ${o.size ?? 28}px ${o.font ?? SANS}`; this.ctx.letterSpacing = `${o.track ?? 0}px`
    const w = this.ctx.measureText(s).width; this.ctx.letterSpacing = '0px'; return w
  }
  text(s: string, x: number, y: number, o: Lettering = {}) {
    const c = this.ctx, a = (o.a ?? 1) * this.alpha, size = o.size ?? 28
    if (a <= 0.003) return
    c.font = `${o.weight ?? 500} ${size}px ${o.font ?? SANS}`; c.letterSpacing = `${o.track ?? 0}px`
    c.textBaseline = o.base ?? 'alphabetic'; c.fillStyle = o.color === C.white ? '#d3dfec' : o.color ?? C.silver
    const rev = o.reveal ?? 1
    if (rev >= 1) {
      c.textAlign = o.align ?? 'left'; c.globalAlpha = a
      if (o.glow) { c.shadowColor = o.color ?? C.silver; c.shadowBlur = o.glow * this.scale }
      c.fillText(s, x, y); c.shadowBlur = 0
    } else if (rev > 0) { // letters rise one after another
      c.textAlign = 'left'
      const w = c.measureText(s).width, x0 = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x, n = s.length
      for (let i = 0; i < n; i++) {
        const u = out(clamp((rev * (n + 6) - i) / 6))
        if (u <= 0) break
        c.globalAlpha = a * u; c.fillText(s[i], x0 + c.measureText(s.slice(0, i)).width, y + (1 - u) * size * 0.28)
      }
    }
    c.letterSpacing = '0px'
  }

  // ------------------------------------------------------------------ mathematics
  texWidth(name: string, size: number) { return EQ[name].w / 1000 * size }
  private placed(name: string, x: number, y: number, size: number, align: Tex['align']) {
    const e = EQ[name]
    if (!e) throw new Error('no equation ' + name)
    const k = size / 1000, x0 = align === 'left' ? x : align === 'right' ? x - e.w * k : x - e.w * k / 2
    return e.g.map(g => ({...g, x: x0 + g.x * k, y: y + g.y * k, s: g.s * k}))
  }
  private glyph(g: {p?: number; r?: number[]; x: number; y: number; s: number}, color: string, a: number, outline = 0) {
    const c = this.ctx
    if (a <= 0.003) return
    c.save(); c.globalAlpha = a; c.translate(g.x, g.y); c.scale(g.s, -g.s)
    if (g.p !== undefined) {
      const q = glyphPath(g.p)
      if (outline > 0 && outline < 1) {
        c.strokeStyle = color; c.lineWidth = 26; c.setLineDash([5200 * outline, 5200]); c.stroke(q); c.setLineDash([])
        c.globalAlpha = a * smooth(clamp(outline * 2 - 1))
      }
      c.fillStyle = color; c.fill(q)
    } else if (g.r) { c.fillStyle = color; c.fillRect(0, 0, g.r[0], g.r[1]) }
    c.restore()
  }
  /** An equation, optionally being written: each symbol is outlined and then filled. */
  tex(name: string, x: number, y: number, size: number, o: Tex = {}) {
    const a = (o.a ?? 1) * this.alpha, gs = this.placed(name, x, y, size, o.align ?? 'center'), n = gs.length, w = o.write ?? 1
    if (a <= 0.003) return
    if (o.glow) { this.ctx.shadowColor = o.color ?? C.white; this.ctx.shadowBlur = o.glow * this.scale }
    gs.forEach((g, i) => {
      const u = w >= 1 ? 1 : clamp((w * (n + 5) - i) / 5)
      if (u > 0) this.glyph(g, o.tint?.(g.c, i) ?? o.color ?? C.white, a, u >= 1 ? 1 : u)
    })
    this.ctx.shadowBlur = 0
  }
  /** One equation turning into another: symbols they share travel, the others dissolve or are written. */
  texMorph(from: string, to: string, u: number, a: [number, number, number], b: [number, number, number], o: Tex = {}) {
    if (u <= 0) return this.tex(from, ...a, o)
    if (u >= 1) return this.tex(to, ...b, o)
    const A = this.placed(from, ...a, o.align ?? 'center'), B = this.placed(to, ...b, o.align ?? 'center'), al = (o.a ?? 1) * this.alpha
    const pair = match(A.map(g => g.c + (g.p ?? '')), B.map(g => g.c + (g.p ?? '')))
    const used = new Set(pair.values()), v = inOut(u)
    A.forEach((g, i) => {
      const j = pair.get(i), col = o.tint?.(g.c, i) ?? o.color ?? C.white
      if (j === undefined) { const f = clamp(1 - u * 2.4); this.glyph({...g, y: g.y - (1 - f) * g.s * 260}, col, al * f); return }
      const h = B[j], lift = Math.sin(Math.PI * v) * Math.min(60, Math.abs(h.x - g.x) * 0.16) * (i % 2 ? 1 : -1)
      this.glyph({...h, x: mix(g.x, h.x, v), y: mix(g.y, h.y, v) + lift, s: mix(g.s, h.s, v)}, col, al)
    })
    B.forEach((g, j) => { if (!used.has(j)) { const f = clamp(u * 2.4 - 1.4); this.glyph({...g, y: g.y + (1 - out(f)) * g.s * 260}, o.tint?.(g.c, j) ?? o.color ?? C.white, al * f) } })
  }
}

/** Longest common subsequence, then any leftovers with the same symbol. */
const matchCache = new Map<string, Map<number, number>>()
function match(a: string[], b: string[]) {
  const key = a.join() + '|' + b.join()
  let m = matchCache.get(key)
  if (m) return m
  const n = a.length, k = b.length, L = Array.from({length: n + 1}, () => new Uint16Array(k + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = k - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
  m = new Map()
  for (let i = 0, j = 0; i < n && j < k;) if (a[i] === b[j]) m.set(i++, j++); else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++
  const used = new Set(m.values())
  a.forEach((c, i) => { if (!m!.has(i)) { const j = b.findIndex((d, q) => d === c && !used.has(q)); if (j >= 0) { m!.set(i, j); used.add(j) } } })
  matchCache.set(key, m)
  return m
}
