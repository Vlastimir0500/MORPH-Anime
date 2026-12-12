import {C, type P, rect} from '../ink'
import {at, clamp, hit, inOut, keys, keysV, mix, on, out, sceneOf, smooth} from '../timeline'
import {busOf, edgesOf, label, mono, prog, span, trace, type Frame, type SceneDef} from '../kit'
import {LOGIC, onDie, type Shot} from '../world'

/*
 * One chip, many protocols.  The chip and the camera's target never change; only the lit memory does.  Every waveform is
 * the recorded reference trace of the program, the colours and levels are the bytes it really sends, and on the 1-Wire
 * bus the answer is that of the simulated slave.
 */
const IDS = ['ws2812b_2led', 'dmx512_5ch', 'onewire_read_rom', 'manchester_exact_1mbps', 'manchester_compact_1mbps'] as const
const ws = edgesOf(IDS[0]), dmx = edgesOf(IDS[1]), bus = busOf(IDS[2]), drv = edgesOf(IDS[2]), m1 = edgesOf(IDS[3]), m2 = edgesOf(IDS[4])
const X0 = 330, X1 = 1780, Y = 420, HH = 130
export const CITY = {pos: [-9.6, 4.3, 8.6], look: [-3.6, 2.95, -1.6], fov: 38}

const starts = () => [at('s6.ws') - 0.35, at('s6.dmx') - 0.35, at('s6.wire') - 0.35, at('s6.man') - 0.35, at('s6.same') - 0.2]

export const s6: SceneDef = {
  id: 's6', post: 0,
  set(t, s: Shot, w) {
    const a = sceneOf('s6').start, e = sceneOf('s6').end, T = starts(), ice = at('s6.frozen', 1), c = s.chip, S = T[4]
    const come = on(t, a, 2.6); s.sky.horizon = mix(0.2, 0.52, come); s.sky.sea = 1; s.post.mirror = mix(0.6, 0.2, come); s.sky.stars = 0.7; s.sky.cloud = 0.8; s.sky.sun = [mix(0.5, 0.74, come), s.sky.horizon + 0.02 * come]; s.sky.glow = mix(0.22, 0.5, come)
    c.show = true; c.opacity = on(t, a + 0.1, 1.5); c.rise = on(t, a, 1.8); c.lit = 1; c.lum = 1.45; c.keyGain = 1.4; c.scan = keys(t, [[ice + 0.9, -0.1], [ice + 2.6, 1.15]], smooth); if (c.scan > 1.1) c.scan = -1
    c.tree = 0.7; c.phase = ((t - a) / 2.6) % 1.9 - 0.2
    s.cam.fov = CITY.fov
    s.cam.pos = keysV(t, [[a - 0.5, [-11.4, 5.6, 11.0]], [T[0], CITY.pos], [S, [-8.2, 4.2, 9.2]], [S + 2.2, [LOGIC[0] + 1.6, 6.0, LOGIC[2] + 10.2]], [e + 1, [LOGIC[0] + 1.6, 6.2, LOGIC[2] + 10.2]]], smooth)
    s.cam.look = keysV(t, [[a - 0.5, CITY.look], [S, [-3.3, 2.95, -1.6]], [S + 2.2, [LOGIC[0] + 0.4, 2.3, LOGIC[2]]]], smooth)
    s.post.bloom = 0.5; s.post.dim = 0.2 * on(t, T[0], 1)
    // the program memory: the one thing that changes
    const k = T.findLastIndex(x => t >= x)
    if (k >= 0 && k < 4) { const n = k === 3 && t > at('s6.man', 2) - 0.2 ? 4 : k, st = n === 4 ? at('s6.man', 2) - 0.2 : T[k]; prog(IDS[n]).words.forEach((v, i) => { const u = on(t, st + 0.1 + i * 0.012, 0.35); w.memory(i, v, 0.62 * u + 0.7 * hit(t, st + 0.1 + i * 0.012, 0.3), 0) }) }
    if (k === 4) { const n = Math.floor((t - S) / 0.55) % 5, u = (t - S) / 0.55 % 1; prog(IDS[n]).words.forEach((v, i) => w.memory(i, v, 0.45 + 0.35 * Math.exp(-u * 4), 0)) }
  },
  draw(f) {
    const {t, ink: k, world: w} = f, T = starts(), e = sceneOf('s6').end, ice = at('s6.frozen', 1), five = at('s6.frozen', 2)
    // signed off, then five empty places
    const q = on(t, ice + 0.4, 1.0, smooth) * (1 - on(t, T[0] - 0.5, 0.5))
    if (q > 0) {
      label(k, 'layout signed off at commit 1290ce4', 960, 200, {align: 'center', size: 34, color: C.white, a: q, reveal: clamp(q * 1.4)})
      for (let i = 0; i < 5; i++) { const u = on(t, five + 0.1 + i * 0.16, 0.6, out); matrix(f, i, 960 + (i - 2) * 250, 350, 2.9, u * q, u) }
    }
    const show = (i: number) => { const a = T[i], b = T[i + 1]; return on(t, a, 0.6) * (1 - on(t, b - 0.1, 0.5)) }
    const A = [0, 1, 2, 3].map(show)
    // a thread of light from the output pad to the signal
    const pad = w.chipPoint(onDie(87.36, 704, 0.05)), live = Math.max(...A)
    if (live > 0) { const p: P[] = Array.from({length: 30}, (_, j) => { const u = j / 29; return [mix(pad[0], X0 - 60, inOut(u)), mix(pad[1], Y, u)] as P }); k.line(p, {color: C.cyan, w: 2, a: 0.7 * live, glow: 0.8}); k.dot(pad[0], pad[1], 5, C.cyan, live) }
    const name = (i: number, title: string, sub: string) => { const a = A[i]; label(k, title, X0, 168, {size: 54, color: C.white, a, weight: 600, reveal: on(t, T[i], 0.9, x => x)}); label(k, sub, X1, 166, {align: 'right', size: 26, color: C.silver, a}) }

    if (A[0] > 0) { // ---------------- WS2812B: forty-eight bits, two colours
      const a = A[0], g = on(t, T[0] + 0.5, T[1] - T[0] - 1.6, x => x), head = mix(14480, 17400, g), B = [0x12, 0x34, 0x56, 0xa5, 0x0f, 0xf0]
      name(0, 'WS2812B', '52 words, two LEDs')
      k.group({a}, () => {
        const X = trace(k, ws, {t0: 14480, t1: 17480, x0: X0, x1: X1, y: Y, h: HH, head, color: C.cyan, w: 2.4, fill: 0.18, slope: 2, spark: 1})
        B.forEach((b, i) => { const p = 14509 + i * 489, u = clamp((head - p - 400) / 90); span(k, X(p) + 4, X(p + 480) - 8, Y + 34, u, {color: ['#8affc7', '#ff8f8f', '#8fb4ff'][i % 3], w: 2}); mono(k, b.toString(16).toUpperCase().padStart(2, '0'), X(p + 240), Y + 74, {size: 28, align: 'center', a: u, color: ['#8affc7', '#ff8f8f', '#8fb4ff'][i % 3]}) })
        ;[0, 1].forEach(n => { const v = [0, 1, 2].map(j => head > 14509 + (n * 3 + j + 1) * 489 - 30 ? B[n * 3 + j] : 0), col = [v[1], v[0], v[2]], x = 1420 + n * 210, y = 620, lum = col.some(z => z) ? 1 : 0; const css = '#' + col.map(z => Math.min(255, Math.round(255 * (z / 255) ** 0.55)).toString(16).padStart(2, '0')).join(''); k.fill(rect(x - 44, y - 44, 88, 88), '#0b121c', 0.9); k.line(rect(x - 44, y - 44, 88, 88), {color: C.silver, w: 2, a: 0.7, glow: 0.2, core: false}); k.dot(x, y, 27, '#1b2735', 1, 0); if (lum) k.dot(x, y, 27, css, 1, 1.4) })
      })
    }
    if (A[1] > 0) { // ---------------- DMX512: break, mark, start code and five levels
      const a = A[1], g = on(t, T[1] + 0.4, T[2] - T[1] - 1.5, x => x), head = mix(-200, 19184, g), L = [255, 128, 1, 126, 195]
      name(1, 'DMX512', 'logic level; the RS-485 bus needs a transceiver')
      k.group({a}, () => {
        const X = trace(k, dmx, {t0: -200, t1: 19300, x0: X0, x1: X1, y: Y, h: HH, head, color: C.amber, w: 3, fill: 0.16, spark: 1})
        const parts: [string, number, number][] = [['break', 3, 5185], ['', 5185, 5985], ['start code', 5985, 8185], ...L.map((v, i) => [String(v), 8185 + i * 2200, 10385 + i * 2200] as [string, number, number])]
        parts.forEach(([s, p, q2]) => { const u = clamp((head - q2 + 900) / 900); if (s) { span(k, X(p) + 4, X(Math.min(q2, 19184)) - 4, Y + 34, u, {color: C.silver, w: 2}); label(k, s, (X(p) + X(Math.min(q2, 19184))) / 2, Y + 72, {align: 'center', size: 25, color: C.white, a: u, track: 0}) } })
        // five lamps, each as bright as its slot
        L.forEach((v, i) => { const u = clamp((head - 10385 - i * 2200 + 200) / 500), x = X(9285 + i * 2200), b = v / 255 * u, col = [C.white, C.amber, C.silver, C.violet, C.cyan][i]; k.fill([[x - 11, 545], [x + 11, 545], [x + 10, 560], [x - 10, 560]], C.silver, 0.8); if (b > 0) { const gr = k.raw.createLinearGradient(0, 560, 0, 900); gr.addColorStop(0, col); gr.addColorStop(1, col + '00'); k.fill([[x - 8, 560], [x + 8, 560], [x + 78, 900], [x - 78, 900]], gr, 0.75 * b); k.dot(x, 561, 7, col, clamp(b * 2 + 0.05), b) } })
      })
    }
    if (A[2] > 0) { // ---------------- 1-Wire: who holds the line
      const a = A[2], g = on(t, T[2] + 0.4, T[3] - T[2] - 1.5, x => x), head = mix(-600, 104800, g)
      name(2, '1-Wire', 'READ ROM, with a simulated slave')
      k.group({a}, () => {
        const o = {t0: -600, t1: 105300, x0: X0, x1: X1, y: Y, h: HH, head}, X = trace(k, bus, {...o, color: C.silver, w: 2.2, slope: 2, a: 0.9})
        // low stretches, coloured by the side that pulls
        for (let i = 0; i + 1 < bus.length; i++) if (!bus[i][1]) {
          const p = bus[i][0], q = bus[i + 1][0]; let mine = p
          for (let j = 0; j + 1 < drv.length; j++) if (!drv[j][1] && drv[j][0] <= p + 3 && drv[j + 1][0] > p) mine = Math.min(q, drv[j + 1][0] + 1)
          if (mine > p && head > p) k.line([[X(p), Y], [X(Math.min(mine, head)), Y]], {color: C.cyan, w: 5})
          if (q - mine > 20 && head > mine) k.line([[X(mine), Y], [X(Math.min(q, head)), Y]], {color: C.violet, w: 5})
        }
        if (g < 1) k.dot(X(head), Y, 4, C.white)
        ;([['reset', 2, 24256, C.cyan], ['presence', 24500, 33000, C.violet], ['command 0x33', 48404, 76704, C.cyan], ['family code 0x28', 77204, 104800, C.violet]] as const).forEach(([s, p, q, col]) => { const u = clamp((head - p - 2500) / 6000); span(k, X(p), X(q), Y + 34, u, {color: col, w: 2}); label(k, s, (X(p) + X(q)) / 2, Y + 72, {align: 'center', size: 25, color: col, a: u, track: 0.3}) })
        const u = on(t, T[2] + 1.2, 0.8); k.line([[1260, 560], [1310, 560]], {color: C.cyan, w: 5, a: u}); label(k, 'the chip pulls low', 1330, 568, {size: 25, a: u}); k.line([[1260, 606], [1310, 606]], {color: C.violet, w: 5, a: u}); label(k, 'the slave answers', 1330, 614, {size: 25, a: u})
      })
    }
    if (A[3] > 0) { // ---------------- Manchester, exact and compact
      const a = A[3], ex = at('s6.man', 1), co = at('s6.man', 2)
      name(3, 'Manchester, 1 Mb/s', '')
      k.group({a}, () => {
        const row = (e: [number, number][], s0: number, y: number, at0: number, col: string, title: string, sub: string, halves: number[]) => {
          const h = on(t, at0 - 0.3, 1.8, x => x), X = trace(k, e, {t0: s0 - 24, t1: s0 + 404, x0: X0 + 270, x1: X1, y, h: 92, head: s0 - 24 + 428 * h, color: col, w: 3, fill: 0.14, spark: 1})
          label(k, title, X0 + 230, y - 48, {align: 'right', size: 30, color: C.white, a: clamp(h * 4), weight: 600}); label(k, sub, X0 + 230, y - 12, {align: 'right', size: 22, color: C.steel, a: clamp(h * 4), track: 0.2})
          let c = s0; halves.forEach((d, i) => { const u = clamp(h * 1.6 - (c - s0) / 420); span(k, X(c) + 3, X(c + d) - 3, y + 26, u, {color: i % 2 ? C.silver : C.amber, w: 1.8, tick: 5}); label(k, String(d), X(c + d / 2), y + 58, {align: 'center', size: 23, color: d === 25 ? C.silver : C.amber, a: u, track: 0}); c += d })
        }
        row(m1, 134, 345, ex, C.cyan, 'exact', '38 words, 1 byte', Array(16).fill(25)); row(m2, 134, 565, co, C.violet, 'compact', '36 words, 4 bytes', [24, 24, 24, 24, 24, 24, 24, 26, 24, 24, 24, 24, 24, 24, 24, 26])
      })
    }
    // the same chip, five memories
    const S = T[4], z = on(t, S + 0.2, 0.9)
    if (z > 0) { const bye = 1 - on(t, e - 0.6, 0.6); ['WS2812B', 'DMX512', '1-Wire', 'Manchester', 'Manchester, compact'].forEach((n, i) => { const u = on(t, S + 0.2 + i * 0.14, 0.8, out), now = Math.floor((t - S) / 0.55) % 5 === i ? 1 : 0.45; matrix(f, i, 960 + (i - 2) * 340, 170, 4.4, u * bye * now, 1); label(k, n, 960 + (i - 2) * 340, 292, {align: 'center', size: 25, color: C.white, a: u * bye * (0.5 + now / 2)}) }) }
  },
}
/** A whole program image, one column per word. */
function matrix({ink: k}: Frame, n: number, cx: number, y: number, cell: number, a: number, fill: number) {
  if (a <= 0) return
  const words = prog(IDS[n]).words, x0 = cx - 32 * cell, c = k.raw
  k.line(rect(x0 - 5, y - 5, 64 * cell + 10, 16 * cell + 10), {color: C.steel, w: 1.4, a: a * 0.9, glow: 0.2, core: false})
  c.save()
  words.forEach((v, i) => { if (i / 64 > fill) return; for (let b = 0; b < 16; b++) if ((v >>> b) & 1) { c.globalAlpha = a; c.fillStyle = b > 11 ? C.amber : C.cyan; c.fillRect(x0 + i * cell, y + (15 - b) * cell, cell - 0.7, cell - 0.7) } })
  c.restore()
}
