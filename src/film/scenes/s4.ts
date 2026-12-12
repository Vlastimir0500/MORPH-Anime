import {C, type P, rect} from '../ink'
import {at, clamp, hit, inOut, keys, keysV, mix, on, out, sceneOf, smooth} from '../timeline'
import {decode, hex, label, mono, note, prog, span, traceOf, type SceneDef} from '../kit'
import {LAYERS, LOGIC, onDie, type Shot} from '../world'
import {reset, tick, type Registers} from '../../sim/engine'
import {TITLE} from './s3'

/*
 * Inside MORPH.  The layers are the GDS masks.  The instruction cycle replays the recorded WS2812B program from the
 * first pulse: every lit flip-flop, every state and every cycle on the strip comes from that execution.  The input
 * part runs a three-word program through the same model, one clock edge at a time.
 */
const run = traceOf('ws2812b_2led'), IMAGE = prog('ws2812b_2led').words
/** The FETCH cycle of the first DRIVE 0, 1. */
const FIRST = (() => { let i = 14000; while (!(run.phase[i] === 1 && run.ir[i] === 0x1001)) i++; return i - 1 })()
const STATES = ['FETCH', 'EXEC', 'WAIT', 'EDGE', 'HALT'], TONE = [C.cyan, C.amber, C.violet, C.rose, C.steel]
// the input experiment: EDGE 1, RISE / DRIVE 0, 1 / HALT; the pin is first seen high by clock edge 5
export const EDGE_WORDS = [0x4101, 0x1001, 0x0000], SEEN = 5
export const edgeRun: Registers[] = (() => { const o = [reset()]; let s = o[0]; for (let i = 1; i <= 13; i++) { s = tick(s, EDGE_WORDS, i >= SEEN ? 2 : 0); o.push(s) } return o })()

export const s4: SceneDef = {
  id: 's4', post: 0,
  set(t, s: Shot, w) {
    const a = sceneOf('s4').start, L = at('s4.layers'), F = at('s4.fetch'), E = at('s4.edge'), e = sceneOf('s4').end
    const open = on(t, L - 0.3, 2.6) * (1 - on(t, F - 1.0, 1.5)), c = s.chip
    s.sky.horizon = keys(t, [[a, 0.56], [a + 2, 0.5], [F, 0.75], [e - 1.6, 0.75], [e, 0.5]]); s.sky.stars = 0.7; s.sky.cloud = 0.7 * (1 - on(t, F - 1, 1.5)); s.sky.sun = [0.5, s.sky.horizon]; s.sky.glow = 0.5 - 0.3 * on(t, F - 1, 1.5)
    c.show = true; c.opacity = 1 - on(t, e - 0.8, 0.8); c.rise = 1 - on(t, L - 0.4, 1.2) + on(t, F - 0.5, 1.5) * 0.45; c.lit = 1 - on(t, L, 1); c.lum = 1.3 - 0.95 * open - 0.5 * on(t, F - 0.6, 1.5)
    c.cells = 1 - 0.97 * on(t, L - 0.2, 1.0) * (1 - on(t, F - 0.6, 1)); c.sheets = on(t, L - 0.4, 1.0) * (1 - on(t, F - 0.5, 0.9)); c.explode = open; c.sheetGain = 0.75; c.sweep = 1.2
    c.focus = t > E - 0.4 ? 'inputs' : 'memory'; c.focusBy = on(t, F + 0.2, 1.0) * 0.75; c.keyGain = 1.1
    const far = [LOGIC[0] + 8.2, 8.6, LOGIC[2] + 13.2], near = [LOGIC[0] + 0.4, 9.3, LOGIC[2] + 6.2]
    s.cam.pos = keysV(t, [[a, [-7.75, 3.75, 7.8]], [L + 2.2, far], [F - 1.1, [far[0] + 1.2, far[1] + 0.4, far[2] - 0.6]], [F + 1.0, near], [E - 0.6, [near[0] - 0.7, near[1] - 0.5, near[2]]], [E + 1.4, [LOGIC[0] - 2.0, 6.0, LOGIC[2] + 2.6]], [e, [LOGIC[0] - 1.7, 6.3, LOGIC[2] + 2.8]]])
    s.cam.look = keysV(t, [[a, TITLE.look], [L + 2.2, [LOGIC[0] + 0.2, 3.1, LOGIC[2]]], [F - 1.1, [LOGIC[0] + 0.2, 3.1, LOGIC[2]]], [F + 1.0, [LOGIC[0], 0, LOGIC[2] + 0.1]], [E - 0.6, [LOGIC[0], 0, LOGIC[2] + 0.1]], [E + 1.4, [LOGIC[0] - 2.0, 0, LOGIC[2] - 1.6]], [e, [LOGIC[0] - 2.0, 0, LOGIC[2] - 1.6]]])
    s.cam.fov = keys(t, [[a, TITLE.fov], [L + 2.2, 34], [F + 1, 33]]); s.cam.shift = [keys(t, [[F - 1.0, 0], [F + 1, -300]]), keys(t, [[F - 1, 0], [F + 1, -110]])]
    s.post.dim = 0.62 * on(t, E + 0.6, 1.4); s.post.bloom = 0.5
    // light in the registers
    if (t < E - 0.3) { const i = Math.floor(cycle(t)), g = t > F - 0.6 ? 0.42 : 0.55; IMAGE.forEach((v, n) => w.memory(n, v, n === run.pc[i] && t > F + 1 ? 1.25 : t > F ? 0.5 : g, 0)); if (t > F) { w.reg('pc', run.pc[i], 6); w.reg('ir', run.ir[i], 16); w.reg('wait_count', run.wait[i], 8); w.reg('state', 1 << run.phase[i], 5); w.reg('pin_out', run.out[i], 8); w.reg('pin_oe', run.oe[i], 8) } }
    else { const r = edgeRun[Math.floor(clock(t))]; EDGE_WORDS.forEach((v, n) => w.memory(n, v, n === r.pc ? 0.9 : 0.5)); w.reg('pc', r.pc, 6); w.reg('ir', r.ir, 16); w.reg('state', 1 << r.phase, 5); w.reg('pin_sync_1', r.sync1, 8); w.reg('pin_sync_2', r.sync2, 8); w.reg('pin_prev', r.previous, 8); w.reg('pin_out', r.out, 8); w.reg('pin_oe', r.oe, 8) }
  },
  draw({t, ink: k, world: w}) {
    const L = at('s4.layers'), F = at('s4.fetch'), K = at('s4.cost'), E = at('s4.edge'), e = sceneOf('s4').end
    // --- the layers
    const la = on(t, L + 1.0, 1.2) * (1 - on(t, F - 1.2, 0.7)), open = on(t, L - 0.3, 2.6) * (1 - on(t, F - 1.0, 1.5))
    if (la > 0) LAYERS.forEach(([, name, col], i) => {
      const p = w.chipPoint(onDie(560, 180, w.sheetHeight(i, open))), u = clamp(la * 2 - i * 0.09)
      if (u > 0) note(k, [p[0], p[1]], [1500, 860 - i * 68], name, u, {color: col === '#33266b' ? C.violet : col, size: 25})
    })

    // --- one instruction at a time
    const A = on(t, F + 0.6, 1.0) * (1 - on(t, E - 0.5, 0.7))
    if (A > 0) {
      const c = cycle(t), i = Math.floor(c), fr = c - i, pc = run.pc[i], phase = run.phase[i], counter = at('s4.fetch', 1), fetch = at('s4.fetch', 2)
      // threads from the selected word to the instruction register
      const th = on(t, fetch - 0.2, 0.9)
      if (th > 0 && t < K + 0.3) for (let b = 0; b < 16; b++) {
        const p = w.chipPoint(w.place('prog_mem', 4 * 16 + b, 0.12)), q = w.chipPoint(w.place('ir', b, 0.12)), one = (IMAGE[4] >> b) & 1
        const line: P[] = Array.from({length: 25}, (_, j) => { const u = j / 24; return [mix(p[0], q[0], u), mix(p[1], q[1], u) - Math.sin(Math.PI * u) * (36 + b * 5)] })
        k.line(line, {color: one ? C.white : C.cyan, w: one ? 2.4 : 1.2, a: A * (one ? 0.95 : 0.4) * (1 - on(t, K - 0.4, 0.6)), to: th, glow: one ? 1 : 0.3, core: false})
      }
      const tag = (reg: string, bit: number, text: string, to: P, from: number, sub?: string) => { const p = w.chipPoint(w.place(reg, bit, 0.1)); note(k, p, to, text, on(t, from, 0.9) * A, {size: 25, color: C.silver, sub}) }
      tag('prog_mem', 40 * 16 + 4, 'program memory', [250, 600], F + 0.8, '1,024 flip-flops'); tag('pc', 2, 'program counter', [330, 92], counter - 0.1); tag('ir', 6, 'instruction register', [700, 60], fetch)
      if (t > K - 0.5) tag('wait_count', 3, 'wait counter', [190, 262], K - 0.1)

      // registers, as numbers
      const rx = 1190, d = decode(run.ir[i]), shown = phase === 0 && t < at('s4.fetch', 3) && i === FIRST
      k.group({a: A}, () => {
        const row = (y: number, name: string, value: string, col: string, from: number) => { const u = on(t, from, 0.7); label(k, name, rx, y, {size: 25, color: C.steel, a: u}); mono(k, value, rx + 190, y, {size: 40, color: col, a: u}) }
        row(170, 'counter', String(pc).padStart(2, ' '), C.white, counter - 0.1)
        row(240, 'word', shown ? '0x' + hex(IMAGE[pc]) : '0x' + hex(run.ir[i]), C.cyan, fetch - 0.2)
        row(310, 'means', shown ? '' : d.asm, C.amber, at('s4.fetch', 3) - 0.1)
        row(380, 'wait', String(run.wait[i]), C.violet, K)
        // the three states this program visits
        const sy = 520, sx = [rx + 60, rx + 290, rx + 520], su = on(t, fetch - 0.3, 1.0)
        if (su > 0) {
          ;[[0, 1], [1, 2]].forEach(([p, q]) => k.line([[sx[p] + 66, sy], [sx[q] - 66, sy]], {color: C.steel, w: 2, to: su, glow: 0.3, core: false}))
          k.line(Array.from({length: 30}, (_, j) => { const u = j / 29; return [mix(sx[2], sx[0], u), sy + 44 + Math.sin(Math.PI * u) * 46] as P }), {color: C.steel, w: 2, to: su, glow: 0.3, core: false})
          ;[0, 1, 2].forEach(n => { const now = phase === n, g = now ? 1 : 0; const b = rect(sx[n] - 66, sy - 34, 132, 68); k.fill(b, TONE[n], (0.05 + 0.32 * g) * su); k.line(b, {color: TONE[n], w: now ? 3 : 1.6, a: su * (now ? 1 : 0.55), glow: now ? 1.2 : 0.2, core: now}); label(k, STATES[n], sx[n], sy + 9, {align: 'center', size: 25, color: now ? C.white : C.silver, a: su, weight: 600}) })
        }
      })

      // the strip: one box for every clock cycle
      const cw = 37, x0 = 205, y = 800, hh = 46, X = (n: number) => x0 + (n - FIRST) * cw, N = 41
      k.group({a: A * on(t, fetch - 0.4, 0.8)}, () => {
        k.fill([[0, 690], [1920, 690], [1920, 930], [0, 930]], '#04070c', 0.62)
        for (let n = 0; n < N; n++) {
          const id = FIRST + n, f = clamp(c - id), col = TONE[run.phase[id]], r = rect(X(id) + 2, y, cw - 4, hh)
          k.line(r, {color: col, w: 1.2, a: f > 0 ? 0.9 : 0.16, glow: f > 0 ? 0.3 : 0, core: false})
          if (f > 0) k.fill(r, col, id === i ? 0.95 : 0.5)
        }
        // costs, from one execution to the next
        for (let n = 0; n < N - 1; n++) {
          const id = FIRST + n
          if (run.phase[id] !== 1) continue
          let q = id + 1; while (run.phase[q] !== 1) q++
          const u = clamp((c - id) / (q - id) * 1.0), done = c >= q ? 1 : 0, xx = X(id), yy = X(Math.min(q, FIRST + N)), wide = q - id > 4
          if (u <= 0) continue
          span(k, xx + 3, mix(xx + 3, yy - 3, u), y - 18, 1, {color: done ? C.white : C.silver, w: 2, tick: 6})
          label(k, String(q - id), (xx + yy) / 2, y - 34, {align: 'center', size: wide ? 34 : 26, color: C.white, a: done, weight: 600})
          if (wide || n < 3) label(k, decode(run.ir[id]).asm, wide ? (xx + yy) / 2 : xx - 2, y + hh + 34, {align: wide ? 'center' : 'left', size: 23, a: u, font: '"JetBrains Mono", monospace', track: 0})
        }
      })
      const q = on(t, at('s4.cost', 2) - 0.2, 1.4, smooth) * A
      if (q > 0) { const unit = on(t, at('s4.cost', 4) - 0.3, 1.3, x => x); if (unit <= 0) k.tex('costwait', 1520, 655, 58, {write: q, a: A}); else k.texMorph('costwait', 'costunit', unit, [1520, 655, 58], [1520, 655, 58], {a: A}) }
      void fr; void hit; void inOut; void out
    }

    // --- the outside world: one change, followed through the clock
    const B = on(t, E + 0.5, 1.1), fin = on(t, e - 0.9, 0.9)
    if (B > 0) {
      const x0 = 520, cw = 112, X = (c: number) => x0 + c * cw, c = clock(t), top = 168, rh = 118
      const rows: [string, (r: Registers) => number, string][] = [['input', () => 0, C.amber], ['first flip-flop', r => (r.sync1 >> 1) & 1, C.silver], ['second flip-flop', r => (r.sync2 >> 1) & 1, C.silver], ['state', r => r.phase, C.white], ['output', r => r.oe & r.out & 1, C.cyan]]
      k.group({a: B * (1 - fin * 0.0)}, () => {
        for (let n = 1; n <= 11; n++) { const u = clamp(B * 2 - n * 0.08), lit = hit(c, n, 0.6, 0.01); k.line([[X(n), top - 50], [X(n), mix(top - 50, top + rh * 4 + 60, u)]], {color: n >= SEEN && n <= SEEN + 4 && c >= n ? C.cyan : C.steel, w: 1.5 + lit * 2, a: 0.35 + 0.65 * lit, glow: lit, core: false}) }
        const keep = 1 - on(t, e - 0.7, 0.6)
        rows.forEach(([name, f, col], r) => {
          const y = top + r * rh + 40, hh = 62
          label(k, name, x0 - 40, y - 18, {align: 'right', size: 28, color: C.white, a: B * keep})
          if (r === 0) { const p: P[] = [[X(0), y], [Math.min(X(SEEN - 0.45), X(c)), y]]; if (c > SEEN - 0.45) p.push([X(SEEN - 0.4), y - hh], [X(Math.min(c, 11.4)), y - hh]); k.line(p, {color: col, w: 3.4, a: keep}); return }
          if (r === 3) { for (let n = 0; n <= Math.min(10, Math.floor(c)); n++) { const ph = edgeRun[n].phase, b = rect(X(n) + 4, y - 52, cw - 8, 46), u = clamp((c - n) * 3); k.fill(b, TONE[ph], 0.34 * u * keep); k.line(b, {color: TONE[ph], w: 1.5, a: u * keep, glow: 0.4, core: false}); label(k, STATES[ph], X(n) + cw / 2, y - 21, {align: 'center', size: 21, color: C.white, a: u * keep, track: 0}) } return }
          const p: P[] = [[X(0), y - f(edgeRun[0]) * hh]]
          for (let n = 1; n <= 11 && n <= c; n++) { const a = f(edgeRun[n - 1]), b = f(edgeRun[n]); if (a !== b) p.push([X(n), y - a * hh], [X(n) + 4, y - b * hh]) }
          p.push([X(Math.min(c, 11.4)), p[p.length - 1][1]])
          k.line(p, {color: col, w: 3.2, a: keep})
        })
        // four clock edges
        const four = at('s4.edge', 2)
        for (let n = 0; n < 4; n++) { const u = on(c, SEEN + n + 0.1, 0.85, smooth); if (u > 0) { const p: P[] = Array.from({length: 20}, (_, j) => { const q = j / 19; return [X(SEEN + n + q), top - 54 - Math.sin(Math.PI * q) * 34] }); k.line(p, {color: C.cyan, w: 3, to: u, a: keep}); label(k, String(n + 1), X(SEEN + n + 0.5), top - 100, {align: 'center', size: 34, color: C.cyan, a: u * keep, weight: 600}) } }
        void four
        label(k, 'EDGE 1, RISE', X(2.5), top + rh * 4 + 108, {align: 'center', size: 25, font: '"JetBrains Mono", monospace', track: 0, color: C.rose, a: B * keep}); label(k, 'DRIVE 0, 1', X(SEEN + 3.5), top + rh * 4 + 108, {align: 'center', size: 25, font: '"JetBrains Mono", monospace', track: 0, color: C.amber, a: on(c, SEEN + 3, 0.5) * keep})
      })
    }
  },
}
/** Position in the recorded run: slow for the first steps, quick through the long wait. */
function cycle(t: number) {
  const f = at('s4.fetch', 2), x = at('s4.fetch', 3), K = at('s4.cost')
  return FIRST + keys(t, [[f, 0], [f + 0.01, 0.02], [x - 0.05, 0.98], [x, 1.02], [x + 1.2, 1.5], [K, 3.0], [K + 0.5, 3.1], [at('s4.cost', 2) + 0.9, 21.2], [at('s4.cost', 4) + 2.0, 41]], u => u)
}
function clock(t: number) {
  const E = at('s4.edge'), a = at('s4.edge', 1), b = at('s4.edge', 2)
  return keys(t, [[E + 0.9, 0], [a + 0.2, 3.6], [a + 1.6, SEEN + 0.02], [b + 2.2, SEEN + 2.0], [b + 5.0, SEEN + 4.3], [b + 6.6, SEEN + 6.4]], u => u)
}
