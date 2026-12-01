# Joins an outside clip (cut at the fail) + a snap (freeze, white flash, finger-snap sound) + our rendered part.
# python3 combine.py <clip.mp4> <fail_seconds> <ours.mp4> <out.mp4>
# The clip is scaled into 1080x1920 over a blurred copy of itself; its own sound plays until the snap.
import subprocess, sys, tempfile, os, wave
import numpy as np
clip, fail, ours, out = sys.argv[1], float(sys.argv[2]), sys.argv[3], sys.argv[4]
tmp = tempfile.mkdtemp(); SR = 48000
# a finger snap: a short bright click with a fast decay
t = np.arange(int(SR * 0.25)) / SR
snap = (np.random.default_rng(3).standard_normal(len(t)) * np.exp(-t * 90) + 0.6 * np.sin(2 * np.pi * 2600 * t) * np.exp(-t * 60)) * 0.9
sw = os.path.join(tmp, "snap.wav")
with wave.open(sw, "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.stack([snap, snap], 1) * 32767).astype(np.int16).tobytes())
FREEZE = 0.35
fc = (f"[0:v]trim=0:{fail},setpts=PTS-STARTPTS,fps=30,split[a][b];"
      "[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=30:5[bg];"
      "[b]scale=1080:1920:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1,format=yuv420p[cv];"
      f"[cv]tpad=stop_mode=clone:stop_duration={FREEZE},fade=t=out:st={fail + FREEZE - 0.12}:d=0.12:color=white[cvf];"
      f"[0:a]atrim=0:{fail},asetpts=PTS-STARTPTS,aresample={SR},afade=t=out:st={max(0, fail - 0.15)}:d=0.15,apad=pad_dur={FREEZE}[ca];"
      "[2:a]aresample=48000,adelay=" + str(int(fail * 1000)) + "|" + str(int(fail * 1000)) + "[sn];[ca][sn]amix=inputs=2:normalize=0[cam];"
      "[1:v]fps=30,setsar=1,format=yuv420p[ov];[1:a]aresample=48000[oa];"
      "[cvf][cam][ov][oa]concat=n=2:v=1:a=1[v][au]")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", clip, "-i", ours, "-i", sw, "-filter_complex", fc, "-map", "[v]", "-map", "[au]",
                "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out], check=True)
print("wrote", out)
