// Render the film to a video file, frame by frame, without dropping any.
//
//   npm run build && npm run export -- [--width 1920] [--fps 60] [--from 0] [--to 300] [--captions] [--music 0.36] [--out out/morph.mp4]
//
// Needs Google Chrome (for H.264) and ffmpeg (on the PATH, or named by FFMPEG).  Every frame is the film function at
// t = n / fps, drawn and encoded inside the page; ffmpeg only joins the finished stream with the two sound tracks.
import {createWriteStream, existsSync, mkdirSync, rmSync, writeFileSync} from 'node:fs'
import {dirname, resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {chromium} from '@playwright/test'

const root = fileURLToPath(new URL('..', import.meta.url))
const {values: o} = parseArgs({options: {width: {type: 'string', default: '1920'}, fps: {type: 'string', default: '60'}, from: {type: 'string', default: '0'}, to: {type: 'string'},
  captions: {type: 'boolean', default: false}, music: {type: 'string', default: '0.36'}, out: {type: 'string', default: 'out/morph-the-geometry-of-time.mp4'}, url: {type: 'string'}, bitrate: {type: 'string'}}})
const width = Number(o.width), height = width * 9 / 16, fps = Number(o.fps), ffmpeg = process.env.FFMPEG ?? 'ffmpeg', out = resolve(root, o.out)
mkdirSync(dirname(out), {recursive: true})

let server
if (!o.url) { const {preview} = await import('vite'); server = await preview({root, preview: {port: 4180}}) }
const url = o.url ?? 'http://localhost:4180/MORPH-Anime/'
const browser = await chromium.launch({channel: 'chrome', headless: true, args: process.platform === 'win32' ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--enable-gpu', '--ignore-gpu-blocklist']})
const page = await browser.newPage({viewport: {width: 1280, height: 720}})
page.on('pageerror', e => { throw e })
await page.goto(`${url}?lab&w=${width}`)
await page.waitForFunction(() => window.filmInfo, null, {timeout: 120000})
const info = await page.evaluate(() => window.filmInfo), from = Number(o.from), to = Math.min(Number(o.to ?? info.duration), info.duration), frames = Math.round((to - from) * fps)
console.log(`${frames} frames, ${width} × ${height}, ${fps} per second, on ${await page.evaluate(() => window.film.world.gpu())}`)

const raw = out.replace(/\.mp4$/, '.h264'), file = createWriteStream(raw), began = Date.now()
await page.exposeFunction('take', b64 => { file.write(Buffer.from(b64, 'base64')) })
await page.evaluate(async ([width, height, fps, rate]) => {
  const config = {codec: width > 2560 ? 'avc1.640034' : 'avc1.640032', width, height, framerate: fps, bitrate: rate, avc: {format: 'annexb'}, latencyMode: 'quality', hardwareAcceleration: 'prefer-software'}  // some hardware encoders return empty frames
  if (!(await VideoEncoder.isConfigSupported(config)).supported) throw new Error('this browser cannot encode H.264 at this size')
  const box = window.box = {parts: [], size: 0, count: 0, failed: null}
  box.encoder = new VideoEncoder({output: c => { const b = new Uint8Array(c.byteLength); c.copyTo(b); box.parts.push(b); box.size += b.length; if (b.length > 40) box.count++ }, error: e => { box.failed = e }})
  box.encoder.configure(config)
  box.flush = async () => {
    const b = new Uint8Array(box.size); let n = 0; for (const p of box.parts) { b.set(p, n); n += p.length }
    box.parts = []; box.size = 0
    let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768))
    await window.take(btoa(s))
  }
}, [width, height, fps, Number(o.bitrate ?? Math.round(width * height * fps * 0.26))])
for (let n = 0; n < frames; n += 60) {
  await page.evaluate(async ([a, b, fps, from]) => {
    const c = document.getElementById('film'), {encoder} = window.box
    for (let i = a; i < b; i++) {
      window.film.render(from + i / fps)
      const f = new VideoFrame(c, {timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps)})
      encoder.encode(f, {keyFrame: i % (fps * 2) === 0}); f.close()
      while (encoder.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 2))
      if (window.box.failed) throw window.box.failed
    }
    if (window.box.size > 4e6) await window.box.flush()
  }, [n, Math.min(frames, n + 60), fps, from])
  if (n % 600 === 0) console.log(`${(n / fps + from).toFixed(0).padStart(4)} s   ${(n / ((Date.now() - began) / 1000)).toFixed(0)} frames per second`)
}
const made = await page.evaluate(async () => { await window.box.encoder.flush(); await window.box.flush(); return window.box.count })
if (made !== frames) throw new Error(`${frames} frames were drawn but ${made} encoded`)
await browser.close(); await server?.close()
await new Promise(r => file.end(r))

const srt = out.replace(/\.mp4$/, '.srt'); writeFileSync(srt, info.srt)
const audio = n => { for (const d of ['dist', 'public']) { const f = resolve(root, d, 'audio', n + '.mp3'); if (existsSync(f)) return f } throw new Error('no ' + n) }
const voice = `[1:a]atrim=${from}:${to},asetpts=PTS-STARTPTS,pan=stereo|c0=c0|c1=c0[v]`, music = `[2:a]atrim=${from}:${to},asetpts=PTS-STARTPTS,volume=${o.music}[m]`
const args = ['-y', '-loglevel', 'error', '-r', String(fps), '-i', raw, '-i', audio('narration'), '-i', audio('music'), ...(o.captions ? ['-itsoffset', String(-from), '-i', srt] : []),
  '-filter_complex', `${voice};${music};[v][m]amix=inputs=2:normalize=0,alimiter=limit=0.95:level=disabled[a]`, '-map', '0:v', '-map', '[a]', ...(o.captions ? ['-map', '3:s', '-c:s', 'mov_text', '-metadata:s:s:0', 'language=eng'] : []),
  '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-metadata', 'title=MORPH: The Geometry of Time', '-metadata', 'artist=Vlastimir', '-movflags', '+faststart', out]
const r = spawnSync(ffmpeg, args, {stdio: 'inherit'})
if (r.status !== 0) throw new Error(`${r.error ? `cannot run "${ffmpeg}" (set FFMPEG to its path)` : 'ffmpeg failed'}; the picture is in ${raw}`)
rmSync(raw)
console.log('wrote', out)
