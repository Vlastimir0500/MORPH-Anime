import {CAPTIONS, DURATION, SCENES, clamp} from './film/timeline'
import type {Film} from './film/film'

/** Keeps picture, narration and music on one clock.  The narration leads; the picture is a function of its time. */
export class Player {
  t = 0
  playing = false
  private rate = 1
  private last = 0
  private drawn = -1
  private slow = 0
  private count = 0
  readonly voice = track('narration')
  readonly music = track('music')
  /** Picture width in pixels; 0 lets the player choose. */
  private want = 0
  private width = 0
  onframe: (t: number) => void = () => {}
  onstate: () => void = () => {}

  constructor(private film: Film, private canvas: HTMLCanvasElement) {
    this.voice.volume = 1; this.music.volume = 0.36
    addEventListener('resize', () => this.fit())
    this.fit(); requestAnimationFrame(this.frame)
  }
  setSize(width: number) { this.want = width; this.slow = 0; this.count = 0; this.fit() }
  private fit(limit = this.film.world.software ? 640 : 1920) {
    const w = this.want || [640, 960, 1280, 1600, 1920].filter(v => v <= limit).reduce((a, v) => a * 1.08 < this.canvas.clientWidth * devicePixelRatio ? v : a, 640)
    if (w !== this.width) { this.width = w; this.film.resize(w, w * 9 / 16); this.drawn = -1 }
  }
  async play() {
    if (this.t >= DURATION - 0.05) this.t = 0
    this.playing = true; this.last = performance.now(); this.align()
    await Promise.all([this.voice, this.music].map(a => a.play().catch(() => {})))
    if (!this.playing) { this.voice.pause(); this.music.pause() }
    this.onstate()
  }
  pause() { this.playing = false; this.voice.pause(); this.music.pause(); this.onstate() }
  toggle() { if (this.playing) this.pause(); else void this.play() }
  seek(t: number) { this.t = clamp(t, 0, DURATION - 0.01); this.align(); this.drawn = -1 }
  speed(r: number) { this.rate = r; this.voice.playbackRate = this.music.playbackRate = r }
  mute(m: boolean) { this.voice.muted = this.music.muted = m }
  private align() { for (const a of [this.voice, this.music]) if (Math.abs(a.currentTime - this.t) > 0.02) a.currentTime = this.t }

  private frame = (now: number) => {
    requestAnimationFrame(this.frame)
    if (this.playing) {
      const dt = Math.min(now - this.last, 250) / 1000; this.last = now
      this.t += dt * this.rate
      const a = this.voice
      if (!a.paused && !a.ended && a.readyState >= 2 && !a.seeking) {   // follow the voice: gently if close, at once if not
        const d = a.currentTime - this.t
        this.t += Math.abs(d) > 0.15 ? d : d * 0.06
        if (Math.abs(this.music.currentTime - a.currentTime) > 0.12 && !this.music.seeking && this.music.readyState >= 2) this.music.currentTime = a.currentTime
      }
      if (this.t >= DURATION - 0.02) { this.t = DURATION - 0.02; this.pause() }
      // a machine that cannot keep up gets a smaller picture, never a slower film
      this.slow += dt; this.count++
      if (this.slow > 3) { if (this.count / this.slow < 26 && !this.want && this.width > 640) this.fit(this.width - 1); this.slow = 0; this.count = 0 }
    }
    if (this.t !== this.drawn) { this.film.render(this.t); this.drawn = this.t; this.onframe(this.t) }
  }
}
function track(name: string) {
  const a = new Audio(`${import.meta.env.BASE_URL}audio/${name}.mp3`)
  a.preload = 'auto'; a.preservesPitch = true
  return a
}
export const captionAt = (t: number) => CAPTIONS.find(c => t >= c.start && t < c.end)?.text ?? ''
export const sceneIndex = (t: number) => Math.max(0, SCENES.findLastIndex(s => t >= s.start))
