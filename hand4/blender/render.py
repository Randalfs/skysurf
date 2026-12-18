import bpy, json, math, sys
from mathutils import Vector
A = json.loads(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else {}
bpy.ops.wm.open_mainfile(filepath="/private/tmp/claude-501/s/100464600080/scratchpad/blend2/grip.blend")
G = json.load(open("/private/tmp/claude-501/s/100464600080/scratchpad/blend2/grip.json"))
bm = bpy.data.objects["Human"]; cyl = bpy.data.objects["Handle"]; sc = bpy.context.scene
sub = bm.modifiers.new("sub", 'SUBSURF'); sub.levels = sub.render_levels = 2
bpy.context.view_layer.objects.active = bm
bpy.ops.object.modifier_move_to_index(modifier="sub", index=0)
# hide everything but the right forearm/hand with a mask on a vertex group
names = {g.index: g.name for g in bm.vertex_groups}
keep = set(["lowerarm01.R","lowerarm02.R","wrist.R"] + [n for n in names.values() if n.endswith(".R") and ("finger" in n or "metacarpal" in n)])
vg = bm.vertex_groups.new(name="armkeep")
for v in bm.data.vertices:
    gs = {names[g.group]: g.weight for g in v.groups}
    if 'body' in gs and sum(w for n, w in gs.items() if n in keep) > 0.5: vg.add([v.index], 1.0, 'REPLACE')
mk = bm.modifiers.new("mask", 'MASK'); mk.vertex_group = "armkeep"
bpy.ops.object.modifier_move_to_index(modifier="mask", index=0)
mat = bpy.data.materials.new("skin"); mat.use_nodes = True; bsdf = mat.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Base Color"].default_value = (0.80, 0.52, 0.40, 1); bsdf.inputs["Roughness"].default_value = 0.45
bsdf.inputs["Subsurface Weight"].default_value = 0.25; bsdf.inputs["Subsurface Radius"].default_value = (1.0, 0.35, 0.2); bsdf.inputs["Subsurface Scale"].default_value = 0.05
bm.data.materials.clear(); bm.data.materials.append(mat)
cm = bpy.data.materials.new("handle"); cm.use_nodes = True; cm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.03, 0.03, 0.035, 1); cm.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.5
cyl.data.materials.append(cm)
C = Vector(G["axis"]["c"]); ax = Vector(G["axis"]["a"]); fx = Vector(G["frame"]["x"]); fy = Vector(G["frame"]["y"]); fn = Vector(G["frame"]["n"])
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 60
for nm, dirv in [("L", (0.4, 0.8, 0.6)), ("F", (-0.5, -0.3, 0.4))]:
    L = bpy.data.objects.new(nm, bpy.data.lights.new(nm, "AREA")); L.data.energy = 900 if nm == "L" else 300; L.data.size = 4
    L.location = C + Vector(dirv) * 8; L.rotation_euler = (C - L.location).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(L)
sc.world = bpy.data.worlds.new("w"); sc.world.use_nodes = True; sc.world.node_tree.nodes["Background"].inputs[0].default_value = (0.45, 0.47, 0.5, 1); sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
sc.render.engine = A.get('engine', 'BLENDER_EEVEE'); sc.render.resolution_x = 640; sc.render.resolution_y = 480
views = {"palm_side": -fn * 1.0 + ax * 0.0, "back": fn * 1.0 + fx * 0.2, "thumb": ax * -1.0 + fn * 0.3, "pinky": ax * 1.0 + fn * 0.2, "side_ref": -ax * 0.2 - fx * 1.0}
views.update({k: fx * v[0] + fy * v[1] + fn * v[2] for k, v in A.get("fv", {}).items()}); views = {k: v for k, v in views.items() if v.length > 1e-6}
tgt = C + fy * 0.2
for k, d in views.items():
    if A.get('only') and k not in A['only']: continue
    cam.location = tgt + d.normalized() * A.get('dist', 5.0)
    cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = "/private/tmp/claude-501/s/100464600080/scratchpad/blend2/v_%s.png" % k
    bpy.ops.render.render(write_still=True)
print("RENDERED")
