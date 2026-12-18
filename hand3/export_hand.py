import bpy, bmesh, json, struct, math, mathutils, sys
OUT = "/private/tmp/claude-501/s/100464600080/scratchpad/blend/out/"
import os; os.makedirs(OUT, exist_ok=True)
bm_obj = bpy.data.objects["Human"]; rig = bpy.data.objects["Human.rig"]
names = {g.index: g.name for g in bm_obj.vertex_groups}
BONES = ["lowerarm01.R", "lowerarm02.R", "wrist.R"]
for f in range(1, 6):
    if f > 1: BONES.append("metacarpal%d.R" % (f - 1))
for f in range(1, 6):
    for s in range(1, 4): BONES.append("finger%d-%d.R" % (f, s))
BONES = [b for b in BONES if b in rig.data.bones]
KEEP = set(BONES)

# ---- 1. isolate forearm + hand (body verts only)
bpy.context.view_layer.objects.active = bm_obj
bm_obj.select_set(True)
if bm_obj.data.shape_keys: bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
for m in list(bm_obj.modifiers):
    if m.type != 'ARMATURE': bm_obj.modifiers.remove(m)
me = bm_obj.data; body = bm_obj.vertex_groups["body"].index
b = bmesh.new(); b.from_mesh(me); dl = b.verts.layers.deform.active
kill = []
for v in b.verts:
    d = v[dl]; w = sum(wt for gi, wt in d.items() if names[gi] in KEEP)
    if body not in d or w < 0.5: kill.append(v)
bmesh.ops.delete(b, geom=kill, context='VERTS'); b.to_mesh(me); b.free()
print("ISOLATED", len(me.vertices))

# ---- 2. subdivide (applied, keeps vertex groups), put it before the armature
sub = bm_obj.modifiers.new("sub", 'SUBSURF'); sub.levels = 2; sub.render_levels = 2
bpy.ops.object.modifier_move_to_index(modifier="sub", index=0)
bpy.ops.object.modifier_apply(modifier="sub")
me = bm_obj.data; print("SUBDIV", len(me.vertices))

# ---- 3. cavity/dirt shading into a colour attribute
bpy.ops.object.mode_set(mode='VERTEX_PAINT')
if not me.color_attributes: me.color_attributes.new("Col", 'BYTE_COLOR', 'POINT')
bpy.ops.paint.vertex_color_dirt(blur_strength=1.0, blur_iterations=2, clean_angle=180, dirt_angle=0, dirt_only=False)
bpy.ops.object.mode_set(mode='OBJECT')
col = me.color_attributes.active_color
dirt = [0.0] * len(me.vertices)
if col.domain == 'POINT':
    for i, c in enumerate(col.data): dirt[i] = c.color[0]
else:
    cnt = [0] * len(me.vertices)
    for li, l in enumerate(me.loops): dirt[l.vertex_index] += col.data[li].color[0]; cnt[l.vertex_index] += 1
    dirt = [d / max(1, c) for d, c in zip(dirt, cnt)]

# ---- 4. nails: distal finger segments, far half of the bone, dorsal-facing normals
names = {g.index: g.name for g in bm_obj.vertex_groups}
nail = [0.0] * len(me.vertices)
for f in range(1, 6):
    bn = "finger%d-3.R" % f; pb = rig.data.bones[bn]
    h = rig.matrix_world @ pb.head_local; t = rig.matrix_world @ pb.tail_local; ax = (t - h); L = ax.length; ax.normalize()
    # dorsal = bone local axis most opposite to the palm. Palm faces -Z for fingers 2-5 in rest (palms down); thumb uses its local Z.
    R = (rig.matrix_world.to_3x3() @ pb.matrix_local.to_3x3())
    zax = R.col[2].normalized(); xax = R.col[0].normalized()
    dors = zax if f == 1 else (zax if zax.z > abs(xax.z) else (xax if xax.z > 0 else -xax if -xax.z > zax.z else zax))
    if f > 1 and dors.z < 0: dors = -dors
    gi = bm_obj.vertex_groups[bn].index
    for v in me.vertices:
        w = 0
        for g in v.groups:
            if g.group == gi: w = g.weight
        if w < 0.5: continue
        p = bm_obj.matrix_world @ v.co; tt = (p - h).dot(ax) / L
        nd = (bm_obj.matrix_world.to_3x3() @ v.normal).normalized().dot(dors)
        if tt > 0.35 and nd > 0.35:
            nail[v.index] = max(nail[v.index], min(1.0, (nd - 0.35) / 0.3) * min(1.0, (tt - 0.35) / 0.15))
    print("NAILAXIS", f, tuple(round(x, 2) for x in dors))

# ---- 5. export (Blender Z-up -> three Y-up: (x, y, z) -> (x, z, -y))
def cv(v): return (v[0], v[2], -v[1])
me.calc_loop_triangles()
uvl = me.uv_layers.active.data if me.uv_layers else None
vuv = [(0.0, 0.0)] * len(me.vertices)
if uvl:
    for l in me.loops: vuv[l.vertex_index] = tuple(uvl[l.index].uv)
bidx = {n: i for i, n in enumerate(BONES)}
def remap(n):
    if n in bidx: return bidx[n]
    return 0  # upper arm etc. -> lowerarm01
pos = bytearray(); nor = bytearray(); uv = bytearray(); attr = bytearray(); si = bytearray(); sw = bytearray()
for v in me.vertices:
    p = cv(bm_obj.matrix_world @ v.co); n = cv((bm_obj.matrix_world.to_3x3() @ v.normal).normalized())
    pos += struct.pack('<3f', *p); nor += struct.pack('<3f', *n); uv += struct.pack('<2f', *vuv[v.index])
    attr += struct.pack('<2B', int(max(0, min(1, dirt[v.index])) * 255), int(nail[v.index] * 255))
    acc = {}
    for g in v.groups:
        nm = names[g.group]
        if nm in rig.data.bones and g.weight > 0: acc[remap(nm)] = acc.get(remap(nm), 0) + g.weight
    top = sorted(acc.items(), key=lambda kv: -kv[1])[:4]
    s = sum(w for _, w in top) or 1; top += [(0, 0)] * (4 - len(top))
    q = [int(round(w / s * 255)) for _, w in top]; q[0] += 255 - sum(q)
    si += struct.pack('<4B', *[k for k, _ in top]); sw += struct.pack('<4B', *q)
idx = bytearray()
for t in me.loop_triangles: idx += struct.pack('<3I', *t.vertices)
bones = []
for n in BONES:
    bo = rig.data.bones[n]; M = rig.matrix_world @ bo.matrix_local
    # convert the bone frame to Y-up world: C * M, C = rotate -90 deg about X
    C = mathutils.Matrix.Rotation(-math.pi / 2, 4, 'X'); W = C @ M
    par = bo.parent.name if bo.parent and bo.parent.name in bidx else None
    bones.append({"name": n, "parent": par, "m": [round(W[r][c], 6) for c in range(4) for r in range(4)],
                  "tail": [round(x, 5) for x in cv(rig.matrix_world @ bo.tail_local)]})
blob = pos + nor + uv + attr + si + sw + idx
open(OUT + "hand_mh.bin", "wb").write(blob)
meta = {"verts": len(me.vertices), "tris": len(me.loop_triangles), "bones": bones,
        "layout": ["pos f32x3", "nor f32x3", "uv f32x2", "attr u8x2 (cavity, nail)", "skinIndex u8x4", "skinWeight u8x4", "index u32x3"]}
json.dump(meta, open(OUT + "hand_mh.json", "w"))
print("EXPORTED", meta["verts"], meta["tris"], len(blob), "bones", len(bones))
