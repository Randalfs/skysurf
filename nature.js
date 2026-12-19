/* NatureKit: draws CC0 model packs (nature/pack_*.js, built by tools/pack.py) as instanced, chunk-culled scenery.
   Speed rules: one InstancedMesh per (model, chunk) so the GPU frustum-culls whole chunks, chunks beyond the fog
   are hidden, no shadows, cheap Lambert materials, wind sway done in the vertex shader (no per-frame CPU per tree). */
(function () {
  var T = window.THREE, NK = {}, decoded = {}, geoCache = {}, texCache = {}, texRefs = {}, uT = { value: 0 }, BASE = (window.NATURE_BASE || 'nature/');
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function pack(name) {
    if (decoded[name]) return decoded[name];
    var P = (window.NaturePacks || {})[name]; if (!P) return null;
    var bin = atob(P.b64), u8 = new Uint8Array(bin.length), i; for (i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    var byId = {}; P.meta.models.forEach(function (m) { byId[m.id] = m; });
    return (decoded[name] = { meta: P.meta, buf: u8.buffer, byId: byId });
  }
  function col(v) { if (Array.isArray(v)) return v; var c = new T.Color(v); return [c.r, c.g, c.b]; }
  /* geometry for one model; palette maps material name -> colour (hex / [r,g,b]); unnamed materials keep the pack colour */
  NK.geometry = function (packName, id, palette, palKey) {
    var key = packName + '|' + id + '|' + (palKey || ''); if (geoCache[key]) return geoCache[key];
    var pk = pack(packName); if (!pk) return null; var m = pk.byId[id]; if (!m) return null;
    var g = new T.BufferGeometry(), buf = pk.buf;
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(buf, m.p, m.nv * 3), 3));
    g.setAttribute('normal', new T.BufferAttribute(new Int8Array(buf, m.n, m.nv * 3), 3, true));
    if (m.uv >= 0) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(buf, m.uv, m.nv * 2), 2));
    else {
      var mid = new Uint8Array(buf, m.m, m.nv), c = new Float32Array(m.nv * 3), mats = pk.meta.mats.map(function (mt) { var v = palette && palette[mt.name]; return v ? col(v) : mt.c; }), i;
      for (i = 0; i < m.nv; i++) { var cc = mats[mid[i]]; c[i * 3] = cc[0]; c[i * 3 + 1] = cc[1]; c[i * 3 + 2] = cc[2]; }
      g.setAttribute('color', new T.BufferAttribute(c, 3));
    }
    g.setIndex(new T.BufferAttribute(new Uint32Array(buf, m.i, m.ni), 1));
    g.userData = { h: m.h, w: m.w, tex: m.tex };
    return (geoCache[key] = g);
  };
  function windify(mat, sway) {
    mat.onBeforeCompile = function (s) {
      s.uniforms.uT = uT; s.uniforms.uSway = { value: sway };
      s.vertexShader = 'uniform float uT; uniform float uSway;\n' + s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n#ifdef USE_INSTANCING\n vec3 ip = instanceMatrix[3].xyz;\n#else\n vec3 ip = vec3(0.0);\n#endif\n float hh = max(position.y, 0.0); hh *= hh;\n transformed.x += sin(uT * 1.3 + ip.x * .0021 + ip.z * .0017) * hh * uSway;\n transformed.z += cos(uT * 1.05 + ip.z * .0019) * hh * uSway * .7;');
    };
    mat.customProgramCacheKey = function () { return 'nk' + sway; };
    return mat;
  }
  function material(g, o) {
    var sway = o.sway == null ? .02 : o.sway, mat;
    if (g.userData.tex) {
      var tex = texCache[g.userData.tex];
      if (!tex) { tex = texCache[g.userData.tex] = new T.TextureLoader().load(BASE + 'tex/' + g.userData.tex + '.jpg'); tex.colorSpace = T.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 4; }
      texRefs[g.userData.tex] = (texRefs[g.userData.tex] || 0) + 1;
      mat = new T.MeshLambertMaterial({ map: tex, side: T.DoubleSide, color: o.tint || 0xffffff }); mat.userData.texKey = g.userData.tex;
    } else mat = new T.MeshLambertMaterial({ vertexColors: true, color: o.tint || 0xffffff, side: o.side2 ? T.DoubleSide : T.FrontSide });
    return windify(mat, sway);
  }
  /* scatter(ctx, opts) -> { update(cam, t), dispose() }
     opts: { path, groundY(x,z), seed, chunks, far, clearance (half-width kept free around the run), items: [
       { pack, ids:[..], n, h:[min,max] (world height), lat:[min,max], sink, tilt, palette, palKey, tint, sway, jitter (colour), cluster } ] } */
  NK.scatter = function (ctx, o) {
    var path = o.path || [], PL = path.length, made = [], groups = [], C = Math.min(6, o.chunks || 6), far = o.far || 16000, rnd = prng(o.seed || 1), dm = new T.Object3D(), cc = new T.Color();
    if (PL < 4) return { update: function () {}, dispose: function () {} };
    var gy = o.groundY || function (x, z) { return 0; };
    (o.items || []).forEach(function (it) {
      var ids = it.ids.filter(function (id) { return NK.geometry(it.pack, id, it.palette, it.palKey); }); if (!ids.length) return;
      var buckets = {}; /* id -> chunk -> [matrices] */
      for (var k = 0; k < it.n; k++) {
        var id = ids[Math.floor(rnd() * ids.length)], g = NK.geometry(it.pack, id, it.palette, it.palKey);
        var idx = Math.floor(rnd() * PL), pt = path[idx], side = rnd() < .5 ? -1 : 1, lat = (it.lat[0] + Math.pow(rnd(), it.bias || 1) * (it.lat[1] - it.lat[0])) * side;
        var x = pt.p[0] + pt.r[0] * lat + (rnd() - .5) * (it.spread || 600), z = pt.p[2] + pt.r[2] * lat + (rnd() - .5) * (it.spread || 600);
        var hgt = it.h[0] + rnd() * (it.h[1] - it.h[0]), sc = hgt / Math.max(.01, g.userData.h), y = (it.y != null ? it.y(x, z, pt) : gy(x, z)) - (it.sink || 0) * hgt;
        dm.position.set(x, y, z); dm.rotation.set((rnd() - .5) * (it.tilt || 0), rnd() * 6.283, (rnd() - .5) * (it.tilt || 0)); dm.scale.setScalar(sc); dm.updateMatrix();
        var ch = Math.min(C - 1, Math.floor(idx / PL * C)), b = buckets[id] = buckets[id] || [];
        (b[ch] = b[ch] || []).push(dm.matrix.clone(), it.jitter ? 1 - rnd() * it.jitter : 1);
      }
      Object.keys(buckets).forEach(function (id) {
        var g = NK.geometry(it.pack, id, it.palette, it.palKey), mat = material(g, it); made.push(mat);
        buckets[id].forEach(function (list, ch) {
          if (!list) return; var n = list.length / 2, im = new T.InstancedMesh(g, mat, n), i;
          for (i = 0; i < n; i++) { im.setMatrixAt(i, list[i * 2]); if (it.jitter) { var j = list[i * 2 + 1]; im.setColorAt(i, cc.setRGB(j, j, j)); } }
          im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
          im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false; im.matrixAutoUpdate = false; im.updateMatrix();
          ctx.add(im); groups.push({ m: im, c: im.boundingSphere.center, r: im.boundingSphere.radius });
        });
      });
    });
    var fr = 0;
    return {
      count: groups.length,
      update: function (cam, t) {
        uT.value = t;
        if ((fr++ % 12) === 0 && cam) { var p = cam.position; groups.forEach(function (gp) { gp.m.visible = gp.c.distanceTo(p) - gp.r < far; }); }
      },
      dispose: function () {
        groups.forEach(function (gp) { if (gp.m.parent) gp.m.parent.remove(gp.m); gp.m.dispose(); });
        made.forEach(function (m) {
          var k = m.userData.texKey; m.dispose();
          if (k != null && texRefs[k] && --texRefs[k] <= 0) { delete texRefs[k]; if (texCache[k]) { texCache[k].dispose(); delete texCache[k]; } }
        });
      }
    };
  };
  window.NatureKit = NK;
})();
