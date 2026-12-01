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
k = Kokoro("/opt/tts/kokoro-v1.0.onnx", "/opt/tts/voices-v1.0.bin")

clips = []
for line in spec["say"]:
    s, sr = k.create(line, voice=voice, speed=spec.get("speed", 1.0), lang="en-gb" if voice.startswith("b") else "en-us")
    clips.append(np.interp(np.linspace(0, len(s) - 1, int(len(s) * SR / sr)), np.arange(len(s)), s))

# each scene lasts its line plus a beat of air, never less than its minimum
lead, tail = 0.12, 0.35
mins = spec.get("min", [1.6] * len(clips))
t, at = [], 0.0
for c, m in zip(clips, mins):
    t.append(round(at, 3)); at += max(m, lead + len(c) / SR + tail)
secs = round(at + 0.4, 2)
spec["t"], spec["seconds"] = t, secs
# live follower count for the launch counter (needs the Instagram token; falls back to the spec's number)
try:
    r = subprocess.run(["node", os.path.join(os.path.dirname(__file__), "ig.mjs"), "whoami"], capture_output=True, text=True, timeout=60)
    spec["followers"] = json.loads(r.stdout).get("followers_count", spec.get("followers", 0))
except Exception:
    spec.setdefault("followers", 0)
print("followers", spec["followers"], "/", spec.get("goal", 1000))
cut = t[1:]
spec["sfx"] = {"impact": [0.0], "beat_from": 0.55, "whoosh": [c - 0.05 for c in cut],
               "buzz": [t[0] + 1.2], "ding": [t[2] + 0.75, t[4] + 0.9], "rise": [t[4] - 1.2]}
print("scenes at", t, "total", secs, "s")

tmp = tempfile.mkdtemp()
rs = os.path.join(tmp, "spec.json"); json.dump(spec, open(rs, "w"))
# story.js resolves image paths next to the spec: point them back at the original folder
base = os.path.dirname(os.path.abspath(spec_file))
for key in ("test", "score"): spec[key]["img"] = os.path.join(base, spec[key]["img"])
json.dump(spec, open(rs, "w"))
silent = os.path.join(tmp, "v.mp4")
subprocess.run(["node", os.path.join(os.path.dirname(__file__), "story.js"), url, rs, silent], check=True)

n = int(SR * secs)
vo = np.zeros(n)
for c, st in zip(clips, t):
    i = int((st + lead) * SR); j = min(n, i + len(c)); vo[i:j] += c[: j - i]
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
    mus = (track / max(1e-9, np.abs(track).max()) * 0.8 + fx * 0.45) * (1 - 0.65 * env) * 0.6
else:
    mus = music(secs, spec["sfx"]) * (1 - 0.7 * env) * 0.55
mix = mus + vo * 0.95
mix = mix / max(1e-9, np.max(np.abs(mix))) * 0.92
f = int(SR * 0.35); mix[-f:] *= np.linspace(1, 0, f)
wav = os.path.join(tmp, "a.wav")
with wave.open(wav, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.stack([mix, mix], 1) * 32767).astype(np.int16).tobytes())
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", silent, "-i", wav, "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
                "-shortest", "-movflags", "+faststart", out], check=True)
print("wrote", out)
