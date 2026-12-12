import {C, type P, rect} from '../ink'
import {at, clamp, during, hit, inOut, keys, keysV, mix, on, out, sceneOf, smooth, until} from '../timeline'
import {label, span, type Frame, type SceneDef} from '../kit'
import {WINDOWS, type Shot} from '../world'

/*
 * The mathematics of time.  The window is T0H of the WS2812B data sheet, the six inequalities and the optimum are those
 * of the repository's certificate, and the number of surviving points is counted in tests/facts.test.ts.
 */
const X = (n: number) => 180 + n * 50, AY = 640
const cutTimes = () => { const a = at('s5.cut', 1), b = at('s5.cut', 2), c = at('s5.cut', 3), d = at('s5.cut', 4); const g = (d - c - 0.5) / 4; return [a, b, c, c + g, c + 2 * g, c + 3 * g] }

export const s5: SceneDef = {
  id: 's5',
  set(t, s: Shot) {
    const a = sceneOf('s5').start, L = at('s5.lattice'), O = at('s5.optimum'), N = at('s5.empty'), e = sceneOf('s5').end
    const deep = on(t, L - 0.4, 1.6) * (1 - on(t, N - 0.5, 1.2))
    s.sky.horizon = keys(t, [[a, 0.5], [a + 2, 0.2], [L - 0.4, 0.2], [L + 1.4, 0.32], [N - 0.5, 0.32], [N + 1, 0.2]]); s.sky.stars = 0.9; s.sky.cloud = 0.75 * on(t, a, 2); s.sky.sun = [0.5, s.sky.horizon]; s.sky.glow = 0.22; s.post.dim = 0
    s.sky.sea = on(t, a, 2); s.post.mirror = 0.6 * on(t, a, 2); s.post.bloom = 0.5; s.sky.tint = [0.004 * deep, 0.002 * deep, 0.012 * deep]
    const l = s.lattice
    l.show = t > L - 0.5 && t < N + 1; l.opacity = on(t, L - 0.2, 0.8) * (1 - on(t, N - 0.6, 0.9)); l.grow = on(t, L + 0.1, 3.0, smooth); l.s = 2.35
    l.cuts = cutTimes().map(c => on(t, c - 0.1, 1.0)); l.survivors = on(t, at('s5.cut', 4) - 0.4, 1.0); l.pulse = on(t, O - 0.1, 1.2) * (0.8 + 0.2 * Math.sin(t * 3))
    l.ry = -0.62 + 0.055 * (t - L); l.rx = 0; l.pos = [-2.6, 0.5, 0]
    s.cam.fov = 30; s.cam.look = keysV(t, [[L, [0, 0.2, 0]], [O - 0.6, [0, 0.2, 0]], [O + 2.0, [-1.4, 0.35, 0]]])
    s.cam.pos = keysV(t, [[L - 0.5, [0.0, 2.2, 26]], [L + 2.6, [0, 4.0, 19.5]], [O - 0.6, [0, 5.4, 18.5]], [O + 2.0, [-1.0, 3.4, 11.5]], [N + 0.5, [-1.2, 3.0, 10.5]]])
    void e
  },
  draw(f) {
    const {t} = f, L = at('s5.lattice'), N = at('s5.empty')
    if (t < L + 1.2) axis(f)
    if (t > L - 0.6 && t < N + 0.6) space(f)
    if (t > N - 0.5) empty(f)
  },
}

function axis({t, ink: k}: Frame) {
  const a = sceneOf('s5').start, cut = at('s5.ticks', 1), twenty = at('s5.ticks', 3), W = at('s5.window'), w1 = at('s5.window', 1), w2 = at('s5.window', 2), w3 = at('s5.window', 3), w5 = at('s5.window', 5)
  const A = at('s5.affine'), a1 = at('s5.affine', 1), a2 = at('s5.affine', 2), L = at('s5.lattice')
  const bye = 1 - on(t, L - 0.4, 1.2)
  k.group({a: bye, y: 0}, () => {
    // continuous time: a line without parts; then the clock strikes it
    const line = on(t, a - 0.2, 1.6), whole = 1 - on(t, cut + 0.2, 1.5)
    k.line([[mix(960, 60, line), AY], [mix(960, 1860, line), AY]], {color: C.white, w: mix(1.6, 4, whole), a: 0.35 + 0.6 * whole, glow: whole})
    if (whole > 0.01) { const g = (t * 0.32) % 1; for (let i = 0; i < 5; i++) { const x = mix(60, 1860, (g + i / 5) % 1); k.dot(x, AY, 3, C.cyan, 0.5 * whole * line) } }
    const num = on(t, at('s5.window', 2) - 0.2, 1.0)
    for (let n = 0; n <= 33; n++) {
      const u = on(t, cut + 0.1 + n * 0.035, 0.35, out), strike = hit(t, cut + 0.1 + n * 0.035, 0.35), inside = n >= 13 && n <= 27, lit = inside ? on(t, w3 + 0.7 + (n - 13) * 0.05, 0.5) : 0
      if (u <= 0) continue
      k.line([[X(n), AY - 16 * u - 60 * strike], [X(n), AY + 16 * u + 30 * strike]], {color: lit > 0 ? C.amber : C.cyan, w: 2 + strike * 2 + lit, a: 0.75, glow: 0.5 + strike})
      if (lit > 0) k.dot(X(n), AY, 8 * lit, C.amber)
      if (num > 0 && (n % 5 === 0 || n === 13 || n === 27)) label(k, String(n), X(n), AY + 58, {align: 'center', size: n === 13 || n === 27 ? 40 : 26, color: n === 13 || n === 27 ? C.amber : C.steel, a: num * (n === 13 || n === 27 ? on(t, w5 - 0.3, 0.6) : n === 15 || n === 25 ? 1 - on(t, w5 - 0.3, 0.6) : 1), weight: 600, track: 0})
    }
    const eqy = 190, tw = on(t, W - 0.3, 0.8)
    const cont = on(t, a + 0.4, 1.0, smooth), disc = on(t, cut + 0.5, 1.3, x => x)
    if (tw < 1) { if (disc <= 0) k.tex('cont', 960, eqy + 60, 84, {write: cont, a: 1 - tw}); else k.texMorph('cont', 'disc', disc, [960, eqy + 60, 84], [960, eqy + 60, 84], {a: 1 - tw}) }
    const tt = on(t, twenty - 0.5, 0.8) * (1 - on(t, W, 0.6))
    if (tt > 0) { span(k, X(16) + 3, X(17) - 3, AY - 66, tt, {color: C.amber, w: 2.6}); k.tex('T', X(16.5), AY - 108, 56, {write: tt, color: C.amber, a: tt}) }

    // a window, first in nanoseconds, then in whole cycles
    const win = on(t, w1 + 0.2, 1.4), snap = on(t, w3 - 0.1, 0.8, inOut)
    if (win > 0) {
      const lo = mix(12.5, 13, snap), hi = mix(12.5, mix(27.5, 27, snap), win), b = rect(X(lo), AY - 190, X(hi) - X(lo), 190)
      k.fill(b, C.amber, 0.10 + 0.08 * hit(t, w3 + 0.5, 0.6)); for (const x of [lo, hi]) k.line([[X(x), AY - 215], [X(x), AY + 22]], {color: C.amber, w: 3, a: clamp(win * 3)})
      const ns = (1 - on(t, w2 + 0.3, 0.7)) * clamp(win * 2)
      label(k, '250 ns', X(12.5), AY - 232, {align: 'center', size: 30, color: C.amber, a: ns}); label(k, '550 ns', X(27.5), AY - 232, {align: 'center', size: 30, color: C.amber, a: ns * clamp(win * 3 - 2)})
    }
    // the pulse whose end must fall inside it
    const pu = on(t, W + 0.1, 1.4), x = t < A ? keys(t, [[W, 3], [W + 1.5, 20], [w1 + 0.4, 13.5], [w2 - 0.3, 26.5], [w3 + 1, 20], [A, 20]]) : 4 + Math.round(keys(t, [[A, 16], [a2 + 0.4, 16], [a2 + 1.3, 9], [a2 + 2.6, 23], [L - 0.4, 16]], smooth))
    if (pu > 0) { const p: P[] = [[60, AY - 28], [X(0) - 3, AY - 28], [X(0) + 3, AY - 150], [X(x) - 3, AY - 150], [X(x) + 3, AY - 28], [1860, AY - 28]]; k.curtain([[X(0), AY - 150], [X(x), AY - 150]], AY - 28, C.cyan, 0.22 * pu, AY - 150); k.line(p, {color: C.cyan, w: 4, to: pu, a: 0.95}) }
    // inequalities
    const q = (at0: number, d = 1.1) => on(t, at0, d, v => v), E: [number, number, number] = [960, eqy, 78], col = {tint: (c: string) => c === '394' ? C.cyan : c === '1D465' ? C.violet : undefined}
    const s1 = q(w2 - 0.1), s2 = q(w3 - 0.1), s3 = q(w5 - 0.7), s4 = q(a2 - 0.2), write = on(t, w1 - 0.2, 1.6, smooth)
    const last = t > a1 ? on(t, a1 - 0.2, 0.8) : 0, Y2: [number, number, number] = [960, mix(eqy, 160, last), mix(78, 62, last)]
    if (write > 0) { if (s1 <= 0) k.tex('w0', ...E, {write, ...col}); else if (s2 <= 0) k.texMorph('w0', 'w1', s1, E, E, col); else if (s3 <= 0) k.texMorph('w1', 'w2', s2, E, E, col); else if (s4 <= 0) k.texMorph('w2', 'w3', s3, E, Y2, col); else k.texMorph('w3', 'w4', s4, Y2, Y2, col) }
    // where the length comes from: the cost of two instructions
    const c = on(t, A + 0.1, 1.2)
    if (c > 0) {
      const y = AY - 330, boxes: [number, number, string, string][] = [[0, 2, C.amber, 'DRIVE 0, 1'], [2, x, C.violet, 'WAIT x']]
      boxes.forEach(([p, r, col2, name], i) => { const u = clamp(c * 2 - i * 0.7); if (u <= 0) return; const b = rect(X(p) + 3, y, (X(r) - X(p) - 6) * inOut(u), 58); k.fill(b, col2, 0.28 * u); k.line(b, {color: col2, w: 2, a: u, glow: 0.5, core: false}); label(k, i ? name : '2', i ? (X(p) + X(r)) / 2 - 60 : X(1), y + 39, {align: 'center', size: 27, color: C.white, a: u, font: '"JetBrains Mono", monospace', track: 0}); if (i) label(k, 'x + 2', (X(p) + X(r)) / 2 + 60, y + 39, {align: 'center', size: 27, color: C.violet, a: u, font: '"JetBrains Mono", monospace', track: 0}); else label(k, name, X(0), y - 16, {size: 23, color: C.amber, a: u, font: '"JetBrains Mono", monospace', track: 0}) })
      const v = on(t, a1, 1.0, smooth), m = on(t, a2 - 0.4, 1.0, z => z)
      if (m <= 0) k.tex('sum0', 1500, y + 46, 58, {write: v, ...col}); else k.texMorph('sum0', 'sum1', m, [1500, y + 46, 58], [1500, y + 46, 58], col)
    }
  })
}

/** Corners of the part of the plane n·p = c inside the cube 0…32. */
function slice(n: readonly number[], c: number) {
  const o: number[][] = []
  for (let ax = 0; ax < 3; ax++) for (const u of [0, 32]) for (const v of [0, 32]) {
    if (!n[ax]) continue
    const p = [0, 0, 0], [b, d] = [(ax + 1) % 3, (ax + 2) % 3]; p[b] = u; p[d] = v; p[ax] = (c - n[b] * u - n[d] * v) / n[ax]
    if (p[ax] >= -1e-6 && p[ax] <= 32 + 1e-6) o.push(p)
  }
  if (o.length < 3) return []
  const m = [0, 1, 2].map(i => o.reduce((a, p) => a + p[i], 0) / o.length), e1 = [0, 1, 2].map(i => o[0][i] - m[i])
  const e2 = [n[1] * e1[2] - n[2] * e1[1], n[2] * e1[0] - n[0] * e1[2], n[0] * e1[1] - n[1] * e1[0]]
  const ang = (p: number[]) => { const d = p.map((q, i) => q - m[i]); return Math.atan2(d[0] * e2[0] + d[1] * e2[1] + d[2] * e2[2], d[0] * e1[0] + d[1] * e1[1] + d[2] * e1[2]) }
  return o.sort((p, q) => ang(p) - ang(q)).filter((p, i, z) => i === 0 || Math.hypot(...p.map((v, j) => v - z[i - 1][j])) > 0.01)
}

function space({t, ink: k, world: w}: Frame) {
  const L = at('s5.lattice'), cuts = cutTimes(), n0 = at('s5.cut', 3), n1 = at('s5.cut', 4), O = at('s5.optimum'), N = at('s5.empty'), bye = 1 - on(t, N - 0.6, 0.8)
  k.group({a: bye}, () => {
    const P3 = (x: number, y: number, z: number) => w.latticePoint(x, y, z), g = on(t, L, 1.4)
    // the three axes are the three waits
    ;([['ax', [38, -1, -1]], ['ay', [-1, 38, -1]], ['az', [-1, -1, 38]]] as const).forEach(([name, e], i) => { const u = clamp(g * 1.6 - i * 0.25), q = P3(e[0], e[1], e[2]); k.line([P3(-1, -1, -1), q], {color: C.silver, w: 2, to: inOut(u), glow: 0.5, core: false}); k.tex(name, q[0] + (i === 2 ? -8 : 10), q[1] - 10, 50, {a: clamp(u * 3 - 2), color: C.violet}) })
    // each window, two parallel planes closing in
    WINDOWS.forEach((v, i) => {
      const u = on(t, cuts[i] - 0.1, 1.0), a = during(t, cuts[i] - 0.25, cuts[i] + (i < 2 ? 1.5 : 1.15), 0.25, 0.5)
      if (a <= 0) return
      const reach = mix(34, 0, u)
      for (const c of [v.lo - v.c - 0.5 - reach, v.hi - v.c + 0.5 + reach]) { const p = slice(v.n, c); if (p.length > 2) { const q = p.map(z => P3(z[0], z[1], z[2])); k.fill(q, C.amber, 0.13 * a); k.line([...q, q[0]], {color: C.amber, w: 2.2, a, glow: 0.8}) } }
    })
    // the inequalities, as they are used
    WINDOWS.forEach((_, i) => { const u = on(t, cuts[i], 0.7, smooth); if (u > 0) k.tex('c' + (i + 1), 1180, 210 + i * 66, 44, {align: 'left', write: u, color: t < cuts[i] + 1.1 ? C.amber : C.silver, tint: c => '1D4651D4661D467'.includes(c) && c.length === 5 ? C.violet : undefined}) })
    // how many are left
    const p = on(t, L + 1.4, 0.8, smooth), cy = 720
    if (p > 0) {
      const big = on(t, n0 - 0.2, 0.8), few = on(t, n1 - 0.15, 1.0, x => x)
      if (t < n0 - 0.2) k.tex('point', 1440, 160, 54, {write: p, a: 1 - on(t, cuts[0] - 0.4, 0.5), tint: c => c.startsWith('1D46') ? C.violet : undefined})
      if (big > 0) { if (few <= 0) k.tex('count0', 1440, cy, 64, {write: big}); else k.texMorph('count0', 'count1', few, [1440, cy, 64], [1440, cy + 10, 128], {tint: () => few > 0.5 ? C.cyan : undefined, a: 1 - on(t, O - 0.2, 0.7)}) }
      label(k, 'drawn here: 0 to 32 of 0 to 255 on each axis', 1440, 830, {align: 'center', size: 22, color: C.steel, a: big * (1 - on(t, O - 0.2, 0.6)), track: 0.3})
    }
    // the best one
    const o = on(t, O + 0.2, 1.2)
    if (o > 0) {
      const q = P3(16, 15, 16)
      for (const r of [0, 0.5]) { const z = ((t - O) * 0.5 + r) % 1; k.line(Array.from({length: 49}, (_, j) => [q[0] + Math.cos(j / 24 * Math.PI) * (14 + z * 90), q[1] + Math.sin(j / 24 * Math.PI) * (14 + z * 90)] as P), {color: C.amber, w: 2, a: (1 - z) * o, glow: 0.8, core: false}) }
      k.dot(q[0], q[1], 9 * o, C.amber); k.line([q, [q[0] + 120, q[1] - 70], [1100, 720], [1140, 720]].slice(0, 4) as P[], {color: C.amber, w: 2, to: o, a: 0.8, glow: 0.5, core: false})
      k.tex('best', 1480, 742, 68, {write: on(t, O + 0.5, 1.3, smooth), color: C.amber})
    }
  })
  void out; void until
}

function empty({t, ink: k}: Frame) {
  const N = at('s5.empty'), p1 = at('s5.empty', 1), p2 = at('s5.empty', 2), p3 = at('s5.empty', 3), p4 = at('s5.empty', 4), p5 = at('s5.empty', 5), e = sceneOf('s5').end
  const zoom = on(t, p3 - 0.3, 2.0), bye = 1 - on(t, e - 0.7, 0.7), per = mix(150, 620, zoom), x0 = 960 - 2.5 * per, XX = (n: number) => x0 + n * per
  k.group({a: bye}, () => {
    const u = on(t, N - 0.2, 1.3)
    k.line([[mix(960, 40, u), AY], [mix(960, 1880, u), AY]], {color: C.white, w: 2, a: 0.5, glow: 0.4, core: false})
    for (let n = -6; n <= 12; n++) { const x = XX(n); if (n < 0 || x < 0 || x > 1920) continue; const v = on(t, N + 0.1 + Math.abs(n - 2.5) * 0.06, 0.6, out), miss = n === 2 || n === 3 ? on(t, p4 + 0.2, 0.8) : 0; k.line([[x, AY - 22 * v], [x, AY + 22 * v]], {color: miss ? C.rose : C.cyan, w: 2.6, a: 0.9, glow: 0.6}); label(k, String(n), x, AY + 72, {align: 'center', size: 34, color: miss ? C.rose : C.silver, a: v, weight: 600}) }
    // fifty nanoseconds is two and a half cycles
    const w = on(t, p1 + 1.5, 1.0), tol = on(t, p2 - 0.1, 0.8), pl = on(t, p1 + 0.2, 1.2)
    const p: P[] = [[40, AY - 40], [XX(0) - 3, AY - 40], [XX(0) + 3, AY - 190], [XX(2.5) - 3, AY - 190], [XX(2.5) + 3, AY - 40], [XX(5) - 3, AY - 40]]
    k.line(p, {color: C.cyan, w: 4, to: pl})
    if (w > 0) { const h = mix(0.004, 0.125, tol), b = rect(XX(2.5 - h), AY - 260, XX(2.5 + h) - XX(2.5 - h), 300); k.fill(b, C.amber, 0.22 * w); for (const s of [-1, 1]) k.line([[XX(2.5 + s * h), AY - 260], [XX(2.5 + s * h), AY + 40]], {color: C.amber, w: 3, a: w}) }
    const q = (a: number) => on(t, a, 1.1, x => x), E: [number, number, number] = [960, 230, 80], s1 = q(p3 - 0.1), s2 = q(p4 - 0.2), s3 = q(p5 - 0.3), wr = on(t, p2 - 0.4, 1.2, smooth), col = {tint: (c: string) => c === '394' ? C.cyan : undefined}
    if (wr > 0) { if (s1 <= 0) k.tex('m0', ...E, {write: wr, ...col}); else if (s2 <= 0) k.texMorph('m0', 'm1', s1, E, E, col); else if (s3 <= 0) k.texMorph('m1', 'm2', s2, E, E, col); else k.texMorph('m2', 'm3', s3, E, [960, 250, 120], {tint: () => s3 > 0.5 ? C.rose : undefined}) }
    const no = on(t, p5 + 0.3, 0.7, smooth)
    label(k, 'no program on this engine can meet this window at 50 MHz', 960, 345, {align: 'center', size: 30, color: C.white, a: no})
  })
}
