import bpy, bmesh, json, math, struct, sys, os
from mathutils import Vector, Matrix, kdtree
A = json.loads(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else {}
D = "/private/tmp/claude-501/s/100464600080/scratchpad/blend2/"; OUT = D + "out/"; os.makedirs(OUT, exist_ok=True)
RES = A.get('res', 2048)
bpy.ops.wm.open_mainfile(filepath=D + "grip.blend")
G = json.load(open(D + "grip.json"))
sc = bpy.context.scene; bm = bpy.data.objects["Human"]; rig = bpy.data.objects["Human.rig"]; cyl = bpy.data.objects["Handle"]; MW = rig.matrix_world
names = {g.index: g.name for g in bm.vertex_groups}
keep = set(["lowerarm01.R", "lowerarm02.R", "wrist.R"] + [n for n in names.values() if n.endswith(".R") and ("finger" in n or "metacarpal" in n)])
vg = bm.vertex_groups.new(name="armkeep")
for v in bm.data.vertices:
    gs = {names[g.group]: g.weight for g in v.groups}
    if 'body' in gs and sum(w for n, w in gs.items() if n in keep) > 0.5: vg.add([v.index], 1.0, 'REPLACE')
bpy.context.view_layer.objects.active = bm
mk = bm.modifiers.new("mask", 'MASK'); mk.vertex_group = "armkeep"; bpy.ops.object.modifier_move_to_index(modifier="mask", index=0)
sub = bm.modifiers.new("sub", 'SUBSURF'); sub.levels = sub.render_levels = A.get('sub', 2); bpy.ops.object.modifier_move_to_index(modifier="sub", index=1)
bpy.context.view_layer.update()
ev = bm.evaluated_get(bpy.context.evaluated_depsgraph_get())
me = bpy.data.meshes.new_from_object(ev); me.transform(bm.matrix_world)
ob = bpy.data.objects.new("HandStatic", me); sc.collection.objects.link(ob)
bm.hide_render = True; bm.hide_set(True)
# trim the forearm: the sleeve covers everything past ~55% of the way to the elbow
W0 = MW @ rig.pose.bones['wrist.R'].head; E0 = MW @ rig.pose.bones['lowerarm01.R'].head; fa = (E0 - W0); FL = fa.length; fa.normalize()
b2 = bmesh.new(); b2.from_mesh(me)
bmesh.ops.delete(b2, geom=[v for v in b2.verts if (v.co - W0).dot(fa) > FL * A.get('trim', 0.55)], context='VERTS'); b2.to_mesh(me); b2.free()
print("STATIC", len(me.vertices), len(me.polygons))
# ---- per-vertex masks from the posed bones: nail, free edge, redness
def PH(n): return MW @ rig.pose.bones[n].head
def PT(n): return MW @ rig.pose.bones[n].tail
def PR(n): return (MW @ rig.pose.bones[n].matrix).to_3x3().normalized()
C = Vector(G["axis"]["c"]); ax = Vector(G["axis"]["a"]); R = G["axis"]["R"]
nail = [0.0] * len(me.vertices); edge = [0.0] * len(me.vertices); red = [0.0] * len(me.vertices)
me.calc_normals_split() if hasattr(me, 'calc_normals_split') else None
for f in range(1, 6):
    bn = "finger%d-3.R" % f; h = PH(bn); t = PT(bn); L = (t - h).length; d = (t - h).normalized()
    # dorsal = away from the handle axis for fingers, away from palm for thumb: use the rest dorsal rotated by the pose
    R3 = PR(bn); cand = [R3.col[0], -R3.col[0], R3.col[2], -R3.col[2]]
    mid = (h + t) / 2; away = mid - C; away = (away - ax * away.dot(ax)).normalized()
    dors = max(cand, key=lambda c: c.dot(away)) if f > 1 else None
    if f == 1:
        # thumb nail faces away from the palm side; pick the axis most opposite to the index finger direction toward it
        to_idx = (PH('finger2-2.R') - mid).normalized(); dors = max(cand, key=lambda c: -abs(c.dot(d)) * 0 + c.dot(away) - 0.3 * c.dot(to_idx))
    dors = (dors - d * dors.dot(d)).normalized()
    for v in me.vertices:
        p = v.co; tt = (p - h).dot(d) / L
        if tt < 0.1 or tt > 1.6: continue
        radial = (p - h) - d * (p - h).dot(d)
        if radial.length > 0.13: continue
        nd = v.normal.dot(dors)
        m = max(0.0, min(1.0, (nd - 0.45) / 0.2)) * max(0.0, min(1.0, (tt - 0.38) / 0.08))
        if m > nail[v.index]: nail[v.index] = m; edge[v.index] = max(0.0, min(1.0, (tt - 0.95) / 0.12))
        # fingertip pad redness
        red[v.index] = max(red[v.index], max(0.0, min(1.0, (tt - 0.4) / 0.6)) * 0.6 * (1 - m))
for f in range(2, 6):
    for s in ("-1.R", "-2.R", "-3.R"):
        j = PH("finger%d%s" % (f, s))
        for v in me.vertices:
            dd = (v.co - j).length
            if dd < 0.14: red[v.index] = max(red[v.index], (1 - dd / 0.14) ** 1.5 * (0.9 if s == "-1.R" else 0.7))
cl = me.color_attributes.new("Mask", 'FLOAT_COLOR', 'POINT')
for i in range(len(me.vertices)): cl.data[i].color = (nail[i], edge[i], red[i], 1)
print("NAILVERTS", sum(1 for x in nail if x > 0.5))
# ---- bake UVs
me.uv_layers.new(name="bake"); me.uv_layers.active = me.uv_layers["bake"]
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004, area_weight=0.0, scale_to_bounds=True)
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.shade_smooth()
# ---- bake material
mat = bpy.data.materials.new("bakeSkin"); mat.use_nodes = True; nt = mat.node_tree; N = nt.nodes; Lk = nt.links
bsdf = N["Principled BSDF"]
attr = N.new("ShaderNodeVertexColor"); attr.layer_name = "Mask"
sep = N.new("ShaderNodeSeparateColor"); Lk.new(attr.outputs["Color"], sep.inputs[0])
tc = N.new("ShaderNodeTexCoord")
def noise(scale, detail=4, rough=0.55):
    n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = detail; n.inputs["Roughness"].default_value = rough
    Lk.new(tc.outputs["Object"], n.inputs["Vector"]); return n
def mix(a, b, fac, mode='MIX'):
    m = N.new("ShaderNodeMix"); m.data_type = 'RGBA'; m.blend_type = mode
    for s, v in ((6, a), (7, b)):
        if isinstance(v, tuple): m.inputs[s].default_value = v
        else: Lk.new(v, m.inputs[s])
    if isinstance(fac, float): m.inputs[0].default_value = fac
    else: Lk.new(fac, m.inputs[0])
    return m.outputs[2]
def ramp(src, a, b, ca, cb):
    r = N.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].position = a; r.color_ramp.elements[1].position = b
    r.color_ramp.elements[0].color = ca; r.color_ramp.elements[1].color = cb; Lk.new(src, r.inputs[0]); return r
SKIN = tuple(A.get('skin', (0.62, 0.36, 0.26, 1)))
mott = ramp(noise(9, 6).outputs["Fac"], 0.35, 0.7, (0.9, 0.88, 0.86, 1), (1.06, 1.0, 0.98, 1))
blot = ramp(noise(2.5, 3).outputs["Fac"], 0.4, 0.65, (1.0, 0.92, 0.9, 1), (0.97, 1.0, 1.02, 1))
base = mix(SKIN, mott.outputs[0], 1.0, 'MULTIPLY'); base = mix(base, blot.outputs[0], 1.0, 'MULTIPLY')
redc = mix(base, (0.66, 0.27, 0.22, 1), sep.outputs[2])
freck = ramp(noise(60, 2).outputs["Fac"], 0.62, 0.72, (1, 1, 1, 1), (0.86, 0.78, 0.74, 1))
redc = mix(redc, freck.outputs[0], 0.6, 'MULTIPLY')
NAIL = (0.86, 0.6, 0.55, 1); EDGE = (0.95, 0.9, 0.85, 1)
nailc = mix(NAIL, EDGE, sep.outputs[1])
col = mix(redc, nailc, sep.outputs[0])
Lk.new(col, bsdf.inputs["Base Color"])
# pores + fine wrinkles as bump (nails stay smooth)
por = N.new("ShaderNodeTexVoronoi"); por.inputs["Scale"].default_value = A.get('pore', 260); Lk.new(tc.outputs["Object"], por.inputs["Vector"])
por.feature = 'F1'; fine = noise(120, 8, 0.7)
pm = N.new("ShaderNodeMath"); pm.operation = 'MULTIPLY_ADD'; Lk.new(por.outputs["Distance"], pm.inputs[0]); pm.inputs[1].default_value = 0.6; Lk.new(fine.outputs["Fac"], pm.inputs[2])
inv = N.new("ShaderNodeMath"); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0; Lk.new(sep.outputs[0], inv.inputs[1])
bh = N.new("ShaderNodeMath"); bh.operation = 'MULTIPLY'; Lk.new(pm.outputs[0], bh.inputs[0]); Lk.new(inv.outputs[0], bh.inputs[1])
bump = N.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = A.get('bump', 0.35); bump.inputs["Distance"].default_value = A.get("bdist", 0.02)
Lk.new(bh.outputs[0], bump.inputs["Height"]); Lk.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
img_node = N.new("ShaderNodeTexImage"); N.active = img_node
ob.data.materials.clear(); ob.data.materials.append(mat)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = A.get('samples', 64)
sc.render.bake.margin = 16
def bake(kind, name, **kw):
    im = bpy.data.images.new(name, RES, RES, alpha=False, float_buffer=False); img_node.image = im
    if kind == 'NORMAL': im.colorspace_settings.name = 'Non-Color'
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type=kind, **kw)
    im.filepath_raw = OUT + name + ".png"; im.file_format = 'PNG'; im.save(); print("BAKED", name)
bake('DIFFUSE', 'albedo', pass_filter={'COLOR'})
bake('NORMAL', 'normal', normal_space='TANGENT')
sc.world = sc.world or bpy.data.worlds.new("w"); sc.cycles.samples = A.get('aosamples', 128)
sc.world.light_settings.distance = 0.5
bake('AO', 'ao')
# ---- export geometry: split by (vertex, bake uv), Y-up
def cv(v): return (v[0], v[2], -v[1])
uvl = me.uv_layers["bake"].data; me.calc_loop_triangles()
key2 = {}; P = []; Nn = []; U = []; M = []; I = []
for t in me.loop_triangles:
    for li in t.loops:
        l = me.loops[li]; vi = l.vertex_index; uv = tuple(round(c, 5) for c in uvl[li].uv)
        k = (vi, uv)
        if k not in key2:
            key2[k] = len(P) // 3; v = me.vertices[vi]; P += cv(v.co); Nn += cv(v.normal); U += uv; M += [nail[vi]]
        I.append(key2[k])
blob = struct.pack('<%df' % len(P), *P) + struct.pack('<%df' % len(Nn), *Nn) + struct.pack('<%df' % len(U), *U) + bytes(int(m * 255) for m in M) + struct.pack('<%dI' % len(I), *I)
open(OUT + "hand4.bin", "wb").write(blob)
def tipw(n): return list(cv(PT(n)))
meta = {"verts": len(P) // 3, "tris": len(I) // 3, "layout": ["pos f32x3", "nor f32x3", "uv f32x2", "nail u8", "index u32"],
        "axis": {"c": list(cv(C)), "a": list(cv(ax)), "R": R}, "wrist": list(cv(PH('wrist.R'))), "elbow": list(cv(PH('lowerarm01.R'))),
        "mid": list(cv(PH('lowerarm02.R'))), "tips": {k: tipw("finger%d-3.R" % i) for k, i in (("thumb", 1), ("index", 2), ("middle", 3), ("ring", 4), ("pinky", 5))},
        "frame": {k: list(cv(Vector(v))) for k, v in G["frame"].items()}}
json.dump(meta, open(OUT + "hand4.json", "w"))
bpy.ops.wm.save_as_mainfile(filepath=D + "baked.blend")
print("EXPORTED", meta["verts"], meta["tris"], len(blob))
