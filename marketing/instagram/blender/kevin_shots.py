# Renders the shots of a Kevin episode: one scene (MPFB human, Poly Haven room), many poses, cameras and faces.
# blender -b --python kevin_shots.py -- <shots.json> <outdir> [width height samples] [only=name1,name2] [preview]
#
# shots.json: {"shots": [ {
#   "name": "s01",
#   "pose": { "rig": {"loc": [x,y,z], "rot": [x,y,z]},        # body placement, degrees
#             "bones": {"spine03": [x,y,z], ...},              # joint rotations, degrees (bone-local)
#             "ik": {"hand.R": [x,y,z], "foot.L": [x,y,z]},    # world targets for wrists/ankles (optional)
#             "pole": {"hand.R": [x,y,z], "foot.L": [x,y,z]} },# where the elbow/knee points (optional)
#   "to": { same as pose },  "frames": 6,                      # optional: blend pose -> to over N frames
#   "face": "grimace" | "neutral" | "effort" | "smug" | "shock" | {unit: weight},
#   "keys": "hand.R" | "hand.L" | [x,y,z] floor position | null,
#   "cam": {"loc": [x,y,z], "target": [x,y,z], "lens": 30} } ] }
# Frames are written as <outdir>/<name>_<frame>.png.
import bpy, sys, importlib, math, os, json, glob
from mathutils import Vector, Euler
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
spec = json.load(open(argv[0])); outdir = argv[1]; os.makedirs(outdir, exist_ok=True)
nums = [a for a in argv[2:] if a.isdigit()]
W, H, SAMPLES = (int(nums[0]), int(nums[1]), int(nums[2])) if len(nums) >= 3 else (1080, 1920, 24)
ONLY = next((a[5:].split(",") for a in argv if a.startswith("only=")), None)
PREVIEW = "preview" in argv
PH = "/opt/ph/"
UNITS = os.path.expanduser("~/.config/blender/4.2/extensions/user_default/mpfb/data/targets/expression/units/caucasian/")

def imp(pkg, key):
    for m in list(sys.modules):
        if m.endswith(pkg): return getattr(importlib.import_module(m), key)
    raise ImportError(pkg)
HumanService = imp("mpfb.services.humanservice", "HumanService")
AssetService = imp("mpfb.services.assetservice", "AssetService")
TargetService = imp("mpfb.services.targetservice", "TargetService")
Props = imp("mpfb.entities.objectproperties", "HumanObjectProperties")

FACES = {
    "neutral": {},
    "grimace": {"eye-left-closure": 0.8, "eye-right-closure": 0.9, "eyebrows-left-down": 0.9, "eyebrows-right-down": 0.9,
                "eyebrows-left-inner-up": 0.15, "eyebrows-right-inner-up": 0.15, "mouth-retraction": 0.8, "mouth-depression-retraction": 0.5,
                "mouth-open": 0.1, "mouth-compression": 0.2, "nose-left-elevation": 0.7, "nose-right-elevation": 0.7, "neck-platysma": 0.6},
    "effort": {"eye-left-slit": 0.7, "eye-right-slit": 0.7, "eyebrows-left-down": 1.0, "eyebrows-right-down": 1.0, "mouth-retraction": 0.9,
               "mouth-compression": 0.6, "nose-left-elevation": 0.5, "nose-right-elevation": 0.5, "neck-platysma": 0.9},
    "smug": {"mouth-corner-puller": 0.7, "eyebrows-left-extern-up": 0.6, "eye-left-slit": 0.3, "eye-right-slit": 0.3, "mouth-compression": 0.3},
    "shock": {"eye-left-opened-up": 0.9, "eye-right-opened-up": 0.9, "eyebrows-left-up": 1.0, "eyebrows-right-up": 1.0, "mouth-open": 0.55},
}
ALL_UNITS = sorted({u for f in FACES.values() for u in f})

for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
scn = bpy.context.scene

# ---------- Kevin
h = HumanService.create_human()
for k, v in {"gender": 1.0, "age": 0.45, "muscle": 0.5, "weight": 0.62, "height": 0.5, "proportions": 0.6,
             "african": 0.2, "asian": 0.2, "caucasian": 0.6}.items():
    Props.set_value(k, v, entity_reference=h)
TargetService.reapply_macro_details(h)
for u in ALL_UNITS:
    TargetService.load_target(h, UNITS + u + ".target.gz", weight=0.0, name="expr-" + u)
rig = HumanService.add_builtin_rig(h, "default")
def add(fname, sub, typ):
    p = AssetService.find_asset_absolute_path(fname, asset_subdir=sub)
    if p: HumanService.add_mhclo_asset(p, h, asset_type=typ)
    else: print("MISSING", fname)
add("high-poly.mhclo", "eyes", "Eyes"); add("eyebrow001.mhclo", "eyebrows", "Eyebrows"); add("eyelashes01.mhclo", "eyelashes", "Eyelashes")
add("short02.mhclo", "hair", "Hair"); add("male_casualsuit03.mhclo", "clothes", "Clothes"); add("shoes01.mhclo", "clothes", "Clothes")
HumanService.set_character_skin(AssetService.find_asset_absolute_path("young_caucasian_male.mhmat", asset_subdir="skins"), h, skin_type="ENHANCED_SSS")
pb = rig.pose.bones
current_face = [None]
def set_face(face):
    w = FACES[face] if isinstance(face, str) else (face or {})
    if current_face[0] == json.dumps(w, sort_keys=True): return
    for u in ALL_UNITS:
        kb = h.data.shape_keys.key_blocks.get("expr-" + u)
        if kb: kb.value = w.get(u, 0.0)
    HumanService.refit(h)  # eyebrows, lashes and hair follow the new face
    current_face[0] = json.dumps(w, sort_keys=True)

# IK: wrists and ankles can be pinned to world targets, elbows/knees aimed with pole targets
IK = {"hand.R": "lowerarm02.R", "hand.L": "lowerarm02.L", "foot.R": "lowerleg02.R", "foot.L": "lowerleg02.L"}
POLE_ANGLE = {"hand": math.radians(float(os.environ.get("ARM_POLE", "0"))), "foot": math.radians(float(os.environ.get("LEG_POLE", "-90")))}
iktargets, ikconst = {}, {}
for key, bone in IK.items():
    t = bpy.data.objects.new("ik_" + key, None); bpy.context.collection.objects.link(t)
    p = bpy.data.objects.new("pole_" + key, None); bpy.context.collection.objects.link(p)
    c = pb[bone].constraints.new("IK"); c.target = t; c.pole_target = p; c.chain_count = 4
    c.pole_angle = POLE_ANGLE[key.split(".")[0]]; c.influence = 0
    iktargets[key] = (t, p); ikconst[key] = c

# ---------- keys: a ring, three keys, a small orange fob
def mat(name, col, metal, rough):
    m = bpy.data.materials.new(name); m.use_nodes = True; bs = m.node_tree.nodes["Principled BSDF"]
    bs.inputs["Base Color"].default_value = (*col, 1); bs.inputs["Metallic"].default_value = metal; bs.inputs["Roughness"].default_value = rough; return m
silver, brass, orange = mat("silver", (0.7, 0.71, 0.74), 1, 0.35), mat("brass", (0.8, 0.58, 0.25), 1, 0.35), mat("fob", (1.0, 0.33, 0.05), 0, 0.45)
keys = bpy.data.objects.new("keys", None); bpy.context.collection.objects.link(keys)
def part(obj, m): obj.data.materials.append(m); obj.parent = keys
bpy.ops.mesh.primitive_torus_add(major_radius=0.014, minor_radius=0.0018, location=(0, 0, 0), rotation=(math.radians(90), 0, 0)); part(bpy.context.object, silver)
for i, (ang, m) in enumerate([(-28, silver), (0, brass), (26, silver)]):
    r = math.radians(ang); d = lambda L: (math.sin(r) * L, 0.003 * i, -0.014 - math.cos(r) * L)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.011, depth=0.0025, location=d(0.012), rotation=(math.radians(90), 0, 0)); part(bpy.context.object, m)
    bpy.ops.mesh.primitive_cube_add(size=1, location=d(0.042)); k = bpy.context.object; k.scale = (0.0065, 0.0018, 0.042); k.rotation_euler = (0, -r, 0); part(k, m)
    for t in range(3):
        bpy.ops.mesh.primitive_cube_add(size=1, location=d(0.032 + t * 0.011)); tt = bpy.context.object; tt.scale = (0.009, 0.0016, 0.004); tt.rotation_euler = (0, -r, 0); part(tt, m)
bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.004, -0.004, -0.028)); fob = bpy.context.object; fob.scale = (0.011, 0.005, 0.02); fob.rotation_euler = (0, math.radians(-12), 0)
bev = fob.modifiers.new("b", "BEVEL"); bev.width = 0.004; bev.segments = 3; part(fob, orange)
keys.scale = (1.5, 1.5, 1.5)

# ---------- room: floor, sofa, window light
bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0)); floor = bpy.context.object
fm = bpy.data.materials.new("floor"); fm.use_nodes = True; nt = fm.node_tree; b = nt.nodes["Principled BSDF"]
def tex(path, cs="sRGB"):
    n = nt.nodes.new("ShaderNodeTexImage"); n.image = bpy.data.images.load(path); n.image.colorspace_settings.name = cs
    m = nt.nodes.new("ShaderNodeMapping"); m.inputs["Scale"].default_value = (13.3, 13.3, 13.3); c = nt.nodes.new("ShaderNodeTexCoord")
    nt.links.new(c.outputs["UV"], m.inputs["Vector"]); nt.links.new(m.outputs["Vector"], n.inputs["Vector"]); return n
hsv = nt.nodes.new("ShaderNodeHueSaturation"); hsv.inputs["Value"].default_value = 0.8
nt.links.new(tex(PH + "floor_Diffuse.jpg").outputs["Color"], hsv.inputs["Color"]); nt.links.new(hsv.outputs["Color"], b.inputs["Base Color"])
nt.links.new(tex(PH + "floor_Rough.jpg", "Non-Color").outputs["Color"], b.inputs["Roughness"])
nm = nt.nodes.new("ShaderNodeNormalMap"); nt.links.new(tex(PH + "floor_nor_gl.jpg", "Non-Color").outputs["Color"], nm.inputs["Color"]); nt.links.new(nm.outputs["Normal"], b.inputs["Normal"])
floor.data.materials.append(fm)
with bpy.data.libraries.load(PH + "sofa_02.blend", link=False) as (src, dst): dst.objects = src.objects
SOFA = spec.get("sofa", {"loc": [-1.3, -1.15, 0], "rot": 180})
sofa = bpy.data.objects.new("sofa", None); bpy.context.collection.objects.link(sofa)
for o in dst.objects:
    if o: bpy.context.collection.objects.link(o); o.parent = o.parent or sofa
sofa.location = SOFA["loc"]; sofa.rotation_euler[2] = math.radians(SOFA["rot"])
world = bpy.data.worlds.new("w"); scn.world = world; world.use_nodes = True; wn = world.node_tree
env = wn.nodes.new("ShaderNodeTexEnvironment"); env.image = bpy.data.images.load(PH + "lebombo_2k.hdr")
wn.links.new(env.outputs["Color"], wn.nodes["Background"].inputs["Color"]); wn.nodes["Background"].inputs["Strength"].default_value = 0.45
bpy.ops.object.light_add(type="SUN", location=(0, 0, 3)); L = bpy.context.object; L.data.energy = 4.5; L.data.angle = math.radians(2); L.data.color = (1.0, 0.86, 0.68)
L.rotation_euler = (math.radians(68), 0, math.radians(spec.get("sun", 125)))
bpy.ops.object.camera_add(location=(0, -2, 1)); cam = bpy.context.object; scn.camera = cam
tgt = bpy.data.objects.new("tgt", None); bpy.context.collection.objects.link(tgt)
c = cam.constraints.new("TRACK_TO"); c.target = tgt; c.track_axis = "TRACK_NEGATIVE_Z"; c.up_axis = "UP_Y"

if PREVIEW:
    scn.render.engine = "CYCLES"; scn.cycles.samples = 6; scn.cycles.use_denoising = True
else:
    scn.render.engine = "CYCLES"; scn.cycles.samples = SAMPLES; scn.cycles.use_denoising = True
scn.cycles.device = "CPU"; scn.render.resolution_x, scn.render.resolution_y = W, H
scn.view_settings.view_transform = "AgX"; scn.view_settings.look = "AgX - Medium High Contrast"

# ---------- posing
def lerp(a, b, t):
    if a is None: return b
    if b is None: return a
    return [x + (y - x) * t for x, y in zip(a, b)]
def blend(A, B, t):
    if not B: return A
    out = {"rig": {}, "bones": {}, "ik": {}, "pole": {}}
    for k in ("loc", "rot", "root"): out["rig"][k] = lerp(A.get("rig", {}).get(k), B.get("rig", {}).get(k), t)
    for sec in ("bones", "ik", "pole"):
        for name in set(A.get(sec, {})) | set(B.get(sec, {})):
            a, b2 = A.get(sec, {}).get(name), B.get(sec, {}).get(name)
            if sec == "bones": a, b2 = a or [0, 0, 0], b2 or [0, 0, 0]
            out[sec][name] = lerp(a, b2, t)
    return out
def apply_pose(P):
    for b in pb: b.rotation_mode = "XYZ"; b.rotation_euler = (0, 0, 0)
    r = P.get("rig", {}); rig.location = r.get("loc") or (0, 0, 0)
    rig.rotation_euler = [math.radians(a) for a in (r.get("rot") or (0, 0, 0))]
    for name, (x, y, z) in P.get("bones", {}).items():
        if name in pb: pb[name].rotation_euler = (math.radians(x), math.radians(y), math.radians(z))
        else: print("no bone", name)
    if r.get("root"):  # move the body so the pelvis lands on this point
        bpy.context.view_layer.update()
        cur = rig.matrix_world @ pb["root"].head
        rig.location = Vector(rig.location) + Vector(r["root"]) - cur
    for key in IK:
        on = key in P.get("ik", {})
        ikconst[key].influence = 1.0 if on else 0.0
        if on:
            iktargets[key][0].location = P["ik"][key]
            iktargets[key][1].location = P.get("pole", {}).get(key) or P["ik"][key]
            if key not in P.get("pole", {}): ikconst[key].pole_target = None
            else: ikconst[key].pole_target = iktargets[key][1]
    bpy.context.view_layer.update()
def place_keys(where):
    keys.hide_render = where is None
    if where is None: return
    if isinstance(where, str):
        side = where.split(".")[1]
        fb = pb["finger3-2." + side]; hand = rig.matrix_world @ fb.head
        keys.location = (hand[0] + 0.06, hand[1] + (0.03 if side == "R" else -0.03), hand[2] + 0.02); keys.rotation_euler = (0, 0, math.radians(-30))
    else:
        keys.location = where[:3]; keys.rotation_euler = (math.radians(90), 0, math.radians(where[3] if len(where) > 3 else 20))
def report():
    for bn in ("root", "head", "wrist.R", "wrist.L", "foot.R", "foot.L", "lowerleg01.L"):
        print("  BONE", bn, [round(x, 2) for x in rig.matrix_world @ pb[bn].head])

for shot in spec["shots"]:
    if ONLY and shot["name"] not in ONLY: continue
    set_face(shot.get("face", "neutral"))
    n = shot.get("frames", 1)
    for f in range(n):
        t = f / max(1, n - 1)
        apply_pose(blend(shot["pose"], shot.get("to"), t) if shot.get("to") else shot["pose"])
        place_keys(shot.get("keys"))
        cm = shot["cam"]; cam.location = cm["loc"]; tgt.location = cm["target"]; cam.data.lens = cm.get("lens", 30)
        scn.render.filepath = os.path.join(outdir, "%s_%02d.png" % (shot["name"], f))
        bpy.ops.render.render(write_still=True)
        print("FRAME", scn.render.filepath); report()
print("DONE")
