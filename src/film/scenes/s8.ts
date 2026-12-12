import physical from '../../data/physical.json'
import {C, type P, morph, rect} from '../ink'
import {at, clamp, during, hit, inOut, inn, keys, keysV, mix, on, out, sceneOf, smooth} from '../timeline'
import {edgesOf, label, mono, serif, trace, type Frame, type SceneDef} from '../kit'
import {LOGIC, onDie, type Shot} from '../world'

/*
 * Mathematics meets silicon.  Names and numbers are those of the proof log (base case 12 steps, induction over 8 states,
 * seven controls), of the differential tests, and of the sign-off reports of run 44727701671.
 */
const CLAIMS: [string, string][] = [['T1', 'every instruction has its exact cost'], ['T2', 'which gaps between outputs can exist'], ['T3', 'reset leads to one known state'], ['T4', 'an input edge is answered after four clocks'], ['T5', 'every wait ends in time']]
const FALSE = ['a wait costs n + 1', 'other steps cost 1', 'an edge step takes at least 4', 'a gap of 2 is impossible', 'a gap of 3 stays impossible after a fault', 'an input edge is answered after three clocks', 'a timeout comes one cycle sooner']
const ws = edgesOf('ws2812b_2led')
const HZ = 0.40, VP: P = [960, 1080 * (1 - HZ)]
/** The n-th state of the chain, on the water, running to the horizon. */
const node = (n: number): {p: P; r: number} => { const z = 1 + n * 0.19 + n * n * 0.006, x = 960 + (-640 + n * 10) / z * 1.15, y = VP[1] + 225 / z; return {p: [x, y], r: 32 / z} }

export const s8: SceneDef = {
  id: 's8', post: 0,
  set(t, s: Shot, w) {
    const a = sceneOf('s8').start, G = at('s8.silicon'), N = at('s8.honesty'), e = sceneOf('s8').end
    const c = s.chip, over = on(t, G - 0.7, 1.4)
    s.sky.horizon = keys(t, [[a, 0.22], [a + 2.5, HZ], [G - 0.8, HZ], [G + 1, 0.62], [N, 0.7]]); s.sky.sea = 1 - over * 0.9; s.sky.stars = 0.9 - 0.5 * over; s.sky.cloud = 0.85; s.sky.sun = [mix(0.5, 0.62, over * (1 - on(t, N, e - N))), s.sky.horizon + 0.015]
    s.sky.glow = mix(0.35 - 0.1 * on(t, a, 2), 0.85, over); s.post.mirror = 0.4 * (1 - over); s.post.dim = mix(0.2 + 0.2 * on(t, a, 2), 0.10, over); s.post.bloom = 0.5; s.post.warm = 0.25 * over; s.post.streak = 0.6 + 0.5 * over
    if (t > G - 0.8) {
      const down = on(t, N - 0.5, 2.6)
      c.show = true; c.opacity = over * (1 - on(t, e - 0.8, 0.8)); c.rise = 1.25 - 1.0 * down; c.lit = 1; c.lum = mix(1.6, 0.75, down); c.height = 1.1; c.tree = 0.9 * (1 - down); c.phase = ((t - G) / 2.2) % 1.8 - 0.2; c.key = [0.5, 0.35, -0.75]; c.keyGain = 0.55
      // low over the placed cells, then up, until the whole die is one drawing
      s.cam.fov = mix(40, 30, down); s.cam.roll = keys(t, [[G - 0.8, -0.05], [G + 5, 0.03], [N, 0]])
      s.cam.pos = keysV(t, [[G - 0.8, [-8.4, 0.75, 4.6]], [G + 3.4, [-6.6, 1.15, 2.8]], [N - 0.4, [-3.4, 2.7, 5.2]], [N + 2.4, [0, 21.5, 0.6]], [e + 2, [0, 22.5, 0.6]]], smooth)
      s.cam.look = keysV(t, [[G - 0.8, [-5.6, 0.55, -1.2]], [G + 3.4, [-4.2, 0.65, -3.0]], [N - 0.4, [-3.4, 0.4, -2.0]], [N + 2.4, [0, 0, 0.1]]], smooth)
      for (let i = 0; i < 1024; i++) w.glowOf[i] = 0.16 + 0.42 * Math.max(0, Math.sin(i * 0.7 + t * 1.6)) ** 8
      void LOGIC
    }
  },
  draw(f) {
    const {t, ink: k, world: w} = f
    const B = at('s8.believe'), I = at('s8.induct'), base = at('s8.induct', 1), step = at('s8.induct', 2), next = at('s8.induct', 3), ever = at('s8.induct', 4), R = at('s8.controls'), A = at('s8.agree'), G = at('s8.silicon'), N = at('s8.honesty'), e = sceneOf('s8').end
    void B; void serif

    // --- the claims, and the chain of states they hold on
    const cl = on(t, I - 0.2, 0.8), off = 1 - on(t, A - 0.6, 0.8)
    if (cl > 0 && off > 0) k.group({a: off}, () => {
      const side = on(t, R - 0.5, 1.0)
      CLAIMS.forEach(([n, s], i) => { const u = on(t, I + i * 0.3, 0.8), y = 170 + i * 70, x = mix(620, 170, side); label(k, n, x, y, {size: 34, color: C.green, weight: 600, a: u}); label(k, s, x + 78, y, {size: 31, color: C.white, a: u, reveal: u, track: 0.5}); if (u > 0) k.line([[x - 44, y - 12], [x - 34, y - 2], [x - 16, y - 24]], {color: C.green, w: 3.4, to: on(t, ever + 0.1 + i * 0.12, 0.5), glow: 0.8}) })
      const N0 = 60, chain = on(t, I + 0.8, 1.6, smooth)
      const known = t < step ? 12 * on(t, base - 0.1, 1.3, x => x) : t < next ? 12 : t < ever - 0.1 ? 12 + on(t, next - 0.1, 0.7) : 13 + on(t, ever - 0.1, 2.2, inn) * 50
      for (let n = Math.min(N0, Math.floor(chain * N0)); n >= 0; n--) {
        const {p, r} = node(n), yes = clamp(known - n), j = n + 1 <= N0 ? node(n + 1) : null
        if (j) { const ok = clamp(known - n - 1); k.line([p, j.p], {color: ok > 0 ? C.green : C.steel, w: Math.max(1, r * 0.14), a: 0.4 + 0.5 * ok, glow: ok * 0.6, core: false}) }
        const ring = Array.from({length: 33}, (_, q) => [p[0] + r * 1.25 * Math.cos(q / 16 * Math.PI), p[1] + r * 0.5 * Math.sin(q / 16 * Math.PI)] as P)
        k.fill(ring, yes > 0 ? C.green : '#16202e', yes > 0 ? 0.18 + 0.4 * yes : 0.8); k.line(ring, {color: yes > 0 ? C.green : C.steel, w: Math.max(1, r * 0.1), a: 0.5 + 0.5 * yes, glow: yes, core: false})
        if (yes > 0 && r > 4) k.line([[p[0], p[1]], [p[0], p[1] - r * 2.4 * out(yes)]], {color: C.green, w: Math.max(1, r * 0.12), a: 0.8, glow: 0.8})
      }
      // reset, and the window of eight that proves the ninth
      const r0 = node(0).p, rs = during(t, base - 0.2, ever, 0.5, 0.5); label(k, 'reset', r0[0], r0[1] + 52, {align: 'center', size: 28, color: C.green, a: rs})
      const wi = during(t, step - 0.1, ever + 0.6, 0.6, 0.5)
      if (wi > 0) { const sl = 4 + on(t, next - 0.1, 0.7), p0 = node(sl), p1 = node(sl + 7.4); const q: P[] = [[p0.p[0] - p0.r * 1.8, p0.p[1] + p0.r * 0.95], [p0.p[0] + p0.r * 1.9, p0.p[1] + p0.r * 0.95], [p1.p[0] + p1.r * 2, p1.p[1] - p1.r * 0.9], [p1.p[0] - p1.r * 1.8, p1.p[1] - p1.r * 0.9]]; k.line([...q, q[0]], {color: C.amber, w: 2.4, a: wi}); k.tex('ind1', 1330, 800, 50, {a: wi, write: on(t, step, 2.4, smooth), color: C.white}); label(k, 'eight states in a row force the next', 1330, 862, {align: 'center', size: 26, a: wi * on(t, next - 0.2, 0.6)}) }
      const al = during(t, ever, R + 0.2, 0.7, 0.5); k.tex('ind2', 1330, 800, 76, {a: al, write: on(t, ever, 1.2, smooth), color: C.green})
      // seven false claims
      FALSE.forEach((s, i) => { const u = on(t, R - 0.3 + i * 0.13, 0.5), x = 1080, y = 150 + i * 62; if (u <= 0) return; label(k, s, x, y, {size: 28, color: C.silver, a: u, track: 0.3}); const z = on(t, R + 1.0 + i * 0.2, 0.35, out), ww = k.width(s, {size: 28, track: 0.3}); k.line([[x - 14, y - 9], [x + ww + 14, y - 9]], {color: C.rose, w: 3.4, to: z}); if (z > 0) k.line([[x - 52, y - 22], [x - 30, y]], {color: C.rose, w: 4, to: z}), k.line([[x - 30, y - 22], [x - 52, y]], {color: C.rose, w: 4, to: z}) })
    })

    // --- three descriptions of one machine
    const ag = on(t, A - 0.1, 0.8) * (1 - on(t, G - 0.9, 0.7))
    if (ag > 0) k.group({a: ag}, () => {
      const join = on(t, at('s8.agree', 4) - 0.3, 1.3), names = ['model', 'hardware description', 'signed-off netlist'], cols = [C.cyan, C.violet, C.amber]
      names.forEach((n, i) => {
        const a0 = at('s8.agree', i + 1) - 0.4, h = on(t, a0, 1.6, x => x), y = mix(230 + i * 150, 380, join), run = (t - A) * 46
        trace(k, ws, {t0: 14500 + run, t1: 15050 + run, x0: 560, x1: 1800, y, h: 92, head: 14500 + run + 550 * h, color: join > 0.97 ? C.white : cols[i], w: 3.2, a: join > 0.97 && i ? 0 : 0.95, spark: 1})
        label(k, n, 510, y - 34, {align: 'right', size: 31, color: cols[i], a: clamp(h * 4) * (1 - join)})
      })
      const c = on(t, at('s8.agree', 4) + 0.2, 3.0, x => 1 - (1 - x) ** 3)
      if (c > 0) { mono(k, Math.round(154065 * c).toLocaleString('en-US'), 960, 640, {size: 120, align: 'center', color: C.white, a: clamp(c * 5)}); label(k, 'cycles, every pin equal', 960, 706, {align: 'center', size: 31, a: clamp(c * 3)}) }
    })

    // --- what it became
    const g = on(t, G + 0.2, 0.8) * (1 - on(t, N - 0.4, 0.6))
    if (g > 0) {
      const items: [string, string, number][] = [['9,409', 'cells', at('s8.silicon', 1)], ['346.9 mm', 'of wire', at('s8.silicon', 2)], ['50 MHz', 'setup slack 6.6 ns, timing analysis', at('s8.silicon', 3)]]
      items.forEach(([v, s, at0], i) => { const u = on(t, at0 - 0.1, 0.8, out), x = [330, 870, 1340][i]; k.text(v, x, 190 + (1 - u) * 26, {font: '"Chakra Petch", sans-serif', size: 84, weight: 600, color: C.white, a: g * u, align: 'left'}); label(k, s, x + 4, 238 + (1 - u) * 26, {size: 28, color: C.white, a: g * u}) })
    }
    // --- and what it is not yet
    const n = on(t, N + 0.9, 1.4) * (1 - on(t, e - 0.7, 0.7))
    if (n > 0) {
      const [W0, H0] = [1724.16, 710.64], q = [[0, 0], [W0, 0], [W0, H0], [0, H0]].map(([x, y]) => w.chipPoint(onDie(x, y))), box = [...q, q[0]]
      k.line(box, {color: C.white, w: 2.4, to: n, a: n, dash: [14, 10], glow: 0.6, core: false})
      label(k, '1,724 µm', (q[0][0] + q[1][0]) / 2, q[0][1] - 22, {align: 'center', size: 28, color: C.silver, a: n}); label(k, '711 µm', q[1][0] + 24, (q[1][1] + q[2][1]) / 2, {size: 28, color: C.silver, a: n})
      label(k, 'a qualified design, not yet a fabricated chip', 960, q[2][1] - 46, {align: 'center', size: 36, color: C.white, a: n, reveal: on(t, N + 0.9, 1.4)})
    }
    void morph; void rect; void physical; void hit; void inOut; void ({} as Frame)
  },
}
