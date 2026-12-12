import replay from '../../data/replay.json'
import {C, type P, rect} from '../ink'
import {at, clamp, hit, keys, keysV, mix, on, sceneOf, smooth} from '../timeline'
import {asm, label, mono, span, trace, type SceneDef} from '../kit'
import {LOGIC, onDie, type Shot} from '../world'

/*
 * Capture, and replay.  The three records, the program and the replayed edges are the repository's recorded example.  It
 * was checked against the verified model only, and the picture says so.
 */
const REC = replay.capture.slots.map(s => ({level: s[0], changed: s[1], tick: s[2]})), LINES = replay.assembly.trim().split('\n')
const IN: [number, number][] = REC.map(r => [r.tick, r.level]), OUT: [number, number][] = replay.verification.observed.map(o => [o.cycle + 7, o.value])

export const s7: SceneDef = {
  id: 's7', post: 0,
  set(t, s: Shot, w) {
    const a = sceneOf('s7').start, K = at('s7.compile'), O = at('s7.overlay'), e = sceneOf('s7').end, c = s.chip
    s.sky.horizon = keys(t, [[a, 0.52], [a + 2, 0.46], [O, 0.3], [e, 0.22]]); s.sky.stars = 0.8; s.sky.cloud = 0.75; s.sky.sun = [mix(0.74, 0.5, on(t, a, 3)), s.sky.horizon + 0.02 * (1 - on(t, a, 3))]; s.sky.glow = 0.5 - 0.15 * on(t, a, 3); s.sky.sea = 1; s.post.mirror = keys(t, [[O, 0.2], [O + 2, 0.6]])
    c.show = t < O + 1.2; c.opacity = 1 - on(t, O - 0.6, 1.4); c.rise = 1; c.lit = 1; c.lum = 1.3; c.focus = 'capture'; c.focusBy = 0.8 * on(t, a + 0.6, 1.2)
    s.cam.fov = 36; s.cam.pos = keysV(t, [[a - 0.3, [LOGIC[0] + 1.6, 6.2, LOGIC[2] + 10.2]], [a + 2.6, [LOGIC[0] + 2.4, 6.4, LOGIC[2] + 8.6]], [K, [LOGIC[0] + 2.8, 6.2, LOGIC[2] + 8.2]], [O + 1, [LOGIC[0] + 4.0, 4.4, LOGIC[2] + 9.4]]])
    s.cam.look = keysV(t, [[a - 0.3, [LOGIC[0] + 0.4, 2.3, LOGIC[2]]], [a + 2.6, [LOGIC[0] + 2.0, 1.7, LOGIC[2]]], [O + 1, [LOGIC[0] + 2.4, 3.6, LOGIC[2]]]])
    s.post.bloom = 0.5; s.post.dim = 0.2
    // the records, in the flip-flops that hold them: level, changed and time stamp of each slot
    REC.forEach((_, i) => { const u = on(t, recAt(i), 0.4); if (u > 0) for (let b = 0; b < 32; b++) { const r = REC[i], bits = r.level | r.changed << 8 | r.tick << 16, f = u * 0.8 + hit(t, recAt(i), 0.5); if ((bits >>> b) & 1) setBit(w, i * 32 + b, f) } })
  },
  draw({t, ink: k, world: w}) {
    const a = sceneOf('s7').start, K = at('s7.compile'), O = at('s7.overlay'), H = at('s7.honest'), e = sceneOf('s7').end, gaps = at('s7.overlay', 2)
    const over = on(t, O - 0.2, 1.5), per = mix(46, 70, over), x0 = mix(250, 220, over), X = (c: number) => x0 + c * per, y = mix(270, 400, over), bye = 1 - on(t, e - 0.8, 0.8)
    k.group({a: bye}, () => {
      // what the pin saw
      const u = on(t, a + 0.3, at('s7.listen', 1) + 2.6 - a - 0.3, x => x), head = keys(t, [[a + 0.4, 0], [recAt(0), 7], [recAt(1), 13], [recAt(2), 19], [recAt(2) + 0.6, 22]], x => x)
      trace(k, IN, {t0: 0, t1: 24, x0: X(0), x1: X(24), y, h: 110, head: mix(head, 24, over), color: C.cyan, w: 4, fill: 0.16, spark: 1 - over})
      label(k, over > 0.5 ? 'captured' : 'input', X(0) - 26, y - 40, {align: 'right', size: 28, color: C.cyan, a: clamp(u * 8)})
      // three small records
      REC.forEach((r, i) => {
        const v = on(t, recAt(i), 0.9), o = on(t, K + 0.1 + i * 0.12, 0.9) , al = v * (1 - on(t, O - 0.7, 0.6))
        if (al <= 0) return
        const x = mix(X(r.tick), 300 + i * 290, v), yy = mix(y, 470, v), b = rect(x - 120, yy - 54, 240, 108), slot = w.chipPoint(w.place('trace_events', Math.min(i * 32 + 16, 95), 0.15))
        k.line([[X(r.tick), y + 10], [X(r.tick), y + 24]], {color: C.amber, w: 3, a: al})
        k.line([[x, yy + 54], [x, yy + 90], [slot[0], slot[1] - 90], slot], {color: C.violet, w: 1.8, to: v, a: 0.6 * al * (1 - o * 0.6), glow: 0.5, core: false})
        k.fill(b, '#070c16', 0.82 * al); k.line(b, {color: C.violet, w: 2, to: v, a: al, glow: 0.7, core: false})
        mono(k, r.level ? 'high' : 'low', x - 100, yy - 12, {size: 27, color: C.white, a: al}); mono(k, 'pin 0', x + 100, yy - 12, {size: 27, align: 'right', color: C.silver, a: al})
        mono(k, 'tick ' + r.tick, x - 100, yy + 34, {size: 30, color: C.amber, a: al * (1 - o)}); mono(k, 'time ' + (r.tick - 7), x - 100, yy + 34, {size: 30, color: C.amber, a: al * o})
      })
      // the moments, written back as a program
      const p = on(t, K + 0.5, 2.4, x => x), pa = 1 - on(t, O - 0.5, 0.8)
      if (p > 0 && pa > 0) LINES.forEach((l, i) => { const v = clamp(p * 2 - i * 0.16); if (v > 0) { mono(k, String(i), 1330, 250 + i * 58, {size: 24, align: 'right', color: C.steel, a: v * pa}); asm(k, l, 1366, 250 + i * 58, {size: 36, reveal: v, a: pa, color: l.startsWith('WAIT') ? C.violet : C.amber}) } })
      // replayed, and laid over
      const r = on(t, O + 0.5, 1.7, x => x), lay = on(t, at('s7.overlay', 1), 1.2)
      if (r > 0) {
        const yy = mix(640, y, lay)
        trace(k, OUT, {t0: 0, t1: 24, x0: X(0), x1: X(24), y: yy, h: 110, head: 24 * r, color: C.amber, w: 3, spark: 1, a: 0.9})
        label(k, 'replayed', X(0) - 26, mix(yy - 40, y - 2, lay), {align: 'right', size: 28, color: C.amber, a: clamp(r * 4)})
        const g = on(t, gaps - 0.2, 0.9)
        ;[[7, 13], [13, 19]].forEach(([p0, q], i) => { const v = clamp(g * 1.5 - i * 0.5); span(k, X(p0) + 4, X(q) - 4, y + 48, v, {color: C.white, w: 2.6, tick: 12}); k.tex('six', (X(p0) + X(q)) / 2, y + 128, 78, {a: v, write: v}) })
      }
      label(k, 'shown on the verified model; hardware comparison of replay is still pending', 960, 690, {align: 'center', size: 27, color: C.silver, a: on(t, H + 0.2, 0.8)})
      void smooth; void onDie; void ({} as P)
    })
  },
}
const recAt = (i: number) => [at('s7.listen', 1) + 0.5, at('s7.listen', 2) + 0.2, at('s7.listen', 3) + 0.1][i] + i * 0.35
function setBit(w: {reg(n: string, v: number, width: number, high?: number, low?: number): void; glowOf: Float32Array}, bit: number, v: number) { base ??= probe(w); if (bit < 256) w.glowOf[base + bit] = v }
let base: number | undefined
/** Index of the first capture flip-flop among the lit ones. */
function probe(w: {reg(n: string, v: number, width: number, high?: number, low?: number): void; glowOf: Float32Array}) { const keep = w.glowOf.slice(); w.glowOf.fill(0); w.reg('trace_events', 1, 1, 1, 0); const i = w.glowOf.indexOf(1); w.glowOf.set(keep); return i }
