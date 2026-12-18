/* Hand3: anatomical MakeHuman (CC0) forearm + hand, subdivided and baked in Blender (see export_hand.py).
   Same interface as Hand2Rig.create, so hand2 skins, poses and animation work unchanged:
   create({materials}) -> { root, mesh, nails, sleeve, bones, applyPose(p), fingertips(), setMaterials(m), dispose() }.
   Hand frame (same as hand2): wrist at the origin, +Y toward the fingers, +X toward the thumb, +Z palm normal. */
(function () {
  var T = window.THREE, D = window.Hand3Data; if (!T || !D) return;
  var CFG = window.Hand3Cfg = window.Hand3Cfg || { len: 0.62, nailLift: 0.008, sleevePush: 0.02, sleeveFrom: -0.30 };
  var cache = null;
  function decode() {
    if (cache) return cache;
    var bin = atob(D.b64), n = bin.length, buf = new ArrayBuffer(n), u8 = new Uint8Array(buf), i;
    for (i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
    var V = D.meta.verts, Tn = D.meta.tris, o = 0;
    var pos = new Float32Array(buf, o, V * 3); o += V * 12;
    var nor = new Float32Array(buf, o, V * 3); o += V * 12;
    var uv = new Float32Array(buf, o, V * 2); o += V * 8;
    var attr = new Uint8Array(buf, o, V * 2); o += V * 2;
    var si = new Uint8Array(buf, o, V * 4); o += V * 4;
    var sw = new Uint8Array(buf, o, V * 4); o += V * 4;
    var idx = new Uint32Array(buf.slice(o, o + Tn * 12));
    pos = new Float32Array(pos); nor = new Float32Array(nor); uv = new Float32Array(uv);
    /* ---- hand frame from the rest bones */
    var B = D.meta.bones, byName = {}, mats = B.map(function (b, k) { byName[b.name] = k; return new T.Matrix4().fromArray(b.m); });
    var P = function (nm) { return new T.Vector3().setFromMatrixPosition(mats[byName[nm]]); };
    var wr = P('wrist.R'), mid = P('finger3-1.R'), th = P('finger1-1.R'), pk = P('finger5-1.R');
    var Y = mid.clone().sub(wr).normalize(), X = th.clone().sub(pk); X.sub(Y.clone().multiplyScalar(X.dot(Y))).normalize();
    var Z = new T.Vector3().crossVectors(X, Y).normalize();
    var tipLen = (function () { var t = B[byName['finger3-3.R']].tail; return new T.Vector3(t[0], t[1], t[2]).sub(wr).length(); })();
    var s = CFG.len / tipLen, F = new T.Matrix4().makeBasis(X, Y, Z).setPosition(wr).invert(), S = new T.Matrix4().makeScale(s, s, s), H = new T.Matrix4().multiplyMatrices(S, F);
    var nm3 = new T.Matrix3().getNormalMatrix(H), v = new T.Vector3();
    for (i = 0; i < V; i++) {
      v.fromArray(pos, i * 3).applyMatrix4(H).toArray(pos, i * 3);
      v.fromArray(nor, i * 3).applyMatrix3(nm3).normalize().toArray(nor, i * 3);
    }
    var rest = mats.map(function (m) { var r = new T.Matrix4().multiplyMatrices(H, m); var p = new T.Vector3(), q = new T.Quaternion(), sc = new T.Vector3(); r.decompose(p, q, sc); return r.compose(p, q, new T.Vector3(1, 1, 1)); });
    var tails = B.map(function (b) { return new T.Vector3(b.tail[0], b.tail[1], b.tail[2]).applyMatrix4(H); });
    /* ---- masks for the hand2 skin shader: R crease redness, G dorsal, B glove region */
    var col = new Float32Array(V * 3), nailA = new Float32Array(V), forearm = new Float32Array(V);
    for (i = 0; i < V; i++) {
      var cav = attr[i * 2] / 255, nz = nor[i * 3 + 2], handW = 0, armW = 0;
      for (var k = 0; k < 4; k++) { var w = sw[i * 4 + k] / 255, b = si[i * 4 + k]; if (b >= 2) handW += w; else armW += w; }
      col[i * 3] = Math.min(1, Math.max(0, (0.62 - cav) * 3.2));
      col[i * 3 + 1] = Math.min(1, Math.max(0, (-nz + 0.15) / 0.5));
      col[i * 3 + 2] = Math.min(1, handW * 1.4 + (pos[i * 3 + 1] > -0.12 ? 1 : 0));
      nailA[i] = attr[i * 2 + 1] / 255; forearm[i] = armW;
    }
    cache = { V: V, pos: pos, nor: nor, uv: uv, col: col, si: si, sw: sw, idx: idx, nail: nailA, arm: forearm, rest: rest, tails: tails, bones: B, byName: byName };
    return cache;
  }
  /* hand2's skin textures were painted for hand2's UVs: on this mesh keep only their fine pores, soften the crease
     redness, and make the nails paler and glossier, so the hand reads smooth and clean like a studio render */
  function tuneMats(m) {
    var U = m.skin && m.skin.userData && m.skin.userData.h2U;
    if (U && !m.skin.userData.h3) {
      m.skin.userData.h3 = 1; U.uDetail.value = U.uGloveOn.value > 0 ? 0.8 : 0.18; U.uRedAmt.value *= 0.55; U.uHairAmt.value *= 0.3;
      if (m.skin.normalScale) m.skin.normalScale.multiplyScalar(0.45);
      m.skin.roughness = Math.min(m.skin.roughness, 0.46); m.skin.sheen = Math.max(m.skin.sheen || 0, 0.45);
    }
    if (m.nail && m.nail.emissiveIntensity > 0 && !m.nail.userData.h3) {
      m.nail.userData.h3 = 1; if (U) m.nail.color.copy(U.uBare.value).lerp(new THREE.Color('#fbe4df'), 0.65); m.nail.emissive.copy(m.nail.color); m.nail.roughness = 0.2; m.nail.emissiveIntensity = 0.08; m.nail.sheen = 0.15;
    }
  }
  function subGeo(c, keepTri, push) { /* extract triangles into an inflated skinned sub-mesh (nails, sleeve) */
    var map = new Int32Array(c.V).fill(-1), P = [], N = [], U = [], SI = [], SW = [], I = [], k, j, t;
    for (t = 0; t < c.idx.length; t += 3) {
      if (!keepTri(c.idx[t], c.idx[t + 1], c.idx[t + 2])) continue;
      for (j = 0; j < 3; j++) {
        var a = c.idx[t + j];
        if (map[a] < 0) {
          map[a] = P.length / 3; var p = push(a);
          P.push(c.pos[a * 3] + c.nor[a * 3] * p, c.pos[a * 3 + 1] + c.nor[a * 3 + 1] * p, c.pos[a * 3 + 2] + c.nor[a * 3 + 2] * p);
          N.push(c.nor[a * 3], c.nor[a * 3 + 1], c.nor[a * 3 + 2]); U.push(c.uv[a * 2], c.uv[a * 2 + 1]);
          for (k = 0; k < 4; k++) { SI.push(c.si[a * 4 + k]); SW.push(c.sw[a * 4 + k] / 255); }
        }
        I.push(map[a]);
      }
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(SW, 4)); g.setIndex(I);
    return g;
  }
  function create(opts) {
    opts = opts || {}; var c = decode(), mats = opts.materials || {};
    var root = new T.Group(); root.name = 'hand3_root';
    var bones = c.bones.map(function (b) { var bo = new T.Bone(); bo.name = b.name; return bo; }), inv = new T.Matrix4();
    c.bones.forEach(function (b, k) {
      var M = c.rest[k].clone();
      if (b.parent) { inv.copy(c.rest[c.byName[b.parent]]).invert(); M.premultiply(inv); bones[c.byName[b.parent]].add(bones[k]); } else root.add(bones[k]);
      M.decompose(bones[k].position, bones[k].quaternion, bones[k].scale);
    });
    var restQ = bones.map(function (b) { return b.quaternion.clone(); });
    root.updateMatrixWorld(true);
    var skeleton = new T.Skeleton(bones);
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(c.pos, 3)); g.setAttribute('normal', new T.BufferAttribute(c.nor, 3)); g.setAttribute('uv', new T.BufferAttribute(c.uv, 2));
    g.setAttribute('color', new T.BufferAttribute(c.col, 3));
    var swf = new Float32Array(c.sw.length); for (var i = 0; i < swf.length; i++) swf[i] = c.sw[i] / 255;
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(c.si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(swf, 4)); g.setIndex(new T.BufferAttribute(c.idx, 1));
    tuneMats(mats);
    var defSkin = new T.MeshStandardMaterial({ color: 0xe0a888, roughness: .55, vertexColors: false });
    var mesh = new T.SkinnedMesh(g, mats.skin || defSkin); mesh.name = 'hand3_skin'; mesh.frustumCulled = false;
    root.add(mesh); mesh.bind(skeleton, new T.Matrix4());
    var nailG = subGeo(c, function (a, b, d) { return c.nail[a] + c.nail[b] + c.nail[d] > 1.6; }, function (a) { return CFG.nailLift * c.nail[a]; });
    var nail = new T.SkinnedMesh(nailG, mats.nail || new T.MeshStandardMaterial({ color: 0xf2d0c8, roughness: .25 })); nail.frustumCulled = false; root.add(nail); nail.bind(skeleton, new T.Matrix4());
    var sleeve = null;
    if (opts.sleeve !== false) { /* fabric tube fitted to the forearm, clean cuff, soft folds; skinned to the forearm bones */
      var A = new T.Vector3(0, 0, 0), E = new T.Vector3().setFromMatrixPosition(c.rest[0]), ax = E.clone().sub(A), AL = ax.length(); ax.normalize();
      var u0 = new T.Vector3(0, 0, 1); u0.sub(ax.clone().multiplyScalar(u0.dot(ax))).normalize(); var u1 = new T.Vector3().crossVectors(ax, u0);
      var RINGS = 18, SEG = 36, t0 = Math.max(0.02, -CFG.sleeveFrom / AL), rad = new Float32Array(RINGS + 1), pp = new T.Vector3();
      for (var vi = 0; vi < c.V; vi++) { pp.fromArray(c.pos, vi * 3); var tt = pp.dot(ax) / AL; if (tt < t0 - .05 || tt > 1) continue; var rr = pp.clone().sub(ax.clone().multiplyScalar(pp.dot(ax))).length(), ri = Math.round((tt - t0) / (1 - t0) * RINGS); if (ri >= 0 && ri <= RINGS && rr > rad[ri]) rad[ri] = rr; }
      for (var ri2 = 1; ri2 <= RINGS; ri2++) if (!rad[ri2]) rad[ri2] = rad[ri2 - 1];
      var SP = [], SN = [], SU = [], SI2 = [], SW2 = [], SX = [];
      for (var r = 0; r <= RINGS + 1; r++) { /* last ring folds inward to make the cuff lip */
        var lip = r === 0, rk = Math.max(0, r - 1), tt2 = t0 + rk / RINGS * (1 - t0), R0 = rad[Math.min(RINGS, rk)] * 1.14 + CFG.sleevePush * .3;
        for (var sg = 0; sg <= SEG; sg++) {
          var th = sg / SEG * Math.PI * 2, fold = 1 + .035 * Math.sin(th * 5 + tt2 * 9) + .02 * Math.sin(th * 11 - tt2 * 17), Rr = R0 * fold * (lip ? .9 : 1);
          var cx = Math.cos(th), cy = Math.sin(th), ctr = ax.clone().multiplyScalar(tt2 * AL + (lip ? .012 : 0));
          var nrm = u0.clone().multiplyScalar(cx).add(u1.clone().multiplyScalar(cy)), P3 = ctr.add(nrm.clone().multiplyScalar(Rr));
          SP.push(P3.x, P3.y, P3.z); SN.push(nrm.x, nrm.y, nrm.z); SU.push(sg / SEG * 3, tt2 * 4);
          var wE = Math.min(1, Math.max(0, (tt2 - .25) / .6)); SI2.push(1, 0, 0, 0); SW2.push(1 - wE, wE, 0, 0);
        }
      }
      for (r = 0; r <= RINGS; r++) for (sg = 0; sg < SEG; sg++) { var a0 = r * (SEG + 1) + sg, a1 = a0 + 1, b0 = a0 + SEG + 1, b1 = b0 + 1; SX.push(a0, b0, a1, a1, b0, b1); }
      var sg2 = new T.BufferGeometry(); sg2.setAttribute('position', new T.Float32BufferAttribute(SP, 3)); sg2.setAttribute('normal', new T.Float32BufferAttribute(SN, 3)); sg2.setAttribute('uv', new T.Float32BufferAttribute(SU, 2));
      sg2.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI2, 4)); sg2.setAttribute('skinWeight', new T.Float32BufferAttribute(SW2, 4)); sg2.setIndex(SX); sg2.computeVertexNormals();
      sleeve = new T.SkinnedMesh(sg2, mats.sleeve || new T.MeshStandardMaterial({ color: 0x2a2f38, roughness: .9 })); sleeve.frustumCulled = false; root.add(sleeve); sleeve.bind(skeleton, new T.Matrix4());
      if (sleeve.material) sleeve.material.side = T.DoubleSide;
    }
    /* ---- posing: rotations given in the hand frame, applied about each bone's pivot */
    var B = {}; c.bones.forEach(function (b, k) { B[b.name] = k; });
    var restW = c.rest.map(function (m) { return new T.Quaternion().setFromRotationMatrix(m); });
    var axes = {}, Zp = new T.Vector3(0, 0, 1);
    c.bones.forEach(function (b, k) { var head = new T.Vector3().setFromMatrixPosition(c.rest[k]), dir = c.tails[k].clone().sub(head).normalize(); axes[b.name] = { dir: dir, curl: new T.Vector3().crossVectors(dir, Zp).normalize() }; });
    var qh = new T.Quaternion(), qt = new T.Quaternion(), qi = new T.Quaternion(), e = new T.Euler();
    function setH(name, q) { /* bone local = restLocal * (restW^-1 * q * restW) */
      var k = B[name]; if (k == null) return; qi.copy(restW[k]).invert();
      qt.copy(qi).multiply(q).multiply(restW[k]); bones[k].quaternion.copy(restQ[k]).multiply(qt);
    }
    function curlQ(name, a, out) { return out.setFromAxisAngle(axes[name].curl, a); }
    var FINGERS = [['index', 2, 1, 1], ['middle', 3, 2, 0], ['ring', 4, 3, -1], ['pinky', 5, 4, -1.6]], META_K = { index: .04, middle: .03, ring: .08, pinky: .14 }, Z3 = [0, 0, 0];
    function applyPose(p) {
      var w = p.wrist || {}, wp = w.pos || Z3, wrr = w.rot || Z3, bd = p.bend || Z3;
      root.position.set(wp[0], wp[1], wp[2]); root.rotation.set(wrr[0], wrr[1], wrr[2], 'XYZ');
      e.set(bd[0] || 0, 0, bd[1] || 0); qh.setFromEuler(e); setH('wrist.R', qh);
      var th = p.thumb || {}, tb = th.base || Z3, tc = th.curl || Z3;
      e.set(tb[0] || 0, tb[2] || 0, -(tb[1] || 0), 'ZXY'); qh.setFromEuler(e); setH('finger1-1.R', qh);
      setH('finger1-2.R', curlQ('finger1-2.R', tc[0] || 0, qh)); setH('finger1-3.R', curlQ('finger1-3.R', tc[1] || 0, qh));
      for (var f = 0; f < 4; f++) {
        var fk = FINGERS[f], fp = p[fk[0]] || {}, cc = fp.curl || Z3, sp = fp.spread || 0, base = 'finger' + fk[1];
        setH('metacarpal' + fk[2] + '.R', curlQ('metacarpal' + fk[2] + '.R', (cc[0] || 0) * META_K[fk[0]], qh));
        curlQ(base + '-1.R', cc[0] || 0, qh); qt.setFromAxisAngle(Zp, -sp * 1.0); qh.premultiply(qt); setH(base + '-1.R', qh);
        setH(base + '-2.R', curlQ(base + '-2.R', cc[1] || 0, qh)); setH(base + '-3.R', curlQ(base + '-3.R', cc[2] || 0, qh));
      }
      root.updateMatrixWorld(true);
    }
    var tips = { thumb: new T.Vector3(), index: new T.Vector3(), middle: new T.Vector3(), ring: new T.Vector3(), pinky: new T.Vector3() }, TIPB = { thumb: 'finger1-3.R', index: 'finger2-3.R', middle: 'finger3-3.R', ring: 'finger4-3.R', pinky: 'finger5-3.R' }, pinv = new T.Matrix4();
    var tipLocal = {}; for (var tn in TIPB) { var kk = B[TIPB[tn]]; tipLocal[tn] = c.tails[kk].clone().applyMatrix4(c.rest[kk].clone().invert()); }
    function fingertips() {
      root.updateMatrixWorld(true); var hasP = !!root.parent; if (hasP) pinv.copy(root.parent.matrixWorld).invert();
      for (var n in tips) { tips[n].copy(tipLocal[n]).applyMatrix4(bones[B[TIPB[n]]].matrixWorld); if (hasP) tips[n].applyMatrix4(pinv); }
      return tips;
    }
    function setMaterials(m) { if (m.skin) mesh.material = m.skin; if (m.nail) nail.material = m.nail; if (m.sleeve && sleeve) sleeve.material = m.sleeve; }
    function dispose() { g.dispose(); nailG.dispose(); if (sleeve) sleeve.geometry.dispose(); }
    /* seat(pose, zc): tighten the finger curl, then move/rotate the wrist so the hole the curled fingers make lies on the
       knife handle axis (+Z through x=y=0), centred at z = zc. Mutates pose.wrist. Works in the root's parent space. */
    var FIT = window.Hand3Fit = window.Hand3Fit || { curl: [0.32, 0.34, 0.24] };
    function seat(p, zc) {
      ['index', 'middle', 'ring', 'pinky'].forEach(function (f) { if (p[f] && p[f].curl && !p[f].__h3) { p[f].curl = p[f].curl.map(function (cv, j) { return cv + FIT.curl[j]; }); p[f].__h3 = 1; } });
      p.wrist = p.wrist || { pos: [0, 0, 0], rot: [0, 0, 0] }; applyPose(p);
      var holes = [], q = new T.Vector3(), tp = fingertips(), nmz = ['index', 'middle', 'ring', 'pinky'];
      var par = root.parent; root.parent = null; root.updateMatrixWorld(true);
      for (var f = 0; f < 4; f++) {
        var base = 'finger' + (f + 2), h = new T.Vector3();
        ['-1.R', '-2.R', '-3.R'].forEach(function (sfx) { h.add(q.setFromMatrixPosition(bones[B[base + sfx]].matrixWorld)); });
        h.add(q.copy(tipLocal[nmz[f]]).applyMatrix4(bones[B[TIPB[nmz[f]]]].matrixWorld)); holes.push(h.multiplyScalar(.25));
      }
      root.parent = par;
      var cen = new T.Vector3(); holes.forEach(function (h) { cen.add(h); }); cen.multiplyScalar(.25);
      var d = holes[3].clone().sub(holes[0]).normalize(), rq = new T.Quaternion().setFromUnitVectors(d, new T.Vector3(0, 0, 1));
      root.updateMatrix();
      var M = new T.Matrix4().makeTranslation(0, 0, zc).multiply(new T.Matrix4().makeRotationFromQuaternion(rq)).multiply(new T.Matrix4().makeTranslation(-cen.x, -cen.y, -cen.z)).multiply(root.matrix);
      var pp = new T.Vector3(), qq = new T.Quaternion(), ss = new T.Vector3(); M.decompose(pp, qq, ss); var ee = new T.Euler().setFromQuaternion(qq, 'XYZ');
      p.wrist = { pos: pp.toArray(), rot: [ee.x, ee.y, ee.z] }; applyPose(p); return p;
    }
    var bmap = {}; c.bones.forEach(function (b, k) { bmap[b.name] = bones[k]; });
    return { root: root, mesh: mesh, nails: [nail], sleeve: sleeve, bones: bmap, skeleton: skeleton, applyPose: applyPose, fingertips: fingertips, setMaterials: setMaterials, dispose: dispose, seat: seat, hand3: true };
  }
  window.Hand3 = { create: create, decode: decode };
})();
