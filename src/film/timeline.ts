import sheet from './cues.json'

/**
 * The master timeline.  Every frame of the film is a pure function of t, the film time in seconds: nothing
 * remembers the previous frame, so seeking, changing speed and exporting all show exactly the same picture.
 * The cues are measured from the narration recording (scripts/narrate.py).
 */
export interface Line {id: string; start: number; end: number; text: string; phrases: number[]}
export interface Scene {id: string; title: string; start: number; end: number}
export const DURATION = sheet.duration
export const SCENES: Scene[] = sheet.scenes
export const LINES: Line[] = sheet.lines
const line = new Map(LINES.map(l => [l.id, l])), scene = new Map(SCENES.map(s => [s.id, s]))

const get = (id: string) => { const l = line.get(id); if (!l) throw new Error('no cue ' + id); return l }
/** When a line of narration starts; with k, when its k-th phrase (after the k-th pause) starts. */
export function at(id: string, k = 0) {
  const l = get(id)
  return k === 0 ? l.start : l.start + (l.phrases[Math.min(k, l.phrases.length) - 1] ?? 0)
}
export const until = (id: string) => get(id).end
/** A point inside a spoken line, 0 its start and 1 its end. */
export const within = (id: string, f: number) => { const l = get(id); return l.start + (l.end - l.start) * f }
export const sceneOf = (id: string) => scene.get(id)!
export const sceneAt = (t: number) => SCENES.findLast(s => t >= s.start) ?? SCENES[0]

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const mix = (a: number, b: number, u: number) => a + (b - a) * u
export const smooth = (u: number) => u * u * (3 - 2 * u)
export const inOut = (u: number) => u * u * u * (u * (6 * u - 15) + 10)
export const out = (u: number) => 1 - (1 - u) ** 4
export const inn = (u: number) => u * u * u
/** Passes its target a little and settles. */
export const back = (u: number) => 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2
export type Ease = (u: number) => number
/** 0 before a, 1 after a + d. */
export const on = (t: number, a: number, d = 0.8, e: Ease = inOut) => e(clamp((t - a) / d))
/** 1 between a and b, with ramps that lie inside. */
export const during = (t: number, a: number, b: number, fi = 0.6, fo = 0.6) => on(t, a, fi, smooth) * (1 - on(t, b - fo, fo, smooth))
/** A hit at a that decays. */
export const hit = (t: number, a: number, tau = 0.5, rise = 0.04) => t < a ? 0 : clamp((t - a) / rise) * Math.exp(-(t - a) / tau)
/** Piecewise path through [time, value] keys; each span eased. */
export function keys(t: number, ks: [number, number][], e: Ease = inOut) {
  if (t <= ks[0][0]) return ks[0][1]
  for (let i = 1; i < ks.length; i++) if (t < ks[i][0]) return mix(ks[i - 1][1], ks[i][1], e((t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0])))
  return ks[ks.length - 1][1]
}
/** The same for points. */
export const keysV = (t: number, ks: [number, number[]][], e: Ease = inOut) => ks[0][1].map((_, k) => keys(t, ks.map(([a, v]) => [a, v[k]]), e))
/** A repeatable random number for an integer. */
export function rnd(n: number) {
  let z = Math.imul(n | 0, 0x9e3779b1) + 0x6d2b79f5 | 0
  z = Math.imul(z ^ (z >>> 15), z | 1); z ^= z + Math.imul(z ^ (z >>> 7), z | 61)
  return ((z ^ (z >>> 14)) >>> 0) / 4294967296
}

// ------------------------------------------------------------------ captions
export interface Caption {start: number; end: number; text: string}
/** The narration as short captions: cut at punctuation, and timed to the pauses of the recording. */
export const CAPTIONS: Caption[] = LINES.flatMap(l => {
  const parts: string[] = []
  for (const s of l.text.match(/[^.?!:;,]+[.?!:;,]*(?:\d[^.?!:;,]*[.?!:;,]*)?\s*/g) ?? [l.text]) {
    const last = parts[parts.length - 1]
    if (last !== undefined && (last + s).length <= 78 && !/[.?!]\s*$/.test(last)) parts[parts.length - 1] = last + s; else parts.push(s)
  }
  // a very short sentence joins its neighbour
  for (let i = parts.length - 1; i > 0; i--) if ((parts[i - 1] + parts[i]).length <= 60) parts.splice(i - 1, 2, parts[i - 1] + parts[i])
  // no word is left hanging after a comma at the end of a caption, and no scrap stands alone
  for (let i = 0; i + 1 < parts.length; i++) { const m = /[,:]\s(\S+[,:]\s*)$/.exec(parts[i]); if (m) { parts[i] = parts[i].slice(0, -m[1].length); parts[i + 1] = m[1] + parts[i + 1] } }
  for (let i = parts.length - 1; i > 0; i--) if (parts[i].length < 14) parts.splice(i - 1, 2, parts[i - 1] + parts[i])
  let n = 0
  const d = l.end - l.start, cuts = parts.map(p => { const at = n / l.text.length * d; n += p.length; const near = l.phrases.reduce((a, b) => Math.abs(b - at) < Math.abs(a - at) ? b : a, 1e9); return n === p.length ? 0 : Math.abs(near - at) < 0.9 ? near : at })
  return parts.map((text, i) => ({start: l.start + cuts[i], end: i + 1 < parts.length ? l.start + cuts[i + 1] : l.end + 0.25, text: text.trim()}))
})
const clockText = (s: number, sep: string) => { const ms = Math.round(s * 1000), p = (v: number, n = 2) => String(v).padStart(n, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}${sep}${p(ms % 1000, 3)}` }
export const srt = () => CAPTIONS.map((c, i) => `${i + 1}\n${clockText(c.start, ',')} --> ${clockText(c.end, ',')}\n${c.text}\n`).join('\n')
