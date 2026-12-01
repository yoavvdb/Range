# Synthesized soundtrack: a 120 bpm beat plus sound effects. No samples, no licences.
# Used by make_story.py (music(secs, sfx) -> mono float array at 44.1 kHz).
import numpy as np

SR = 44100

def music(secs, sfx):
    n = int(SR * secs)
    mix = np.zeros(n)
    t = lambda d: np.arange(int(SR * d)) / SR
    rng = np.random.default_rng(7)

    def put(sig, at, gain=1.0):
        i = int(at * SR)
        if i >= n: return
        j = min(n, i + len(sig))
        mix[i:j] += sig[: j - i] * gain

    def env(d, a=0.005, r=None):
        tt = t(d); r = r or d
        return np.minimum(1, tt / a) * np.exp(-tt / (r / 4))

    kick = lambda: np.sin(2 * np.pi * (50 + 120 * np.exp(-t(0.35) * 30)) * t(0.35)) * env(0.35, 0.002, 0.3)
    clap = lambda: rng.standard_normal(int(SR * 0.18)) * env(0.18, 0.001, 0.12)
    hat = lambda: np.diff(rng.standard_normal(int(SR * 0.05) + 1)) * env(0.05, 0.001, 0.03)
    def bass(f, d): tt = t(d); return np.tanh(2.5 * np.sin(2 * np.pi * f * tt)) * env(d, 0.01, d * 1.5)

    beat, start = 0.5, sfx.get("beat_from", 0.6)  # the beat drops in after the opening hit
    notes = [55.0, 55.0, 65.41, 49.0]
    for k in range(int((secs - start) / beat) + 1):
        at = start + k * beat
        put(kick(), at, 0.9)
        if k % 2 == 1: put(clap(), at, 0.35)
        put(hat(), at + beat / 2, 0.25)
        put(bass(notes[(k // 2) % 4], beat * 0.9), at, 0.28)

    def impact():  # the hook: a deep boom with a noise crack
        d = 1.0; tt = t(d)
        boom = np.sin(2 * np.pi * (38 + 90 * np.exp(-tt * 12)) * tt) * env(d, 0.001, 0.9)
        crack = rng.standard_normal(len(tt)) * env(d, 0.001, 0.08)
        return boom + 0.6 * crack
    def whoosh():
        d = 0.45; noise = rng.standard_normal(int(SR * d))
        return np.convolve(noise, np.ones(8) / 8, "same") * np.sin(np.pi * t(d) / d) ** 2
    def buzz(): return np.sign(np.sin(2 * np.pi * 110 * t(0.4))) * env(0.4, 0.005, 0.4) * 0.5
    def ding(): tt = t(1.0); return (np.sin(2 * np.pi * 1318.5 * tt) + 0.5 * np.sin(2 * np.pi * 2637 * tt)) * env(1.0, 0.002, 0.8)
    def rise(): d = 1.2; tt = t(d); return np.sin(2 * np.pi * (300 + 900 * tt / d) * tt) * (tt / d) * 0.6
    for name, fn, g in [("impact", impact, 1.0), ("whoosh", whoosh, 0.6), ("buzz", buzz, 0.5), ("ding", ding, 0.45), ("rise", rise, 0.35)]:
        for at in sfx.get(name, []): put(fn(), at, g)
    return mix / max(1e-9, np.max(np.abs(mix)))
