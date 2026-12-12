import {C, type P, rect, wave} from '../ink'
import {at, clamp, hit, inn, inOut, keys, keysV, mix, on, out, sceneOf, smooth} from '../timeline'
import {asm, label, mono, prog, hex, serif, word, wordWidth, wordmark, type SceneDef} from '../kit'
import {LOGIC, type Shot} from '../world'

/*
 * The protocol becomes a program.  The four instructions are words 4, 5, 8 and 9 of the recorded WS2812B image, and the
 * 64 × 16 field is that whole image.  Its 1,024 squares then fly to the placed flip-flops that hold those very bits.
 */
const IMAGE = prog('ws2812b_2led').words
const LINES: [text: string, word: number, at: number][] = [['DRIVE 0, 1', 0x1001, 4], ['WAIT 16', 0x3010, 5], ['DRIVE 0, 0', 0x1000, 8], ['WAIT 15', 0x300f, 9]]
const CELL = 19, STEP = 24, GX = 960 - 32 * STEP + 2, GY = 300
/** The view of the chip that the title and the next scene share. */
export const TITLE = {pos: [-8.3, 4.0, 7.4], look: [-2.9, 1.75, -1.6], fov: 38}

export const s3: SceneDef = {
  id: 's3', post: 0,
  set(t, s: Shot) {
    const a = sceneOf('s3').start, w = at('s3.words', 1), m = at('s3.morph'), e = sceneOf('s3').end
    const land = m - 1.5
    s.sky.horizon = keys(t, [[a, 0.12], [w, 0.1], [m, 0.40], [m + 2.8, 0.56]]); s.sky.sea = 1 - on(t, w, 2); s.sky.cloud = 0.7; s.sky.stars = 0.7; s.sky.sun = [0.5, s.sky.horizon + 0.02]
    s.sky.glow = 0.16 + 0.5 * on(t, m - 0.2, 2.5); s.post.mirror = 0.4 * (1 - on(t, w, 1.5))
    const c = s.chip
    c.show = t > w; c.opacity = on(t, land - 0.6, 1.8, smooth); c.lit = on(t, m + 1, 2); c.lum = mix(0.3, 1.3, on(t, m - 0.4, 2)); c.rise = on(t, m, 2.6); c.scan = t > m ? keys(t, [[m + 0.2, -0.1], [m + 2.6, 1.15]], smooth) : -1
    c.tree = on(t, m + 0.4, 1.5) * 0.8; c.phase = keys(t, [[m + 0.6, -0.1], [m + 2.8, 1.5]], x => x); c.keyGain = 1.3
    s.cam = {...s.cam, ...({} as object), fov: keys(t, [[land, 20], [m + 2.6, TITLE.fov]])}
    s.cam.pos = keysV(t, [[land - 1, [LOGIC[0] + 0.9, 15, LOGIC[2] + 0.25]], [m - 0.3, [LOGIC[0] + 0.9, 13.5, LOGIC[2] + 1.0]], [m + 2.8, TITLE.pos], [e + 2, [-7.6, 3.7, 7.9]]])
    s.cam.look = keysV(t, [[land - 1, [LOGIC[0] + 0.9, 0, LOGIC[2]]], [m - 0.3, [LOGIC[0] + 0.9, 0, LOGIC[2]]], [m + 2.8, TITLE.look], [e + 2, TITLE.look]])
    s.post.flash = 0.012 * hit(t, m, 0.6); s.post.streak = 0.6 + 1.3 * hit(t, m, 1.2); s.post.bloom = 0.55
  },
  draw({t, ink: k, world: w}) {
    const a = sceneOf('s3').start, ev = at('s3.events'), D = [0, 1, 2, 3].map(i => at('s3.drive', i)), W0 = at('s3.words'), W1 = at('s3.words', 1), m = at('s3.morph')
    const born = on(t, a - 0.5, 1.3, out), bits = on(t, W0 + 0.2, 1.5, smooth), go = on(t, W1 - 0.5, 1.5)

    // the signal the instructions will make, 20 cycles high and 19 low
    const x0 = 190, per = 14, yb = 560, h = 190, X = (c: number) => x0 + 60 + c * per
    const leave = 1 - on(t, W0 - 0.2, 0.9)
    if (leave > 0 && born > 0) {
      const e: [number, number][] = [[0, 1], [20, 0], [39, 1], [59, 0]], p = wave(e, -4.3, 43, X, yb - h, yb, 6)
      k.group({ox: 640, oy: 420, s: mix(0.3, 1, born), a: born * leave}, () => {
        k.curtain(p, yb, C.cyan, 0.2, yb - h); k.line(p, {color: C.cyan, w: 3.6})
        const seg: P[][] = [[[X(0), yb], [X(0), yb - h]], [[X(0), yb - h], [X(20), yb - h]], [[X(20), yb - h], [X(20), yb]], [[X(20), yb], [X(39), yb]]]
        seg.forEach((q, i) => { const u = t < D[0] ? on(t, ev + 1.2 + i * 0.28, 0.6) * 0.5 : hit(t, D[i], 0.9) + 0.35; k.line(q, {color: i % 2 ? C.violet : C.amber, w: 7, a: clamp(u), glow: 1.5}) })
        ;[['20 cycles', 10], ['19 cycles', 29.5]].forEach(([s, c], i) => label(k, s as string, X(c as number), i ? yb + 44 : yb - h - 26, {align: 'center', size: 25, a: on(t, D[i * 2 + 1], 0.8)}))
      })
    }
    // each piece of the signal becomes one instruction
    LINES.forEach(([text, v, addr], i) => {
      const y = 330 + i * 92, x = 1130, size = 46, u = on(t, D[i] - 0.15, 0.75, out), grid = [GX + addr * STEP, GY]
      if (u > 0 && t < W0 + 1.2) {
        const from: P = [X([0, 10, 20, 29.5][i]), [yb - h / 2, yb - h, yb - h / 2, yb][i]], q = clamp((t - D[i] + 0.15) / 0.8)
        if (q < 1) { const c: P[] = Array.from({length: 24}, (_, j) => { const v2 = j / 23; return [mix(from[0], x - 30, v2), mix(from[1], y - 14, smooth(v2)) - Math.sin(Math.PI * v2) * 50] }); k.line(c, {color: i % 2 ? C.violet : C.amber, w: 3, from: inn(q), to: out(q)}) }
        asm(k, text, x, y, {size, a: (1 - clamp(bits * 2.2 - i * 0.12)) * clamp(u * 2), reveal: u, color: i % 2 ? C.violet : C.amber})
      }
      const b = clamp(bits * 1.7 - i * 0.14)
      if (b > 0 && go < 1) {
        // sixteen squares, then one column of memory
        const sz = mix(32, CELL, go), gap = mix(8, STEP - CELL, go), q = inOut(clamp(go * 1.3 - i * 0.06))
        const wx = 960 - wordWidth(32, 8) / 2, wy = 262 + i * 92
        if (q <= 0) { word(k, v, wx, wy, 32, b, {gap: 8}); mono(k, text, wx - 40, wy + 27, {size: 30, align: 'right', a: b, color: i % 2 ? C.violet : C.amber}); mono(k, '0x' + hex(v), wx + wordWidth(32, 8) + 40, wy + 27, {size: 30, a: b, color: C.silver}) }
        else for (let n = 0; n < 16; n++) { const on1 = (v >>> (15 - n)) & 1, cx = mix(wx + n * 40, grid[0], q), cy = mix(wy, grid[1] + n * STEP, q) - Math.sin(Math.PI * q) * 30; const r = rect(cx, cy, sz, sz), col = n < 4 ? C.amber : C.cyan; if (on1) k.fill(r, col, 0.92); k.line(r, {color: col, w: 1.2, a: on1 ? 0.8 : 0.5, glow: on1 ? 0.8 : 0, core: false}) }
        void gap
      }
    })
    if (bits > 0 && go < 0.2) label(k, '16 bits', 960, 222, {align: 'center', size: 25, a: clamp(bits * 2 - 1) * (1 - go * 5), color: C.silver})

    // the whole memory, and its flight onto the chip
    const fillIn = on(t, W1 + 0.1, 1.7, smooth), fly = on(t, m - 2.0, 1.9, x => x), gone = on(t, m - 0.35, 0.8)
    if (fillIn > 0 && gone < 1) {
      for (let a0 = 0; a0 < 64; a0++) {
        const v = IMAGE[a0] ?? 0, mine = LINES.some(l => l[2] === a0), q = mine ? go : clamp(fillIn * 2.4 - Math.abs(a0 - 7) / 64 * 1.4)
        if (q <= 0 || (mine && go < 1)) continue
        for (let b = 0; b < 16; b++) {
          const bit = (v >>> b) & 1, n = 15 - b, f = inOut(clamp(fly * 1.6 - (a0 / 64 * 0.42 + n / 16 * 0.18)))
          let x = GX + a0 * STEP + CELL / 2, y = GY + n * STEP + CELL / 2, s = CELL * out(q)
          if (f > 0) { const p = w.chipPoint(w.place('prog_mem', a0 * 16 + b, 0.05)); const arc = Math.sin(Math.PI * f); x = mix(x, p[0], f) + arc * (b - 8) * 7; y = mix(y, p[1], f) - arc * 90; s = mix(s, 7, f) }
          const col = n < 4 ? C.amber : C.cyan, r = rect(x - s / 2, y - s / 2, s, s)
          if (bit) k.fill(r, col, 0.9 * (1 - gone)); else if (f < 1) k.line(r, {color: col, w: 1, a: (a0 < IMAGE.length ? 0.5 : 0.3) * (1 - f) * q, glow: 0, core: false})
        }
      }
      label(k, '64 words', GX, GY - 34, {size: 27, a: fillIn * (1 - clamp(fly * 5)), color: C.white}); label(k, '16 bits', GX + 64 * STEP - 5, GY - 34, {align: 'right', size: 27, a: fillIn * (1 - clamp(fly * 5)), color: C.silver})
    }
    if (t > m - 1.2) { const g = on(t, m - 0.9, 0.9); IMAGE.forEach((v, i) => w.memory(i, v, 0.85 * g * mix(1, 0.62, on(t, m + 2, 2)), 0)) }

    // the title
    const T = m + 0.15, sub = at('s3.morph', 1), end = sceneOf('s3').end, al = 1 - on(t, end - 0.9, 0.9)
    wordmark(k, 960, 190, 168, on(t, T, 2.2, x => x), {a: al, w: 11})
    k.text('THE PROTOCOL IS THE PROGRAM.', 960, 462, {font: '"Chakra Petch", sans-serif', size: 34, weight: 500, track: 12, align: 'center', color: C.white, a: al, reveal: on(t, sub + 0.2, 2.0, x => x)})
    void serif
  },
}
