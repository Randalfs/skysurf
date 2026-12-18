# Export the downloaded FPS arms (right arm, knife grip) for the game: camera-space skinned mesh + baked bone clips.
import bpy, bmesh, json, math, struct, sys, os
from mathutils import Vector, Matrix, Euler
A = json.loads(sys.argv[sys.argv.index('--') + 1]) if '--' in sys.argv else {}
F = "/private/tmp/claude-501/s/100464600080/scratchpad/fists/"; OUT = A.get('out', F + "h5out/"); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=F + "fists.blend")
sc = bpy.context.scene
for n in ("Background_Background_0", "Icosphere"):
    o = bpy.data.objects.get(n)
    if o: bpy.data.objects.remove(o, do_unlink=True)
arm = bpy.data.objects["Object_6"]; mesh = bpy.data.objects["Object_9"]; MA = arm.matrix_world; MM = mesh.matrix_world
def base(n): return n.split('_0')[0] if '_0' in n else n
def PB(n):
    for b in arm.pose.bones:
        if base(b.name) == n: return b
def set_action(name, frame):
    act = bpy.data.actions["rig|" + name]; ad = arm.animation_data or arm.animation_data_create(); ad.action = act
    if act.slots: ad.action_slot = act.slots[0]
    sc.frame_set(int(frame))
# ---- trim mesh: right forearm + hand only
gn = {g.index: g.name for g in mesh.vertex_groups}
KEEPK = ("forearm", "hand", "f_", "thumb", "palm")
b2 = bmesh.new(); b2.from_mesh(mesh.data); dl = b2.verts.layers.deform.active
cut = [v for v in b2.verts if sum(w for g, w in v[dl].items() if any(k in gn[g] for k in KEEPK)) < A.get('keepW', 0.6)
       or sum(w for g, w in v[dl].items() if '.L' in gn[g]) > 0.5]
bmesh.ops.delete(b2, geom=cut, context='VERTS'); bmesh.ops.triangulate(b2, faces=b2.faces[:]); b2.to_mesh(mesh.data); b2.free()
me = mesh.data; print("KEPT", len(me.vertices), len(me.polygons))
# ---- camera (same framing as the render): camera space = game weapon space (x right, y up, -z forward)
pos = Vector(A.get('pos', (0.03, -0.02, 1.53))); tgt = Vector(A.get('tgt', (0.02, -0.6, 1.4)))
q = (tgt - pos).to_track_quat('-Z', 'Y'); C = Matrix.Translation(pos) @ q.to_matrix().to_4x4(); Ci = C.inverted()
# ---- grip overrides
fistAct, fistFr = A.get('fistFrom', ['Punch_R', 8])
set_action(fistAct, fistFr)
FING = lambda n: base(n).endswith('.R') and any(k in n for k in ('f_', 'thumb', 'palm'))
FIST = {b.name: b.matrix_basis.copy() for b in arm.pose.bones if FING(b.name)}
ROT = {k: Euler([math.radians(x) for x in v]).to_matrix().to_4x4() for k, v in A.get('boneRot', {"DEF-forearm.R.001": [0, 70, 0], "DEF-hand.R": [0, 0, -30]}).items()}
def apply_overrides(fist=True):
    store = {b.name: b.matrix_basis.copy() for b in arm.pose.bones}
    arm.animation_data.action = None
    for b in arm.pose.bones: b.matrix_basis = store[b.name]
    for b in arm.pose.bones:
        if fist and b.name in FIST: b.matrix_basis = FIST[b.name]
        r = ROT.get(base(b.name))
        if r is not None: b.matrix_basis = b.matrix_basis @ r
    bpy.context.view_layer.update()
# ---- bones that skin the kept vertices
used = set()
for v in me.vertices:
    for g in v.groups:
        if g.weight > 0.001: used.add(gn[g.group])
bones = sorted(used); bi = {n: i for i, n in enumerate(bones)}
print("BONES", len(bones))
rest = []
for n in bones:
    b = arm.data.bones[n]; R = Ci @ MA @ b.matrix_local; rest.append(R.inverted())
def m34(M): return [M[r][c] for c in range(4) for r in range(3)]   # column-major 3x4 (three.js Matrix4 elements minus last row)
# ---- vertex buffers (split by UV)
uvl = me.uv_layers.active.data
P = []; N = []; U = []; SI = []; SW = []; I = []; key = {}
for poly in me.polygons:
    for li in poly.loop_indices:
        l = me.loops[li]; vi = l.vertex_index; uv = tuple(round(c, 5) for c in uvl[li].uv); k = (vi, uv)
        if k not in key:
            key[k] = len(P) // 3; v = me.vertices[vi]
            p = Ci @ (MM @ v.co); nn = (Ci.to_3x3() @ (MM.to_3x3() @ v.normal)).normalized()
            P += p[:]; N += nn[:]; U += [uv[0], 1 - uv[1]]
            gs = sorted(((g.weight, bi[gn[g.group]]) for g in v.groups if gn[g.group] in bi and g.weight > 0.001), reverse=True)[:4]
            s = sum(w for w, _ in gs) or 1; gs += [(0, 0)] * (4 - len(gs))
            SI += [j for _, j in gs]; SW += [w / s for w, _ in gs]
        I.append(key[k])
print("VERTS", len(P) // 3, "TRIS", len(I) // 3)
# ---- clips
fps = sc.render.fps / sc.render.fps_base
CLIPS = A.get('clips', [["Equip", True], ["Idle", True], ["Inspect", True], ["Punch_R", False], ["Walk", True], ["Unequip", True]])
clips = {}; frames = []
hand_i = bi.get(PB('DEF-hand.R').name)
for name, fist in CLIPS:
    act = bpy.data.actions["rig|" + name]; f0, f1 = int(act.frame_range[0]), int(act.frame_range[1])
    start = len(frames) // (12 * len(bones))
    for f in range(f0, f1 + 1):
        set_action(name, f); apply_overrides(fist)
        for n in bones: frames += m34(Ci @ MA @ arm.pose.bones[n].matrix)
    clips[name] = {"start": start, "count": f1 - f0 + 1, "fps": fps}
    print("CLIP", name, f1 - f0 + 1)
# ---- knife socket relative to the hand bone (from the Idle grip pose)
set_action("Idle", 30); apply_overrides(True)
cs = []
for f in ('index', 'middle', 'ring', 'pinky'):
    b1 = PB('DEF-f_%s.01.R' % f); b2_ = PB('DEF-f_%s.02.R' % f); b3 = PB('DEF-f_%s.03.R' % f)
    cs.append(((MA @ b1.head) + (MA @ b2_.tail) + (MA @ b3.tail)) / 3)
ax = (cs[0] - cs[-1]).normalized(); c = sum(cs, Vector()) / 4
hb = PB('DEF-hand.R'); hdir = ((MA @ hb.tail) - (MA @ hb.head)).normalized()
up = (hdir - ax * hdir.dot(ax)).normalized()
Zk = -ax; Yk = up; Xk = Yk.cross(Zk).normalized()
G = Matrix.Translation(c) @ Matrix((Xk, Yk, Zk)).transposed().to_4x4()
Gl = (Ci @ MA @ hb.matrix).inverted() @ (Ci @ G)
# ---- textures
mt = bpy.data.materials["Arms"]; nt = mt.node_tree; tex = {}
for lk in nt.links:
    if lk.from_node.type == 'TEX_IMAGE':
        to = lk.to_socket.name; tn = lk.to_node.type; tex.setdefault(lk.from_node.image.name, []).append(tn + ':' + to)
print("TEXLINKS", tex)
def find_img(pred):
    for im, uses in tex.items():
        if any(pred(u) for u in uses): return bpy.data.images[im]
alb = find_img(lambda u: 'Base Color' in u or 'Color1' in u or 'A' == u.split(':')[1]) or bpy.data.images.get('Image_0')
nor = find_img(lambda u: u.startswith('NORMAL_MAP'))
def save(im, name, q=90):
    if not im: return None
    im2 = im.copy(); im2.scale(A.get('texRes', 2048), A.get('texRes', 2048))
    sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = q
    im2.save_render(OUT + name); return name
ta = save(alb, "albedo.jpg"); tnm = save(nor, "normal.jpg", 92)
print("TEX", alb and alb.name, nor and nor.name)
# ---- write
nb = len(bones)
blob = (struct.pack('<%df' % len(P), *P) + struct.pack('<%df' % len(N), *N) + struct.pack('<%df' % len(U), *U) +
        struct.pack('<%dH' % len(SI), *SI) + struct.pack('<%df' % len(SW), *SW) + struct.pack('<%dI' % len(I), *I) +
        struct.pack('<%df' % (12 * nb), *[x for M in rest for x in m34(M)]) + struct.pack('<%df' % len(frames), *frames))
open(OUT + "hand5.bin", "wb").write(blob)
meta = {"verts": len(P) // 3, "tris": len(I) // 3, "bones": nb, "boneNames": [base(n) for n in bones], "hand": hand_i,
        "clips": clips, "frames": len(frames) // (12 * nb), "socket": m34(Gl), "albedo": ta, "normal": tnm,
        "layout": "pos f32x3, nor f32x3, uv f32x2, skinIndex u16x4, skinWeight f32x4, index u32, boneInverse f32x12/bone, frames f32x12/bone/frame",
        "credit": "Fists (2025) | First Person Animations by 1Matzh (CC BY 4.0), based on Adult Male Arms and Hands by NoneCG"}
json.dump(meta, open(OUT + "hand5.json", "w"))
print("EXPORTED", len(blob), meta["frames"])
# The game loads hand5/hand5_data.js (base64 of hand5.bin + meta): build it from h5out with
#   python3 -c "import base64,json;m=json.load(open('hand5.json'));b=open('hand5.bin','rb').read();open('hand5_data.js','w').write('window.Hand5Data={meta:'+json.dumps(m)+',b64:\"'+base64.b64encode(b).decode()+'\"};\n')"
