import programs from '../data/programs.json'
import {decode, hex} from '../sim/engine'
import {runTrace, type Trace} from '../sim/trace'
import {C, MONO, SANS, SERIF, W, type Ink, type P, rect, wave} from './ink'
import {DURATION, at, clamp, inOut, keys, mix, on, out, sceneOf, smooth} from './timeline'
import type {Shot, World} from './world'

/** What a scene gets: the drawing sheet, the 3D picture and the film time. */
export interface Frame {t: number; ink: Ink; world: World; s: Shot}
export interface SceneDef {
  id: string
  /** Seconds the drawing begins before, and lives on after, the scene's own span. */
  pre?: number; post?: number
  /** Sky, camera and chip. */
  set?(t: number, s: Shot, world: World): void
  draw(f: Frame): void
}

// ---------------------------------------------------------------- verified signals
interface Prog {id: string; words: number[]; source: string; inputs: number[][]; haltedAt: number; reference: {events: number[][]}}
const byId = new Map((programs as unknown as {programs: Prog[]}).programs.map(p => [p.id, p]))
export const prog = (id: string) => byId.get(id)!
/** Edges [cycle, level] of one pin, from the reference trace of the repository's model. */
export function edgesOf(id: string, pin = 0, released = 1): [number, number][] {
  const o: [number, number][] = []
  for (const [i, oe, v] of prog(id).reference.events) { const l = (oe >> pin) & 1 ? (v >> pin) & 1 : released; if (!o.length || o[o.length - 1][1] !== l) o.push([i, l]) }
  return o
}
/** Level on the shared 1-Wire bus, which the chip and the slave model both pull low. */
export function busOf(id: string): [number, number][] {
  const o: [number, number][] = []
  for (const [i, v] of prog(id).inputs) { const l = v & 1; if (!o.length || o[o.length - 1][1] !== l) o.push([i, l]) }
  return o
}
const traces = new Map<string, Trace>()
export function traceOf(id: string) {
  let t = traces.get(id)
  if (!t) { const p = prog(id); traces.set(id, t = runTrace(p.words, p.inputs, p.haltedAt + 60)) }
  return t
}

// ---------------------------------------------------------------- the sky over the whole film
/** Night to dawn, once, from the first second to the last. */
export function heavens(t: number, s: Shot) {
  const S = (id: string) => sceneOf(id).start
  s.sky.dawn = keys(t, [[0, 0], [S('s3'), 0.02], [S('s5'), 0.1], [S('s6'), 0.2], [S('s7'), 0.3], [S('s8'), 0.36], [at('s8.silicon'), 0.62], [S('s9'), 0.82], [DURATION, 1]], u => u)
  s.sky.pan = t * 0.011
  s.sky.tall = keys(t, [[S('s4'), 1], [S('s5'), 0.7], [S('s6'), 0.5], [S('s8'), 0.42], [S('s9'), 0.3], [at('s9.one'), 0.2]], u => u)
}

// ---------------------------------------------------------------- small drawn parts
export const label = (k: Ink, s: string, x: number, y: number, o: Parameters<Ink['text']>[3] = {}) => k.text(s, x, y, {font: SANS, weight: 500, track: 1.2, color: C.silver, ...o, size: Math.max(24, o.size ?? 26)})
export const serif = (k: Ink, s: string, x: number, y: number, o: Parameters<Ink['text']>[3] = {}) => k.text(s, x, y, {font: SERIF, size: 44, weight: 500, color: C.white, ...o})
export const mono = (k: Ink, s: string, x: number, y: number, o: Parameters<Ink['text']>[3] = {}) => k.text(s, x, y, {font: MONO, size: 26, weight: 500, color: C.white, ...o})

/** A measured distance: two ticks and a line that opens from its middle. */
export function span(k: Ink, x0: number, x1: number, y: number, u: number, o: {color?: string; tick?: number; w?: number; a?: number} = {}) {
  if (u <= 0) return
  const m = (x0 + x1) / 2, e = out(clamp(u)), a = mix(m, x0, e), b = mix(m, x1, e), h = (o.tick ?? 9) * e, st = {color: o.color ?? C.silver, w: o.w ?? 1.6, a: o.a ?? 1, glow: 0.4, core: false}
  k.line([[a, y], [b, y]], st); k.line([[a, y - h], [a, y + h]], st); k.line([[b, y - h], [b, y + h]], st)
}
/** A note tied to a point by a thin bent line. */
export function note(k: Ink, from: P, to: P, text: string, u: number, o: {color?: string; size?: number; sub?: string; align?: 'left' | 'right'; a?: number} = {}) {
  if (u <= 0) return
  const right = (o.align ?? (to[0] >= from[0] ? 'left' : 'right')) === 'left', dir = right ? 1 : -1, a = o.a ?? 1
  k.line([from, [to[0] - dir * 34, to[1]], to], {color: o.color ?? C.steel, w: 1.5, a: a * 0.9, to: smooth(clamp(u * 1.6)), glow: 0.5, core: false})
  k.dot(from[0], from[1], 3.2, o.color ?? C.silver, a * clamp(u * 4), 0.7)
  const v = clamp(u * 1.7 - 0.6)
  label(k, text, to[0] + dir * 12, to[1] + 8, {align: right ? 'left' : 'right', size: o.size ?? 26, color: C.white, a: a * clamp(v * 3), reveal: v})
  if (o.sub) label(k, o.sub, to[0] + dir * 12, to[1] + 40, {align: right ? 'left' : 'right', size: 21, color: C.steel, a: a * smooth(v), track: 0.4})
}
/** Sixteen bits of an instruction word, most significant first; the operation is in the top four. */
export function word(k: Ink, v: number, x: number, y: number, size: number, u: number, o: {gap?: number; a?: number; color?: string} = {}) {
  const gap = o.gap ?? size * 0.22, a = o.a ?? 1
  for (let i = 0; i < 16; i++) {
    const q = clamp(u * 2.2 - i / 16 * 1.2)
    if (q <= 0) continue
    const b = (v >>> (15 - i)) & 1, e = out(q), s = size * e, cx = x + i * (size + gap) + size / 2, cy = y + size / 2, col = o.color ?? (i < 4 ? C.amber : C.cyan)
    const r = rect(cx - s / 2, cy - s / 2, s, s)
    if (b) { k.fill(r, col, a * 0.92); k.line(r, {color: col, w: 1.2, a: a * 0.7, glow: 1.1, core: false}) } else k.line(r, {color: col, w: 1.3, a: a * 0.6, glow: 0, core: false})
  }
}
export const wordWidth = (size: number, gap = size * 0.22) => 16 * size + 15 * gap
/** One line of assembly. */
export function asm(k: Ink, text: string, x: number, y: number, o: {a?: number; size?: number; reveal?: number; color?: string; now?: number} = {}) {
  const [op, ...rest] = text.split(' '), size = o.size ?? 34, a = o.a ?? 1
  mono(k, op, x, y, {size, a, reveal: o.reveal, color: o.color ?? C.amber, weight: 500})
  mono(k, rest.join(' '), x + k.width(op + ' ', {size, font: MONO, weight: 500}), y, {size, a, reveal: o.reveal === undefined ? undefined : clamp(o.reveal * 1.4 - 0.4), color: C.white})
}
export {decode, hex}

/** A level line that is drawn up to its moving head, with the head lit. */
export function trace(k: Ink, e: readonly (readonly [number, number])[], o: {t0: number; t1: number; x0: number; x1: number; y: number; h: number; head?: number; color?: string; w?: number; a?: number; fill?: number; slope?: number; spark?: number}) {
  const X = (c: number) => o.x0 + (c - o.t0) / (o.t1 - o.t0) * (o.x1 - o.x0), end = Math.min(o.head ?? o.t1, o.t1)
  if (end <= o.t0) return X
  const p = wave(e, o.t0, end, X, o.y - o.h, o.y, o.slope ?? 5), col = o.color ?? C.cyan, a = o.a ?? 1
  if (o.fill) k.curtain(p, o.y, col, a * o.fill, o.y - o.h)
  k.line(p, {color: col, w: o.w ?? 3.2, a})
  if (o.spark && end < o.t1) { const q = p[p.length - 1]; k.dot(q[0], q[1], 4.5, C.white, a * o.spark); k.dot(q[0], q[1], 7, col, a * 0.6 * o.spark) }
  return X
}

// ---------------------------------------------------------------- the name, as a signal
const LETTERS: P[][] = [
  [[0, 1], [0, 0], [0.56, 0], [0.56, 1], [0.56, 0], [1.12, 0], [1.12, 1]],
  [[0, 1], [0, 0], [0.96, 0], [0.96, 1], [0, 1]],
  [[0, 1], [0, 0], [0.92, 0], [0.92, 0.52], [0, 0.52], [0.4, 0.52], [0.96, 1]],
  [[0, 1], [0, 0], [0.92, 0], [0.92, 0.52], [0, 0.52]],
  [[0, 0], [0, 1], [0, 0.5], [0.94, 0.5], [0.94, 0], [0.94, 1]]]
const ADV = [1.12, 0.96, 0.96, 0.92, 0.94], GAP = 0.46
export const NAME_WIDTH = ADV.reduce((a, b) => a + b) + 4 * GAP
/** MORPH, traced letter by letter by the pulse.  u 0…1 writes it. */
export function wordmark(k: Ink, cx: number, y: number, size: number, u: number, o: {a?: number; w?: number; color?: string} = {}) {
  let x = cx - NAME_WIDTH * size / 2
  LETTERS.forEach((l, i) => {
    const p = l.map(([a, b]) => [x + a * size, y + b * size] as P), v = clamp(u * 1.9 - i * 0.22), q = inOut(v)
    k.line(p, {color: o.color ?? '#c3d2e2', w: o.w ?? size * 0.075, to: q, a: o.a ?? 1, glow: 0.5, core: false, cap: 'square'})
    if (v > 0 && v < 1) { const c = [...p]; const L = k.raw; void L; k.dot(...head(c, q), size * 0.05, C.cyan, 1) }
    x += (ADV[i] + GAP) * size
  })
}
function head(p: P[], u: number): [number, number] {
  const d = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1])), L = d.reduce((a, b) => a + b, 0)
  let s = u * L
  for (let i = 0; i < d.length; i++) { if (s <= d[i]) return [mix(p[i][0], p[i + 1][0], s / d[i]), mix(p[i][1], p[i + 1][1], s / d[i])]; s -= d[i] }
  return [p[p.length - 1][0], p[p.length - 1][1]]
}

/** A distant watcher on the water, seen from behind: shape only, lit from the front. */
export function figure(k: Ink, x: number, y: number, h: number, a: number, t: number, rim = '#9fe9ff') {
  if (a <= 0) return
  const c = k.raw, s = h / 100, sway = Math.sin(t * 1.1) * 1.6
  const body = (g: CanvasRenderingContext2D) => {
    g.beginPath()
    g.moveTo(-4.5, -1); g.lineTo(-5.2, -34)                                                    // left leg
    g.lineTo(-11 + sway * 0.4, -31); g.bezierCurveTo(-11, -46, -10.5, -58, -9.5, -70)          // coat hem and side
    g.bezierCurveTo(-9, -78, -5, -80.5, -2.4, -81.5); g.lineTo(-2.4, -84)                      // shoulder, neck
    g.bezierCurveTo(-6.2, -87, -6.4, -97, 0, -98.5); g.bezierCurveTo(6.4, -97, 6.2, -87, 2.4, -84)
    g.lineTo(2.4, -81.5); g.bezierCurveTo(5, -80.5, 9, -78, 9.5, -70)
    g.bezierCurveTo(10.5, -58, 11.5, -46, 14 + sway, -30 + Math.abs(sway) * 0.4); g.lineTo(5.2, -34); g.lineTo(4.5, -1); g.lineTo(1.4, -1); g.lineTo(0.6, -32); g.lineTo(-0.6, -32); g.lineTo(-1.4, -1)
    g.closePath()
  }
  c.save(); c.translate(x, y); c.scale(s, s)
  c.globalAlpha = a; c.fillStyle = '#020308'; body(c); c.fill()
  c.globalAlpha = a * 0.55; c.strokeStyle = rim; c.lineWidth = 0.9; c.stroke()
  c.restore()
}
export const full: [number, number] = [0, W]
export {on}
