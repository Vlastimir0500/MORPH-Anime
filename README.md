# MORPH: The Geometry of Time

A five-minute animated film about time, digital protocols and a small programmable timing engine. By Vlastimir.

**Watch it: https://vlastimir0500.github.io/MORPH-Anime/**

![The closing shot](public/poster.jpg)

The film is not a video file. The browser draws every frame from one number, the film time, so it can be paused, scrubbed, replayed at any size up to 4K, or exported frame by frame without dropping any.

| | |
|---|---|
| [docs/STORYBOARD.md](docs/STORYBOARD.md) | what each scene shows, and why |
| [docs/NARRATION.md](docs/NARRATION.md) | the script with the recorded times (generated) |
| [docs/ACCURACY.md](docs/ACCURACY.md) | every claim, its source, and what is only illustration |
| [docs/RECORDING.md](docs/RECORDING.md) | recording view, and exporting a video file |

## Run it

```
npm ci
npm run dev            # http://localhost:5173/MORPH-Anime/
npm test               # the facts and the timeline
npm run build
npx playwright install chromium && npm run test:browser
```

## Controls

| Key | |
|---|---|
| Space | play, pause |
| ← → | 5 seconds back or forward; with Shift, one scene |
| 1 … 9 | scene |
| Home | restart |
| C, M | captions, mute |
| F | fullscreen |
| R | recording view; Esc leaves it |

## How it is made

- `scripts/script.json` is the narration. `scripts/narrate.py` speaks it and measures every phrase into `src/film/cues.json`.
- Scenes (`src/film/scenes/s1.ts` … `s9.ts`) are functions of time that refer to those phrases by name, so pictures, captions and equations cannot drift from the voice.
- `scripts/score.py` composes and renders the music from the same cues.
- `scripts/tex.mjs` turns `scripts/equations.json` into glyph outlines, which is how equations can write themselves and change into each other.
- `src/data` holds the engineering data: recorded runs, placed cells, layout layers, certificates and proof results of MORPH at commit 1290ce4.

Making the sound again needs Python with `kokoro-onnx`, `numpy`, `scipy`, `soundfile`, `imageio-ffmpeg` and the Kokoro-82M model files:

```
python scripts/narrate.py MODEL_DIR WORK_DIR
python scripts/score.py WORK_DIR
```

## Licence and credits

Code, pictures and music: Apache-2.0, see [LICENSE](LICENSE). The narration is a synthetic voice made with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0). The music is an original score made for this film and contains no samples or recordings of other works. Fonts and libraries are listed in [third-party-licenses.txt](public/third-party-licenses.txt).

The engineering documentation of MORPH is on [its own site](https://vlastimir0500.github.io/MORPH/).
