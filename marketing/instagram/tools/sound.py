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
    def clink():  # keys hitting the floor: bright metal partials, two small bounces
        out = np.zeros(int(SR * 0.6))
        for k, (at, amp) in enumerate([(0, 1.0), (0.11, 0.5), (0.19, 0.25)]):
            tt = t(0.3); sig = sum(np.sin(2 * np.pi * f * tt) for f in (2400, 3150, 4700, 6100)) * np.exp(-tt * 28) * amp
            i = int(at * SR); out[i:i + len(sig)] += sig[: len(out) - i]
        return out / 3
    def creak():  # a slow, rough creak
        d = 0.7; tt = t(d); f = 90 + 40 * np.sin(2 * np.pi * 1.3 * tt)
        saw = 2 * ((np.cumsum(f) / SR) % 1) - 1
        return saw * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 23 * tt))) * np.sin(np.pi * tt / d) * 0.5
    def thud(): d = 0.4; tt = t(d); return np.sin(2 * np.pi * (60 + 80 * np.exp(-tt * 25)) * tt) * env(d, 0.002, 0.3) + rng.standard_normal(len(tt)) * env(d, 0.001, 0.05) * 0.4
    def skitter():
        out = np.zeros(int(SR * 0.5))
        for k in range(7):
            sig = clink()[: int(SR * 0.08)] * (0.6 ** k); i = int(k * 0.06 * SR); out[i:i + len(sig)] += sig[: len(out) - i]
        return out
    def scratch():  # record scratch: filtered noise with a fast pitch swoop
        d = 0.35; tt = t(d); n = np.convolve(rng.standard_normal(len(tt)), np.ones(6) / 6, "same")
        return n * np.sin(2 * np.pi * (400 - 300 * tt / d) * tt) * np.sin(np.pi * tt / d) * 1.4
    def fanfare():  # three rising notes
        out = np.zeros(int(SR * 0.9))
        for k, f in enumerate((523.25, 659.25, 783.99)):
            tt = t(0.45 if k == 2 else 0.2); sig = (np.sin(2 * np.pi * f * tt) + 0.4 * np.sin(4 * np.pi * f * tt)) * env(len(tt) / SR, 0.005, len(tt) / SR)
            i = int(k * 0.16 * SR); out[i:i + len(sig)] += sig[: len(out) - i]
        return out * 0.6
    for name, fn, g in [("clink", clink, 0.7), ("creak", creak, 0.6), ("thud", thud, 0.8), ("skitter", skitter, 0.6),
                        ("scratch", scratch, 0.6), ("fanfare", fanfare, 0.5), ("impact", impact, 1.0), ("whoosh", whoosh, 0.6), ("buzz", buzz, 0.5), ("ding", ding, 0.45), ("rise", rise, 0.35)]:
        for at in sfx.get(name, []): put(fn(), at, g)
    return mix / max(1e-9, np.max(np.abs(mix)))
