/* Hand4: the MakeHuman (CC0) forearm + hand posed in Blender around a real handle (grasp-closing solver, see
   hand4/blender/grip.py) and baked there: skin colour with mottling and redness, nails, pore normals and contact AO.
   Static mesh (the grip is baked into the geometry), so it is cheap to draw. Same interface as Hand3.create, so the
   hand2 glue, skins (bare tones; gloves stay on Hand3) and wrist animation work unchanged.
   Hand frame: wrist at the origin, +Y toward the fingers, +X toward the thumb, +Z palm normal. */
(function () {
  var T = window.THREE, D = window.Hand4Data; if (!T || !D) return;
  var CFG = window.Hand4Cfg = window.Hand4Cfg || { len: 0.62, roll: 2.356, rollAdd: 0, sleeveFrom: 0.16, sleeveTo: 1.5, sleeveFat: 1.12 };
  var BASE = (document.currentScript && document.currentScript.src || '').replace(/hand4\.js.*$/, '');
  var cache = null, tex = null, ROLLS = {};
  function V3(a) { return new T.Vector3(a[0], a[1], a[2]); }
  function decode() {
    if (cache) return cache;
    var bin = atob(D.b64), n = bin.length, buf = new ArrayBuffer(n), u8 = new Uint8Array(buf), i;
    for (i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
    var M = D.meta, V = M.verts, Tn = M.tris, o = 0;
    var pos = new Float32Array(buf.slice(o, o + V * 12)); o += V * 12;
    var nor = new Float32Array(buf.slice(o, o + V * 12)); o += V * 12;
    var uv = new Float32Array(buf.slice(o, o + V * 8)); o += V * 8;
    var nail = new Float32Array(V); for (i = 0; i < V; i++) nail[i] = u8[o + i] / 255; o += V;
    var idx = new Uint32Array(buf.slice(o, o + Tn * 12));
    var F = M.frame, X = V3(F.x), Y = V3(F.y), Z = V3(F.n), wr = V3(M.wrist);
    X.sub(Y.clone().multiplyScalar(X.dot(Y))).normalize(); Z.crossVectors(X, Y).normalize();
    var s = CFG.len / (M.restLen || 2.0434);   /* wrist -> middle fingertip with the hand open (MakeHuman units) */
    var H = new T.Matrix4().makeScale(s, s, s).multiply(new T.Matrix4().makeBasis(X, Y, Z).setPosition(wr).invert());
    var nm = new T.Matrix3().getNormalMatrix(H), v = new T.Vector3();
    for (i = 0; i < V; i++) { v.fromArray(pos, i * 3).applyMatrix4(H).toArray(pos, i * 3); v.fromArray(nor, i * 3).applyMatrix3(nm).normalize().toArray(nor, i * 3); }
    var tips = {}; for (var k in M.tips) tips[k] = V3(M.tips[k]).applyMatrix4(H);
    var C = V3(M.axis.c).applyMatrix4(H), A = V3(M.axis.a).transformDirection(H), E = V3(M.elbow).applyMatrix4(H);
    cache = { V: V, pos: pos, nor: nor, uv: uv, nail: nail, idx: idx, tips: tips, C: C, A: A, R: M.axis.R * s, elbow: E };
    return cache;
  }
  function loadTex() {
    if (tex) return tex;
    var L = new T.TextureLoader();
    function ld(f, srgb) { var t = L.load(BASE + f + '?v=2'); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
    tex = { map: ld('albedo.jpg', true), normal: ld('normal.jpg'), ao: ld('ao.jpg') };
    return tex;
  }
  var REF = new T.Color('#eab08c');
  function skinMat(tone, sss) {
    var t = loadTex();
    var m = new T.MeshPhysicalMaterial({
      name: 'hand4_skin', map: t.map, normalMap: t.normal, normalScale: new T.Vector2(0.6, -0.6), aoMap: t.ao, aoMapIntensity: 1,
      roughness: 0.5, metalness: 0, sheen: 0.35, sheenRoughness: 0.55, sheenColor: new T.Color('#ffc4a8'),
      clearcoat: 1, clearcoatRoughness: 0.1
    });
    var tint = new T.Color(1, 1, 1);
    if (tone) { var a = tone.clone(), r = REF.clone(); tint.setRGB(a.r / r.r, a.g / r.g, a.b / r.b); }
    m.color.copy(tint);
    var U = { uSSS: { value: sss == null ? 1 : sss } };
    m.customProgramCacheKey = function () { return 'hand4_skin_v1'; };
    m.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aNail; varying float vNail;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNail = aNail;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSSS; varying float vNail;')
        /* baked AO also darkens direct light a little: contact shadows between fingers and against the handle */
        .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= mix(1.0, texture2D(aoMap, vAoMapUv).r, 0.55);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.2, vNail);')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat = vNail; material.clearcoatRoughness = 0.07;')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' +
          '{ vec3 vd = normalize(vViewPosition); float rim = pow(1.0 - clamp(abs(dot(normal, vd)), 0.0, 1.0), 2.4);\n' +
          '  reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.36, 0.12, 0.08) * uSSS;\n' +
          '  reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.85, 0.3, 0.2) * rim * 0.45 * uSSS; }');
    };
    return m;
  }
  function create(opts) {
    opts = opts || {}; var c = decode(), mats = opts.materials || {};
    var U = mats.skin && mats.skin.userData && mats.skin.userData.h2U;
    var root = new T.Group(); root.name = 'hand4';
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(c.pos, 3)); g.setAttribute('normal', new T.BufferAttribute(c.nor, 3));
    g.setAttribute('uv', new T.BufferAttribute(c.uv, 2)); g.setAttribute('aNail', new T.BufferAttribute(c.nail, 1));
    g.setIndex(new T.BufferAttribute(c.idx, 1)); g.computeBoundingSphere();
    var skin = skinMat(U ? U.uBare.value : null, U ? U.uSSS.value || 1 : 1);
    var mesh = new T.Mesh(g, skin); mesh.name = 'hand4_skin'; mesh.frustumCulled = false; root.add(mesh);
    /* sleeve: fabric tube around the forearm from sleeveFrom to sleeveTo (fractions of wrist->elbow), cuff lip, folds */
    var sleeve = null, sg = null;
    if (opts.sleeve !== false) {
      var ax = c.elbow.clone().normalize(), AL = c.elbow.length(), u0 = new T.Vector3(0, 0, 1); u0.sub(ax.clone().multiplyScalar(u0.dot(ax))).normalize();
      var u1 = new T.Vector3().crossVectors(ax, u0), RINGS = 16, SEG = 40, rad = new Float32Array(RINGS + 1), pp = new T.Vector3(), i;
      for (i = 0; i < c.V; i++) {
        pp.fromArray(c.pos, i * 3); var tt = pp.dot(ax) / AL; if (tt < CFG.sleeveFrom - .04) continue;
        var rr = pp.clone().sub(ax.clone().multiplyScalar(pp.dot(ax))).length(), ri = Math.round((tt - CFG.sleeveFrom) / (CFG.sleeveTo - CFG.sleeveFrom) * RINGS);
        ri = Math.max(0, Math.min(RINGS, ri)); if (rr > rad[ri]) rad[ri] = rr;
      }
      for (i = 1; i <= RINGS; i++) if (!rad[i]) rad[i] = rad[i - 1];
      var SP = [], SU = [], SX = [];
      for (var r = 0; r <= RINGS + 1; r++) {
        var lip = r === 0, rk = Math.max(0, r - 1), t2 = CFG.sleeveFrom + rk / RINGS * (CFG.sleeveTo - CFG.sleeveFrom), R0 = Math.max(rad[Math.min(RINGS, rk)], rad[0] * .9) * CFG.sleeveFat;
        for (var s2 = 0; s2 <= SEG; s2++) {
          var th = s2 / SEG * Math.PI * 2, fold = 1 + .03 * Math.sin(th * 5 + t2 * 9) + .018 * Math.sin(th * 11 - t2 * 17) + (rk === 2 ? .015 : 0), Rr = R0 * fold * (lip ? .9 : 1);
          var ctr = ax.clone().multiplyScalar(t2 * AL + (lip ? .01 : 0)), nrm = u0.clone().multiplyScalar(Math.cos(th)).add(u1.clone().multiplyScalar(Math.sin(th)));
          var P3 = ctr.add(nrm.multiplyScalar(Rr)); SP.push(P3.x, P3.y, P3.z); SU.push(s2 / SEG * 3, t2 * 4);
        }
      }
      for (r = 0; r <= RINGS; r++) for (s2 = 0; s2 < SEG; s2++) { var a0 = r * (SEG + 1) + s2, a1 = a0 + 1, b0 = a0 + SEG + 1, b1 = b0 + 1; SX.push(a0, b0, a1, a1, b0, b1); }
      sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(SP, 3)); sg.setAttribute('uv', new T.Float32BufferAttribute(SU, 2)); sg.setIndex(SX); sg.computeVertexNormals();
      sleeve = new T.Mesh(sg, mats.sleeve || new T.MeshStandardMaterial({ color: 0x8fb2de, roughness: .85 })); sleeve.material.side = T.DoubleSide; sleeve.frustumCulled = false; root.add(sleeve);
    }
    function applyPose(p) {
      var w = p && p.wrist; if (!w) return;
      root.position.set(w.pos[0], w.pos[1], w.pos[2]); root.rotation.set(w.rot[0], w.rot[1], w.rot[2], 'XYZ'); root.updateMatrix();
    }
    /* seat(pose, zc): put the baked handle axis on the knife handle (+Z through x=y=0, centred at z = zc), X
       toward -Z like Hand3. The roll about the handle copies Hand3's (wrist direction), unless Hand4Cfg.roll is set. */
    function seat(p, zc) {
      var q1 = new T.Quaternion().setFromUnitVectors(c.A, new T.Vector3(0, 0, 1));   /* pinky end toward +Z (pommel), index end toward the blade (-Z) */
      var wv = c.C.clone().negate().applyQuaternion(q1); var cur = Math.atan2(wv.y, wv.x);
      var want = CFG.roll != null ? CFG.roll : (p.__roll != null ? p.__roll : rollFromHand3(p, zc));
      var q2 = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), want + CFG.rollAdd - cur), q = q2.multiply(q1);
      var M = new T.Matrix4().makeTranslation(0, 0, zc).multiply(new T.Matrix4().makeRotationFromQuaternion(q)).multiply(new T.Matrix4().makeTranslation(-c.C.x, -c.C.y, -c.C.z));
      var pp = new T.Vector3(), qq = new T.Quaternion(), ss = new T.Vector3(); M.decompose(pp, qq, ss); var ee = new T.Euler().setFromQuaternion(qq, 'XYZ');
      p.wrist = { pos: pp.toArray(), rot: [ee.x, ee.y, ee.z] }; applyPose(p); return p;
    }
    function rollFromHand3(p, zc) {
      if (!window.Hand3) return Math.PI * 0.75;
      var key = JSON.stringify(p.wrist) + zc; if (ROLLS[key] != null) return (p.__roll = ROLLS[key]);
      var h = Hand3.create({ sleeve: false }), pc = JSON.parse(JSON.stringify(p)); h.seat(pc, zc); h.dispose();
      p.__roll = ROLLS[key] = Math.atan2(pc.wrist.pos[1], pc.wrist.pos[0]); return p.__roll;
    }
    var tips = {}, pinv = new T.Matrix4();
    function fingertips() {
      root.updateMatrixWorld(true); var hasP = !!root.parent; if (hasP) pinv.copy(root.parent.matrixWorld).invert();
      for (var n in c.tips) { tips[n] = (tips[n] || new T.Vector3()).copy(c.tips[n]).applyMatrix4(root.matrixWorld); if (hasP) tips[n].applyMatrix4(pinv); }
      return tips;
    }
    function setMaterials(m) { if (m.sleeve && sleeve) sleeve.material = m.sleeve; }
    function dispose() { g.dispose(); if (sg) sg.dispose(); skin.dispose(); }
    return { root: root, mesh: mesh, nails: [], sleeve: sleeve, bones: {}, applyPose: applyPose, fingertips: fingertips, setMaterials: setMaterials, dispose: dispose, seat: seat, hand4: true };
  }
  window.Hand4 = { create: create, decode: decode };
})();
