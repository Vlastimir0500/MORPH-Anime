"""Speak scripts/script.json with Kokoro-82M (Apache-2.0) and derive the film's cue sheet from the recording.

    python scripts/narrate.py MODEL_DIR WORK_DIR

MODEL_DIR holds kokoro-v1.0.onnx and voices-v1.0.bin.  Writes WORK_DIR/narration.wav and src/film/cues.json.
Every visual in the film is placed relative to these cues, so a new recording re-times the whole animation.
"""
import hashlib, json, sys
from pathlib import Path
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parent.parent
VOICE, SPEED, RATE = "af_heart", 1.08, 24000
model, work = Path(sys.argv[1]), Path(sys.argv[2])
work.mkdir(exist_ok=True)
tts = Kokoro(str(model / "kokoro-v1.0.onnx"), str(model / "voices-v1.0.bin"))


def speak(text):
    cached = work / (hashlib.sha256(f"{VOICE} {SPEED} {text}".encode()).hexdigest()[:20] + ".npy")
    if cached.exists():
        audio = np.load(cached)
    else:
        audio, rate = tts.create(text, voice=VOICE, speed=SPEED, lang="en-us")
        assert rate == RATE
        np.save(cached, audio)
    loud = np.flatnonzero(np.abs(audio) > 0.006)          # trim silence, keep a breath on each side
    a, b = max(0, loud[0] - 900), min(len(audio), loud[-1] + 2600)
    audio = audio[a:b].copy()
    audio[:240] *= np.linspace(0, 1, 240); audio[-1200:] *= np.linspace(1, 0, 1200)
    return audio


t, scenes, lines, parts = 0.0, [], [], []
for s in json.loads((ROOT / "scripts/script.json").read_text("utf-8"))["scenes"]:
    begin = t
    t += s["lead"]
    for n in s["lines"]:
        a = speak(n.get("say", n["text"]))
        d = len(a) / RATE
        parts.append((t, a))
        # where each sentence of the line ends, from the pauses in the recording
        env = np.sqrt(np.convolve(a ** 2, np.ones(480) / 480, "same"))
        quiet, breaks, run = env < 0.012, [], 0
        for i in range(0, len(a), 240):
            if quiet[i]: run += 1
            else:
                if run >= 11 and i / RATE > 0.25: breaks.append(round(i / RATE, 3))
                run = 0
        lines.append({"id": f'{s["id"]}.{n["id"]}', "start": round(t, 3), "end": round(t + d, 3), "text": n["text"], "phrases": breaks})
        t += d + n["gap"]
    t += s["tail"]
    scenes.append({"id": s["id"], "title": s["title"], "start": round(begin, 3), "end": round(t, 3)})
total = np.zeros(int(t * RATE) + 1, np.float32)
for at, a in parts:
    i = int(at * RATE); total[i:i + len(a)] += a
sf.write(work / "narration.wav", total / max(1.0, np.abs(total).max() / 0.95), RATE)
(ROOT / "src/film/cues.json").write_text(json.dumps({"duration": round(t, 3), "scenes": scenes, "lines": lines}, indent=1, ensure_ascii=False) + "\n", "utf-8", newline="\n")
print(f"{t:.1f} s, {sum(len(l['text'].split()) for l in lines)} words")
for s in scenes: print(s["id"], s["start"], s["end"], s["title"])
