// Write docs/NARRATION.md from the measured cue sheet: node scripts/narration-doc.mjs
import {readFileSync, writeFileSync} from 'node:fs'
const root = new URL('..', import.meta.url), {duration, scenes, lines} = JSON.parse(readFileSync(new URL('src/film/cues.json', root), 'utf8'))
const at = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`
const words = lines.reduce((n, l) => n + l.text.split(/\s+/).length, 0)
writeFileSync(new URL('docs/NARRATION.md', root), `# Narration\n\nGenerated from \`src/film/cues.json\`. ${words} words in ${at(duration)}. The times are measured from the recording, so each line is shown and heard at the time given here.\n` +
  scenes.map((s, i) => `\n## ${i + 1}. ${s.title}\n\n| Time | Cue | |\n|---|---|---|\n` + lines.filter(l => l.id.startsWith(s.id + '.')).map(l => `| ${at(l.start)} – ${at(l.end)} | \`${l.id}\` | ${l.text} |\n`).join('')).join(''))
