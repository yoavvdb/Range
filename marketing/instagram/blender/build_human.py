# Builds the Range demonstrator (MPFB2 + MakeHuman CC0 assets) and saves it as a .blend.
# blender -b --python build_human.py -- <out.blend> [female|male]
import bpy, sys, importlib
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
out = argv[0] if argv else "/tmp/human.blend"
sex = argv[1] if len(argv) > 1 else "female"

def imp(pkg, key):
    for m in list(sys.modules):
        if m.endswith(pkg):
            return getattr(importlib.import_module(m), key)
    raise ImportError(pkg)
HumanService = imp("mpfb.services.humanservice", "HumanService")
AssetService = imp("mpfb.services.assetservice", "AssetService")
TargetService = imp("mpfb.services.targetservice", "TargetService")
Props = imp("mpfb.entities.objectproperties", "HumanObjectProperties")

for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
h = HumanService.create_human()
fem = sex == "female"
for k, v in {"gender": 0.0 if fem else 1.0, "age": 0.42, "muscle": 0.72, "weight": 0.45, "height": 0.55,
             "african": 0.34, "asian": 0.33, "caucasian": 0.33, "proportions": 0.8}.items():
    Props.set_value(k, v, entity_reference=h)
TargetService.reapply_macro_details(h)

def add(fname, sub, typ):
    p = AssetService.find_asset_absolute_path(fname, asset_subdir=sub)
    if not p: print("MISSING", fname); return
    HumanService.add_mhclo_asset(p, h, asset_type=typ)
add("high-poly.mhclo", "eyes", "Eyes")
add("eyebrow001.mhclo", "eyebrows", "Eyebrows")
add("eyelashes01.mhclo", "eyelashes", "Eyelashes")
add("ponytail01.mhclo" if fem else "short02.mhclo", "hair", "Hair")
add("female_sportsuit01.mhclo" if fem else "male_casualsuit04.mhclo", "clothes", "Clothes")
add("shoes01.mhclo", "clothes", "Clothes")
skin = AssetService.find_asset_absolute_path(("young_caucasian_female" if fem else "young_caucasian_male") + ".mhmat", asset_subdir="skins")
HumanService.set_character_skin(skin, h, skin_type="ENHANCED_SSS")
rig = HumanService.add_builtin_rig(h, "default")
print("RIG", rig.name, len(rig.data.bones), [b.name for b in rig.data.bones][:60])
bpy.ops.wm.save_as_mainfile(filepath=out)
