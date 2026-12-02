# Builds a Kevin episode from Blender stills: voice first, beats timed to the voice, edit.js draws the video, then music + SFX.
# /opt/tts/venv/bin/python marketing/instagram/tools/make_ep.py <ep.json> <frames-dir> <out.mp4>
# ep.json: { speed, voice, music, badge, score:{label,y,cx}, follow:{text,y,from_beat,to_beat},
#            beats:[{frames:[names], burst, loop, push, shake, say, say_at, min, score:"4", delta:"-1", pill:{text,y,...}, sfx:{name:[offset]}}] }
import json, os, subprocess, sys, tempfile, wave
import numpy as np
from kokoro_onnx import Kokoro
sys.path.insert(0, os.path.dirname(__file__))
from sound import music, SR

ep_file, frames_dir, out = sys.argv[1:4]
ep = json.load(open(ep_file)); voice = ep.get("voice", "bm_george")
k = Kokoro("/opt/tts/kokoro-v1.0.onnx", "/opt/tts/voices-v1.0.bin")
def tts(text):
    s, sr = k.create(text, voice=voice, speed=ep.get("speed", 1.0), lang="en-gb")
    a = np.interp(np.linspace(0, len(s) - 1, int(len(s) * SR / sr)), np.arange(len(s)), s)
    nz = np.nonzero(np.abs(a) > 0.01)[0]
    return a[max(0, nz[0] - 400): nz[-1] + 1200]

tmp = tempfile.mkdtemp()
# stills to jpeg once (smaller to hand to the browser)
def jpg(name):
    src = os.path.join(frames_dir, name + ".png"); dst = os.path.join(tmp, name + ".jpg")
    if not os.path.exists(dst): subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-q:v", "2", dst], check=True)
    return dst

t, beats, clips, sfx = 0.0, [], [], {}
for bt in ep["beats"]:
    c = tts(bt["say"]) if bt.get("say") else np.zeros(1)
    at = bt.get("say_at", 0.08)
    dur = max(bt.get("min", 0.9), at + len(c) / SR + bt.get("tail", 0.18))
    beats.append({"t": round(t, 3), "dur": round(dur, 3), "frames": [jpg(f) for f in bt["frames"]], "burst": bt.get("burst", 12),
                  "loop": bt.get("loop", False), "push": bt.get("push"), "shake": bt.get("shake", 0)})
    clips.append((t + at, c))
    for name, offs in bt.get("sfx", {}).items():
        sfx.setdefault(name, []).extend(t + (o if o >= 0 else dur + o) for o in offs)
    bt["_t"], bt["_dur"] = t, dur
    t += dur
secs = round(t, 2)
B = ep["beats"]
steps = [{"t": 0, "v": "5"}] + [{"t": round(b["_t"] + b.get("score_at", 0.1), 2), "v": b["score"], "delta": b.get("delta")} for b in B if b.get("score")]
pills = []
for b in B:
    if b.get("pill"): pills.append({**b["pill"], "from": round(b["_t"] + b["pill"].get("at", 0.1), 2), "to": round(b["_t"] + b["_dur"] + (b["pill"].get("hold_beats", 0) and sum(B[i]["_dur"] for i in range(B.index(b) + 1, B.index(b) + 1 + b["pill"]["hold_beats"]))), 2)})
F = ep.get("follow")
if F: pills.append({"text": F["text"], "y": F["y"], "px": F.get("px", 38), "color": F.get("color", "white"), "cx": F.get("cx", 440),
                    "from": B[F["from_beat"]]["_t"], "to": B[F["to_beat"]]["_t"] + B[F["to_beat"]]["_dur"]})
texts = [{**o, "from": round(b["_t"] + o.get("at", 0), 2), "to": secs + 1} for b in B for o in b.get("texts", [])]
edit = {"fps": 30, "seconds": secs, "beats": beats, "badge": ep.get("badge"), "pills": pills, "texts": texts,
        "score": {**ep["score"], "steps": steps, "until": B[ep["score"].get("until_beat", len(B))]["_t"] if ep["score"].get("until_beat") is not None else None}}
ef = os.path.join(tmp, "edit.json"); json.dump(edit, open(ef, "w"))
print("beats at", [b["t"] for b in beats], "total", secs, "s")
silent = os.path.join(tmp, "v.mp4")
subprocess.run(["node", os.path.join(os.path.dirname(__file__), "edit.js"), ef, silent], check=True)

n = int(SR * secs); vo = np.zeros(n)
for st, c in clips:
    i = int(st * SR); j = min(n, i + len(c)); vo[i:j] += c[: j - i]
vo /= max(1e-9, np.abs(vo).max())
env = np.convolve(np.abs(vo), np.ones(int(SR * 0.15)) / (SR * 0.15), "same"); env = np.clip(env / max(1e-9, env.max()) * 3, 0, 1)
mp3 = os.path.join(os.path.dirname(__file__), "..", "assets", "music", ep.get("music", "lofi-hiphop") + ".mp3")
raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", str(ep.get("music_from", 0)), "-i", mp3, "-t", str(secs), "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"],
                     capture_output=True, check=True).stdout
track = np.zeros(n); tr = np.frombuffer(raw, np.int16) / 32768.0; track[: len(tr)] = tr[:n]
fx = music(secs, {**sfx, "beat_from": secs + 1})
mus = (track / max(1e-9, np.abs(track).max()) * 0.8 * (1 - 0.8 * env) + fx * 0.5) * 0.6
mix = mus + vo * 0.95; mix = mix / max(1e-9, np.abs(mix).max()) * 0.92
fz = int(SR * 0.06); mix[-fz:] *= np.linspace(1, 0, fz)
wav = os.path.join(tmp, "a.wav")
with wave.open(wav, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.stack([mix, mix], 1) * 32767).astype(np.int16).tobytes())
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", silent, "-i", wav, "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1:LRA=11", "-ar", "48000",
                "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out], check=True)
print("wrote", out)
