/* StaticBatch: fewer draw steps, the same picture.
   1. Scenery that never moves: meshes and line drawings that share a material become one mesh per piece of land, placed in the world for good.
      Few points: one piece for a wide area. Many points: smaller areas, so that what is behind you costs nothing.
      "Never moves" = its place in the world stayed the same during a watch window; anything animated is left alone.
      The originals are only hidden: worlds still own them and throw them away. If a world later moves, hides, changes or removes one, the piece it is in is taken apart and put together again without it.
      The work is done in slices of a few thousandths of a second, so no picture comes late because of it.
   2. Sprites that share a material (clouds, haze) are drawn together, from far to near like before. They may move and fade.
   game.js calls watch() after every change of world, tick() once per picture, draw(camera) right before the world is drawn, undo() before the world goes. */
(function () {
  var T = window.THREE, SB = {}, WIDE = 24000, CLOSE = 6000, CELL = 3000, FEW = 12000, PIECE = 40000, pieces = [], bundles = [], hidden = [], queue = [], pending = null, scene = null, finished = null, turn = 0, info = null;
  function visibleChain(o) { for (var p = o; p; p = p.parent) if (!p.visible) return false; return true; }
  function attached(o) { for (var p = o; p; p = p.parent) if (p.isScene) return true; return false; }
  function sig(g) { var k = Object.keys(g.attributes).sort(); return k.map(function (n) { var a = g.attributes[n]; return n + a.itemSize + (a.normalized ? 'n' : '') + a.array.constructor.name; }).join(',') + (g.index ? '|i' : '|n'); }
  function version(g) { var v = g.index ? g.index.version : 0; for (var n in g.attributes) { var a = g.attributes[n]; v += a.isInterleavedBufferAttribute ? a.data.version : a.version; } return v; }
  /* Worlds add vertex code of their own to a material. 0: there is none, or it does not mind where the shape is. 1: there is some, it looks harmless.
     2: it looks at the shape before it is placed in the world (leaves that sway, darker at the foot), and would do something else once the shape is placed for good */
  function vertexCode(m) {
    if (m.isShaderMaterial) return minds(m.vertexShader || '') ? 2 : 0;
    if (!m.onBeforeCompile || m.onBeforeCompile === T.Material.prototype.onBeforeCompile) return 0; var src = m.onBeforeCompile.toString(), arg = (/^[^(]*\(\s*([\w$]+)|^\s*([\w$]+)\s*=>/.exec(src) || []);
    arg = arg[1] || arg[2]; if (src.indexOf('vertexShader') < 0 && !(arg && new RegExp('[\\w$]\\(\\s*' + arg.replace('$', '\\$') + '\\s*[,)]').test(src.slice(src.indexOf('{') + 1)))) return 0;
    return minds(src) ? 2 : 1;
  }
  function minds(src) {
    if (/modelMatrix\s*\[\s*3|instanceMatrix/.test(src)) return true;
    return /\bposition\b|\btransformed\b/.test(src.replace(/vec4\s*\(\s*(position|transformed)\s*,\s*1\.0*\s*\)/g, '').replace(/#include\s*<[a-z_]+>/g, ''));
  }
  /* For those the shape stays as it is, and every point carries the place of its object along. The code gets the same numbers as before, so the picture is the same.
     The material for it is a shadow of the world's own one: colours, pictures, time, everything is read from there, also when the world changes it later */
  var kin = new Map(), kinNo = 1e6, HEAD = 'attribute vec4 sbX; attribute vec4 sbY; attribute vec4 sbZ;\nmat4 sbM;\n#define modelMatrix sbM\n#define modelViewMatrix ( viewMatrix * sbM )\n#define normalMatrix transpose( inverse( mat3( viewMatrix * sbM ) ) )\n',
    START = ' sbM = mat4( vec4( sbX.x, sbY.x, sbZ.x, 0.0 ), vec4( sbX.y, sbY.y, sbZ.y, 0.0 ), vec4( sbX.z, sbY.z, sbZ.z, 0.0 ), vec4( sbX.w, sbY.w, sbZ.w, 1.0 ) );\n';
  function carrying(m) {
    var d = kin.get(m); if (d) return d; d = Object.create(m); kin.set(m, d);
    Object.defineProperty(d, 'id', { value: kinNo++ }); d.uuid = T.MathUtils.generateUUID(); d._listeners = {};
    d.onBeforeCompile = function (sh, r) { m.onBeforeCompile(sh, r); sh.vertexShader = HEAD + sh.vertexShader.replace(/void\s+main\s*\(\s*(?:void)?\s*\)\s*\{/, '$&' + START); };
    d.customProgramCacheKey = function () { return m.customProgramCacheKey() + '|carrying'; };
    return d;
  }
  function groupOrder(o) { for (var p = o.parent; p; p = p.parent) if (p.isGroup) return p.renderOrder; return 0; }
  function candidates(skip) {
    var out = [], P = T.Object3D.prototype;
    scene.traverse(function (o) {
      if (!(o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.isBatchedMesh) && !o.isLineSegments) return;
      if (skip && skip(o)) return; var g = o.geometry, m = o.material;
      if (!m || Array.isArray(m) || !g || !g.attributes.position || g.attributes.position.count > 60000 || o.morphTargetInfluences || g.drawRange.start || g.drawRange.count !== Infinity) return;
      if (o.userData.noBatch || o.userData.batched || typeof o.userData.update === 'function' || o.onBeforeRender !== P.onBeforeRender || o.onAfterRender !== P.onAfterRender || o.customDepthMaterial || o.layers.mask !== 1) return;
      if (groupOrder(o) || !visibleChain(o)) return;
      out.push(o);
    });
    return out;
  }

  /* ---------- 1. scenery that never moves ---------- */
  /* watch(scene, ms, skip, done): note where everything is now, merge after ms what is still there */
  SB.watch = function (sc, ms, skip, done) {
    SB.cancel(); scene = sc; scene.updateMatrixWorld(true); bundle();
    var list = candidates(skip), snap = list.map(function (o) { return { m: o.matrixWorld.elements.slice(), v: version(o.geometry), mat: o.material }; });
    pending = setTimeout(function () {
      pending = null; scene.updateMatrixWorld(true);
      var still = list.filter(function (o, i) { var s = snap[i]; return o.parent && attached(o) && visibleChain(o) && o.material === s.mat && version(o.geometry) === s.v && same(o.matrixWorld.elements, s.m); });
      info = { candidates: list.length, merged: 0, into: 0 }; finished = done; plan(still);
    }, ms);
  };
  SB.cancel = function () { if (pending) { clearTimeout(pending); pending = null; } queue.length = 0; finished = null; };
  function same(a, b) { for (var k = 0; k < 16; k++) if (Math.abs(a[k] - b[k]) > 1e-4 * Math.max(1, Math.abs(b[k]) * .01)) return false; return true; }
  var v = new T.Vector3(), ball = new T.Sphere();
  function where(o) { var g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); return ball.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); }
  function plan(list) { /* what belongs together: same material, same kind of data */
    var groups = {}, code = new Map();
    list.forEach(function (o) {
      var m = o.material, g = o.geometry; if (!code.has(m)) code.set(m, vertexCode(m)); var c = code.get(m), carry = c && !o.castShadow && !m.isRawShaderMaterial && Object.keys(g.attributes).length < 12; if (c > 1 && !carry) return;
      var key = [o.isLineSegments ? 'l' : 'm', carry ? 'c' : 'b', m.uuid, sig(g), o.renderOrder, o.frustumCulled ? 1 : 0, o.castShadow, o.receiveShadow].join('|'), at = where(o).center;
      (groups[key] = groups[key] || []).push({ o: o, x: at.x, z: at.z, n: g.attributes.position.count, carry: carry });
    });
    Object.keys(groups).forEach(function (key) { /* see-through things keep to small areas: they are drawn from far to near, piece by piece */
      var L = groups[key], thin = L[0].o.material.transparent, rest = areas(L, thin ? CLOSE : WIDE); if (!thin) pack(rest.filter(light), FEW);
    });
  }
  function light(e) { return e.n < FEW / 2; }
  function areas(list, size) { /* gives back what stayed alone */
    var by = {}, alone = []; list.forEach(function (e) { var k = Math.floor(e.x / size) + '|' + Math.floor(e.z / size); (by[k] = by[k] || []).push(e); });
    Object.keys(by).forEach(function (k) {
      var L = by[k], n = 0; if (L.length < 2) { alone.push(L[0]); return; } L.forEach(function (e) { n += e.n; });
      if (n <= FEW || size <= CELL) { pack(L, PIECE); return; }
      var rest = areas(L, size / 2), few = rest.filter(light); if (few.length > 1) { pack(few, FEW); rest = rest.filter(function (e) { return !light(e); }); } alone = alone.concat(rest);
    });
    return alone;
  }
  function pack(L, most) { var piece = [], n = 0; L.forEach(function (e) { if (piece.length && n + e.n > most) { if (piece.length > 1) queue.push(piece); piece = []; n = 0; } piece.push(e.o); piece.carry = e.carry; n += e.n; }); if (piece.length > 1) queue.push(piece); }
  function bake(g, carry) {
    var g0 = g[0].geometry, names = Object.keys(g0.attributes), nv = 0, ni = 0, flips = false, out = new T.BufferGeometry(), arrs = {}, off = 0, at = 0, nm = new T.Matrix3(), idx = null, i, c, k, box = new T.Box3(), mid = new T.Vector3(), far = 0;
    g.forEach(function (o) { nv += o.geometry.attributes.position.count; ni += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; if (o.matrixWorld.determinant() < 0) flips = true; where(o); box.expandByPoint(v.copy(ball.center).addScalar(ball.radius)).expandByPoint(v.copy(ball.center).addScalar(-ball.radius)); });
    box.getCenter(mid); g.forEach(function (o) { where(o); far = Math.max(far, ball.center.distanceTo(mid) + ball.radius); });
    var lines = !!g[0].isLineSegments; if (lines) flips = false; names.forEach(function (n) { var a = g0.attributes[n]; arrs[n] = new a.array.constructor(nv * a.itemSize); }); if (carry) ['sbX', 'sbY', 'sbZ'].forEach(function (n) { arrs[n] = new Float32Array(nv * 4); });
    if (g0.index || flips) idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    g.forEach(function (o) {
      var geo = o.geometry, cnt = geo.attributes.position.count, mw = o.matrixWorld, e = mw.elements, dx = e[12] - mid.x, dy = e[13] - mid.y, dz = e[14] - mid.z; nm.getNormalMatrix(mw);
      names.forEach(function (n) {
        var a = geo.attributes[n], dst = arrs[n], isz = a.itemSize, q = off * isz, plain = !a.isInterleavedBufferAttribute, src = a.array, x, y, z;
        if (!carry && n === 'position') for (i = 0; i < cnt; i++, q += 3) {
          if (plain && !a.normalized) { x = src[i * 3]; y = src[i * 3 + 1]; z = src[i * 3 + 2]; } else { x = a.getX(i); y = a.getY(i); z = a.getZ(i); }
          dst[q] = e[0] * x + e[4] * y + e[8] * z + dx; dst[q + 1] = e[1] * x + e[5] * y + e[9] * z + dy; dst[q + 2] = e[2] * x + e[6] * y + e[10] * z + dz;
        }
        else if (!carry && n === 'normal') for (i = 0; i < cnt; i++, q += 3) { v.fromBufferAttribute(a, i).applyMatrix3(nm).normalize(); var s = a.normalized ? 127 : 1; dst[q] = v.x * s; dst[q + 1] = v.y * s; dst[q + 2] = v.z * s; }
        else if (!carry && n === 'tangent') for (i = 0; i < cnt; i++, q += 4) { v.set(a.getX(i), a.getY(i), a.getZ(i)).transformDirection(mw); dst[q] = v.x; dst[q + 1] = v.y; dst[q + 2] = v.z; dst[q + 3] = a.getW(i); }
        else if (!plain) for (i = 0; i < cnt; i++) for (c = 0; c < isz; c++) dst[q++] = a.data.array[i * a.data.stride + a.offset + c];
        else dst.set(src.subarray(0, cnt * isz), q);
      });
      if (carry) for (i = 0, k = off * 4; i < cnt; i++, k += 4) { arrs.sbX[k] = e[0]; arrs.sbX[k + 1] = e[4]; arrs.sbX[k + 2] = e[8]; arrs.sbX[k + 3] = e[12]; arrs.sbY[k] = e[1]; arrs.sbY[k + 1] = e[5]; arrs.sbY[k + 2] = e[9]; arrs.sbY[k + 3] = e[13]; arrs.sbZ[k] = e[2]; arrs.sbZ[k + 1] = e[6]; arrs.sbZ[k + 2] = e[10]; arrs.sbZ[k + 3] = e[14]; }
      if (idx) {
        var ia = geo.index ? geo.index.array : null, m = ia ? geo.index.count : cnt, flip = !lines && mw.determinant() < 0;
        if (flip) for (k = 0; k < m; k += 3) { idx[at++] = off + (ia ? ia[k] : k); idx[at++] = off + (ia ? ia[k + 2] : k + 2); idx[at++] = off + (ia ? ia[k + 1] : k + 1); }
        else for (k = 0; k < m; k++) idx[at++] = off + (ia ? ia[k] : k);
      }
      off += cnt;
    });
    names.forEach(function (n) { var a = g0.attributes[n]; out.setAttribute(n, new T.BufferAttribute(arrs[n], a.itemSize, a.normalized)); }); if (carry) ['sbX', 'sbY', 'sbZ'].forEach(function (n) { out.setAttribute(n, new T.BufferAttribute(arrs[n], 4)); });
    if (idx) out.setIndex(new T.BufferAttribute(idx, 1)); out.boundingSphere = new T.Sphere(new T.Vector3(), far);
    var first = g[0], mat = carry ? carrying(first.material) : first.material, mesh = lines ? new T.LineSegments(out, mat) : new T.Mesh(out, mat);
    mesh.position.copy(mid); mesh.updateMatrix(); /* its place decides the order among see-through things */
    mesh.renderOrder = first.renderOrder; mesh.frustumCulled = first.frustumCulled; mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow; mesh.matrixAutoUpdate = false; mesh.userData.batched = true; mesh.userData.noClear = 1; mesh.userData.tcl = 1;
    return mesh;
  }
  function join(list) {
    var carry = list.carry; list = list.filter(function (o) { return !o.userData.__sbOut && attached(o) && visibleChain(o); }); if (list.length < 2) return;
    list.forEach(function (o) { o.updateWorldMatrix(true, false); }); var p = { mesh: bake(list, carry), list: [], dirty: false, carry: carry }; scene.add(p.mesh);
    list.forEach(function (o) { var h = { o: o, piece: p, auto: o.matrixAutoUpdate, at: o.matrixWorld.elements.slice(), mat: o.material, geo: o.geometry, ver: version(o.geometry), want: true }; hide(h, function () { out(h); }); o.matrixAutoUpdate = false; p.list.push(h); hidden.push(h); });
    pieces.push(p); if (info) { info.merged += list.length; info.into++; }
  }
  /* hide an original, but notice when its world shows or hides it on purpose */
  function hide(h, changed) {
    Object.defineProperty(h.o, 'visible', { configurable: true, enumerable: true, get: function () { return false; }, set: function (x) { if (x !== h.want) { h.want = x; if (changed) changed(); } } });
  }
  function show(h) { delete h.o.visible; h.o.visible = h.want; if (h.auto !== undefined) h.o.matrixAutoUpdate = h.auto; }
  function out(h) { h.o.userData.__sbOut = 1; h.piece.dirty = true; }
  var mw = new T.Matrix4();
  function strayed(h) { /* moved, repainted, reshaped or gone since it was merged? */
    var o = h.o; if (o.material !== h.mat || o.geometry !== h.geo || !attached(o) || version(o.geometry) !== h.ver) return true;
    if (h.auto) o.updateMatrix(); mw.multiplyMatrices(o.parent.matrixWorld, o.matrix); return !same(mw.elements, h.at);
  }
  function apart(p) { scene.remove(p.mesh); p.mesh.geometry.dispose(); p.list.forEach(show); hidden = hidden.filter(function (h) { return h.piece !== p; }); var again = p.list.map(function (h) { return h.o; }); again.carry = p.carry; queue.push(again); }
  SB.hides = function (o) { var d = Object.getOwnPropertyDescriptor(o, 'visible'); return !!d && !!d.get; }; /* is it an original that is drawn as part of a bigger piece now? */
  /* once per picture, for at most ms thousandths of a second or one piece */
  SB.tick = function (ms) {
    for (var i = Math.min(hidden.length, 40); i > 0; i--) { turn = (turn + 1) % hidden.length; var h = hidden[turn]; if (!h.piece.dirty && strayed(h)) out(h); }
    if (pieces.some(function (p) { return p.dirty; })) { SB.lastTrip = (SB.lastTrip || 0) + 1; pieces = pieces.filter(function (p) { if (p.dirty) apart(p); return !p.dirty; }); }
    if (queue.length) { var t0 = performance.now(); do join(queue.shift()); while (queue.length && performance.now() - t0 < ms); }
    if (!queue.length && finished) { var f = finished; finished = null; f(info); }
  };

  /* ---------- 2. sprites ---------- */
  var FAR = [24000, 12000, 6000, 2500, -1e9], quad = null, keys = new Float32Array(64), eye = new T.Vector3(), fwd = new T.Vector3(), fr = new T.Frustum(), pv = new T.Matrix4();
  function together(sh) { /* the place and size of a sprite come from the instance instead of the object */
    sh.vertexShader = sh.vertexShader.replace('vec4 mvPosition = modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );', '#ifdef USE_INSTANCING\n#define modelMatrix instanceMatrix\nvec4 mvPosition = viewMatrix * vec4( instanceMatrix[ 3 ].xyz, 1.0 );\n#else\nvec4 mvPosition = modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );\n#endif');
  }
  function bundle() {
    var by = new Map(), none = T.Material.prototype.onBeforeCompile;
    scene.traverse(function (o) { if (!o.isSprite || !o.material || !o.material.isSpriteMaterial || o.userData.noBatch || o.layers.mask !== 1 || groupOrder(o) || (o.material.onBeforeCompile !== none && o.material.onBeforeCompile !== together)) return; var k = o.material.uuid + '|' + o.renderOrder + '|' + o.center.x + '|' + o.center.y; if (!by.has(k)) by.set(k, []); by.get(k).push(o); });
    by.forEach(function (list) {
      if (list.length < 8) return; var m = list[0].material; if (m.onBeforeCompile !== together) { m.onBeforeCompile = together; m.needsUpdate = true; }
      if (!quad) { quad = new T.BufferGeometry(); quad.setAttribute('position', new T.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); quad.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); quad.setIndex([0, 1, 2, 0, 2, 3]); }
      var b = { list: [], order: new Uint16Array(list.length), meshes: FAR.map(function () { /* one draw step for each distance, so that the clouds of the other materials come in between at the right depth */
        var x = new T.InstancedMesh(quad, m, list.length); x.instanceMatrix.setUsage(T.DynamicDrawUsage); x.center = list[0].center; x.renderOrder = list[0].renderOrder; x.frustumCulled = false; x.matrixAutoUpdate = false; x.count = 0; x.visible = false; x.userData.batched = true; x.userData.noClear = 1; x.userData.tcl = 1; x.userData.noBatch = 1; scene.add(x); return x; }) };
      list.forEach(function (o) { var h = { o: o, want: o.visible }; hide(h); b.list.push(h); }); if (keys.length < list.length) keys = new Float32Array(list.length); bundles.push(b);
    });
  }
  /* right before the world is drawn: which ones the camera sees, from far to near */
  SB.draw = function (cam) {
    if (!bundles.length) return; cam.updateMatrixWorld(); fr.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); var w = cam.matrixWorldInverse.elements; eye.setFromMatrixPosition(cam.matrixWorld); cam.getWorldDirection(fwd);
    for (var bi = 0; bi < bundles.length; bi++) {
      var b = bundles[bi], n = 0, i, e, L = b.list, ord = b.order;
      for (i = 0; i < L.length; i++) {
        if (!L[i].want) continue; var o = L[i].o, p = o.parent; while (p && p.visible && !p.isScene) p = p.parent; if (!p || !p.visible) continue;
        e = o.matrixWorld.elements; ball.center.set(e[12], e[13], e[14]); ball.radius = .7072 * Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6])); if (!fr.intersectsSphere(ball)) continue;
        keys[i] = -(w[2] * e[12] + w[6] * e[13] + w[10] * e[14] + w[14]); ord[n++] = i;
      }
      var seen = ord.subarray(0, n); seen.sort(farFirst); i = 0;
      for (var r = 0; r < FAR.length; r++) {
        var x = b.meshes[r], a = x.instanceMatrix.array, c = 0, sum = 0;
        for (; i < n && keys[seen[i]] > FAR[r]; i++, c++) { e = L[seen[i]].o.matrixWorld.elements; for (var k = 0; k < 16; k++) a[c * 16 + k] = e[k]; sum += keys[seen[i]]; }
        x.count = c; x.visible = c > 0; if (c) { x.instanceMatrix.needsUpdate = true; x.matrixWorld.setPosition(eye.x + fwd.x * sum / c, eye.y + fwd.y * sum / c, eye.z + fwd.z * sum / c); } /* only to be sorted among the other see-through things */
      }
    }
  };
  function farFirst(a, b) { return keys[b] - keys[a]; }

  SB.undo = function () {
    SB.cancel(); pieces.forEach(function (p) { if (p.mesh.parent) p.mesh.parent.remove(p.mesh); p.mesh.geometry.dispose(); }); hidden.forEach(function (h) { show(h); delete h.o.userData.__sbOut; });
    bundles.forEach(function (b) { b.list.forEach(show); b.meshes.forEach(function (x) { if (x.parent) x.parent.remove(x); x.dispose(); }); }); pieces = []; hidden = []; bundles = []; kin.forEach(function (d) { d.dispose(); }); kin.clear(); SB.lastTrip = 0;
  };
  SB.audit = function () { return { hidden: hidden.length, merged: pieces.length, carrying: pieces.filter(function (p) { return p.carry; }).length, waiting: queue.length, sprites: bundles.reduce(function (s, b) { return s + b.list.length; }, 0), apart: SB.lastTrip || 0 }; };
  window.StaticBatch = SB;
})();
