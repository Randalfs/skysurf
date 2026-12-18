/* Hand5: realistic first-person arm (artist model, rigged + animated), exported from Blender by hand5/blender/export_h5.py.
   Model: "Fists (2025) | First Person Animations" by 1Matzh, CC BY 4.0 (based on "Adult Male Arms and Hands" by NoneCG).
   Geometry and baked bone clips are in weapon-camera space, so the group sits at the weapon camera's origin. */
(function () {
  var BASE = 'hand5/', V = '?v=2';
  var Cfg = window.Hand5Cfg = window.Hand5Cfg || { kScale: 0.17, kOff: [0, 0, 0], pos: [0.01, -0.06, 0.01], tint: '#e9c3ae', fade: 0.12 };
  var D = null, P = null, TEX = null;
  function load() {
    if (P) return P;
    var src = window.Hand5Data ? Promise.resolve([window.Hand5Data.meta, (function (s) { var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; })(window.Hand5Data.b64)])
      : Promise.all([fetch(BASE + 'hand5.json' + V).then(function (r) { return r.json(); }), fetch(BASE + 'hand5.bin' + V).then(function (r) { return r.arrayBuffer(); })]);
    P = src.then(function (res) {
      var m = res[0], b = res[1], o = 0, nv = m.verts, nb = m.bones;
      function f32(n) { var a = new Float32Array(b, o, n); o += n * 4; return a; }
      var pos = f32(nv * 3), nor = f32(nv * 3), uv = f32(nv * 2);
      var si = new Uint16Array(b, o, nv * 4); o += nv * 8;
      var sw = f32(nv * 4), idx = new Uint32Array(b, o, m.tris * 3); o += m.tris * 12;
      var inv = f32(nb * 12), frames = f32(m.frames * nb * 12);
      D = { m: m, pos: pos, nor: nor, uv: uv, si: si, sw: sw, idx: idx, inv: inv, frames: frames };
      var L = new THREE.TextureLoader();
      TEX = { map: L.load(BASE + m.albedo + V), nrm: L.load(BASE + m.normal + V) };
      TEX.map.colorSpace = THREE.SRGBColorSpace; TEX.map.flipY = false; TEX.nrm.flipY = false;
      TEX.map.anisotropy = TEX.nrm.anisotropy = 8;
      return D;
    });
    return P;
  }
  function set12(e, src, k) {   // column-major 3x4 -> Matrix4.elements
    e[0] = src[k]; e[1] = src[k + 1]; e[2] = src[k + 2]; e[3] = 0;
    e[4] = src[k + 3]; e[5] = src[k + 4]; e[6] = src[k + 5]; e[7] = 0;
    e[8] = src[k + 6]; e[9] = src[k + 7]; e[10] = src[k + 8]; e[11] = 0;
    e[12] = src[k + 9]; e[13] = src[k + 10]; e[14] = src[k + 11]; e[15] = 1;
  }
  function create() {
    if (!D) return null;
    var m = D.m, nb = m.bones, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(D.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(D.nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(D.uv, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(D.si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(D.sw, 4));
    g.setIndex(new THREE.BufferAttribute(D.idx, 1));
    var mat = new THREE.MeshPhysicalMaterial({ map: TEX.map, normalMap: TEX.nrm, normalScale: new THREE.Vector2(1.4, 1.4), roughness: 0.62, envMapIntensity: 0.35, metalness: 0,
      sheen: 0.25, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffc9b0'), color: new THREE.Color(Cfg.tint) });
    // cheap subsurface: warm wrap light on the terminator
    mat.onBeforeCompile = function (sh) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>',
        '#include <lights_fragment_end>\n{ float ndv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.20, 0.06, 0.03) * (1.0 - ndv); }');
    };
    var group = new THREE.Group(); group.name = 'hand5';
    var bones = [], inv = [];
    for (var i = 0; i < nb; i++) {
      var bn = new THREE.Bone(); bn.name = m.boneNames[i]; bn.matrixAutoUpdate = false; group.add(bn); bones.push(bn);
      var M = new THREE.Matrix4(); set12(M.elements, D.inv, i * 12); inv.push(M);
    }
    var mesh = new THREE.SkinnedMesh(g, mat); mesh.frustumCulled = false; group.add(mesh);
    mesh.bind(new THREE.Skeleton(bones, inv), new THREE.Matrix4());
    var socket = new THREE.Object3D(); socket.matrixAutoUpdate = false; group.add(socket);
    var S = new THREE.Matrix4(); set12(S.elements, m.socket, 0);
    var h = { hand5: true, group: group, mesh: mesh, bones: bones, socket: socket, sock: S, clip: null, t: 0, cur: new Float32Array(nb * 12), from: new Float32Array(nb * 12), fade: 1 };
    pose(h, 'Equip', 0, false, true);
    return h;
  }
  function pose(h, clip, time, loop, snap) {
    var m = D.m, c = m.clips[clip], nb = m.bones; if (!c) return;
    if (h.clip !== clip) { h.from.set(h.cur); h.fade = snap ? 1 : 0; h.clip = clip; }
    var f = time * c.fps, f0 = Math.floor(f), a = f - f0, f1;
    if (loop) { f0 = ((f0 % c.count) + c.count) % c.count; f1 = (f0 + 1) % c.count; } else { f0 = Math.max(0, Math.min(f0, c.count - 1)); f1 = Math.min(f0 + 1, c.count - 1); if (f0 === c.count - 1) a = 0; }
    var A0 = (c.start + f0) * nb * 12, A1 = (c.start + f1) * nb * 12, fr = D.frames, cur = h.cur, from = h.from, w = h.fade;
    for (var i = 0; i < nb * 12; i++) { var v = fr[A0 + i] + (fr[A1 + i] - fr[A0 + i]) * a; cur[i] = w >= 1 ? v : from[i] + (v - from[i]) * w; }
    for (var b = 0; b < nb; b++) set12(h.bones[b].matrix.elements, cur, b * 12);
    h.socket.matrix.multiplyMatrices(h.bones[m.hand].matrix, h.sock);
  }
  // action: draw / idle / slash / stab / inspect ; k: 0..1 progress of the action
  var MAP = { draw: ['Equip', false], slash: ['Punch_R', false], stab: ['Punch_R', false], inspect: ['Inspect', false], idle: ['Idle', true] };
  var DUR = { draw: 0.6, slash: 0.42, stab: 0.42, inspect: 4.8 };
  function update(h, dt, action, k, idleT) {
    var mp = MAP[action] || MAP.idle, c = D.m.clips[mp[0]], len = c.count / c.fps;
    h.fade = Math.min(1, h.fade + dt / Cfg.fade);
    pose(h, mp[0], mp[1] ? idleT : k * len, mp[1]);
  }
  function fitKnife(obj) {   // place a knife model (blade along -Z) with its handle centred in the fist
    var bb = new THREE.Box3().setFromObject(obj), len = bb.max.z - bb.min.z, zc = bb.max.z - 0.2 * len, s = Cfg.kScale;
    var holder = new THREE.Group(); holder.add(obj); obj.position.set(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -zc);
    holder.scale.setScalar(s); holder.position.set(Cfg.kOff[0], Cfg.kOff[1], Cfg.kOff[2]); return holder;
  }
  function dispose(h) { h.mesh.geometry.dispose(); h.mesh.material.dispose(); }
  window.Hand5 = { load: load, ready: function () { return !!D; }, create: create, update: update, fitKnife: fitKnife, dispose: dispose, DUR: DUR };
})();
