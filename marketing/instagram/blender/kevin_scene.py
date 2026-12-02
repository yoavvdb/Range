# Test scene: realistic Kevin (MPFB2 / MakeHuman CC0) lying on a wood floor next to a sofa, keys held up.
# blender -b --python kevin_scene.py -- <out.png> [width height samples]
import bpy, sys, importlib, math, os
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
out = argv[0] if argv else "/tmp/kevin.png"
W, H, SAMPLES = (int(argv[1]), int(argv[2]), int(argv[3])) if len(argv) > 3 else (540, 960, 48)
PH = "/opt/ph/"

def imp(pkg, key):
    for m in list(sys.modules):
        if m.endswith(pkg): return getattr(importlib.import_module(m), key)
    raise ImportError(pkg)
HumanService = imp("mpfb.services.humanservice", "HumanService")
AssetService = imp("mpfb.services.assetservice", "AssetService")
TargetService = imp("mpfb.services.targetservice", "TargetService")
Props = imp("mpfb.entities.objectproperties", "HumanObjectProperties")

for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
scn = bpy.context.scene

# --- Kevin
h = HumanService.create_human()
for k, v in {"gender": 1.0, "age": 0.45, "muscle": 0.5, "weight": 0.62, "height": 0.5, "proportions": 0.6,
             "african": 0.2, "asian": 0.2, "caucasian": 0.6}.items():
    Props.set_value(k, v, entity_reference=h)
TargetService.reapply_macro_details(h)
import glob
EXPR = {"eye-left-closure": 0.8, "eye-right-closure": 0.9, "eyebrows-left-down": 0.9, "eyebrows-right-down": 0.9,
        "eyebrows-left-inner-up": 0.15, "eyebrows-right-inner-up": 0.15, "mouth-retraction": 0.8, "mouth-depression-retraction": 0.5,
        "mouth-open": 0.1, "mouth-compression": 0.2, "nose-left-elevation": 0.7, "nose-right-elevation": 0.7, "neck-platysma": 0.6}
if os.environ.get("FACE", "grimace") == "grimace":
    for name, w in EXPR.items():
        f = glob.glob(os.path.expanduser("~/.config/blender/4.2/extensions/user_default/mpfb/data/targets/expression/units/caucasian/" + name + ".target.gz"))
        if f: TargetService.load_target(h, f[0], weight=w, name="expr-" + name)
        else: print("NOEXPR", name)
rig = HumanService.add_builtin_rig(h, "default")
def add(fname, sub, typ):
    p = AssetService.find_asset_absolute_path(fname, asset_subdir=sub)
    if p: HumanService.add_mhclo_asset(p, h, asset_type=typ)
    else: print("MISSING", fname)
add("high-poly.mhclo", "eyes", "Eyes"); add("eyebrow001.mhclo", "eyebrows", "Eyebrows"); add("eyelashes01.mhclo", "eyelashes", "Eyelashes")
add("short02.mhclo", "hair", "Hair"); add("male_casualsuit03.mhclo", "clothes", "Clothes"); add("shoes01.mhclo", "clothes", "Clothes")
HumanService.set_character_skin(AssetService.find_asset_absolute_path("young_caucasian_male.mhmat", asset_subdir="skins"), h, skin_type="ENHANCED_SSS")

# pose: lying on his back, knees up, right arm straight up holding the keys
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode="POSE")
pb = rig.pose.bones
def rot(name, x=0, y=0, z=0):
    if name in pb: b = pb[name]; b.rotation_mode = "XYZ"; b.rotation_euler = (math.radians(x), math.radians(y), math.radians(z))
    else: print("no bone", name)
rot("upperleg01.L", -70); rot("upperleg01.R", -70); rot("lowerleg01.L", 110); rot("lowerleg01.R", 110)
rot("upperarm01.R", 60, 0, 60)
rot("upperarm01.L", -30, 0, -30)
rot("head", 0, float(os.environ.get("HEADY", "0")), float(os.environ.get("HEADZ", "28")))
bpy.ops.object.mode_set(mode="OBJECT")
rig.rotation_euler = (math.radians(-90), 0, math.radians(90)); rig.location = (0, 0, 0.04)

bpy.context.view_layer.update()
for bn in ("root","spine05","spine03","spine01","neck01","head","pelvis.L","wrist.R","wrist.L","foot.L"):
    if bn in pb: print("BONE", bn, [round(x,2) for x in rig.matrix_world @ pb[bn].head])
# keys in the raised hand: a ring, three keys and a Range-orange fob
def mat(name, col, metal, rough):
    m = bpy.data.materials.new(name); m.use_nodes = True; bs = m.node_tree.nodes["Principled BSDF"]
    bs.inputs["Base Color"].default_value = (*col, 1); bs.inputs["Metallic"].default_value = metal; bs.inputs["Roughness"].default_value = rough; return m
silver, brass, orange = mat("silver", (0.7, 0.71, 0.74), 1, 0.35), mat("brass", (0.8, 0.58, 0.25), 1, 0.35), mat("fob", (1.0, 0.33, 0.05), 0, 0.45)
keys = bpy.data.objects.new("keys", None); bpy.context.collection.objects.link(keys)
def part(obj, m):
    obj.data.materials.append(m); obj.parent = keys
bpy.ops.mesh.primitive_torus_add(major_radius=0.014, minor_radius=0.0018, location=(0, 0, 0), rotation=(math.radians(90), 0, 0)); part(bpy.context.object, silver)
for i, (ang, m) in enumerate([(-28, silver), (0, brass), (26, silver)]):
    r = math.radians(ang); d = lambda L: (math.sin(r) * L, 0.003 * i, -0.014 - math.cos(r) * L)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.011, depth=0.0025, location=d(0.012), rotation=(math.radians(90), 0, 0)); part(bpy.context.object, m)
    bpy.ops.mesh.primitive_cube_add(size=1, location=d(0.042)); k = bpy.context.object; k.scale = (0.0065, 0.0018, 0.042); k.rotation_euler = (0, -r, 0); part(k, m)
    for t in range(3):
        bpy.ops.mesh.primitive_cube_add(size=1, location=d(0.032 + t * 0.011)); tt = bpy.context.object; tt.scale = (0.009, 0.0016, 0.004); tt.rotation_euler = (0, -r, 0); part(tt, m)
bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.004, -0.004, -0.028)); fob = bpy.context.object; fob.scale = (0.011, 0.005, 0.02); fob.rotation_euler = (0, math.radians(-12), 0)
bev = fob.modifiers.new("b", "BEVEL"); bev.width = 0.004; bev.segments = 3; part(fob, orange)
bpy.context.view_layer.update()
fb = next((pb[n] for n in ("finger3-2.R","finger3-1.R","wrist.R") if n in pb)); hand = rig.matrix_world @ fb.head
print("KEYBONE", fb.name)
keys.location = (hand[0] + 0.06, hand[1] + 0.03, hand[2] + 0.02); keys.rotation_euler = (0, 0, math.radians(-30)); keys.scale = (1.5, 1.5, 1.5)

# --- floor, sofa, light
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
for o in dst.objects:
    if o: bpy.context.collection.objects.link(o); o.location = (o.location[0] - 1.3, o.location[1] - 1.15, o.location[2]); o.rotation_euler[2] += math.pi
world = bpy.data.worlds.new("w"); scn.world = world; world.use_nodes = True; wn = world.node_tree
env = wn.nodes.new("ShaderNodeTexEnvironment"); env.image = bpy.data.images.load(PH + "lebombo_2k.hdr")
wn.links.new(env.outputs["Color"], wn.nodes["Background"].inputs["Color"]); wn.nodes["Background"].inputs["Strength"].default_value = 0.45
bpy.ops.object.light_add(type="SUN", location=(0, 0, 3)); L = bpy.context.object; L.data.energy = 4.5; L.data.angle = math.radians(2); L.data.color = (1.0, 0.86, 0.68)
L.rotation_euler = (math.radians(68), 0, math.radians(125))

# --- camera: low, three-quarter, looking down at him
bpy.ops.object.camera_add(location=(-0.78, 0.72, 1.4)); cam = bpy.context.object; cam.data.lens = 35; scn.camera = cam
tgt = bpy.data.objects.new("tgt", None); from mathutils import Vector
body = [o for o in bpy.data.objects if o.name == "Human"][0]; dg = bpy.context.evaluated_depsgraph_get(); me = body.evaluated_get(dg).to_mesh()
vs = [body.matrix_world @ v.co for v in me.vertices]; ctr = sum(vs, Vector()) / len(vs); print("BODY", [round(min(v[i] for v in vs),2) for i in range(3)], [round(max(v[i] for v in vs),2) for i in range(3)])
tgt.location = (ctr[0] - 0.42, ctr[1] - 0.28, ctr[2] + 0.12); bpy.context.collection.objects.link(tgt)
c = cam.constraints.new("TRACK_TO"); c.target = tgt; c.track_axis = "TRACK_NEGATIVE_Z"; c.up_axis = "UP_Y"
cam.data.dof.use_dof = True; cam.data.dof.focus_object = tgt; cam.data.dof.aperture_fstop = 4

if os.environ.get('SHOT','3q') == 'top':
    cam.constraints.clear(); cam.location = (ctr[0] + 0.05, ctr[1] + 0.12, 2.15); cam.rotation_euler = (math.radians(6), 0, math.radians(90)); cam.data.lens = 26; cam.data.dof.use_dof = False
scn.render.engine = "BLENDER_EEVEE_NEXT" if os.environ.get("EEVEE") else "CYCLES"; scn.cycles.device = "CPU"; scn.cycles.samples = SAMPLES; scn.cycles.use_denoising = True
scn.render.resolution_x, scn.render.resolution_y = W, H; scn.view_settings.view_transform = "AgX"; scn.view_settings.look = "AgX - Medium High Contrast"
scn.render.filepath = out; bpy.ops.render.render(write_still=True)
print("RENDERED", out)
