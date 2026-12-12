// Turn scripts/equations.json into glyph outlines for the film: node scripts/tex.mjs
import {readFileSync, writeFileSync} from 'node:fs'
import {mathjax} from 'mathjax-full/js/mathjax.js'
import {TeX} from 'mathjax-full/js/input/tex.js'
import {SVG} from 'mathjax-full/js/output/svg.js'
import {liteAdaptor} from 'mathjax-full/js/adaptors/liteAdaptor.js'
import {RegisterHTMLHandler} from 'mathjax-full/js/handlers/html.js'
import {AllPackages} from 'mathjax-full/js/input/tex/AllPackages.js'

const at = p => new URL('../' + p, import.meta.url)
const adaptor = liteAdaptor()
RegisterHTMLHandler(adaptor)
const doc = mathjax.document('', {InputJax: new TeX({packages: AllPackages}), OutputJax: new SVG({fontCache: 'none'})})

const paths = [], index = new Map()
const round = v => +v.toFixed(2)
/** Walk the SVG tree, carrying position and scale: MathJax uses only translate and scale. */
function walk(node, m, out) {
  if (node.kind === '#text' || !node.attributes) return
  const a = node.attributes
  for (const [, f, args] of (a.transform ?? '').matchAll(/(translate|scale)\(([^)]*)\)/g)) {
    const [p, q] = args.split(/[ ,]+/).map(Number)
    m = f === 'translate' ? {...m, x: m.x + p * m.sx, y: m.y + (q ?? 0) * m.sy} : {...m, sx: m.sx * p, sy: m.sy * (q ?? p)}
  }
  if (node.kind === 'svg' && a.x !== undefined) m = {...m, x: m.x + Number(a.x) * m.sx, y: m.y + Number(a.y ?? 0) * m.sy}
  if (node.kind === 'path' && a.d) {
    if (!index.has(a.d)) { index.set(a.d, paths.length); paths.push(a.d) }
    out.push({c: a['data-c'] ?? '', p: index.get(a.d), x: round(m.x), y: round(m.y), s: round(m.sx)})
  }
  if (node.kind === 'rect') out.push({c: 'rule', r: [round(+a.width * m.sx), round(+a.height * Math.abs(m.sy))], x: round(m.x + (+a.x || 0) * m.sx), y: round(m.y + (+a.y || 0) * m.sy), s: 1})
  for (const c of node.children ?? []) walk(c, m, out)
}
const eqs = {}
for (const [name, tex] of Object.entries(JSON.parse(readFileSync(at('scripts/equations.json'), 'utf8')))) {
  const svg = adaptor.firstChild(doc.convert(tex, {display: true}))
  if (adaptor.outerHTML(svg).includes('data-mjx-error')) throw new Error('cannot typeset ' + name + ': ' + tex)
  const [, , w] = adaptor.getAttribute(svg, 'viewBox').split(' ').map(Number), glyphs = []
  for (const c of svg.children) walk(c, {x: 0, y: 0, sx: 1, sy: 1}, glyphs)
  eqs[name] = {w: round(w), g: glyphs}
}
writeFileSync(at('src/film/equations.json'), JSON.stringify({paths, eqs}) + '\n')
console.log(Object.keys(eqs).length, 'equations,', paths.length, 'glyphs')
