import {C, type P, wave} from '../ink'
import {at, clamp, hit, inOut, keys, mix, on, out, sceneOf, smooth} from '../timeline'
import {figure, label, mono, span, wordmark, type SceneDef} from '../kit'

/* The same wire, the same water, the same watcher; but now it is dawn, and the pulse can be read. */
export const s9: SceneDef = {
  id: 's9', post: 0,
  set(t, s) {
    const a = sceneOf('s9').start, P = at('s9.return', 2), O = at('s9.one')
    s.sky.horizon = keys(t, [[a, 0.7], [a + 2.8, 0.335], [O - 1.2, 0.335], [O + 1.4, 0.29]]); s.sky.sea = mix(0.1, 1, on(t, a, 2)); s.sky.alpha = 1; s.sky.stars = 0.4; s.sky.cloud = mix(0.85, 1, on(t, a, 3)); s.sky.sun = [0.5, s.sky.horizon + keys(t, [[a, 0.015], [O + 4, 0.035]], smooth)]
    s.sky.glow = 0.75 + 0.35 * hit(t, P, 1.2) + 0.35 * on(t, O - 0.5, 4); s.post.mirror = on(t, a, 2) * 1.1; s.post.warm = 0.3; s.post.bloom = 0.5; s.post.streak = 0.8 + hit(t, P, 1); s.post.exposure = mix(0.92, 1.02, on(t, O, 4)); s.post.dim = 0.12
  },
  draw({t, ink: k}) {
    const a = sceneOf('s9').start, R = at('s9.return', 1), Pu = at('s9.return', 2), n0 = at('s9.number'), n1 = at('s9.number', 1), n2 = at('s9.number', 2), n3 = at('s9.number', 3), O = at('s9.one'), o2 = at('s9.one', 1)
    const x0 = 700, per = 26, X = (c: number) => x0 + c * per, fin = on(t, O - 1.3, 1.5), y = mix(560, 640, fin), h = mix(200, 84, fin)
    // the quiet wire, the single pulse
    const wire = on(t, a + 0.4, 2.2), rise = on(t, Pu + 0.1, 0.3, out), go = on(t, Pu + 0.3, 1.6), gone = 1 - on(t, O - 0.5, 0.9)
    const base: P[] = [[mix(960, -20, wire), y], [mix(960, 1940, wire), y]]
    if (rise <= 0) k.line(base, {color: C.white, w: 2.4, a: 0.75, glow: 0.8, core: false})
    else { const p = wave([[0, rise], [20, 0]], -28, 48, X, y - h, y, 7), dx = 0; k.curtain(p.filter(q => q[0] >= X(0) - 4 && q[0] <= X(20) + 4), y, C.cyan, 0.28 * gone, y - h); k.line(p, {color: C.white, w: 4.4, a: mix(1, 0.0, fin)}); k.line(p, {color: C.cyan, w: 6, a: 0.45 * (1 - fin)}); void dx; void go }
    k.group({a: gone}, () => {
      // a number …
      const u = on(t, n1 - 0.1, 0.9); for (let i = 0; i <= 20; i++) { const v = clamp(u * 2 - i / 20); k.line([[X(i), y + 18], [X(i), y + 18 + (i % 5 ? 12 : 22) * v]], {color: C.white, w: 2, a: 0.9 * v, glow: 0.3, core: false}) }
      mono(k, '20', X(6.5), y - h / 2 + 30, {size: 92, align: 'center', color: C.white, a: u})
      // … inside a window …
      const w = on(t, n2 - 0.1, 0.9); if (w > 0) { for (const [c, d] of [[13, -1], [27, 1]]) { k.line([[X(c), y - h - 70], [X(c), y + 60]], {color: C.amber, w: 3.4, to: w}); void d } k.fill([[X(13), y - h - 70], [X(27), y - h - 70], [X(27), y + 60], [X(13), y + 60]], C.amber, 0.12 * w); span(k, X(13), X(27), y - h - 96, w, {color: C.amber, w: 2.4}); label(k, '13', X(13), y - h - 120, {align: 'center', size: 32, color: C.amber, a: w, weight: 600}); label(k, '27', X(27), y - h - 120, {align: 'center', size: 32, color: C.amber, a: w, weight: 600}) }
      // … inside a program
      ;['DRIVE 0, 1', 'WAIT 16', 'DRIVE 0, 0', 'WAIT 15'].forEach((s, i) => { const v = on(t, n3 - 0.1 + i * 0.16, 0.7, out); mono(k, s, [300, 300, 1480, 1480][i] , [410, 468, 410, 468][i] + (1 - v) * 24, {size: 36, color: C.white, a: v}) })
      void n0
    })
    figure(k, 1352, 762 + (1 - on(t, a, 2.6)) * 300, 100, on(t, a + 1.2, 2), t, '#ffd7a8')
    // the name
    if (t > O - 0.6) {
      wordmark(k, 960, 170, 190, on(t, O - 0.5, 2.4, x => x), {w: 12, color: '#f2f6fb'})
      k.text('One architecture. Many protocols.', 960, 470, {font: '"Shippori Mincho", serif', size: 54, weight: 600, align: 'center', color: C.white, reveal: on(t, O + 0.1, o2 - O + 1.8, x => x)})
      k.text('Vlastimir.', 960, 560, {font: '"Shippori Mincho", serif', size: 40, weight: 500, align: 'center', color: C.white, a: on(t, o2 + 2.0, 1.4, smooth)})
    }
    void R; void inOut
  },
}
