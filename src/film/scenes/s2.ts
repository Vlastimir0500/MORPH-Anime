import {C, type P, circle, morph, rect, wave} from '../ink'
import {at, clamp, hit, inn, inOut, keys, mix, on, out, rnd, sceneOf, smooth} from '../timeline'
import {edgesOf, label, serif, span, trace, type SceneDef} from '../kit'
import {LANE} from './s1'

/*
 * The problem with fixed hardware.  Three recorded signals; each then hardens into a controller of its own.  The
 * comparison is a spectrum, not a verdict: programmable I/O engines already occupy the middle.
 */
const ws = edgesOf('ws2812b_2led'), uart = edgesOf('uart_tx_a5'), sck = edgesOf('spi_mode0_a5', 2, 0), mosi = edgesOf('spi_mode0_a5', 1, 0)
const X0 = 420, X1 = 1760
const BOX = {w: 320, h: 210, y: 400}

export const s2: SceneDef = {
  id: 's2', pre: 0.0, post: 1.0,
  set(t, s) {
    const a = sceneOf('s2').start, e = sceneOf('s2').end, soft = at('s2.software')
    s.sky.horizon = 0.12; s.sky.sea = 1; s.sky.stars = 0.8; s.sky.cloud = 0.75
    s.sky.sun = [0.5, 0.12]; s.sky.glow = 0.22 + 0.14 * on(t, soft, 3); s.post.mirror = keys(t, [[a, 0.25], [a + 3, 0.55], [e - 1, 0.55], [e, 0.1]])
    s.sky.tint = [0.002, 0.006, 0.010]
  },
  draw({t, ink: k}) {
    const p1 = at('s2.rhythm', 1), p2 = at('s2.rhythm', 2), p3 = at('s2.rhythm', 3)
    const F = at('s2.fixed'), S = at('s2.software'), M = at('s2.middle'), J = at('s2.middle', 3), Q = at('s2.middle', 4), E = sceneOf('s2').end
    const st = sceneOf('s2').start, dive = on(t, E - 1.0, 1.7, inn)
    // at the end the view falls into the one point that is left
    k.group({ox: 1170, oy: 790, x: -210 * dive, y: -370 * dive, s: 1 + 9 * dive, a: 1 - on(t, E - 0.7, 1.2, smooth)}, () => {
    const pack = on(t, F + 0.5, 1.9), aside = on(t, S - 0.3, 1.8), away = on(t, M - 0.4, 1.4)

    // what came before steps back while the ground between is drawn
    k.group({ox: 960, oy: 200, s: 1 - 0.16 * away, y: -40 * away, a: 1 - 0.45 * away - 0.5 * on(t, Q - 0.6, 1.0)}, () => {
    // --- three rhythms
    const move = on(t, st, 2.0)
    const rows: {name: string; y: number; from: number; col: string; parts: {e: readonly (readonly [number, number])[]; t0: number; t1: number; y: number; h: number}[]}[] = [
      {name: 'UART', y: 235, from: p1 - 0.5, col: C.amber, parts: [{e: uart, t0: -260, t1: 4362, y: 270, h: 92}]},
      {name: 'SPI', y: 450, from: p2 - 0.4, col: C.violet, parts: [{e: sck, t0: -12, t1: 408, y: 450, h: 66}, {e: mosi, t0: -12, t1: 408, y: 552, h: 66}]},
      {name: 'WS2812B', y: 700, from: st, col: C.cyan, parts: [{e: ws, t0: 14590, t1: 15000, y: 750, h: 92}]}]
    rows.forEach((r, i) => {
      const cx = [430, 960, 1490][i], u = r.from === st ? 1 : on(t, r.from, 1.9, smooth)
      if (u <= 0) return
      // controllers: first in a row, then a small group on the left
      const bx = mix(cx, 330, aside), by = mix(BOX.y, 270 + i * 170, aside), k1 = mix(1, 0.52, aside)
      const al = 1 - away * 0.0
      r.parts.forEach((q, j) => {
        let x0 = X0, x1 = X1, y = q.y, h = q.h, t0 = q.t0, t1 = q.t1
        if (i === 2) { x0 = mix(LANE.x0, X0, move); x1 = mix(LANE.x1, X1, move); y = mix(LANE.y, q.y, move); h = mix(LANE.h, q.h, move); t0 = mix(LANE.t0, q.t0, move); t1 = mix(LANE.t1, q.t1, move) }
        const X = (c: number) => x0 + (c - t0) / (t1 - t0) * (x1 - x0)
        const full = wave(q.e, t0, mix(t0, t1, u), X, y - h, y, 5)
        if (pack <= 0) { k.curtain(full, y, r.col, 0.12, y - h); k.line(full, {color: r.col, w: 3}); if (u < 1 && u > 0) k.dot(...(full[full.length - 1] as [number, number]), 5, C.white); return }
        const n = r.parts.length, ih = (n > 1 ? 34 : 62) * k1, iy = by + (n > 1 ? (j - 0.5) * 62 * k1 + 18 * k1 : 30 * k1)
        const small = full.map(([x, yy]) => [bx - 118 * k1 + (x - x0) / (x1 - x0) * 236 * k1, iy - (y - yy) / h * ih] as P)
        const v = inOut(clamp(pack * 1.15 - i * 0.07)), path = full.map((a, m) => [mix(a[0], small[m][0], v), mix(a[1], small[m][1], v)] as P)
        k.line(path, {color: r.col, w: mix(3, 2.2, v), a: al})
      })
      // the walls close around it
      const v = clamp(pack * 1.6 - 0.55 - i * 0.06)
      if (v > 0) {
        const w = BOX.w * k1, hh = BOX.h * k1, b = rect(bx - w / 2, by - hh / 2, w, hh)
        k.fill(b, '#0a1420', 0.55 * v); k.line(b, {color: r.col, w: 2.4, to: inOut(v), glow: 0.8})
        for (let n = 0; n < 6; n++) for (const sd of [-1, 1]) { const x = bx + (n - 2.5) * w / 7, y0 = by + sd * hh / 2; k.line([[x, y0], [x, y0 + sd * 22 * k1 * smooth(clamp(v * 2 - 1))]], {color: r.col, w: 2, a: 0.7 * v, glow: 0.3, core: false}) }
        label(k, r.name, bx, by - hh / 2 + 44 * k1, {align: 'center', size: 27 * k1 + 4, a: v, color: C.white, weight: 600})
      }
      const la = clamp(u * 3) * (1 - clamp(pack * 3))
      label(k, r.name, 330, (i === 1 ? 510 : r.y + (i === 0 ? -5 : 15)) + (i === 2 ? (1 - move) * 40 : 0), {align: 'right', size: 32, a: la * (i === 2 ? move : 1), color: r.col, weight: 600})
    })
    // what makes each rhythm itself
    const keep = 1 - clamp(pack * 4)
    if (keep > 0) {
      const ux = (c: number) => X0 + (c + 260) / 4622 * (X1 - X0)
      const f = on(t, p1 + 0.9, 1.2)
      for (let i = 0; i < 10; i++) { const a = ux(1 + i * 436), b = ux(1 + (i + 1) * 436), end = i === 0 || i === 9; if (f > 0) { span(k, a + 5, b - 5, 296, clamp(f * 2 - i * 0.1), {color: end ? C.amber : C.steel, tick: 5, a: keep}); label(k, i === 0 ? 'start' : i === 9 ? 'stop' : String((0xa5 >> (i - 1)) & 1), (a + b) / 2, 328, {align: 'center', size: 21, color: end ? C.amber : C.silver, a: keep * clamp(f * 2 - i * 0.1), track: 0}) } }
      const sx = (c: number) => X0 + (c + 12) / 420 * (X1 - X0), g = on(t, p2 + 0.7, 1.4)
      sck.filter(([, v]) => v === 1).slice(0, 8).forEach(([c], i) => { const v = clamp(g * 2 - i * 0.12); if (v > 0) { k.line([[sx(c), 376], [sx(c), mix(376, 566, v)]], {color: C.white, w: 1.5, a: 0.5 * keep, dash: [4, 7], glow: 0, core: false}); k.dot(sx(c), 552 - ((0xa5 >> (7 - i)) & 1) * 66, 5.5 * v, C.white, keep, 0.8) } })
      const wx = (c: number) => X0 + (c - 14590) / 410 * (X1 - X0), h = on(t, p3 + 0.8, 1.6)
      ws.forEach(([c, l], i) => { if (l && c > 14600 && c < 14950 && i + 1 < ws.length) { const d = ws[i + 1][0], v = clamp(h * 2 - (c - 14600) / 400); if (v > 0) { const one = d - c > 30; span(k, wx(c), wx(d), 782, v, {color: one ? C.white : C.cyan, w: 2.2, a: keep}); label(k, one ? '1' : '0', (wx(c) + wx(d)) / 2, 822, {align: 'center', size: 28, color: one ? C.white : C.cyan, a: keep * v, weight: 600}) } } })
    }

    // --- software: any shape at all, at almost the right time
    const p = on(t, S + 0.1, 1.5), px = 1480, py = 440
    if (p > 0) {
      const a = 1, b = rect(px - 150, py - 150, 300, 300)
      k.fill(b, '#0a1420', 0.6 * p); k.line(b, {color: C.silver, w: 2.4, to: p, glow: 0.7}); k.line(rect(px - 92, py - 92, 184, 184), {color: C.steel, w: 1.5, to: p, glow: 0.2, core: false})
      for (let n = 0; n < 9; n++) for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const o = (n - 4) * 30; k.line(dy ? [[px + o, py + dy * 150], [px + o, py + dy * (150 + 20 * p)]] : [[px + dx * 150, py + o], [px + dx * (150 + 20 * p), py + o]], {color: C.silver, w: 2, a: 0.6 * p, glow: 0.2, core: false}) }
      // instructions scroll through the core
      k.clip(px - 88, py - 88, 176, 176, () => { for (let i = 0; i < 12; i++) { const yy = py - 100 + ((i * 18 + t * 46) % 216), w = 40 + rnd(i * 7 + 3) * 110, jump = rnd(i + 40) > 0.6; k.line([[px - 76, yy], [px - 76 + w, yy]], {color: jump ? C.amber : C.steel, w: 4, a: 0.75 * p, glow: 0.2, core: false, cap: 'butt'}) } })
      label(k, 'Processor and software', px, py - 200, {align: 'center', size: 28, a: p * a, color: C.white, weight: 600})
      // its pin: edges arrive in a cloud around the intended instant
      const u = on(t, S + 1.2, 3.2, smooth), ox = 640, ow = 620, oy = 520
      const want = [0, 70, 150, 220, 330, 400, 520], L = 600
      for (let g = 0; g < 9; g++) { const e = want.map((c, i) => [c + (rnd(g * 31 + i * 7 + Math.floor(t * 5) * 131) - 0.35) * 46 * on(t, S + 2.6, 1.4), i % 2 ? 0 : 1] as [number, number]); trace(k, e, {t0: -40, t1: L, x0: ox, x1: ox + ow, y: oy, h: 100, head: mix(-40, L, u), color: C.rose, w: 1.5, a: 0.30}) }
      trace(k, want.map((c, i) => [c, i % 2 ? 0 : 1]), {t0: -40, t1: L, x0: ox, x1: ox + ow, y: oy, h: 100, head: mix(-40, L, u), color: C.silver, w: 2.2, a: 0.9, spark: 1})
      k.line([[ox + ow, oy], [px - 172, oy]], {color: C.steel, w: 2, a: u, glow: 0.2, core: false})
    }

    })
    // --- the ground between
    const g = on(t, M, 2.0), ly = 790
    if (g > 0) {
      const a = 1
      k.line([[330, ly], [mix(330, 1480, g), ly]], {color: C.steel, w: 2, a, glow: 0.4, core: false})
      label(k, 'one protocol, in gates', 330, ly + 44, {align: 'center', size: 23, a: clamp(g * 3) * a, track: 0.4}); label(k, 'any protocol, in software', 1480, ly + 44, {align: 'center', size: 23, a: clamp(g * 3 - 2) * a, track: 0.4})
      ;[['RP2040 PIO', 600], ['TI PRU', 785], ['NXP FlexIO', 970]].forEach(([n, x], i) => { const v = on(t, M + 0.9 + i * 0.35, 0.8, out); k.dot(x as number, ly, 7 * v, C.silver, a, 0.6); label(k, n as string, x as number, ly - 26, {align: 'center', size: 25, a: v * a, color: C.white}) })
      const j = on(t, J - 0.1, 0.9, out), jx = 1170
      const ring = clamp((t - J) / 1.2)
      k.dot(jx, ly, 11 * j + 8 * hit(t, J, 0.4), C.amber, a); if (ring > 0 && ring < 1) k.line(circle(jx, ly, out(ring) * 130), {color: C.amber, w: 2, a: (1 - ring) * 0.8, glow: 0.6, core: false})
      label(k, 'MORPH', jx, ly - 30, {align: 'center', size: 30, a: j * a, color: C.amber, weight: 600, track: 5})
      // the question: the promise of scene 1, now to be proved
      const q = on(t, Q - 0.1, 1.5, smooth), small = on(t, at('s2.middle', 5) - 0.1, 0.9, smooth)
      if (q > 0) {
        k.line([[jx, ly - 70], [jx, 560], [960, 560], [960, 545]], {color: C.amber, w: 2, to: on(t, Q - 0.2, 0.9), a: 0.8, glow: 0.6, core: false})
        k.tex('promise', 960, 480, 118, {write: q, tint: c => c === '394' ? C.cyan : c === '1D44E' || c === '1D44F' ? C.amber : undefined})
        label(k, '1,405 flip-flops', jx, ly + 48, {align: 'center', size: 27, color: C.amber, a: small})
      }
    }
    void serif; void morph
    })
  },
}
