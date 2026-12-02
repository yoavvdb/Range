# Builds a narrated story Reel: storyteller voice first, then scenes timed to the voice, then music under it.
# /opt/tts/venv/bin/python marketing/instagram/tools/make_story.py <app-url> <spec.json> <out.mp4> [voice]
# spec: as story.js, plus "say": [one line per scene] and "min": [minimum seconds per scene]
import json, os, subprocess, sys, tempfile, wave
import numpy as np
from kokoro_onnx import Kokoro
sys.path.insert(0, os.path.dirname(__file__))
from sound import music, SR

url, spec_file, out = sys.argv[1:4]
voice = sys.argv[4] if len(sys.argv) > 4 else "bm_george"
spec = json.load(open(spec_file))
TIPS = "scenes" in spec  # the tips format keeps its lines and minimums inside each scene
if TIPS: spec["say"], spec["min"] = [sc["say"] for sc in spec["scenes"]], [sc.get("min", 1.6) for sc in spec["scenes"]]
k = Kokoro("/opt/tts/kokoro-v1.0.onnx", "/opt/tts/voices-v1.0.bin")

def tts(text):
    if not text.strip(): return np.zeros(1)
    s, sr = k.create(text, voice=voice, speed=spec.get("speed", 1.0), lang="en-gb" if voice.startswith("b") else "en-us")
    a = np.interp(np.linspace(0, len(s) - 1, int(len(s) * SR / sr)), np.arange(len(s)), s)
    nz = np.nonzero(np.abs(a) > 0.01)[0]  # trim the model's own silence at both ends
    return a[max(0, nz[0] - 400): nz[-1] + 1200] if len(nz) else a
# a scene's line can be several parts, joined with a short gap; part start times are kept for on-word timing
GAP = 0.2
clips, parts = [], []
for line in spec["say"]:
    ps = [tts(x) for x in (line if isinstance(line, list) else [line])]
    starts, buf = [], np.zeros(0)
    for i, a in enumerate(ps):
        if i: buf = np.concatenate([buf, np.zeros(int(SR * GAP))])
        starts.append(len(buf) / SR); buf = np.concatenate([buf, a])
    clips.append(buf); parts.append(starts)

# each scene lasts its line plus a beat of air, never less than its minimum
leads = [0.0] + [0.12] * (len(clips) - 1)  # the first line starts on the opening hit
if TIPS: leads = [sc.get("say_at", ld) for sc, ld in zip(spec["scenes"], leads)]
tail = 0.2
mins = spec.get("min", [1.6] * len(clips))
t, at = [], 0.0
if spec.get("fixed"):  # fixed timeline: each scene keeps its own length, the voice may run over the next cut
    for sc in spec["scenes"]: t.append(round(at, 3)); at += sc["dur"]
    secs = round(at, 2)
else:
    for c, m, ld in zip(clips, mins, leads):
        t.append(round(at, 3)); at += max(m, ld + len(c) / SR + tail)
    secs = round(at + spec.get("end_hold", 1.2), 2)
# on-word cues: the weak-spot pill lands on the score part's last word, the count starts after the last line
if not TIPS:
    sp = spec["score"].get("part", 1)
    spec["score"]["at"] = round(leads[2] + parts[2][min(sp, len(parts[2]) - 1)] + spec["score"].get("word", 0.55), 2)
    spec["win"]["countAt"] = round(leads[4] + len(clips[4]) / SR + 0.05, 2)
spec["t"], spec["seconds"] = t, secs
# live follower count for the launch counter (needs the Instagram token; falls back to the spec's number)
try:
    r = subprocess.run(["node", os.path.join(os.path.dirname(__file__), "ig.mjs"), "whoami"], capture_output=True, text=True, timeout=60)
    spec["followers"] = json.loads(r.stdout).get("followers_count", spec.get("followers", 0))
except Exception:
    spec.setdefault("followers", 0)
print("followers", spec["followers"], "/", spec.get("goal", 1000))
cut = t[1:]
if TIPS:  # a whoosh on every numbered cut so the structure can be heard, a ding on the payoff
    spec["sfx"] = {"impact": [0.0], "whoosh": [c - 0.05 for c in cut], "ding": [t[-1] + 0.6]}
    if "sfx_scene" in spec:  # sound effects placed per scene: {"name": [[scene, offset], ...]}, replacing the defaults
        spec["sfx"] = {k: [(secs + o) if i == -1 else (t[i] + o) for i, o in v] for k, v in spec["sfx_scene"].items()}
else:
    spec["sfx"] = {"impact": [0.0], "beat_from": 0.55, "whoosh": [c - 0.05 for c in cut],
                   "buzz": [0.35], "ding": [t[2] + spec["score"]["at"], t[4] + spec["win"]["countAt"] + 0.7], "rise": [t[4] - 1.2]}
print("scenes at", t, "total", secs, "s")

tmp = tempfile.mkdtemp()
rs = os.path.join(tmp, "spec.json"); json.dump(spec, open(rs, "w"))
# story.js resolves image paths next to the spec: point them back at the original folder
base = os.path.dirname(os.path.abspath(spec_file))
for key in ("test", "score"):
    if key in spec: spec[key]["img"] = os.path.join(base, spec[key]["img"])
if spec.get("poses"): spec["poses"] = os.path.join(base, spec["poses"])
json.dump(spec, open(rs, "w"))
silent = os.path.join(tmp, "v.mp4")
subprocess.run(["node", os.path.join(os.path.dirname(__file__), "tips.js" if TIPS else "story.js"), url, rs, silent], check=True)

n = int(SR * secs)
vo = np.zeros(n)
for c, st, ld in zip(clips, t, leads):
    i = int((st + ld) * SR); j = min(n, i + len(c)); vo[i:j] += c[: j - i]
    if j - i < len(c) and spec.get("fixed"): print("note: a line runs past the end and is cut")
vo = vo / max(1e-9, np.max(np.abs(vo)))
# duck the music under the voice (smoothed envelope)
env = np.convolve(np.abs(vo), np.ones(int(SR * 0.15)) / (SR * 0.15), "same")
env = np.clip(env / max(1e-9, env.max()) * 3, 0, 1)
if spec.get("music"):
    # a CC0 track from assets/music, decoded by ffmpeg, plus the sound effects on top (no synth beat)
    mp3 = os.path.join(os.path.dirname(__file__), "..", "assets", "music", spec["music"] + ".mp3")
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", str(spec.get("music_from", 0)), "-i", mp3, "-t", str(secs),
                          "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    track = np.zeros(n); tr = np.frombuffer(raw, np.int16) / 32768.0; track[: len(tr)] = tr[:n]
    fx = music(secs, {**spec["sfx"], "beat_from": secs + 1})
    mus = (track / max(1e-9, np.abs(track).max()) * 0.8 + fx * 0.45) * (1 - (0.8 if TIPS else 0.65) * env) * 0.6
else:
    mus = music(secs, spec["sfx"]) * (1 - 0.7 * env) * 0.55
mix = mus + vo * 0.95
mix = mix / max(1e-9, np.max(np.abs(mix))) * 0.92
f = int(SR * 0.35); mix[-f:] *= np.linspace(1, 0, f)
wav = os.path.join(tmp, "a.wav")
with wave.open(wav, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.stack([mix, mix], 1) * 32767).astype(np.int16).tobytes())
# loudness for Reels: -14 LUFS integrated, -1 dBTP
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", silent, "-i", wav, "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "192k",
                "-shortest", "-movflags", "+faststart", out], check=True)
print("wrote", out)
