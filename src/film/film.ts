import {Ink, W, H, MONO, SANS, SERIF} from './ink'
import {DURATION, clamp, on, out, sceneAt, sceneOf, smooth} from './timeline'
import {World, shot} from './world'
import {heavens, type SceneDef} from './kit'
import {s1} from './scenes/s1'
import {s2} from './scenes/s2'
import {s3} from './scenes/s3'
import {s4} from './scenes/s4'
import {s5} from './scenes/s5'
import {s6} from './scenes/s6'
import {s7} from './scenes/s7'
import {s8} from './scenes/s8'
import {s9} from './scenes/s9'

const SCENE_DEFS: SceneDef[] = [s1, s2, s3, s4, s5, s6, s7, s8, s9]

/** The first frame must already have its letters: a style sheet that is still on its way makes fonts.load answer with nothing. */
async function font(f: string) {
  if (document.readyState !== 'complete') await new Promise(r => addEventListener('load', r, {once: true}))
  for (let i = 0; i < 40; i++) { if ((await document.fonts.load(f, 'MORPH 0123')).length) return; await new Promise(r => setTimeout(r, 250)) }
  throw new Error('no font ' + f)
}

/** The film as a function: render(t) draws the one picture that belongs to film time t. */
export class Film {
  readonly world: World
  private ink: Ink
  ready: Promise<void>
  constructor(canvas: HTMLCanvasElement, width = W, height = H) {
    const sheet = document.createElement('canvas')
    sheet.width = width; sheet.height = height
    this.ink = new Ink(sheet, width / W)
    this.world = new World(canvas, sheet, width, height)
    const fonts = [`500 40px ${SERIF}`, `600 40px ${SERIF}`, `500 24px ${SANS}`, `600 24px ${SANS}`, `500 24px ${MONO}`].map(f => font(f))
    this.ready = Promise.all([this.world.ready, ...fonts]).then(() => {})
  }
  /** Change the picture size; the composition stays 1920 × 1080 units. */
  resize(width: number, height: number) { this.ink.resize(width, height); this.world.resize(width, height) }
  render(time: number) {
    const t = clamp(time, 0, DURATION - 1e-4), s = shot(), now = sceneAt(t), w = this.world
    heavens(t, s); w.dark()
    SCENE_DEFS.find(d => d.id === now.id)!.set?.(t, s, w)
    s.post.fade *= on(t, 0, 2.4, smooth) * (1 - on(t, DURATION - 2.2, 2.0, out))
    w.prepare(s); this.ink.begin()
    for (const d of SCENE_DEFS) { const q = sceneOf(d.id); if (t >= q.start - (d.pre ?? 0) && t < q.end + (d.post ?? 0)) d.draw({t, ink: this.ink, world: w, s}) }
    w.show(s, t)
  }
}
