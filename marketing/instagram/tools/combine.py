# Joins an outside clip (cut at the fail) + a snap (freeze, white flash, finger-snap sound) + our rendered part.
# python3 combine.py <clip.mp4> <segments> <ours.mp4> <out.mp4> [crop]
#   segments: "a-b,c-d" in seconds of the clip, joined with jump cuts; the last one ends on the fail
#   crop: w:h:x:y in clip pixels, to cut away a screen recording's app interface
# The clip is scaled into 1080x1920 over a blurred copy of itself; its own sound plays until the snap.
import subprocess, sys, tempfile, os, wave
import numpy as np
clip, segs, ours, out = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
crop = sys.argv[5] if len(sys.argv) > 5 and sys.argv[5] else None
card = sys.argv[6] if len(sys.argv) > 6 else None  # a transparent PNG laid over the clip and the freeze
SEG = [tuple(float(v) for v in x.split("-")) for x in segs.split(",")]
fail = sum(b - a for a, b in SEG)  # length of the clip part after the cuts
tmp = tempfile.mkdtemp(); SR = 48000
# a finger snap: a short bright click with a fast decay
t = np.arange(int(SR * 0.25)) / SR
snap = (np.random.default_rng(3).standard_normal(len(t)) * np.exp(-t * 90) + 0.6 * np.sin(2 * np.pi * 2600 * t) * np.exp(-t * 60)) * 0.9
sw = os.path.join(tmp, "snap.wav")
with wave.open(sw, "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.stack([snap, snap], 1) * 32767).astype(np.int16).tobytes())
FREEZE = 0.3   # hold on the fail
XF = 0.55      # then a smooth transition into our part
TRANS = os.environ.get("TRANSITION", "zoomin")
cut = "".join(f"[0:v]trim={a}:{b},setpts=PTS-STARTPTS{',crop=' + crop if crop else ''},fps=30,setsar=1[v{i}];[0:a]atrim={a}:{b},asetpts=PTS-STARTPTS,aresample=48000[a{i}];" for i, (a, b) in enumerate(SEG))
cut += "".join(f"[v{i}][a{i}]" for i in range(len(SEG))) + f"concat=n={len(SEG)}:v=1:a=1[cv0][ca0];"
fc = (cut + f"[cv0]split[a][b];"
      "[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=30:5[bg];"
      "[b]scale=1080:1920:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1" + ("[cvx];[cvx][3:v]overlay=0:0" if card else "") + ",format=yuv420p[cv];"
      f"[cv]tpad=stop_mode=clone:stop_duration={FREEZE + XF},fps=30,settb=AVTB[cvf];"
      f"[ca0]apad=pad_dur={FREEZE + XF}[ca];"
      "[2:a]aresample=48000,adelay=" + str(int(fail * 1000)) + "|" + str(int(fail * 1000)) + "[sn];[ca][sn]amix=inputs=2:normalize=0[cam];"
      "[1:v]fps=30,setsar=1,format=yuv420p,settb=AVTB[ov];[1:a]aresample=48000[oa];"
      f"[cvf][ov]xfade=transition={TRANS}:duration={XF}:offset={fail + FREEZE}[v];"
      f"[cam][oa]acrossfade=d={XF}:c1=tri:c2=tri[au]")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", clip, "-i", ours, "-i", sw] + (["-i", card] if card else []) + ["-filter_complex", fc, "-map", "[v]", "-map", "[au]",
                "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out], check=True)
print("wrote", out)
