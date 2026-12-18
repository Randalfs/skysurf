#!/usr/bin/env python3
"""Pack glTF/GLB models into one game-ready pack: window.NaturePacks[name] = {meta, b64}.
Per model: positions f32x3, normals i8x3, uv f32x2 (textured) , material id u8 per vertex, indices u32.
Usage: pack.py out.js packname spec.json   (spec: [{"id":..,"file":..,"tex":optional jpg path,"maxTris":optional}])"""
import json, struct, sys, base64, math, os
def load(path):
    b = open(path, 'rb').read()
    if path.endswith('.glb'):
        n = struct.unpack('<I', b[12:16])[0]; d = json.loads(b[20:20 + n]); o = 20 + n
        ln = struct.unpack('<I', b[o:o + 4])[0]; bins = [b[o + 8:o + 8 + ln]]
    else:
        d = json.loads(b); base = os.path.dirname(path); bins = [open(os.path.join(base, bf['uri']), 'rb').read() for bf in d['buffers']]
    return d, bins
CT = {5120: ('b', 1), 5121: ('B', 1), 5122: ('h', 2), 5123: ('H', 2), 5125: ('I', 4), 5126: ('f', 4)}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def acc(d, bins, i):
    a = d['accessors'][i]; bv = d['bufferViews'][a['bufferView']]; f, sz = CT[a['componentType']]; nc = NC[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); stride = bv.get('byteStride', sz * nc); buf = bins[bv.get('buffer', 0)]
    out = []
    for k in range(a['count']):
        v = struct.unpack_from('<' + f * nc, buf, off + k * stride); out.append(v if nc > 1 else v[0])
    if a.get('normalized') and f in 'bBhH':
        m = {'b': 127., 'B': 255., 'h': 32767., 'H': 65535.}[f]; out = [tuple(x / m for x in v) if nc > 1 else v / m for v in out]
    return out
def mmul(a, b): return [sum(a[r + 4 * k] * b[k + 4 * c] for k in range(4)) for c in range(4) for r in range(4)]  # column-major
def trs(n):
    if 'matrix' in n: return n['matrix']
    t = n.get('translation', [0, 0, 0]); q = n.get('rotation', [0, 0, 0, 1]); s = n.get('scale', [1, 1, 1]); x, y, z, w = q
    r = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, 0, 0, 0, 1]
    for c in range(3):
        for rr in range(3): r[c * 4 + rr] *= s[c]
    r[12], r[13], r[14] = t; return r
def xf(m, p, w=1): return tuple(m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r] * w for r in range(3))
def model(path, mats, meshFilter=None):
    d, bins = load(path); P, N, U, M, I = [], [], [], [], []
    def walk(ni, pm):
        n = d['nodes'][ni]; m = mmul(pm, trs(n))
        if 'mesh' in n and (meshFilter is None or d['meshes'][n['mesh']].get('name', '') in meshFilter or n.get('name', '') in meshFilter):
            for pr in d['meshes'][n['mesh']]['primitives']:
                at = pr['attributes']; base = len(P); pos = acc(d, bins, at['POSITION'])
                nor = acc(d, bins, at['NORMAL']) if 'NORMAL' in at else [(0, 1, 0)] * len(pos)
                uv = acc(d, bins, at['TEXCOORD_0']) if 'TEXCOORD_0' in at else [(0, 0)] * len(pos)
                mt = d['materials'][pr['material']] if 'material' in pr else {'name': '_default'}
                key = mt.get('name', '_default')
                if key not in mats: mats[key] = [round(x, 4) for x in mt.get('pbrMetallicRoughness', {}).get('baseColorFactor', [1, 1, 1, 1])[:3]]
                mid = list(mats).index(key)
                for p_, n_, u_ in zip(pos, nor, uv):
                    P.append(xf(m, p_)); nn = xf(m, n_, 0); l = math.sqrt(sum(c * c for c in nn)) or 1; N.append(tuple(c / l for c in nn)); U.append(u_); M.append(mid)
                idx = acc(d, bins, pr['indices']) if 'indices' in pr else list(range(len(pos)))
                I.extend(base + k for k in idx)
        for c in n.get('children', []): walk(c, m)
    sc = d['scenes'][d.get('scene', 0)]
    for r in sc['nodes']: walk(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
    return P, N, U, M, I
def main():
    out, name, spec = sys.argv[1], sys.argv[2], json.load(open(sys.argv[3]))
    mats = {}; blob = bytearray(); meta = {'name': name, 'models': [], 'mats': None}
    for s in spec:
        if 'parts' in s:
            P, N, U, M, I = [], [], [], [], []
            for pt in s['parts']:
                loc = {}
                p2, n2, u2, m2, i2 = model(pt['file'], loc, pt.get('meshes'))
                names = list(loc); ren = pt.get('rename', {})
                for nm in names:
                    key = ren.get(nm, nm)
                    if key not in mats: mats[key] = loc[nm]
                sx, sy, sz = (pt.get('s', 1),) * 3 if not isinstance(pt.get('s', 1), list) else pt['s']
                ax, ay, az = pt.get('at', [0, 0, 0]); rx = pt.get('rx', 0); ry = pt.get('ry', 0)
                cx_, sx_ = math.cos(rx), math.sin(rx); cy_, sy_ = math.cos(ry), math.sin(ry)
                def tr(v, w):
                    x, y, z = v[0] * (sx if w else 1), v[1] * (sy if w else 1), v[2] * (sz if w else 1)
                    if not w: x, y, z = v[0] / sx, v[1] / sy, v[2] / sz
                    y, z = y * cx_ - z * sx_, y * sx_ + z * cx_
                    x, z = x * cy_ + z * sy_, -x * sy_ + z * cy_
                    return (x + ax, y + ay, z + az) if w else (x, y, z)
                base = len(P)
                for v, nn, uu, mm in zip(p2, n2, u2, m2):
                    P.append(tr(v, 1)); q = tr(nn, 0); l = math.sqrt(sum(c * c for c in q)) or 1; N.append(tuple(c / l for c in q)); U.append(uu)
                    M.append(list(mats).index(ren.get(names[mm], names[mm])))
                if rx: i2 = [i2[k + d] for k in range(0, len(i2), 3) for d in (0, 2, 1)] if (sx * sy * sz < 0) else i2
                I.extend(base + k for k in i2)
        else:
            P, N, U, M, I = model(s['file'], mats, s.get('meshes'))
        if not P: print('EMPTY', s['id']); continue
        mn = [min(p[k] for p in P) for k in range(3)]; mx = [max(p[k] for p in P) for k in range(3)]
        sc = s.get('scale', 1.0)
        # normalise: base at y=0, centred in xz
        cx, cz = (mn[0] + mx[0]) / 2, (mn[2] + mx[2]) / 2
        P = [((p[0] - cx) * sc, (p[1] - mn[1]) * sc, (p[2] - cz) * sc) for p in P]
        ent = {'id': s['id'], 'nv': len(P), 'ni': len(I), 'tex': s.get('texId'), 'h': round((mx[1] - mn[1]) * sc, 4), 'w': round(max(mx[0] - mn[0], mx[2] - mn[2]) * sc, 4)}
        def put(fmt, vals):
            global_off = len(blob); 
            while len(blob) % 4: blob.append(0)
            o = len(blob); blob.extend(struct.pack('<' + fmt * len(vals), *vals)); return o
        ent['p'] = put('f', [c for p in P for c in p])
        ent['n'] = put('b', [max(-127, min(127, int(round(c * 127)))) for n in N for c in n])
        ent['uv'] = put('f', [c for u in U for c in u]) if s.get('texId') else -1
        ent['m'] = put('B', M)
        ent['i'] = put('I', I)
        meta['models'].append(ent); print(s['id'], 'v', len(P), 'tris', len(I) // 3)
    meta['mats'] = [{'name': k, 'c': v} for k, v in mats.items()]
    open(out, 'w').write('(window.NaturePacks=window.NaturePacks||{})[' + json.dumps(name) + ']={meta:' + json.dumps(meta, separators=(',', ':')) + ',b64:"' + base64.b64encode(bytes(blob)).decode() + '"};\n')
    print('bytes', len(blob), '->', os.path.getsize(out))
main()
