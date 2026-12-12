import {expect, test, type Page} from '@playwright/test'

interface Api {film: {render(t: number): void}; filmInfo: {duration: number; scenes: {id: string; start: number; end: number}[]; srt: string}; player: {t: number; playing: boolean; seek(t: number): void}}
const watch = (page: Page) => { const bad: string[] = []; page.on('pageerror', e => bad.push(e.message)); page.on('console', m => { if (m.type() === 'error') bad.push(m.text()) }); return bad }
const ready = (page: Page, what: 'filmInfo' | 'player') => page.waitForFunction(w => w in window, what, {timeout: 90_000})

test('draws every scene, and the same time always gives the same picture', async ({page}) => {
  const bad = watch(page)
  await page.goto('?lab&w=320'); await ready(page, 'filmInfo')
  const r = await page.evaluate(() => {
    const {film, filmInfo} = window as unknown as Api, c = document.getElementById('film') as HTMLCanvasElement, s = document.createElement('canvas'); s.width = 64; s.height = 36
    const g = s.getContext('2d', {willReadFrequently: true})!
    const look = (t: number) => { film.render(t); g.drawImage(c, 0, 0, 64, 36); return [...g.getImageData(0, 0, 64, 36).data] }
    const times = filmInfo.scenes.map(q => q.start + (q.end - q.start) * 0.62), first = times.map(look), again = [...times].reverse().map(look).reverse()
    return {spread: first.map(p => { const l = p.filter((_, i) => i % 4 < 3); return Math.max(...l) - Math.min(...l) }), same: first.map((p, i) => Math.max(...p.map((v, j) => Math.abs(v - again[i][j]))))}
  })
  for (const s of r.spread) expect(s).toBeGreaterThan(40)
  for (const d of r.same) expect(d).toBeLessThanOrEqual(2)
  expect(bad).toEqual([])
})

test('plays, pauses, seeks, changes scene and shows captions', async ({page}) => {
  const bad = watch(page)
  await page.goto(''); await ready(page, 'player')
  await expect(page.getByRole('heading', {name: 'The Geometry of Time'})).toBeVisible()
  await page.locator('#begin').click()
  await page.waitForFunction(() => { const {player} = window as unknown as Api; return player.playing && player.t > 0.5 && player.t < 60 }, null, {timeout: 60_000})
  await page.mouse.move(400, 400); await page.evaluate(() => (document.getElementById('play') as HTMLElement).click())
  await expect(page.locator('#play')).toHaveAttribute('aria-label', 'Play')
  const t = await page.evaluate(() => (window as unknown as Api).player.t); await page.waitForTimeout(500)
  expect(await page.evaluate(() => (window as unknown as Api).player.t)).toBe(t)
  await page.evaluate(() => { document.getElementById('scenes')!.click(); (document.querySelectorAll('#scene-list button')[4] as HTMLElement).click() })
  await expect(page.locator('#scene')).toHaveText('5. The mathematics of time')
  await page.evaluate(() => { const {player, filmInfo} = window as unknown as Api; player.seek(filmInfo.scenes[4].start + 1.5) })
  await expect(page.locator('#caption')).toHaveText('Real time is continuous.')
  await page.keyboard.press('c'); await expect(page.locator('#caption')).toHaveText('')
  for (const n of ['narration', 'music']) { const a = await page.request.get(new URL(`audio/${n}.mp3`, page.url()).href); expect(a.status()).toBe(200); expect((await a.body()).length).toBeGreaterThan(3e6) }
  expect(bad).toEqual([])
})

test('the recording view shows nothing but the film', async ({page}) => {
  await page.goto('?record'); await ready(page, 'player')
  await page.locator('#begin').click()
  await expect(page.locator('body')).toHaveClass('record', {timeout: 30_000})
  await page.mouse.move(500, 500); await page.waitForTimeout(400)
  for (const id of ['#bar', '#open']) await expect(page.locator(id)).toBeHidden()
  await page.keyboard.press('Escape'); await expect(page.locator('body')).not.toHaveClass(/record/)
})
