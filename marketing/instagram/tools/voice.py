# Storyteller narration with Kokoro (open-source TTS, Apache 2.0), placed on a timeline.
# /opt/tts/venv/bin/python voice.py <out.wav> <seconds> '<json [{"at":0.2,"text":"..."}]>' [voice] [speed]
# Prints each line's real length so scene timing can be checked. Model files: /opt/tts (see README in tools).
import json, sys, wave
import numpy as np
from kokoro_onnx import Kokoro

out, secs, lines = sys.argv[1], float(sys.argv[2]), json.loads(sys.argv[3])
voice = sys.argv[4] if len(sys.argv) > 4 else "bm_george"
speed = float(sys.argv[5]) if len(sys.argv) > 5 else 0.95
k = Kokoro("/opt/tts/kokoro-v1.0.onnx", "/opt/tts/voices-v1.0.bin")
SR = 44100
track = np.zeros(int(SR * secs))
for ln in lines:
    samples, sr = k.create(ln["text"], voice=ln.get("voice", voice), speed=ln.get("speed", speed), lang="en-us" if voice.startswith("a") else "en-gb")
    # resample to 44.1 kHz
    x = np.interp(np.linspace(0, len(samples) - 1, int(len(samples) * SR / sr)), np.arange(len(samples)), samples)
    i = int(ln["at"] * SR); j = min(len(track), i + len(x))
    track[i:j] += x[: j - i]
    end = ln["at"] + len(x) / SR
    print(f'{ln["at"]:5.2f}-{end:5.2f}s{"  OVERRUNS" if end > secs else ""}  {ln["text"]}')
track = track / max(1e-9, np.max(np.abs(track))) * 0.95
with wave.open(out, "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((track * 32767).astype(np.int16).tobytes())
