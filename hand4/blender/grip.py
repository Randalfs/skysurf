import bpy, mathutils, math, sys, json
from mathutils import Vector, Matrix
A = json.loads(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else {}
bpy.ops.wm.open_mainfile(filepath="/private/tmp/claude-501/s/100464600080/scratchpad/blend/human.blend")
rig = bpy.data.objects["Human.rig"]; bm = bpy.data.objects["Human"]; MW = rig.matrix_world
for m in list(bm.modifiers):
    if m.type != 'ARMATURE': bm.modifiers.remove(m)
if bm.data.shape_keys:
    bpy.context.view_layer.objects.active = bm; bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
dg = bpy.context.evaluated_depsgraph_get()
names = {g.index: g.name for g in bm.vertex_groups}; body = bm.vertex_groups["body"].index
def kids(n):
    out = [n]
    for c in rig.data.bones[n].children_recursive: out.append(c.name)
    return set(out)
def verts_of(bones, thr=0.4):
    res = []
    for v in bm.data.vertices:
        gs = {names[g.group]: g.weight for g in v.groups}
        if 'body' not in gs: continue
        if sum(w for n, w in gs.items() if n in bones) > thr: res.append(v.index)
    return res
def H(n): return MW @ rig.pose.bones[n].head
def T(n): return MW @ rig.pose.bones[n].tail
def upd(): bpy.context.view_layer.update()
def world_verts(idx):
    ev = bm.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ev.to_mesh()
    W = bm.matrix_world; out = [W @ me.vertices[i].co for i in idx]; ev.to_mesh_clear(); return out
for pb in rig.pose.bones: pb.rotation_mode = 'XYZ'
upd()
# ---- hand frame (rest)
y = (H('finger3-1.R') - H('wrist.R')).normalized()
n = sum(((MW.to_3x3() @ rig.data.bones['finger%d-1.R' % f].matrix_local.to_3x3()).col[2] for f in range(2, 6)), Vector()).normalized()
n = (n - y * n.dot(y)).normalized(); x = y.cross(n).normalized()
if x.dot(H('finger2-1.R') - H('finger5-1.R')) < 0: x = -x
print("FRAME y", y, "n", n, "x", x)
R = A.get('R', 0.15); FR = A.get('fr', 0.0)
# axis: from index side to pinky side, pinky end tilted toward the wrist
tilt = math.radians(A.get('tilt', 22))
ax = (-x * math.cos(tilt) - y * math.sin(tilt)).normalized()
mcp = sum((H('finger%d-1.R' % f) for f in range(2, 6)), Vector()) / 4
P0 = mcp - y * A.get('down', 0.28)
palm = verts_of(set(['wrist.R', 'metacarpal1.R', 'metacarpal2.R', 'metacarpal3.R', 'metacarpal4.R']) , 0.5)
pv = world_verts(palm)
def dax(p, c): d = p - c; return (d - ax * d.dot(ax)).length
# push the axis out along the palm normal until palm verts are clear (allow slight soft-tissue squash)
off = 0.0
for it in range(200):
    c = P0 + n * off
    if min(dax(p, c) for p in pv) >= R - A.get('squash', 0.02): break
    off += 0.01
C = P0 + n * off
print("AXIS C", C, "off", off)
def pen(idx, c=C):
    return sum(1 for p in world_verts(idx) if dax(p, c) < R - 0.004) > A.get('allow', 2)
# ---- fingers: close all three joints together (grasp closing); a joint freezes when its segment or anything past it touches
from mathutils import Quaternion
LIM = [95, 110, 85]
def flex_axis(bn, nn):
    b = rig.data.bones[bn]; R3 = MW.to_3x3() @ b.matrix_local.to_3x3()
    d = (MW @ b.tail_local - MW @ b.head_local).normalized(); nn = (nn - d * nn.dot(d)).normalized()
    return (R3.inverted() @ d.cross(nn)).normalized()
for pb in rig.pose.bones:
    if 'finger' in pb.name and not pb.name.startswith('finger1'): pb.rotation_mode = 'QUATERNION'
pose = {}
STEP = math.radians(A.get('step', 1.5))
for f in range(2, 6):
    bns = ['finger%d-%d.R' % (f, s) for s in (1, 2, 3)]
    axes = [flex_axis(bn, n) for bn in bns]
    sub = [verts_of(kids(bn), 0.5) for bn in bns]
    base = [sum(1 for p in world_verts(sub[j]) if dax(p, C) < R - A.get('soft', 0.03)) for j in range(3)]
    ang = [0.0, 0.0, 0.0]; frozen = [False] * 3
    for it in range(200):
        if all(frozen): break
        for j in range(3):
            if frozen[j]: continue
            ang[j] += STEP; rig.pose.bones[bns[j]].rotation_quaternion = Quaternion(axes[j], ang[j]); upd()
            c = sum(1 for p in world_verts(sub[j]) if dax(p, C) < R - A.get('soft', 0.03))
            if c > base[j] + A.get('allow', 2) or ang[j] > math.radians(LIM[j]):
                ang[j] -= STEP; rig.pose.bones[bns[j]].rotation_quaternion = Quaternion(axes[j], ang[j]); upd(); frozen[j] = True
    for j in range(3): pose[bns[j]] = (axes[j], ang[j])
for bn, (axv, an) in pose.items():
    rig.pose.bones[bn].rotation_quaternion = Quaternion(axv, an + math.radians(A.get('press', 3)))
upd()
print("FINGERS", {k: round(math.degrees(v[1])) for k, v in pose.items()})
# ---- thumb: search CMC rotation + flex so the tip rests on the index middle phalanx, clear of the handle
tgt = (H('finger2-2.R') + T('finger2-2.R')) / 2
out_dir = tgt - C; out_dir = (out_dir - ax * out_dir.dot(ax)).normalized()
tgt = tgt + out_dir * A.get('thumbOut', 0.14) + ax * A.get('thumbAlong', 0.0)
if A.get('thumbFwd'):   # thumb lying forward along the side of the handle, toward the blade (first-person knife grip)
    sd = H('finger1-1.R') - C; sd = (sd - ax * sd.dot(ax)).normalized()
    sd = (sd * math.cos(math.radians(A.get('thumbSpin', 0))) + ax.cross(sd) * math.sin(math.radians(A.get('thumbSpin', 0)))).normalized()
    tgt = C - ax * A['thumbFwd'] + sd * (R + A.get('thumbR', 0.075))
tb = [rig.pose.bones['finger1-%d.R' % s] for s in (1, 2, 3)]
thumb_v = verts_of(kids('finger1-1.R'), 0.5)
def setT(rx, ry, rz, fl):
    tb[0].rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz)); tb[1].rotation_euler = (math.radians(fl), 0, 0); tb[2].rotation_euler = (math.radians(fl * 1.1), 0, 0); upd()
cands = []
for rx in range(-60, 61, 10):
    for ry in range(-60, 61, 15):
        for rz in range(-60, 61, 10):
            for fl in range(0, A.get('thumbFlMax', 60) + 1, 5 if A.get('thumbFlMax', 60) < 40 else 15):
                setT(rx, ry, rz, fl); d = (T('finger1-3.R') - tgt).length
                # keep the pad (not the side) on the target: mid-thumb should also stay outside the handle
                cands.append((d, rx, ry, rz, fl))
cands.sort(); best = None
for d, rx, ry, rz, fl in cands[:25]:
    setT(rx, ry, rz, fl); p = sum(1 for q in world_verts(thumb_v) if dax(q, C) < R - 0.03)
    sc2 = d + p * 0.01
    if best is None or sc2 < best[0]: best = (sc2, rx, ry, rz, fl, p)
_, rx, ry, rz, fl, p = best
for it in range(3):
    for dv in [(3,0,0,0),(-3,0,0,0),(0,3,0,0),(0,-3,0,0),(0,0,3,0),(0,0,-3,0),(0,0,0,3),(0,0,0,-3)]:
        c2 = (rx+dv[0], ry+dv[1], rz+dv[2], min(A.get('thumbFlMax', 60), max(0, fl+dv[3]))); setT(*c2)
        d = (T('finger1-3.R') - tgt).length; pp = sum(1 for q in world_verts(thumb_v) if dax(q, C) < R - 0.03)
        if d + pp * 0.01 < best[0]: best = (d + pp * 0.01, *c2, pp); rx, ry, rz, fl = c2
setT(rx, ry, rz, fl)
print("THUMB", best)
json.dump({"pose": {pb.name: (list(pb.rotation_quaternion) if pb.rotation_mode == 'QUATERNION' else list(pb.rotation_euler)) for pb in rig.pose.bones if pb.name.endswith('.R') and ('finger' in pb.name)},
           "axis": {"c": list(C), "a": list(ax), "R": R}, "frame": {"x": list(x), "y": list(y), "n": list(n)}}, open("grip.json", "w"))
# handle mesh for previews/bakes
bpy.ops.mesh.primitive_cylinder_add(radius=R, depth=1.6, vertices=48, location=C)
cyl = bpy.context.active_object; cyl.name = 'Handle'; cyl.rotation_euler = Vector((0, 0, 1)).rotation_difference(ax).to_euler()
bpy.ops.wm.save_as_mainfile(filepath="/private/tmp/claude-501/s/100464600080/scratchpad/blend2/grip.blend")
print("SAVED")
