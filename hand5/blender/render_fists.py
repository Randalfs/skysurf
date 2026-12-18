import bpy, json, sys, math
from mathutils import Vector, Matrix
A = json.loads(sys.argv[sys.argv.index('--') + 1]) if '--' in sys.argv else {}
F = "/private/tmp/claude-501/s/100464600080/scratchpad/fists/"
bpy.ops.wm.open_mainfile(filepath=F + "fists.blend")
sc = bpy.context.scene
for n in ("Background_Background_0", "Icosphere"):
    o = bpy.data.objects.get(n)
    if o: bpy.data.objects.remove(o, do_unlink=True)
arm = bpy.data.objects["Object_6"]; mesh = bpy.data.objects["Object_9"]
import bmesh
KEEPK = ("forearm", "hand", "f_", "thumb", "palm")
gn = {g.index: g.name for g in mesh.vertex_groups}
b2 = bmesh.new(); b2.from_mesh(mesh.data); dl = b2.verts.layers.deform.active
cut = [v for v in b2.verts if sum(w for g, w in v[dl].items() if any(k in gn[g] for k in KEEPK)) < A.get('keepW', 0.5)]
bmesh.ops.delete(b2, geom=cut, context='VERTS'); b2.to_mesh(mesh.data); b2.free(); print("CUT", len(cut))
def set_action(name, frame):
    act = bpy.data.actions["rig|" + name]
    ad = arm.animation_data or arm.animation_data_create(); ad.action = act
    try:
        if act.slots: ad.action_slot = act.slots[0]
    except Exception as e: print("slot?", e)
    sc.frame_set(int(frame))
if A.get('info'):
    camE = bpy.data.objects["Camera"]
    for nm in ("Camera", "Object_1065"):
        o = bpy.data.objects[nm]; print("CAMNODE", nm, o.matrix_world.translation[:], o.matrix_world.to_euler()[:], o.animation_data and o.animation_data.action)
    mw = mesh.matrix_world
    ev = mesh.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ev.to_mesh()
    pts = [mw @ v.co for v in me.vertices]; print("BBOX", [min(p[i] for p in pts) for i in range(3)], [max(p[i] for p in pts) for i in range(3)])
    for b in arm.pose.bones:
        if any(k in b.name for k in ("DEF-hand", "DEF-forearm", "DEF-f_index.01", "DEF-thumb.01", "DEF-upper_arm")): print("BONE", b.name, (arm.matrix_world @ b.head)[:])
    print("CAMS", [o.name for o in bpy.data.objects if o.type == 'CAMERA'])
    sys.exit(0)
set_action(A.get('action', 'Idle'), A.get('frame', 30))
if A.get('fistFrom'):
    FING = lambda n: n.split('_0')[0].endswith('.R') and any(k in n for k in ('f_', 'thumb', 'palm'))
    store = {b.name: b.matrix_basis.copy() for b in arm.pose.bones}
    set_action(A['fistFrom'][0], A['fistFrom'][1])
    fist = {b.name: b.matrix_basis.copy() for b in arm.pose.bones if FING(b.name)}
    arm.animation_data.action = None
    for b in arm.pose.bones: b.matrix_basis = store[b.name]
    for n, mb in fist.items(): arm.pose.bones[n].matrix_basis = mb
    for n, rot in A.get('boneRot', {}).items():   # extra tweaks: {"DEF-hand.R": [x,y,z] degrees}
        for b in arm.pose.bones:
            if b.name.split('_0')[0] == n:
                from mathutils import Euler
                b.matrix_basis = b.matrix_basis @ Euler([math.radians(v) for v in rot]).to_matrix().to_4x4()
    bpy.context.view_layer.update()
if A.get('hideL'):
    gn2 = {g.index: g.name for g in mesh.vertex_groups}
    b3 = bmesh.new(); b3.from_mesh(mesh.data); dl3 = b3.verts.layers.deform.active
    cutL = [v for v in b3.verts if sum(w for g, w in v[dl3].items() if '.L' in gn2[g]) > 0.5]
    bmesh.ops.delete(b3, geom=cutL, context='VERTS'); b3.to_mesh(mesh.data); b3.free()
    bpy.context.view_layer.update()
def PB(n):
    for b in arm.pose.bones:
        if b.name.split('_0')[0] == n: return b
if A.get('knife'):
    M = arm.matrix_world
    fing = ['index', 'middle', 'ring', 'pinky']
    cs = []
    for f in fing:
        b1 = PB('DEF-f_%s.01.R' % f); b2 = PB('DEF-f_%s.02.R' % f); b3_ = PB('DEF-f_%s.03.R' % f)
        cs.append(((M @ b1.head) + (M @ b2.tail) + (M @ b3_.tail)) / 3)
    ax = (cs[0] - cs[-1]).normalized()              # pinky -> index: blade side
    c = sum(cs, Vector()) / 4
    hand = PB('DEF-hand.R'); hdir = ((M @ hand.tail) - (M @ hand.head)).normalized()
    c = c - hdir * A.get('kBack', 0.0) + Vector(A.get('kOff', (0, 0, 0)))
    ax = (ax + Vector(A.get('kTilt', (0, 0, 0)))).normalized()
    print("KNIFE c", c[:], "ax", ax[:])
    def matl(name, col, metal, rough):
        mm = bpy.data.materials.new(name); mm.use_nodes = True; bb = mm.node_tree.nodes["Principled BSDF"]
        bb.inputs["Base Color"].default_value = col; bb.inputs["Metallic"].default_value = metal; bb.inputs["Roughness"].default_value = rough; return mm
    HL = A.get('hlen', 0.11); HR = A.get('hrad', 0.0135)
    bpy.ops.mesh.primitive_cylinder_add(radius=HR, depth=HL, vertices=40, location=c - ax * A.get('hShift', 0.012))
    hd = bpy.context.active_object; hd.rotation_euler = Vector((0, 0, 1)).rotation_difference(ax).to_euler(); hd.scale = (1, 0.8, 1)
    bv = hd.modifiers.new("b", 'BEVEL'); bv.width = 0.003; bv.segments = 4; bpy.ops.object.shade_smooth()
    hd.data.materials.append(matl("grip", (0.012, 0.012, 0.014, 1), 0, 0.42))
    end = c - ax * A.get('hShift', 0.012) + ax * HL / 2
    up = (hdir - ax * hdir.dot(ax)).normalized()     # blade edge plane: spine toward the fingers' direction
    side = ax.cross(up).normalized()
    BL = A.get('blade', 0.10); BW = A.get('bw', 0.02)
    bpy.ops.mesh.primitive_cube_add(size=1); bl = bpy.context.active_object
    for v in bl.data.vertices:
        z = v.co.z + 0.5; v.co.z = z
        if z > 0.45:
            k = (z - 0.45) / 0.55; v.co.y = v.co.y * (1 - k) + (-0.5) * k * 0.9
        v.co.x *= (1 - 0.6 * max(0, v.co.y + 0.2))   # edge thinner than spine
    R3 = Matrix((side, up, ax)).transposed()
    bl.matrix_world = Matrix.Translation(end) @ R3.to_4x4() @ Matrix.Diagonal((0.0025, BW, BL, 1))
    bl.data.materials.append(matl("steel", (0.85, 0.85, 0.87, 1), 1.0, A.get('steelR', 0.2)))
    bw2 = bl.modifiers.new("w", 'BEVEL'); bw2.width = 0.0006; bw2.segments = 2
# camera: follow the rig's own animated camera node (glTF camera looks down its local -Z)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
node = bpy.data.objects[A.get('camNode', 'Object_1065')]
cam.parent = node; cam.matrix_parent_inverse = Matrix(); cam.matrix_basis = Matrix()
cam.data.sensor_fit = 'VERTICAL'; cam.data.angle = math.radians(A.get('vfov', 55)); cam.data.clip_start = 0.01
if A.get('free'):   # free orbit camera instead
    cam.parent = None; tgt = Vector(A['tgt']); cam.location = Vector(A['pos'])
    cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = A.get('lens', 50)
# world + lights
sc.world = bpy.data.worlds.new("w"); sc.world.use_nodes = True; wn = sc.world.node_tree.nodes; wl = sc.world.node_tree.links
sky = wn.new("ShaderNodeTexSky")
try: sky.sky_type = 'NISHITA'; sky.sun_elevation = math.radians(A.get('sunEl', 30)); sky.sun_rotation = math.radians(A.get('sunRot', 200)); sky.sun_intensity = A.get('sun', 0.6)
except Exception as e: print("sky?", e)
wl.new(sky.outputs[0], wn["Background"].inputs[0]); wn["Background"].inputs[1].default_value = A.get('sky', 0.35)
# backdrop: simple room-ish ground + wall so it reads like the photo
if A.get('room', True):
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, A.get('floorZ', -1.6)))
    fl = bpy.context.active_object; m = bpy.data.materials.new("floor"); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (0.12, 0.075, 0.045, 1); b.inputs["Roughness"].default_value = 0.6; fl.data.materials.append(m)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = A.get('samples', 64); sc.cycles.use_denoising = True
sc.render.resolution_x = A.get('w', 1280); sc.render.resolution_y = A.get('h', 720)
try: sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception: pass
sc.view_settings.exposure = A.get('exposure', 0.0)
# skin: add subsurface to the artist material
mt = bpy.data.materials["Arms"]; bs = [n for n in mt.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]
bs.inputs["Subsurface Weight"].default_value = A.get('sss', 0.6); bs.inputs["Subsurface Radius"].default_value = (1.0, 0.35, 0.16)
bs.inputs["Subsurface Scale"].default_value = A.get('sssScale', 0.01)
sc.render.filepath = F + "r_%s.png" % A.get('tag', A.get('action', 'Idle'))
bpy.ops.render.render(write_still=True); print("RENDERED", sc.render.filepath)
