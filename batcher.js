/* StaticBatch: cuts draw calls by merging scenery meshes that never move.
   A mesh is merged only if: it is a plain Mesh (not instanced/skinned/morphed, single material, no geometry groups),
   it is visible, and its world matrix stayed identical over a watch window (so anything animated is left alone).
   Meshes are grouped by material + attribute layout + spatial cell (so frustum culling still works), baked into world
   space and drawn as one mesh per group. Originals are only hidden (themes still own and dispose them); undo() restores. */
(function () {
  var T = window.THREE, SB = {}, merged = [], hidden = [], pending = null, CELL = 1200, MAXV = 400000;
  function visibleChain(o) { for (var p = o; p; p = p.parent) if (!p.visible) return false; return true; }
  function sig(g) { var k = Object.keys(g.attributes).sort(); return k.map(function (n) { var a = g.attributes[n]; return n + a.itemSize + (a.normalized ? 'n' : '') + a.array.constructor.name; }).join(',') + (g.index ? '|i' : '|n'); }
  function unsafeMaterial(m) {
    /* custom vertex code that reads object-space position/transformed or the object's own transform would change once baked to world space */
    var src = m.isShaderMaterial ? (m.vertexShader || '') : (m.onBeforeCompile && m.onBeforeCompile.toString().length > 40 ? m.onBeforeCompile.toString() : '');
    if (!src) return false;
    if (/modelMatrix\s*\[\s*3|instanceMatrix/.test(src)) return true;
    var s = src.replace(/vec4\s*\(\s*(position|transformed)\s*,\s*1\.0\s*\)/g, '').replace(/#include\s*<[a-z_]+>/g, '');
    return /\bposition\b|\btransformed\b/.test(s);
  }
  function candidates(scene, skip) {
    var out = [];
    scene.traverse(function (o) {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.isPoints || o.isLine) return;
      if (skip && skip(o)) return;
      if (Array.isArray(o.material) || !o.material || o.morphTargetInfluences || (o.geometry && o.geometry.groups && o.geometry.groups.length > 1)) return;
      if (o.userData.noBatch || typeof o.userData.update === 'function' || o.onBeforeRender !== T.Object3D.prototype.onBeforeRender) return;
      if (!o.geometry || !o.geometry.attributes.position || o.geometry.attributes.position.count > 60000) return;
      if (!visibleChain(o)) return;
      out.push(o);
    });
    return out;
  }
  /* watch(scene, ms, skip): snapshot matrices now, merge after ms if they did not move */
  SB.watch = function (scene, ms, skip, done) {
    SB.cancel();
    scene.updateMatrixWorld(true);
    var list = candidates(scene, skip), snap = list.map(function (o) { return o.matrixWorld.elements.slice(); });
    pending = setTimeout(function () {
      pending = null; scene.updateMatrixWorld(true);
      var still = list.filter(function (o, i) { if (!o.parent || !visibleChain(o)) return false; var e = o.matrixWorld.elements, s = snap[i]; for (var k = 0; k < 16; k++) if (Math.abs(e[k] - s[k]) > 1e-5) return false; return true; });
      var r = SB.merge(scene, still); if (done) done(r);
    }, ms);
  };
  SB.cancel = function () { if (pending) { clearTimeout(pending); pending = null; } };
  SB.merge = function (scene, list) {
    var groups = {}, nm = new T.Matrix3(), v = new T.Vector3(), before = list.length;
    list.forEach(function (o) {
      var m = o.material; if (unsafeMaterial(m)) return;
      var bb = o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere); v.copy(bb.center).applyMatrix4(o.matrixWorld);
      var key = m.uuid + '|' + sig(o.geometry) + '|' + o.renderOrder + '|' + (o.frustumCulled ? 1 : 0) + '|' + o.castShadow + o.receiveShadow + '|' + Math.floor(v.x / CELL) + ',' + Math.floor(v.z / CELL);
      (groups[key] = groups[key] || []).push(o);
    });
    var made = 0, removed = 0;
    Object.keys(groups).forEach(function (key) {
      var g = groups[key]; if (g.length < 2) return;
      var total = 0; g.forEach(function (o) { total += o.geometry.attributes.position.count; }); if (total > MAXV) return;
      var g0 = g[0].geometry, names = Object.keys(g0.attributes), out = new T.BufferGeometry(), idx = [], off = 0, arrs = {};
      names.forEach(function (n) { var a = g0.attributes[n]; arrs[n] = new a.array.constructor(total * a.itemSize); });
      g.forEach(function (o) {
        var geo = o.geometry, cnt = geo.attributes.position.count, mw = o.matrixWorld; nm.getNormalMatrix(mw);
        names.forEach(function (n) {
          var a = geo.attributes[n], dst = arrs[n], isz = a.itemSize, i;
          if (n === 'position') for (i = 0; i < cnt; i++) { v.fromBufferAttribute(a, i).applyMatrix4(mw); dst[(off + i) * 3] = v.x; dst[(off + i) * 3 + 1] = v.y; dst[(off + i) * 3 + 2] = v.z; }
          else if (n === 'normal') for (i = 0; i < cnt; i++) { v.fromBufferAttribute(a, i).applyMatrix3(nm).normalize(); var s = a.normalized ? 127 : 1; dst[(off + i) * 3] = v.x * s; dst[(off + i) * 3 + 1] = v.y * s; dst[(off + i) * 3 + 2] = v.z * s; }
          else if (n === 'tangent') for (i = 0; i < cnt; i++) { v.set(a.getX(i), a.getY(i), a.getZ(i)).transformDirection(mw); dst[(off + i) * 4] = v.x; dst[(off + i) * 4 + 1] = v.y; dst[(off + i) * 4 + 2] = v.z; dst[(off + i) * 4 + 3] = a.getW(i); }
          else if (a.isInterleavedBufferAttribute) for (i = 0; i < cnt; i++) for (var c = 0; c < isz; c++) dst[(off + i) * isz + c] = a.getComponent ? a.getComponent(i, c) : [a.getX(i), a.getY(i), a.getZ(i), a.getW(i)][c];
          else dst.set(a.array.subarray(0, cnt * isz), off * isz);
        });
        var flip = mw.determinant() < 0;
        if (geo.index) { var ia = geo.index.array; for (var k = 0; k < ia.length; k += 3) { if (flip) idx.push(ia[k] + off, ia[k + 2] + off, ia[k + 1] + off); else idx.push(ia[k] + off, ia[k + 1] + off, ia[k + 2] + off); } }
        else if (flip) for (var q = 0; q < cnt; q += 3) idx.push(off + q, off + q + 2, off + q + 1);
        off += cnt;
      });
      names.forEach(function (n) { var a = g0.attributes[n]; out.setAttribute(n, new T.BufferAttribute(arrs[n], a.itemSize, a.normalized)); });
      if (g0.index || idx.length) out.setIndex(idx);
      out.computeBoundingSphere(); out.computeBoundingBox();
      var mesh = new T.Mesh(out, g[0].material); mesh.renderOrder = g[0].renderOrder; mesh.frustumCulled = g[0].frustumCulled; mesh.castShadow = g[0].castShadow; mesh.receiveShadow = g[0].receiveShadow; mesh.matrixAutoUpdate = false; mesh.userData.batched = true;
      mesh.userData.noClear = 1; scene.add(mesh); merged.push(mesh); made++;
      g.forEach(function (o) { hideTracked(o); removed++; });
    });
    return { candidates: before, merged: removed, into: made };
  };
  /* hide an original but keep watching its 'visible' flag: if the theme later shows or hides it on purpose,
     the baked copy would be wrong, so the whole batch is dropped and everything goes back to normal */
  var tripped = false;
  function hideTracked(o) {
    var want = true;
    Object.defineProperty(o, 'visible', { configurable: true, enumerable: true,
      get: function () { return false; },
      set: function (v) { if (v !== want) { want = v; tripped = true; } } });
    o.userData.__sbWant = function () { return want; };
    hidden.push(o);
  }
  function restore(o) { var w = o.userData.__sbWant ? o.userData.__sbWant() : true; delete o.visible; o.visible = w; delete o.userData.__sbWant; }
  var tk = 0;
  function attached(o) { for (var p = o; p; p = p.parent) if (p.isScene) return true; return false; }
  SB.tick = function () {
    if (!tripped && hidden.length && (++tk % 30) === 0) for (var i = 0; i < hidden.length; i++) if (!attached(hidden[i])) { tripped = true; break; }
    if (tripped) { tripped = false; SB.undo(); SB.lastTrip = true; }
  };
  SB.undo = function () {
    SB.cancel();
    merged.forEach(function (m) { if (m.parent) m.parent.remove(m); m.geometry.dispose(); });
    hidden.forEach(restore);
    merged = []; hidden = [];
  };
  SB.audit = function () { return { hidden: hidden.length, merged: merged.length, tripped: !!SB.lastTrip }; };
  window.StaticBatch = SB;
})();
