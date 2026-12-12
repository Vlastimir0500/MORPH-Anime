import {C, type P, wave} from '../ink'
import {at, clamp, during, hit, inOut, keys, mix, on, out, sceneOf, smooth, until} from '../timeline'
import {edgesOf, figure, span, trace, type SceneDef} from '../kit'

/*
 * Everything begins with time.  The pulse is not a drawing of a pulse: it is the fifth bit of the recorded WS2812B
 * program, 40 cycles long, and when the view widens the bits around it are the ones that were really sent.
 */
const ws = edgesOf('ws2812b_2led'), uart = edgesOf('uart_tx_a5'), man = edgesOf('manchester_exact_1mbps'), sck = edgesOf('spi_mode0_a5', 2, 0)
export const HERO: [number, number] = [14692, 14732]
export const MOMENTS = [14631, 14651, 14692, 14732, 14753, 14773]
/** Where the WS2812B lane stands at the end of the scene; scene 2 takes it over from here. */
export const LANE = {t0: 14611, t1: 14793, x0: 190, x1: 1730, y: 505, h: 150}

export const s1: SceneDef = {
  id: 's1', post: 0,
  set(t, s) {
    const gone = on(t, sceneOf('s1').end - 1.2, 1.2)
    const low = on(t, at('s1.gaps') - 0.5, 2.4), hz = mix(0.335, 0.12, low)
    s.sky.horizon = hz; s.sky.sea = 1; s.sky.alpha = keys(t, [[0, 0.15], [5, 1]]); s.sky.stars = on(t, 1.5, 5) * 0.9; s.sky.cloud = on(t, 3, 8) * 0.9
    const flash = hit(t, at('s1.instant', 2), 0.9), rise = hit(t, at('s1.held'), 0.6)
    s.sky.sun = [0.5, hz]; s.sky.glow = 0.10 + 0.55 * flash + 0.5 * rise + 0.16 * on(t, at('s1.held'), 1.5)
    s.post.mirror = 1 - 0.75 * gone; s.post.flash = 0.012 * flash + 0.006 * rise; s.post.bloom = 0.62; s.post.streak = 0.7 + 1.2 * (flash + rise)
    s.sky.sea = 1 - 0.0 * gone
  },
  draw({t, ink: k}) {
    const A = at('s1.instant'), B = at('s1.instant', 2), R = at('s1.held'), HO = at('s1.held', 1), F = at('s1.held', 2), M = at('s1.held', 3)
    const Z = at('s1.promises'), G = at('s1.gaps'), sub = at('s1.gaps', 1), rem = at('s1.gaps', 2), win = at('s1.gaps', 3)
    // the view: hero pulse, then one lane among several, then the lane alone
    const wide = on(t, Z - 0.2, 2.4), solo = on(t, G - 0.5, 1.8)
    const x0 = mix(mix(690, 720, wide), LANE.x0 + (HERO[0] - LANE.t0) / (LANE.t1 - LANE.t0) * (LANE.x1 - LANE.x0), solo)
    const per = mix(mix(13.5, 5.2, wide), (LANE.x1 - LANE.x0) / (LANE.t1 - LANE.t0), solo)
    const X = (c: number) => x0 + (c - HERO[0]) * per
    const y = mix(mix(560, 250, wide), LANE.y, solo), h = mix(mix(230, 84, wide), LANE.h, solo)

    // the silent wire and the travelling instant
    const reach = on(t, 1.4, 3.2, smooth), quiver = hit(t, B, 0.7)
    const spark = t < R ? keys(t, [[A - 2.6, -60], [B, X(HERO[0])]], smooth) : 0
    const live = t >= R
    if (!live) {
      const p: P[] = []
      for (let x = 960 - 1000 * reach; x <= 960 + 1000 * reach; x += 8) { const d = (x - X(HERO[0])) / 150; p.push([x, y - Math.sin(d * 9 - (t - B) * 26) * 15 * quiver * Math.exp(-Math.abs(d))]) }
      k.line(p, {color: '#6fa9bd', w: 2, a: 0.20 + 0.10 * Math.sin(t * 1.4) + 0.5 * quiver, glow: 0.6, core: false})
      if (t > A - 2.6) {
        const tail = Math.max(0, spark - 420), a = on(t, A - 2.6, 1.2, smooth)
        for (let i = 0; i < 14; i++) k.line([[mix(tail, spark, i / 14), y], [mix(tail, spark, (i + 1) / 14), y]], {color: C.cyan, w: 2.6, a: a * (i / 14) ** 2, glow: 0.9, cap: 'butt'})
        k.dot(spark, y, 5 + 9 * hit(t, B, 0.5), C.white, a); k.dot(spark, y, 10, C.cyan, a * 0.7)
      }
      for (const i of [0, 1, 2]) { const u = clamp((t - B - i * 0.22) / 1.5); if (u > 0 && u < 1) { const r = out(u) * 330; k.raw.save(); k.raw.translate(X(HERO[0]), 745); k.raw.scale(1, 0.13); k.line(Array.from({length: 49}, (_, j) => [r * Math.cos(j / 24 * Math.PI), r * Math.sin(j / 24 * Math.PI)] as P), {color: C.cyan, w: 2, a: (1 - u) * 0.5, glow: 0.5, core: false}); k.raw.restore() } }
    } else {
      // rise, hold, fall, at the moments they are spoken
      const up = on(t, R, 0.22, out), run = on(t, HO - 0.1, F - HO, inOut), down = on(t, F, 0.2, out), rest = on(t, F + 0.2, 1.4, out)
      const grow = on(t, Z + 0.1, 1.6)
      const e = ws.filter(([c]) => c > 14500).map(([c, v]) => [c, c === HERO[0] ? up : v * (c < HERO[0] || c > HERO[1] ? grow : 1)] as [number, number])
      const trim = on(t, sceneOf('s1').end - 0.8, 0.8), left = mix(Math.min(X(14520), -20), LANE.x0, trim), from = HERO[0] + (left - x0) / per, right = HERO[0] + (mix(1980, LANE.x1, trim) - x0) / per
      const headC = down > 0 ? mix(HERO[1], right, rest) : mix(HERO[0], HERO[1], run)
      const pts = wave(e, from, Math.max(headC, HERO[0] + 0.02), X, y - h, y, 6)
      if (down > 0 && down < 1) pts.push([X(HERO[1]), y - h * (1 - down)])
      k.curtain(wave(e, HERO[0] + 0.01, Math.max(HERO[0] + 0.05, Math.min(headC, HERO[1] - 0.01)), X, y - h, y, 0), y, C.cyan, 0.30 * (1 - wide * 0.5), y - h)
      k.line(pts, {color: C.cyan, w: mix(4.6, 3, wide)})
      if (rest < 1) { const q = pts[pts.length - 1]; k.dot(q[0], q[1], 6, C.white); k.dot(q[0], q[1], 12, C.cyan, 0.6) }
      // how long it held
      const m = on(t, M + 0.1, 1.1) * (1 - on(t, Z - 0.3, 0.6))
      span(k, X(HERO[0]), X(HERO[1]), y - h - 46, m, {color: C.amber, w: 2.4, tick: 13})
      if (m > 0) k.fill([[X(HERO[0]), y - h], [X(HERO[1]), y - h], [X(HERO[1]), y - h - 40], [X(HERO[0]), y - h - 40]], C.amber, 0.06 * m)
    }

    // other rhythms arrive; every pair of events is joined by a promise
    const lanes: [readonly (readonly [number, number])[], number, number, number, string][] = [[uart, -200, 4500, 385, C.amber], [man, 140, 560, 520, C.violet], [sck, 8, 400, 655, C.cyan]]
    lanes.forEach(([e, a, b, ly, col], i) => {
      const u = on(t, Z + 0.5 + i * 0.35, 2.2), al = 1 - on(t, G - 0.5, 1.1)
      if (u <= 0 || al <= 0) return
      trace(k, e, {t0: a, t1: b, x0: -10, x1: 1930, y: ly, h: 76, head: mix(a, b, u), color: col, w: 2.8, a: al * 0.95, spark: 1 - u})
      promise(e, c => -10 + (c - a) / (b - a) * 1940, ly + 15, col, on(t, at('s1.promises', 1) + i * 0.2, 1.6, smooth), al)
    })
    if (wide > 0) promise(ws.filter(([c]) => c > HERO[0] - 175 && c < HERO[0] + 260), X, y + 15, C.cyan, on(t, at('s1.promises', 1), 1.6, smooth), 1 - on(t, G - 0.5, 0.8))
    function promise(e: readonly (readonly [number, number])[], X: (c: number) => number, y: number, col: string, u: number, a: number) {
      for (let i = 1; i < e.length; i++) {
        const p = X(e[i - 1][0]), q = X(e[i][0]), v = clamp(u * 2 - p / 1940)
        if (v > 0 && q > 0 && p < 1920) k.line([[p + 4, y], [mix(p + 4, q - 4, v), y]], {color: col, w: 5, a: 0.42 * a * v, glow: 0.5, core: false, cap: 'butt'})
      }
    }

    // moments, differences, windows
    const ay = LANE.y + 118
    const still = 1 - on(t, sceneOf('s1').end - 0.75, 0.7, smooth)
    if (t > G) k.group({a: still}, () => {
      const line = on(t, G + 0.4, 1.4)
      k.line([[140, ay], [mix(140, 1780, line), ay]], {color: C.steel, w: 1.6, glow: 0.3, core: false})
      const diff = on(t, rem - 0.6, 1.1)
      MOMENTS.forEach((c, i) => {
        const u = on(t, G + 0.6 + i * 0.17, 0.7, out), x = X(c)
        if (u <= 0) return
        k.line([[x, y + 14], [x, mix(y + 14, ay, u)]], {color: C.silver, w: 1.4, a: 0.55, dash: [3, 8], glow: 0, core: false})
        k.dot(x, ay, 6 * u, C.white)
        const w = on(t, win - 0.2 + i * 0.1, 0.9)
        if (i > 0) k.fill([[x - 46 * w, ay - 34], [x + 46 * w, ay - 34], [x + 46 * w, ay + 34], [x - 46 * w, ay + 34]], C.amber, 0.20 * w)
        if (i > 0) for (const d of [-46, 46]) k.line([[x + d * w, ay - 34], [x + d * w, ay + 34]], {color: C.amber, w: 2, a: w, glow: 0.8, core: false})
        k.tex('t' + (i + 1), x, ay + 62, 40, {a: u * (1 - 0.65 * diff), color: C.silver})
        if (i < 5) { const n = X(MOMENTS[i + 1]), v = on(t, rem - 0.4 + i * 0.13, 0.8); span(k, x + 10, n - 10, ay + 92, v, {color: C.cyan, w: 2}); k.tex('d' + (i + 1), (x + n) / 2, ay + 140, 46, {a: v, color: C.cyan, write: v}) }
      })
      const write = on(t, sub + 0.1, 1.3, smooth), b = on(t, win - 0.9, 1.5, u => u)
      const tint = (c: string) => c === '394' ? C.cyan : c === '1D44E' || c === '1D44F' ? C.amber : undefined
      if (b <= 0) k.tex('gapdef', 960, 235, 84, {write, tint}); else k.texMorph('gapdef', 'promise', b, [960, 235, 84], [960, 235, 84], {tint})
    })

    figure(k, 1352, 762, 96, on(t, 2.6, 3.5, smooth) * (1 - on(t, G - 0.6, 1.6)), t)
    void during; void until
  },
}
