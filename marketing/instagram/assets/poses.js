// Extra poses for the Range character in Reels, built with the app's own pose maker (mk).
// rg_heelsup: stuck just below parallel, heels lifted, torso pitched forward (test option 2)
FIGS.rg_heelsup = mk({p:[120,86],t:-90,...STAND_L,A1:{a:[0,0]},A2:{a:[3,3]}},
  {p:[108,116],t:-52,h:-45,L1:{plant:[122,134],f:42,d:1},L2:{plant:[120,134],f:42,d:1},A1:{a:[0,0]},A2:{a:[3,3]}},[]);
// rg_deep: hips below the knees, heels flat, chest tall (test option 4)
FIGS.rg_deep = mk({p:[120,86],t:-90,...STAND_L,A1:{a:[0,0]},A2:{a:[3,3]}},
  {p:[116,122],t:-80,h:-86,L1:{plant:[122,134],d:1},L2:{plant:[120,134],d:1},A1:{a:[70,-80],s:[.95,.9],dz:[-1,-1]},A2:{a:[72,-78],s:[.95,.9],dz:[-1,-1]}},[]);
// lower cameras so the moves read: 90/90 from hip height, world's greatest stretch low from the side
FIGS.h3 = { ...FIGS.h3, cam: { ...(FIGS.h3.cam || {}), pitch: 12 } };
FIGS.wgs = { ...FIGS.wgs, cam: { ...(FIGS.wgs.cam || {}), pitch: 6 } };
// rg_chestdrop: hips low, heels flat, torso folded forward (squat test option 3)
FIGS.rg_chestdrop = mk({p:[120,86],t:-90,...STAND_L,A1:{a:[0,0]},A2:{a:[3,3]}},
  {p:[114,121],t:-42,h:-35,L1:{plant:[122,134],d:1},L2:{plant:[120,134],d:1},A1:{a:[0,0]},A2:{a:[3,3]}},[]);
// rg_parallel: stuck above parallel, heels flat (squat test option 1)
FIGS.rg_parallel = mk({p:[120,86],t:-90,...STAND_L,A1:{a:[0,0]},A2:{a:[3,3]}},
  {p:[110,108],t:-60,h:-50,L1:{plant:[122,134],d:1},L2:{plant:[120,134],d:1},A1:{a:[0,0]},A2:{a:[3,3]}},[]);
// rg_deepfwd: the deep squat with arms reaching forward, to match the other test levels
FIGS.rg_deepfwd = mk({p:[120,86],t:-90,...STAND_L,A1:{a:[0,0]},A2:{a:[3,3]}},
  {p:[116,122],t:-78,h:-80,L1:{plant:[122,134],d:1},L2:{plant:[120,134],d:1},A1:{a:[0,0]},A2:{a:[3,3]}},[]);
// kv_foot: Kevin standing, one foot stretched forward along the floor to hook his keys
FIGS.kv_foot = mk({p:[120,86],t:-90,...STAND_L,A1:{a:[0,0]},A2:{a:[3,3]}},
  {p:[116,88],t:-96,h:-70,L1:{plant:[150,137],f:-12},L2:{plant:[116,138],f:0},A1:{a:[-25,10]},A2:{a:[25,10]}},[]);
