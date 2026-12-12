import '@fontsource/shippori-mincho/latin-500.css'
import '@fontsource/shippori-mincho/latin-600.css'
import '@fontsource/chakra-petch/latin-500.css'
import '@fontsource/chakra-petch/latin-600.css'
import '@fontsource/jetbrains-mono/latin-500.css'
import './style.css'
import {Film} from './film/film'
import {DURATION, LINES, SCENES, at, srt} from './film/timeline'
import {Player, captionAt, sceneIndex} from './player'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const query = new URLSearchParams(location.search), body = document.body, canvas = $<HTMLCanvasElement>('film')

const icon = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`
const ICON = {play: 'M7 4.5v15l12.5-7.5z', pause: 'M8 5v14M16 5v14', again: 'M4 12a8 8 0 1 0 2.6-5.9M4 4v4.4h4.4', sound: 'M4 9.5v5h3.6L12 18.5v-13L7.6 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'}

async function start() {
  body.className = 'waiting'
  const begin = $<HTMLButtonElement>('begin'); begin.disabled = true
  const lab = query.has('lab'), film = new Film(canvas, lab ? Number(query.get('w') ?? 1920) : 640, lab ? Number(query.get('w') ?? 1920) * 9 / 16 : 360)
  await film.ready
  Object.assign(window, {film, filmInfo: {duration: DURATION, scenes: SCENES, lines: LINES, srt: srt()}})
  if (lab) { body.className = 'record'; film.render(Number(query.get('t') ?? 0)); return }   // frame by frame, for export and tests

  const p = new Player(film, canvas), seek = $<HTMLInputElement>('seek'), marks = $('marks'), list = $('scene-list')
  Object.assign(window, {player: p})
  p.seek(at('s1.instant', 2) - 1.1)                                              // the opening picture: a wire, and a light on its way
  begin.disabled = false
  const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`
  let captions = true, idle = 0
  seek.max = String(DURATION)
  marks.innerHTML = SCENES.map(s => `<i style="flex:${s.end - s.start}"></i>`).join('')
  SCENES.forEach((s, i) => { const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.textContent = `${i + 1}. ${s.title}`; b.onclick = () => { p.seek(s.start + 0.01); menu(false) }; li.append(b); list.append(li) })
  $('transcript').innerHTML = SCENES.map(s => `<h3>${s.title}</h3><p>${LINES.filter(l => l.id.startsWith(s.id + '.')).map(l => l.text).join(' ')}</p>`).join('')

  const state = () => { $('play').innerHTML = icon(p.playing ? ICON.pause : ICON.play); $('play').setAttribute('aria-label', p.playing ? 'Pause' : 'Play'); wake() }
  p.onstate = () => { state(); if (!p.playing && p.t >= DURATION - 0.05 && body.classList.contains('record')) body.classList.add('black') }
  let shown = -1, second = -1, text = ''
  p.onframe = t => {
    const c = captions && !body.classList.contains('waiting') ? captionAt(t) : ''
    if (c !== text) $('caption').textContent = text = c
    if (!body.classList.contains('controls')) return
    seek.value = String(t); const n = sceneIndex(t), s = SCENES[n]
    if (n !== shown) { shown = n; $('scene').textContent = `${n + 1}. ${s.title}`; [...marks.children].forEach((m, i) => (m as HTMLElement).style.setProperty('--done', i < n ? '100%' : '0%')); [...list.querySelectorAll('button')].forEach((b, i) => b.setAttribute('aria-current', String(i === n))) }
    ;(marks.children[n] as HTMLElement).style.setProperty('--done', `${(t - s.start) / (s.end - s.start) * 100}%`)
    if (Math.floor(t) !== second) { second = Math.floor(t); $('time').textContent = `${mmss(t)} / ${mmss(DURATION)}`; seek.setAttribute('aria-valuetext', `${mmss(t)}, scene ${n + 1}, ${s.title}`) }
  }
  const menu = (open: boolean) => { list.hidden = !open; $('scenes').setAttribute('aria-expanded', String(open)) }
  const wake = () => {
    if (body.classList.contains('record')) return
    if (!body.classList.contains('controls')) { body.classList.add('controls'); p.onframe(p.t) }
    clearTimeout(idle); idle = window.setTimeout(() => { if (p.playing && list.hidden && !$<HTMLDialogElement>('about').open && !document.querySelector('#bar :focus-visible')) body.classList.remove('controls') }, 2600)
  }
  const go = (from = 0) => { body.classList.remove('waiting'); p.seek(from); void p.play() }

  // the film alone, for a screen recorder: two seconds of black, the film, black
  const record = async () => {
    body.className = 'record black'; p.pause(); p.seek(0)
    await document.documentElement.requestFullscreen?.().catch(() => {})
    setTimeout(() => { if (body.classList.contains('record')) { body.classList.remove('black'); go() } }, 2000)
  }
  const leave = () => { if (!body.classList.contains('record')) return; body.className = ''; p.pause(); if (document.fullscreenElement) void document.exitFullscreen(); state() }
  const full = () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) leave() })

  const mute = () => { const m = $('mute').getAttribute('aria-pressed') !== 'true'; $('mute').setAttribute('aria-pressed', String(m)); p.mute(m) }
  const cc = () => { captions = !captions; $('cc').setAttribute('aria-pressed', String(captions)); p.onframe(p.t) }
  $('again').innerHTML = icon(ICON.again); $('mute').innerHTML = icon(ICON.sound); $('full').innerHTML = icon(ICON.full); state()
  if (query.get('captions') === '0') cc()
  if (query.has('size')) p.setSize(Number(query.get('size')))
  begin.onclick = () => query.has('record') ? void record() : go()
  $('play').onclick = () => p.toggle(); $('again').onclick = () => go(); $('mute').onclick = mute; $('cc').onclick = cc; $('full').onclick = full; $('rec').onclick = () => void record()
  $('scenes').onclick = () => menu(list.hidden)
  $('info').onclick = () => { p.pause(); $<HTMLDialogElement>('about').showModal() }
  $<HTMLSelectElement>('speed').onchange = e => p.speed(Number((e.target as HTMLSelectElement).value))
  $<HTMLSelectElement>('size').onchange = e => p.setSize(Number((e.target as HTMLSelectElement).value))
  for (const [id, a] of [['voice', p.voice], ['music', p.music]] as const) { const r = $<HTMLInputElement>(id); r.value = String(a.volume); r.oninput = () => { a.volume = Number(r.value) } }
  seek.oninput = () => p.seek(Number(seek.value))
  $('line').onpointermove = e => { const r = seek.getBoundingClientRect(), u = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), t = u * DURATION; const k = $('peek'); k.style.left = `clamp(90px, ${u * 100}%, calc(100% - 90px))`; k.textContent = `${mmss(t)}  ${SCENES[sceneIndex(t)].title}` }
  $('stage').onclick = () => { if (body.classList.contains('record')) return; if (!list.hidden) menu(false); else p.toggle() }
  for (const ev of ['pointermove', 'pointerdown', 'focusin']) addEventListener(ev, wake)
  addEventListener('keydown', e => {
    const tag = (e.target as HTMLElement).tagName, key = e.key
    if ($<HTMLDialogElement>('about').open || e.ctrlKey || e.metaKey || e.altKey) return
    if (key === 'Escape') { leave(); menu(false); return }
    if (body.classList.contains('record') || body.classList.contains('waiting') && key !== ' ') return
    wake()
    if (key === ' ' && tag !== 'BUTTON' && tag !== 'SELECT') { e.preventDefault(); if (body.classList.contains('waiting')) begin.click(); else p.toggle() }
    else if (tag === 'INPUT' || tag === 'SELECT') return
    else if (key === 'ArrowRight' || key === 'ArrowLeft') { const d = key === 'ArrowRight' ? 1 : -1, n = sceneIndex(p.t); p.seek(e.shiftKey ? SCENES[Math.min(8, Math.max(0, n + (d < 0 && p.t - SCENES[n].start > 2 ? 0 : d)))].start + 0.01 : p.t + 5 * d) }
    else if (key === 'Home') go()
    else if (/^[1-9]$/.test(key)) p.seek(SCENES[Number(key) - 1].start + 0.01)
    else if (key === 'c') cc(); else if (key === 'm') mute(); else if (key === 'f') full(); else if (key === 'r') void record()
  })
}
start().catch((e: unknown) => {
  console.error(e)
  const h = document.querySelector('.hint'); if (h) h.textContent = 'This film needs WebGL 2, which this browser could not start. The narration is in the transcript on GitHub.'
})
