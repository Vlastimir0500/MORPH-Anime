// Collect the licence texts of everything that ships with the film: node scripts/licenses.mjs
import {readFileSync, readdirSync, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const root = fileURLToPath(new URL('..', import.meta.url))
const out = ['three', 'mathjax-full', '@fontsource/shippori-mincho', '@fontsource/chakra-petch', '@fontsource/jetbrains-mono'].map(name => {
  const dir = `${root}/node_modules/${name}`, {version, license} = JSON.parse(readFileSync(`${dir}/package.json`, 'utf8')), file = readdirSync(dir).find(f => /^licen[cs]e/i.test(f))
  if (!file) throw new Error('no licence file in ' + name)
  return `${'='.repeat(78)}\n${name} ${version} (${license})\n${'='.repeat(78)}\n\n${readFileSync(`${dir}/${file}`, 'utf8').replace(/\r/g, '').trim()}\n`
})
const voice = `${'='.repeat(78)}\nNarration\n${'='.repeat(78)}\n\nThe narration is a synthetic voice, generated with Kokoro-82M (https://huggingface.co/hexgrad/Kokoro-82M),\nvoice "af_heart", Apache License 2.0, run with kokoro-onnx (MIT License).  The model itself is not distributed here.\nThe music and sound effects are original and are covered by the licence of this repository.\n`
writeFileSync(`${root}/public/third-party-licenses.txt`, 'Third-party material in MORPH: The Geometry of Time\n\nThe mathematical glyph outlines in the bundle were made with MathJax.\n\n' + voice + '\n' + out.join('\n'))
