import bpy, sys
from bl_ext.blender_org.mpfb.services.humanservice import HumanService
bpy.ops.wm.read_factory_settings(use_empty=True)
bm = HumanService.create_human(scale=1.0, macro_detail_dict={"gender":1.0,"age":0.5,"muscle":0.6,"weight":0.5,"proportions":0.5,"height":0.5,"cupsize":0.5,"firmness":0.5,"race":{"african":0.0,"asian":0.0,"caucasian":1.0}})
rig = HumanService.add_builtin_rig(bm, "default")
print("BASEMESH", bm.name, len(bm.data.vertices), "RIG", rig.name, len(rig.data.bones))
print("BONES", [b.name for b in rig.data.bones if any(k in b.name.lower() for k in ("hand","finger","thumb","metacarpal","lowerarm","wrist","upperarm","index","middle","ring","pinky"))])
print("VGROUPS", len(bm.vertex_groups), [m.type for m in bm.modifiers])
bpy.ops.wm.save_as_mainfile(filepath="/private/tmp/claude-501/s/100464600080/scratchpad/blend/human.blend")
