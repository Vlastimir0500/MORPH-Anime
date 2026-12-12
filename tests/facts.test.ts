import {readFileSync} from 'node:fs'
import {describe, expect, it} from 'vitest'
import {CAPTIONS, DURATION, LINES, SCENES} from '../src/film/timeline'
import {WINDOWS, feasible} from '../src/film/world'
import {busOf, edgesOf, prog, traceOf} from '../src/film/kit'
import {MOMENTS} from '../src/film/scenes/s1'
import {EDGE_WORDS, SEEN, edgeRun} from '../src/film/scenes/s4'
import programs from '../src/data/programs.json'
import physical from '../src/data/physical.json'
import registers from '../src/data/registers.json'
import replay from '../src/data/replay.json'
import qualification from '../src/data/qualification.json'
import formal from '../src/data/formal.json'
import equations from '../src/film/equations.json'

describe('what the film says is what the project measured', () => {
  it('counts the lattice: 2,030 of 256³ programs meet the six windows', () => {
    let n = 0
    for (let x = 0; x < 256; x++) for (let z = 0; z < 256; z++) { if (!(x >= 9 && x <= 23)) continue; for (let y = 0; y < 256; y++) if (feasible(x, y, z)) n++ }
    expect(n).toBe(2030)
    let outside = 0   // the cube drawn on screen holds all of them
    for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) for (let z = 0; z < 64; z++) if (feasible(x, y, z) && Math.max(x, y, z) > 32) outside++
    expect(outside).toBe(0)
  })
  it('uses the windows and the optimum of the certificate', () => {
    const c = programs.programs[0].certificate as unknown as {status: string; assignment: Record<string, number>; checks: {gap: string; window: number[]}[]}
    expect(c.status).toBe('FEASIBLE')
    expect([c.assignment.th, c.assignment.tl, c.assignment.tm]).toEqual([16, 15, 16])
    const of = (g: string) => { const n = [0, 0, 0]; let k = 0; for (const p of g.split('+').map(s => s.trim())) if (/^\d+$/.test(p)) k += +p; else n[p.includes('th') ? 0 : p.includes('tl') ? 1 : 2]++; return JSON.stringify([n, k]) }
    const drawn = new Set(WINDOWS.map(w => JSON.stringify([w.n, w.c]) + w.lo + '-' + w.hi))
    for (const q of c.checks) if (q.gap.includes('p:t')) expect(drawn).toContain(of(q.gap) + q.window[0] + '-' + q.window[1])
  })
  it('has no whole number of cycles for 10 Mb/s Manchester within five percent', () => { expect([Math.ceil(47.5 / 20), Math.floor(52.5 / 20)]).toEqual([3, 2]) })
  it('costs n + 2 for WAIT n and 2 for the rest, in every recorded program', () => {
    for (const p of programs.programs) { const t = traceOf(p.id), x = t.execCycles; for (let k = 0; k + 1 < x.length; k++) { const w = t.ir[x[k] - 1], op = w >> 12; if (op === 3) expect(x[k + 1] - x[k]).toBe((w & 255) + 2); else if (op !== 4) expect(x[k + 1] - x[k]).toBe(2) } }
  })
  it('acts four clock edges after the edge that first sampled the new level', () => {
    expect(EDGE_WORDS[0] >> 12).toBe(4)
    expect(edgeRun.findIndex(r => r.sync1 & 2)).toBe(SEEN)
    expect(edgeRun.findIndex(r => r.oe & r.out & 1)).toBe(SEEN + 4)
  })
  it('draws recorded signals', () => {
    const ws = edgesOf('ws2812b_2led')
    expect(MOMENTS.every(m => ws.some(([c]) => c === m))).toBe(true)
    const bits: number[] = []; ws.forEach(([c, v], i) => { if (v && c > 14000 && ws[i + 1]) bits.push(ws[i + 1][0] - c > 30 ? 1 : 0) })
    expect(Array.from({length: 6}, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2))).toEqual([0x12, 0x34, 0x56, 0xa5, 0x0f, 0xf0])
    for (const [id, s0, halves] of [['manchester_exact_1mbps', 134, [25]], ['manchester_compact_1mbps', 134, [24, 26]]] as const) for (const [c] of edgesOf(id)) if (c >= s0 && c <= s0 + 400) { const d = c - s0, p = id.includes('exact') ? d % 25 : [0, 24, 48, 72, 96, 120, 144, 168].includes(d % 194) ? 0 : 1; expect(p, `${id} ${c}`).toBe(0); expect(halves.length).toBeGreaterThan(0) }
  })
  it('reads the 1-Wire bytes the labels name', () => {
    const b = busOf('onewire_read_rom'), low = b.flatMap(([c, v], i) => !v && b[i + 1] ? [[c, b[i + 1][0] - c]] : []), byte = (a: number, z: number) => low.filter(([c]) => c >= a && c < z).slice(0, 8).reduce((s, [, d], i) => s | (d < 800 ? 1 << i : 0), 0)
    expect(byte(48000, 77000)).toBe(0x33); expect(byte(77000, 105000)).toBe(0x28)
  })
  it('shows the replay example as it was recorded', () => {
    expect(replay.capture.slots.map(s => [s[0], s[2]])).toEqual([[1, 7], [0, 13], [1, 19]])
    expect(replay.verification.observed.map(o => o.cycle)).toEqual([0, 6, 12])
  })
  it('quotes the proof, the tests and the layout correctly', () => {
    const five = ['ws2812b_2led', 'dmx512_5ch', 'onewire_read_rom', 'manchester_exact_1mbps', 'manchester_compact_1mbps'] as const
    expect(five.reduce((s, id) => s + (prog(id) as unknown as {hwComparedCycles: number}).hwComparedCycles, 0)).toBe(154065)
    expect(formal.controls).toHaveLength(7); expect(new Set(formal.assertions.filter(a => /^T\d/.test(a.name)).map(a => a.name.slice(0, 2))).size).toBe(5)
    const l = qualification.layout; expect([l.cells, l.wireMm, l.drc, l.lvs]).toEqual([9409, 346.9, 0, 0]); expect(Math.min(...l.setupNs)).toBeGreaterThan(6.55); expect(physical.cells).toHaveLength(9409)
    expect(Object.values(registers.registers).flat()).toHaveLength(1405); expect(registers.registers.prog_mem).toHaveLength(1024)
  })
})

describe('the timeline', () => {
  it('lasts between three and five minutes, in nine scenes without gaps', () => {
    expect(DURATION).toBeGreaterThan(180); expect(DURATION).toBeLessThanOrEqual(300); expect(SCENES).toHaveLength(9)
    SCENES.forEach((s, i) => expect(s.start).toBe(i ? SCENES[i - 1].end : 0)); expect(SCENES[8].end).toBe(DURATION)
  })
  it('never speaks two lines at once, and captions every word', () => {
    LINES.forEach((l, i) => { if (i) expect(l.start).toBeGreaterThanOrEqual(LINES[i - 1].end) })
    CAPTIONS.forEach((c, i) => { expect(c.end).toBeGreaterThan(c.start); expect(c.text.length).toBeLessThan(96); if (i) expect(c.start).toBeGreaterThanOrEqual(CAPTIONS[i - 1].end - 1e-6) })
    expect(CAPTIONS.map(c => c.text).join(' ')).toBe(LINES.map(l => l.text).join(' '))
  })
  it('only names cues and equations that exist', () => {
    const ids = new Set(LINES.map(l => l.id)), eq = new Set(Object.keys(equations.eqs))
    for (let n = 1; n <= 9; n++) { const src = readFileSync(`src/film/scenes/s${n}.ts`, 'utf8'); for (const [, c] of src.matchAll(/(?:at|until|within)\('(s\d\.\w+)'/g)) expect(ids, c).toContain(c); for (const [, e] of src.matchAll(/\.tex\('(\w+)',/g)) expect([...eq], e).toContain(e) }
  })
})
