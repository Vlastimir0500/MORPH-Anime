"""The film's music and sound: an original score, synthesised from nothing but this file and the cue sheet.

    python scripts/score.py WORK_DIR

Reads src/film/cues.json and WORK_DIR/narration.wav.  Writes WORK_DIR/music.wav, public/audio/music.mp3 and
public/audio/narration.mp3.  No recording, sample or existing melody is used.
"""
import json, subprocess, sys
from pathlib import Path
import imageio_ffmpeg, numpy as np, soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

ROOT, SR = Path(__file__).resolve().parent.parent, 48000
work = Path(sys.argv[1])
film = json.loads((ROOT / "src/film/cues.json").read_text("utf-8"))
LINE, SCENE = {l["id"]: l for l in film["lines"]}, {s["id"]: s for s in film["scenes"]}
N = int(film["duration"] * SR) + SR
rng = np.random.default_rng(5064)
dry, wet = np.zeros((N, 2)), np.zeros((N, 2))


def cue(i, k=0):
    if i in SCENE: return SCENE[i]["start"]
    l = LINE[i]
    return l["start"] + (l["phrases"][min(k, len(l["phrases"])) - 1] if k and l["phrases"] else 0)


hz = lambda m: 440 * 2 ** ((m - 69) / 12)


def put(at, mono, gain=1.0, pan=0.0, send=0.35):
    i = int(at * SR)
    if i < 0: mono, i = mono[-i:], 0
    mono = mono[: max(0, N - i)]
    if not len(mono): return
    st = np.stack([mono * np.sqrt((1 - pan) / 2), mono * np.sqrt((1 + pan) / 2)], 1) * gain
    dry[i:i + len(mono)] += st * (1 - send); wet[i:i + len(mono)] += st * send


def pad(at, dur, notes, level, bright, attack=2.2, release=3.2):
    """Slow chord: each note is three slightly detuned voices of a soft-edged spectrum that breathes."""
    n = int((dur + release) * SR); t = np.arange(n) / SR
    env = np.minimum(1, t / attack) ** 1.6 * np.clip((dur + release - t) / release, 0, 1) ** 1.8
    for j, m in enumerate(notes):
        for v, cents in enumerate((-6, 0, 7)):
            f = hz(m) * 2 ** (cents / 1200); out = np.zeros(n); drift = 1 + 0.0011 * np.sin(2 * np.pi * (0.11 + 0.03 * v) * t + rng.uniform(0, 6.3))
            ph = 2 * np.pi * np.cumsum(f * drift) / SR + rng.uniform(0, 6.3)
            for h in range(1, 13):
                if f * h > 7000: break
                a = h ** -1.15 / (1 + (f * h / bright) ** 2.4)
                if a > 0.002: out += a * np.sin(h * ph + rng.uniform(0, 6.3)) * (1 + 0.25 * np.sin(2 * np.pi * (0.07 + 0.02 * h) * t + h))
            put(at, out * env, level * (1.15 if j == 0 else 0.8) / 9, (v - 1) * 0.75, 0.5)


def sub(at, dur, m, level):
    n = int((dur + 2) * SR); t = np.arange(n) / SR
    put(at, np.sin(2 * np.pi * hz(m) * t) * np.minimum(1, t / 1.5) * np.clip((dur + 2 - t) / 2, 0, 1) ** 1.5, level, 0, 0.05)


def bell(at, m, level, pan=0.0, decay=1.9):
    """Felt-like struck note: a few partials, the high ones gone first, with a trace of hammer."""
    n = int(decay * 2.6 * SR); t = np.arange(n) / SR; f = hz(m); o = np.zeros(n)
    for h, a in ((1, 1), (2.001, 0.42), (3.004, 0.16), (4.01, 0.10), (6.03, 0.04)): o += a * np.sin(2 * np.pi * f * h * t) * np.exp(-t * (1 + 0.55 * h) / decay * 1.25)
    o[: int(0.004 * SR)] *= np.linspace(0, 1, int(0.004 * SR)); put(at, o, level, pan, 0.5)


def noise(n, lo, hi):
    return sosfilt(butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), rng.standard_normal(n))


def riser(end, dur, level, m=50):
    n = int(dur * SR); u = np.linspace(0, 1, n); t = np.arange(n) / SR
    put(end - dur, noise(n, 500, 6500) * u ** 3.2, level * 0.5, 0, 0.6)
    put(end - dur, np.sin(2 * np.pi * np.cumsum(hz(m) * 2 ** (u ** 2)) / SR) * u ** 2.4, level * 0.35, 0, 0.6); del t


def boom(at, level, f0=86, f1=33, decay=1.5):
    n = int(4 * SR); t = np.arange(n) / SR
    put(at, np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t * 9)) / SR) * np.exp(-t / decay * 1.6) * np.minimum(1, t / 0.004), level, 0, 0.25)
    put(at, noise(int(0.5 * SR), 90, 900) * np.exp(-np.arange(int(0.5 * SR)) / SR * 14), level * 0.35, 0, 0.6)


def tick(at, level, f=2100, pan=0.0):
    n = int(0.09 * SR); t = np.arange(n) / SR
    put(at, (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2.7 * t)) * np.exp(-t * 75), level, pan, 0.4)


def swell(at, dur, notes, level):
    n = int(dur * SR); t = np.arange(n) / SR; u = t / dur
    for j, m in enumerate(notes): put(at, sum(np.sin(2 * np.pi * hz(m) * k * t + j) / k ** 1.6 for k in (1, 2, 3)) * np.sin(np.pi * u) ** 2, level / len(notes), (j % 2) * 1.2 - 0.6, 0.7)


# ---- harmony: one key, chords that change with the story
CH = {"D": (38, 50, 57, 64, 66), "Dsus": (38, 50, 55, 57, 64), "Bm": (35, 47, 54, 61, 62), "G": (31, 50, 55, 59, 66), "Em": (40, 52, 55, 62, 66), "A": (33, 49, 52, 57, 64),
      "Fsm": (42, 49, 57, 61, 64), "Gmaj": (43, 50, 54, 59, 66), "Asus": (45, 52, 57, 59, 64), "Bb": (34, 50, 53, 57, 62)}
PLAN = {  # scene: chords, pad level, brightness, sub level, arpeggio level, beat
    "s1": ("Dsus Bm Gmaj Dsus", .50, 700, .22, 0, .75), "s2": ("Bm Gmaj Em Fsm Bm", .62, 1000, .24, .05, .60), "s3": ("Gmaj A", .7, 1300, .26, .07, .5),
    "s4": ("Bm G D Asus Em", .55, 1050, .24, .085, .5), "s5": ("Gmaj D Fsm Bm Em G Bb Bb", .58, 1150, .22, .075, .5), "s6": ("D A Em G D A", .62, 1500, .26, .105, .4),
    "s7": ("Fsm Gmaj Em", .56, 1050, .22, .06, .6), "s8": ("Bm Gmaj D Asus Em", .62, 1200, .25, .05, .6), "s9": ("Gmaj A", .7, 1300, .26, .04, .75)}
SPECIAL = {"s3": cue("s3.morph"), "s8": cue("s8.silicon"), "s9": cue("s9.one") - .4}


def section(a, b, names, lv, br, sb, arp, beat):
    step = (b - a) / len(names)
    for i, name in enumerate(names):
        at, ch = a + i * step, CH[name]
        pad(at, step, ch, lv, br); sub(at, step, ch[0] if ch[0] > 34 else ch[0] + 12, sb)
        if arp:
            q, notes, order = at, [m + 12 for m in ch[1:]] + [ch[1] + 24], (0, 2, 1, 3, 4, 2, 3, 1)
            k = 0
            while q < at + step - 0.05:
                if rng.random() < 0.86: bell(q + rng.normal(0, .006), notes[order[k % 8]], arp * rng.uniform(.65, 1) * min(1, .4 + (q - a) / 4), np.sin(k * 1.7) * .6, 1.4)
                q += beat; k += 1


for sid, (names, lv, br, sb, arp, beat) in PLAN.items():
    a, b = SCENE[sid]["start"], SCENE[sid]["end"]
    if sid in SPECIAL: b = SPECIAL[sid]
    if sid == "s1": a = 0.4
    section(a, b, names.split(), lv, br, sb, arp, beat)
# the three arrivals: title, silicon, name
t0 = SPECIAL["s3"]; section(t0, SCENE["s3"]["end"], ["D"], .95, 2300, .34, .09, .5); swell(t0, 7, (74, 78, 81), .10); boom(t0, .62); riser(t0, 2.6, .10)
t1 = SPECIAL["s8"]; section(t1, SCENE["s8"]["end"], ["D", "A", "Gmaj"], .9, 2100, .32, .08, .5); boom(t1, .5); riser(t1, 2.2, .09); swell(t1, 8, (74, 78, 81, 85), .09)
t2 = SPECIAL["s9"]; section(t2, SCENE["s9"]["end"] - 1.2, ["D"], 1.0, 2300, .34, .07, .75); boom(t2, .55); riser(t2, 2.2, .08); swell(t2, 9, (74, 78, 81, 86), .10)

# ---- sound of the picture
B = cue("s1.instant", 2)
n = int(2.6 * SR); u = np.linspace(0, 1, n); put(B - 2.6, np.sin(2 * np.pi * np.cumsum(220 + 440 * u ** 2) / SR) * u ** 2, .035, 0, .7)
boom(B, .36, 70, 36); swell(B, 5, (69, 76, 81), .09)
for i, (c, m) in enumerate((("rise", 74), ("hold", 81), ("fall", 69))): bell(cue("s1.held", i), m, .22, 0, 2.6)
for i in range(6): bell(cue("s1.gaps") + .6 + i * .17, (74, 76, 78, 81, 83, 86)[i], .10, i / 3 - .8)
for k, m in ((1, 62), (2, 66), (3, 69)): bell(cue("s2.rhythm", k) - .2, m, .14, .4 * k - .8)
for i in range(3): boom(cue("s2.fixed") + 1.4 + i * .12, .16, 130, 60, .5)
bell(cue("s2.middle", 3), 78, .2, 0, 2.6)
for i in range(4): tick(cue("s3.drive", i), .16, (1500, 900)[i % 2]); bell(cue("s3.drive", i), (74, 69, 71, 66)[i], .13)
w = cue("s3.words", 1)
for i in range(52): tick(w + .1 + i * .03, .022 + .02 * rng.random(), 2400 + 900 * rng.random(), rng.uniform(-.8, .8))
for i in range(64): tick(t0 - 1.7 + (i / 64) ** .8 * 1.4, .02 + .02 * rng.random(), 3000 + 2200 * rng.random(), rng.uniform(-.9, .9))
riser(cue("s4.layers") + 1.0, 1.6, .06, 45); tick(cue("s4.fetch", 2), .2, 1500); tick(cue("s4.fetch", 3), .2, 1900)
a, b = cue("s4.cost") + .5, cue("s4.cost", 2) + .9
for i in range(18): tick(a + (b - a) * i / 18, .07, 1250 + 12 * i, -.3)
for i, d in enumerate((1.6, 2.0, 3.0, 4.2)): tick(cue("s4.edge", 1) + d, .10, 1700 + 120 * i)
for i in range(34): tick(cue("s5.ticks", 1) + .1 + i * .035, .07, 1900, i / 17 - 1)
tick(cue("s5.window", 3), .25, 1100); bell(cue("s5.window", 5), 78, .14)
c = [cue("s5.cut", 1), cue("s5.cut", 2), cue("s5.cut", 3)]; e = cue("s5.cut", 4); g = (e - c[2] - .5) / 4
for i, q in enumerate(c + [c[2] + g * j for j in (1, 2, 3)]): boom(q + .75, .26 if i < 2 else .15, 110, 46, .7); put(q - .1, noise(int(.9 * SR), 700, 5000) * np.linspace(0, 1, int(.9 * SR)) ** 2, .045, (-1) ** i * .5, .6)
swell(e, 4, (74, 78, 81), .10); bell(cue("s5.optimum") + .3, 86, .24, 0, 3.2); bell(cue("s5.optimum") + .45, 81, .16, .3, 3)
boom(cue("s5.empty", 4) + .2, .28, 62, 30, 1.8)
for i, s in enumerate(("ws", "dmx", "wire", "man")): tick(cue("s6." + s) - .3, .16, 1400); bell(cue("s6." + s) - .3, (74, 69, 76, 71)[i], .18)
boom(cue("s6.frozen", 1) + .9, .28, 74, 37)
for i in range(6): boom(cue("s6.same") + i * .55, .10, 120, 62, .4)
for i, k in enumerate((1, 2, 3)): tick(cue("s7.listen", k) + (.5, .55, .8)[i], .2, 1500); bell(cue("s7.listen", k) + (.5, .55, .8)[i], (73, 69, 73)[i], .14)
bell(cue("s7.overlay", 2), 78, .14); bell(cue("s7.overlay", 3), 81, .14)
for i in range(12): bell(cue("s8.induct", 1) + i * .11, 62 + (0, 2, 4, 7, 9, 12)[i % 6] + 12 * (i // 6), .075, i / 6 - 1, 1.2)
swell(cue("s8.induct", 4), 4, (69, 74, 78), .09)
for i in range(7): tick(cue("s8.controls") + 1.0 + i * .2, .11, 520, .5)
for i in range(24): tick(cue("s8.agree", 4) + .2 + 3 * (1 - (1 - i / 24) ** .5), .05, 1500 + 25 * i)
boom(cue("s9.return", 2) + .1, .34, 70, 36); bell(cue("s9.return", 2) + .1, 74, .24, 0, 3.4)
for k, m in ((1, 74), (2, 78), (3, 81)): bell(cue("s9.number", k), m, .16, 0, 2.6)

# ---- air, hall and balance
air = np.stack([noise(N, 250, 1500), noise(N, 250, 1500)], 1) * (.0045 * (1 + .6 * np.sin(2 * np.pi * .05 * np.arange(N) / SR)))[:, None]
m = int(3.6 * SR); tt = np.arange(m) / SR
ir = np.stack([rng.standard_normal(m), rng.standard_normal(m)], 1) * (np.exp(-tt * 2.0) * np.minimum(1, tt / .02))[:, None]
ir = sosfilt(butter(1, [160, 5200], "bandpass", fs=SR, output="sos"), ir, axis=0); ir /= np.sqrt((ir ** 2).sum(0))
mix = dry + np.stack([fftconvolve(wet[:, i], ir[:, i])[:N] for i in (0, 1)], 1) * .85 + air
mix = sosfilt(butter(2, 28, "highpass", fs=SR, output="sos"), mix, axis=0)
voice, r = sf.read(work / "narration.wav")
voice = resample_poly(voice, SR // r, 1); voice = np.pad(voice, (0, max(0, N - len(voice))))[:N]
env = fftconvolve(np.abs(voice), np.ones(int(.45 * SR)) / int(.45 * SR), "same"); duck = 1 - .52 * np.clip(env / .035, 0, 1)
box = int(.35 * SR); duck = fftconvolve(np.pad(duck, box, "edge"), np.ones(box) / box, "same")[box:-box]
mix *= duck[:, None]
mix /= np.quantile(np.abs(mix), .9995) / .72; mix = np.tanh(mix * 1.02) * .93
fade = np.ones(N); k = int(2.2 * SR); stop = int(film["duration"] * SR); fade[stop - k:stop] = np.linspace(1, 0, k) ** 1.3; fade[stop:] = 0; mix = (mix * fade[:, None])[:stop]
sf.write(work / "music.wav", mix.astype(np.float32), SR)
voice = voice[:stop] / np.abs(voice).max() * .89
sf.write(work / "voice48.wav", voice.astype(np.float32), SR)
out = ROOT / "public/audio"; out.mkdir(parents=True, exist_ok=True); ff = imageio_ffmpeg.get_ffmpeg_exe()
for src, dst, rate in (("music", "music", "160k"), ("voice48", "narration", "112k")): subprocess.run([ff, "-y", "-loglevel", "error", "-i", str(work / f"{src}.wav"), "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", rate, str(out / f"{dst}.mp3")], check=True)
db = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)
print(f"music {db(mix):.1f} dB rms, peak {np.abs(mix).max():.2f}; voice {db(voice[np.abs(voice) > .01]):.1f} dB rms while speaking")
