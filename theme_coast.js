/* COASTAL CLIFFS - bright midday rocky shoreline. Tall layered sea cliffs on the left, a turquoise ocean far below
   on the right with animated sparkle and foam, sea stacks, a lighthouse on the clifftop, a small harbour with boats,
   gulls and grassy cliff tops under a crisp blue sky.
   Built from CC0 assets only (Kenney Nature Kit, Kenney Pirate Kit, Quaternius Ultimate Nature Pack) packed into
   nature/pack_coast.js and drawn through NatureKit geometry, plus procedural ribbons for sea, foam and cliffs.
   Layout rules: nothing sits within 2600 units sideways of any path point (cliff foot starts at 2800, scenery further
   out, and every scenery item also keeps its own footprint radius clear), nothing hangs over the flight corridor, and
   every height is relative to the nearby path point, because the course descends thousands of units.
   Look: warm sandstone floor (not chalk white), saturated strata in the cliff face with dark bedding lines, a
   turquoise-to-cobalt sea graded by vertex colour, and two surf lines at the cliff foot. No shadows; instancing and
   merged geometry keep draw calls low. */
(function () {
  'use strict';
  var PACK = 'coast', PI = Math.PI, TAU = Math.PI * 2;
  var SEA = 1500;     /* sea surface sits this far below the path point */
  var CX = 2800;      /* cliff foot, sideways from the centre line (left side) */
  var HW = 30000;     /* half-width of the ground/sea ribbons */
  var STEP = 3;       /* path samples per ribbon row */
  var FACE = 6;       /* cliff face rows (profile = 13 points) */
  var K = 13;

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function setProp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function hash(n) { var f = Math.sin(n * 127.1 + 311.7) * 43758.5453; return f - Math.floor(f); }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }

  /* cliff height above the sea, a smooth function of the path point so the cliffs drift with the course */
  function cliffH(p) { return 1100 + 650 * (0.5 + 0.5 * Math.sin(p[2] * 0.00031 + p[0] * 0.00017 + 0.7)) + 180 * Math.sin(p[0] * 0.0011 + p[2] * 0.0007); }
  function seaY(pt) { return pt.p[1] - SEA; }
  function topY(pt) { return seaY(pt) + cliffH(pt.p); }

  /* periodic value noise, used for the rock, sand and water textures */
  function vnoise(S, cells, r) {
    var g = new Float32Array(cells * cells), out = new Float32Array(S * S), i, x, y;
    for (i = 0; i < g.length; i++) g[i] = r();
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var fx = x / S * cells, fy = y / S * cells, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      var a = g[(y0 % cells) * cells + (x0 % cells)], b = g[(y0 % cells) * cells + ((x0 + 1) % cells)];
      var c = g[((y0 + 1) % cells) * cells + (x0 % cells)], d = g[((y0 + 1) % cells) * cells + ((x0 + 1) % cells)];
      out[y * S + x] = (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
    }
    return out;
  }
  function fbm(S, r) {
    var a = vnoise(S, 4, r), b = vnoise(S, 8, r), c = vnoise(S, 16, r), o = new Float32Array(S * S), i;
    for (i = 0; i < o.length; i++) o[i] = a[i] * 0.5 + b[i] * 0.3 + c[i] * 0.2;
    return o;
  }

  /* sandy stone albedo for the ramp (greyscale, the ramp vertex colours do the tinting) */
  function rampAlbedo(S, h, r) {
    var o = cv(S, S); if (!o) return null;
    var img = o.g.createImageData(S, S), d = img.data, i, x, y, v;
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      i = y * S + x; v = 0.86 + 0.12 * h[i] + (r() < 0.03 ? 0.08 : 0);
      v = Math.max(0, Math.min(1, v)) * 255;
      d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
    }
    o.g.putImageData(img, 0, 0);
    return o.c;
  }
  /* tangent-space normal map from the same height field (wrapping, so it tiles) */
  function rampNormal(S, h, strength) {
    var o = cv(S, S); if (!o) return null;
    var img = o.g.createImageData(S, S), d = img.data, x, y, i;
    function H(xx, yy) { return h[((yy + S) % S) * S + ((xx + S) % S)]; }
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      var l = Math.sqrt(dx * dx + dy * dy + 1); i = (y * S + x) * 4;
      d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (-dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    o.g.putImageData(img, 0, 0);
    return o.c;
  }
  /* cliff rock albedo: horizontal strata bands with grain (u across the face, v up the face) */
  function cliffAlbedo(S, h) {
    var o = cv(S, S); if (!o) return null;
    var img = o.g.createImageData(S, S), d = img.data, x, y, i;
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      i = y * S + x; var v = 0.84 + 0.1 * h[i] + 0.08 * Math.sin(y * 0.32 + h[i] * 6.0);
      v = Math.max(0, Math.min(1, v)) * 255;
      d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
    }
    o.g.putImageData(img, 0, 0);
    return o.c;
  }
  /* sea texture: deep to light turquoise with soft patches and white sparkle glints (tiles) */
  function seaCanvas() {
    var o = cv(256, 256); if (!o) return null;
    var g = o.g, r = prng(31337), i, x, y, rad;
    /* near-neutral albedo: the colour comes from the vertex gradient (turquoise shallows to cobalt deep water) */
    g.fillStyle = 'rgb(214,234,236)'; g.fillRect(0, 0, 256, 256);
    for (i = 0; i < 90; i++) {
      x = r() * 256; y = r() * 256; rad = 14 + r() * 40;
      g.fillStyle = 'rgba(' + (150 + r() * 40 | 0) + ',' + (190 + r() * 25 | 0) + ',' + (200 + r() * 25 | 0) + ',0.4)';
      g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
    }
    for (i = 0; i < 260; i++) {
      x = r() * 256; y = r() * 256; rad = 0.8 + r() * 2.2;
      g.fillStyle = 'rgba(255,255,250,' + (0.55 + r() * 0.45).toFixed(2) + ')';
      g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
    }
    return o.c;
  }
  /* foam: white streaks with alpha, used as a transparent strip along the cliff foot */
  function foamCanvas() {
    var o = cv(256, 64); if (!o) return null;
    var g = o.g, r = prng(777), i, x, y, rad;
    g.clearRect(0, 0, 256, 64);
    for (i = 0; i < 140; i++) {
      x = r() * 256; y = 32 + (r() - 0.5) * 40; rad = 3 + r() * 9;
      g.fillStyle = 'rgba(255,255,255,' + (0.35 + r() * 0.5).toFixed(2) + ')';
      g.beginPath(); g.ellipse(x, y, rad * 2.2, rad * 0.7, 0, 0, TAU); g.fill();
    }
    return o.c;
  }
  /* soft cloud puffs, merged once (one draw call per cloud) */
  function puffGeometry(T, rnd, parts) {
    var base = new T.SphereGeometry(1, 9, 6), bp = base.attributes.position.array, bi = base.index.array;
    var nv = bp.length / 3, pos = new Float32Array(parts * nv * 3), idx = new Uint32Array(parts * bi.length), k, j, vo = 0, io = 0;
    for (k = 0; k < parts; k++) {
      var cx = (rnd() - 0.5) * 2.4, cy = (rnd() - 0.5) * 0.6 + (k ? 0.1 : 0), cz = (rnd() - 0.5) * 1.2, s = 0.55 + rnd() * 0.55;
      for (j = 0; j < nv; j++) { pos[vo++] = bp[j * 3] * s + cx; pos[vo++] = bp[j * 3 + 1] * s * 0.85 + cy; pos[vo++] = bp[j * 3 + 2] * s + cz; }
      for (j = 0; j < bi.length; j++) idx[io++] = bi[j] + k * nv;
    }
    base.dispose();
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setIndex(new T.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    return g;
  }
  /* a simple gull: four triangles, one merged geometry */
  function gullGeometry(T) {
    var v = new Float32Array([
      0, 0, -8, -12, 0.5, -2, 0, 0, 3,
      0, 0, 3, -12, 0.5, -2, -4, 0, 5,
      0, 0, -8, 0, 0, 3, 12, 0.5, -2,
      0, 0, 3, 4, 0, 5, 12, 0.5, -2
    ]);
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(v, 3)); g.computeVertexNormals();
    return g;
  }

  function themeCoast(ctx) {
    var T = ctx.THREE || window.THREE, rnd = ctx.rnd || Math.random, AR = ctx.path || [], PL = AR.length;
    var disposables = [], mats = [], anim = [], i, j, k, c;
    function keep(o) { disposables.push(o); return o; }
    function tex(canvas, srgb, repeatX, repeatY) {
      var t = keep(new T.CanvasTexture(canvas));
      t.wrapS = t.wrapT = T.RepeatWrapping; if (srgb) t.colorSpace = T.SRGBColorSpace;
      if (repeatX) t.repeat.set(repeatX, repeatY || 1); t.anisotropy = 4; t.needsUpdate = true;
      return t;
    }
    if (PL < 8) return function () {};

    /* ---------- look: warm golden hour, amber haze for layered depth, low-sun glitter on the sea */
    call(ctx, 'setSky', [0.17, 0.33, 0.62], [1.0, 0.75, 0.5], [0.93, 0.6, 0.42], 1.4);   /* golden hour: deep blue zenith, amber horizon haze (fog = mid) */
    call(ctx, 'setEnv', 1.15);
    call(ctx, 'setLights', { hemi: 1.15, sun: 2.7, sunColor: 0xffc47e, hemiSky: 0xffdcb4, hemiGround: 0x2f5e74 });
    call(ctx, 'setTone', 1.1, 'aces');
    call(ctx, 'setPost', { bloom: 0.55, bloomThreshold: 0.8, saturation: 1.14, contrast: 1.1, exposure: 1.06, tint: [1.07, 1.0, 0.88], lift: [0.012, 0.006, 0.0], vignette: 0.32, grain: 0.02, aberration: 0, distortion: 0, speedBlur: 0.2, rays: 0.95 });
    call(ctx, 'setGodRays', 0.9, [1.0, 0.78, 0.46]);
    call(ctx, 'setHud', { font: '"Trebuchet MS","Gill Sans",sans-serif', accent: '#ffd166', accent2: '#3fd0c9', text: '#f4fbff' });
    call(ctx, 'rimColor', 0xffc48a);
    call(ctx, 'streakColor', 0xffffff);
    setProp(ctx.fog, 'near', 2800); setProp(ctx.fog, 'far', 34000);
    if (ctx.islands) ctx.islands.visible = false;   /* the coast replaces the stock sky islands */

    /* ---------- ramp: pale sun-bleached stone with fine grain and a bump map */
    var rnum = prng(2024), h = fbm(256, rnum);
    var rampMap = tex(rampAlbedo(256, h, prng(99)), true, 1, 1);
    var rampNrm = tex(rampNormal(256, h, 2.2), false, 1, 1);
    call(ctx, 'setRampMaps', { map: rampMap, normalMap: rampNrm, normalScale: [0.55, 0.55] });
    /* warm sandstone road (it was cream and read as snow) */
    call(ctx, 'recolorRamps', [0xc98d52, 0xb9793f, 0xd9a86c, 0xa96a3c], 0.95, 1.15);
    var rm = ctx.rampMat;
    setProp(rm, 'roughness', 0.62); setProp(rm, 'metalness', 0.02); setProp(rm, 'envMapIntensity', 1.15);
    call(ctx, 'setRampFx', { macro: 0.2, wear: 0.2, detail: 0.35, scale: 1.0, wet: 0, dust: 0.05, clearcoat: 0.35, clearcoatRoughness: 0.22 });
    var sl = ctx.slabMat; if (sl) { sl.color.setHex(0x9a8a72); setProp(sl, 'roughness', 0.85); setProp(sl, 'metalness', 0); }

    /* ---------- clouds: merged puffs, bright and high */
    var cloudMat = keep(new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffb27a, emissiveIntensity: 0.32, fog: true })); mats.push(cloudMat);
    var cloudGeo = [keep(puffGeometry(T, rnum, 4)), keep(puffGeometry(T, rnum, 5)), keep(puffGeometry(T, rnum, 6))];
    call(ctx, 'replaceClouds', function (THREE_, r) {
      var m = new THREE_.Mesh(cloudGeo[(r() * cloudGeo.length) | 0], cloudMat), s = 240 + r() * 320;
      m.scale.set(s * 1.6, s, s * 1.1); m.rotation.y = r() * PI * 2; m.frustumCulled = false;
      return m;
    });

    /* folding courses: a terrain vertex that sits in the flight corridor of a path point within 2600 sideways (less than
       1200 below it) is lowered under that point, so a ribbon never rises into the racing line. Flat courses are untouched. */
    function keepUnderCourse(arr) {
      for (var q = 0; q < arr.length; q += 3) {
        var x = arr[q], y = arr[q + 1], z = arr[q + 2];
        for (var a = 0; a < PL; a++) {
          var dx = AR[a].p[0] - x, dz = AR[a].p[2] - z;
          if (dx * dx + dz * dz < 6760000 && y > AR[a].p[1] - 1200) y = Math.min(y, AR[a].p[1] - 1500);
        }
        arr[q + 1] = y;
      }
    }

    /* ---------- sea: one ribbon far below the course, columns: under the cliff foot, centre, open water, horizon */
    var rows = [], ri;
    for (ri = 0; ri < PL; ri += STEP) rows.push(ri);
    if (rows[rows.length - 1] !== PL - 1) rows.push(PL - 1);
    var R = rows.length, LS = [-CX - 900, 0, 6000, HW];
    var sp = [], su = [], si = [];
    for (j = 0; j < R; j++) {
      var P = AR[rows[j]], g = seaY(P);
      for (c = 0; c < LS.length; c++) {
        sp.push(P.p[0] + P.r[0] * LS[c], g, P.p[2] + P.r[2] * LS[c]);
        su.push(LS[c] / 1800, j * 0.6);
      }
    }
    for (j = 0; j < R - 1; j++) for (c = 0; c < LS.length - 1; c++) {
      var a0 = j * LS.length + c, a1 = a0 + LS.length;
      si.push(a0, a1, a0 + 1, a1, a1 + 1, a0 + 1);
    }
    /* water colour by lateral column: turquoise in the shallows under the cliff, cobalt out at sea, deeper toward the horizon */
    var SEA_COL = [new T.Color(0x3fdcc6), new T.Color(0x18a4c9), new T.Color(0x0b63ad), new T.Color(0x0a4a8c)];
    var sc2 = [];
    for (j = 0; j < R; j++) for (c = 0; c < LS.length; c++) sc2.push(SEA_COL[c].r, SEA_COL[c].g, SEA_COL[c].b);
    keepUnderCourse(sp);
    var seaGeo = keep(new T.BufferGeometry());
    seaGeo.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
    seaGeo.setAttribute('uv', new T.Float32BufferAttribute(su, 2));
    seaGeo.setAttribute('color', new T.Float32BufferAttribute(sc2, 3));
    seaGeo.setIndex(si); seaGeo.computeVertexNormals();
    var seaTexture = tex(seaCanvas(), true, 1, 1);
    /* roughness 0.2 and envMapIntensity 1.3 are kept on purpose: theme_coast_l11.js finds the sea by these values */
    var seaMat = keep(new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map: seaTexture, roughness: 0.2, metalness: 0.0, envMapIntensity: 1.3 })); mats.push(seaMat);
    var seaMesh = new T.Mesh(seaGeo, seaMat); seaMesh.frustumCulled = false; seaMesh.userData.noClear = 1;
    call(ctx, 'add', seaMesh);

    /* foam strip where the surf meets the cliff foot, texture scrolls for a moving edge */
    var fp = [], fu = [], fi = [], FL = [-CX - 700, -CX - 530, -CX - 380];   /* middle column sits on the waterline where the talus crosses sea level */
    var foamTexture = tex(foamCanvas(), true, 1, 1);
    for (j = 0; j < R; j++) {
      var Pf = AR[rows[j]], gf = seaY(Pf) + 8;
      for (c = 0; c < FL.length; c++) { fp.push(Pf.p[0] + Pf.r[0] * FL[c], gf, Pf.p[2] + Pf.r[2] * FL[c]); fu.push(j * 0.25, c * 0.5); }
    }
    for (j = 0; j < R - 1; j++) for (c = 0; c < FL.length - 1; c++) {
      var f0 = j * FL.length + c, f1 = f0 + FL.length;
      fi.push(f0, f1, f0 + 1, f1, f1 + 1, f0 + 1);
    }
    keepUnderCourse(fp);
    var foamGeo = keep(new T.BufferGeometry());
    foamGeo.setAttribute('position', new T.Float32BufferAttribute(fp, 3));
    foamGeo.setAttribute('uv', new T.Float32BufferAttribute(fu, 2));
    foamGeo.setIndex(fi); foamGeo.computeVertexNormals();
    var foamMat = keep(new T.MeshBasicMaterial({ color: 0xf4fbff, map: foamTexture, transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide })); mats.push(foamMat);
    var foamMesh = new T.Mesh(foamGeo, foamMat); foamMesh.frustumCulled = false; foamMesh.userData.noClear = 1;
    call(ctx, 'add', foamMesh);

    /* second, fainter surf line further out, so the break reads as a set of waves rather than one white edge */
    var fp2 = [], fu2 = [], fi2 = [], FL2 = [-CX - 1180, -CX - 1040, -CX - 900];
    for (j = 0; j < R; j++) {
      var Pf2 = AR[rows[j]], gf2 = seaY(Pf2) + 6;
      for (c = 0; c < FL2.length; c++) { fp2.push(Pf2.p[0] + Pf2.r[0] * FL2[c], gf2, Pf2.p[2] + Pf2.r[2] * FL2[c]); fu2.push(j * 0.25, c * 0.5); }
    }
    for (j = 0; j < R - 1; j++) for (c = 0; c < FL2.length - 1; c++) {
      var h0 = j * FL2.length + c, h1 = h0 + FL2.length;
      fi2.push(h0, h1, h0 + 1, h1, h1 + 1, h0 + 1);
    }
    keepUnderCourse(fp2);
    var foamGeo2 = keep(new T.BufferGeometry());
    foamGeo2.setAttribute('position', new T.Float32BufferAttribute(fp2, 3));
    foamGeo2.setAttribute('uv', new T.Float32BufferAttribute(fu2, 2));
    foamGeo2.setIndex(fi2); foamGeo2.computeVertexNormals();
    var foamMat2 = keep(new T.MeshBasicMaterial({ color: 0xeaf8fb, map: foamTexture, transparent: true, opacity: 0.45, depthWrite: false, side: T.DoubleSide })); mats.push(foamMat2);
    var foamMesh2 = new T.Mesh(foamGeo2, foamMat2); foamMesh2.frustumCulled = false; foamMesh2.userData.noClear = 1;
    call(ctx, 'add', foamMesh2);

    /* ---------- cliffs: one ribbon, stepped profile per row: talus, layered face, grassy clifftop running to HW */
    var rockTexture = tex(cliffAlbedo(256, fbm(256, prng(555))), true, 1, 1);
    /* strata: cream limestone, ochre, rust sandstone, grey granite and buff, with dark bedding lines between beds */
    var STRATA = [0xf3e2bd, 0xe2a96a, 0xc2703f, 0x9b9189, 0xead6a4].map(function (hx) { return new T.Color(hx); });
    var GRASS = new T.Color(0x6fae4a), TALUS = new T.Color(0x8c8676), WET = new T.Color(0x2f6f6b);
    var cp = [], cu = [], cc = [], ci = [], prof = { lat: new Float32Array(K), h: new Float32Array(K), top: new Uint8Array(K) };
    function profile(p, jj) {
      var H = cliffH(p), n = Math.sin(jj * 0.37) * 0.5 + Math.sin(jj * 0.113 + 1.3) * 0.5, q = 0, t;
      function add(lat, hh, top) { prof.lat[q] = lat; prof.h[q] = hh; prof.top[q] = top; q++; }
      add(-CX - 700, -90, 0);
      add(-CX - 260, H * 0.12 + 30 * n, 0);
      add(-CX - 120, H * 0.2, 0);
      for (var f = 1; f <= FACE; f++) {
        t = f / FACE;
        add(-CX - 30 - 60 * Math.abs(Math.sin(jj * 0.09 + f * 2.1)) * (f % 2), H * (0.2 + 0.8 * t), 0);
      }
      add(-CX - 300, H + 40 * n, 1);
      add(-CX - 1800, H + 60 * Math.sin(jj * 0.05), 1);
      add(-CX - 6000, H + 90 * Math.sin(jj * 0.021 + 2), 1);
      add(-HW, H + 150 * Math.sin(jj * 0.013 + 0.7), 1);
    }
    for (j = 0; j < R; j++) {
      profile(AR[rows[j]].p, rows[j]);
      var Pc = AR[rows[j]], gc = seaY(Pc), H2 = cliffH(Pc.p);
      for (k = 0; k < K; k++) {
        var lat = prof.lat[k], hh = prof.h[k];
        cp.push(Pc.p[0] + Pc.r[0] * lat, gc + hh, Pc.p[2] + Pc.r[2] * lat);
        cu.push(lat / 700, hh / 300);
        var col;
        if (prof.top[k]) {
          var gj = 0.92 + 0.12 * hash(rows[j] * 13 + k);
          col = new T.Color(GRASS.r * gj, GRASS.g * gj, GRASS.b * gj);
        } else if (hh < 0) {
          col = WET;
        } else if (k < 3) {
          col = TALUS;
        } else {
          var yb = (hh + 30 * Math.sin(rows[j] * 0.2)) / 90, band = Math.floor(yb), sc = STRATA[((band % 5) + 5) % 5];
          var bed = (yb - band) < 0.07 ? 0.7 : 1;   /* thin dark bedding plane at the base of each bed */
          var jit = (0.94 + 0.1 * hash(rows[j] * 7 + k * 3)) * bed;
          col = new T.Color(sc.r * jit, sc.g * jit, sc.b * jit);
        }
        cc.push(col.r, col.g, col.b);
      }
    }
    for (j = 0; j < R - 1; j++) for (k = 0; k < K - 1; k++) {
      var q0 = j * K + k, q1 = q0 + K;
      ci.push(q0, q1, q0 + 1, q1, q1 + 1, q0 + 1);
    }
    keepUnderCourse(cp);
    var cliffGeo = keep(new T.BufferGeometry());
    cliffGeo.setAttribute('position', new T.Float32BufferAttribute(cp, 3));
    cliffGeo.setAttribute('uv', new T.Float32BufferAttribute(cu, 2));
    cliffGeo.setAttribute('color', new T.Float32BufferAttribute(cc, 3));
    cliffGeo.setIndex(ci); cliffGeo.computeVertexNormals();
    var cliffMat = keep(new T.MeshStandardMaterial({ vertexColors: true, map: rockTexture, side: T.DoubleSide, roughness: 0.88, metalness: 0, envMapIntensity: 0.8 })); mats.push(cliffMat);
    var cliffMesh = new T.Mesh(cliffGeo, cliffMat); cliffMesh.frustumCulled = false; cliffMesh.userData.noClear = 1;
    call(ctx, 'add', cliffMesh);

    /* ---------- scenery: instanced models from the coast pack, placed by path index and sideways range */
    var NK = window.NatureKit, packOK = !!(NK && window.NaturePacks && window.NaturePacks[PACK]);
    var dm = new T.Object3D(), tint = new T.Color();
    /* course clearance: lateral offsets are measured from one path point, so on folding courses (NEON NIGHT) a
       lateral position can land on another stretch of the track. Anything closer than 2500 to any path point is dropped. */
    var TX = new Float64Array(PL), TZ = new Float64Array(PL), ti;
    for (ti = 0; ti < PL; ti++) { TX[ti] = AR[ti].p[0]; TZ[ti] = AR[ti].p[2]; }
    function clearOfCourse(x, z, R) {
      var lim = (R + 2600) * (R + 2600);
      for (var q = 0; q < PL; q++) { var dx = TX[q] - x, dz = TZ[q] - z; if (dx * dx + dz * dz < lim) return false; }
      return true;
    }
    function place(items) {
      if (!packOK) return;
      items.forEach(function (it, ii) {
        var i0 = it.idx ? it.idx[0] : 0, i1 = it.idx ? it.idx[1] : PL - 1;
        var ids = it.ids.filter(function (id) { return NK.geometry(PACK, id, it.pal, it.key); });
        if (!ids.length) return;
        var buckets = {};
        for (var n = 0; n < it.n; n++) {
          var id = ids[Math.floor(rnd() * ids.length)], geo = NK.geometry(PACK, id, it.pal, it.key);
          var pi = i0 + Math.floor(rnd() * (i1 - i0 + 1)), pt = AR[Math.min(PL - 1, pi)];
          var lat = it.lat[0] + (it.lat[1] - it.lat[0]) * rnd(), sp2 = it.spread || 300;
          var x = pt.p[0] + pt.r[0] * lat + (rnd() - 0.5) * sp2, z = pt.p[2] + pt.r[2] * lat + (rnd() - 0.5) * sp2;
          var hgt = it.h[0] + (it.h[1] - it.h[0]) * rnd(), sc = hgt / Math.max(0.01, geo.userData.h);
          /* clearance is 2600 from the course plus the item's own footprint, so no part of it reaches the racing line */
          var fr = Math.max(80, hgt * Math.max(1, (geo.userData.w || 1) / Math.max(0.01, geo.userData.h || 1)));   /* footprint radius from the model's own width */
          if (!clearOfCourse(x, z, fr)) continue;
          var y = (it.y ? it.y(pt) : seaY(pt)) - (it.sink || 0) * hgt;
          dm.position.set(x, y, z); dm.rotation.set((rnd() - 0.5) * (it.tilt || 0), rnd() * TAU, (rnd() - 0.5) * (it.tilt || 0));
          dm.scale.setScalar(sc); dm.updateMatrix();
          var b = buckets[id] = buckets[id] || [];
          b.push(dm.matrix.clone(), it.jit ? 0.85 + rnd() * 0.3 : 1);
        }
        Object.keys(buckets).forEach(function (bid) {
          var list = buckets[bid], g2 = NK.geometry(PACK, bid, it.pal, it.key), cnt = list.length / 2;
          var mt = keep(new T.MeshStandardMaterial({ vertexColors: true, color: it.tint || 0xffffff, roughness: it.rough != null ? it.rough : 0.8, metalness: 0, envMapIntensity: 0.9 }));
          mats.push(mt);
          var im = new T.InstancedMesh(g2, mt, cnt), q;
          for (q = 0; q < cnt; q++) {
            im.setMatrixAt(q, list[q * 2]);
            if (it.jit) { var jv = list[q * 2 + 1]; im.setColorAt(q, tint.setRGB(jv, jv, jv)); }
          }
          im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
          im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false;
          call(ctx, 'add', im);
        });
      });
    }

    var clifftop = function (pt) { return topY(pt) - 6; };
    var seaLevel = function (pt) { return seaY(pt); };
    var LI = Math.floor(PL * 0.55), HI = Math.floor(PL * 0.38);   /* lighthouse and harbour path indices */
    place([
      /* clifftop trees and palms, out on the left plateau */
      { ids: ['qu_PalmTree_2', 'qu_PalmTree_4', 'qu_CommonTree_3', 'qu_CommonTree_4', 'qu_PineTree_5'], n: 90, h: [240, 520], lat: [-16000, -4200], spread: 500, jit: 1, y: clifftop, sink: 0.02, tilt: 0.06, key: 'top_trees', pal: null },
      /* shrubs, grass and flowers on the top */
      { ids: ['qu_Bush_1', 'qu_Bush_2', 'nk_plant_bushLarge', 'nk_grass_leafsLarge', 'qu_Grass_Short', 'qu_Flowers', 'qu_Plant_1'], n: 240, h: [60, 150], lat: [-14000, -3400], spread: 500, jit: 1, y: clifftop, sink: 0.05, key: 'top_bush', pal: { grass: 0x7fb45a, dirt: 0xc9a77a } },
      /* weathered boulders on the cliff edge */
      { ids: ['nk_rock_largeA', 'nk_rock_largeC', 'qu_Rock_Moss_2', 'nk_rock_smallTopA'], n: 34, h: [120, 260], lat: [-4200, -7000], spread: 400, jit: 1, y: clifftop, sink: 0.25, tilt: 0.15, key: 'edge_rocks', pal: { _defaultMat: 0xb7b0a2, grass: 0x7fb45a, dirt: 0xc9a77a } },
      /* surf-washed boulders at the cliff foot */
      { ids: ['nk_rock_tallA', 'nk_rock_tallB', 'pk_rocks-a', 'pk_rocks-b'], n: 46, h: [90, 260], lat: [-3050, -3700], spread: 200, jit: 1, y: seaLevel, sink: 0.35, tilt: 0.2, key: 'foot_rocks', pal: { _defaultMat: 0xa9a293, Rock: 0xa9a293, colormap: 0x9c948a } },
      /* sea stacks standing out in the ocean, right side of the course */
      { ids: ['nk_rock_tallA', 'nk_rock_tallB', 'qu_Rock_4', 'pk_rocks-b'], n: 42, h: [700, 1500], lat: [4500, 22000], spread: 600, jit: 0.4, y: seaLevel, sink: 0.25, tilt: 0.1, rough: 0.9, key: 'stacks', pal: { _defaultMat: 0xb1a994, colormap: 0x9c948a, Rock: 0xb1a994 } },
      /* small harbour: boats moored on the water, pier and crates beside the course */
      { ids: ['pk_ship-small', 'pk_ship-medium'], n: 3, h: [260, 360], lat: [4800, 7500], idx: [HI - 25, HI + 25], spread: 500, jit: 0.2, y: seaLevel, sink: 0.04, tilt: 0.04, key: 'harbour_ships', pal: { colormap: 0xb07c4c } },
      { ids: ['pk_boat-row-large', 'pk_boat-row-small'], n: 9, h: [120, 170], lat: [3600, 5200], idx: [HI - 20, HI + 20], spread: 300, jit: 0.2, y: seaLevel, sink: 0.05, tilt: 0.08, key: 'harbour_rows', pal: { colormap: 0xd9c08a } },
      { ids: ['pk_structure-platform-dock', 'pk_structure-platform-small'], n: 3, h: [60, 90], lat: [3300, 3600], idx: [HI - 8, HI + 8], spread: 80, y: seaLevel, sink: 0.02, key: 'harbour_dock', pal: { colormap: 0xa88a5e } },
      { ids: ['pk_crate', 'pk_barrel'], n: 10, h: [28, 40], lat: [3300, 3800], idx: [HI - 8, HI + 8], spread: 180, jit: 0.2, y: seaLevel, sink: 0.0, key: 'harbour_crates', pal: { colormap: 0xc0935a } }
    ]);

    /* ---------- lighthouse on the clifftop: stacked pirate-kit tower pieces, red lamp on top */
    var lhGroup = new T.Group(), lamp = null, halo = null;
    if (packOK) {
      var ltParts = ['pk_tower-base', 'pk_tower-middle-windows', 'pk_tower-middle-windows', 'pk_tower-top', 'pk_tower-roof'];
      var lhTotal = 0, lhParts = [], lh;
      ltParts.forEach(function (id) { var g3 = NK.geometry(PACK, id, { colormap: 0xf4efe2 }, 'lighthouse'); if (g3) { lhParts.push(g3); lhTotal += g3.userData.h; } });
      var lhH = 340, lsc = lhH / Math.max(0.01, lhTotal), acc = 0;
      var lhMat = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, envMapIntensity: 1.0 })); mats.push(lhMat);
      lhParts.forEach(function (g3) {
        var mm = new T.Mesh(g3, lhMat); mm.position.y = acc * lsc; mm.scale.setScalar(lsc); mm.frustumCulled = false; lhGroup.add(mm); acc += g3.userData.h;
      });
      var lampMat = keep(new T.MeshBasicMaterial({ color: 0xff3b2e })); mats.push(lampMat);
      var haloMat = keep(new T.MeshBasicMaterial({ color: 0xff8a6a, transparent: true, opacity: 0.22, depthWrite: false, blending: T.AdditiveBlending })); mats.push(haloMat);
      lamp = new T.Mesh(keep(new T.SphereGeometry(22, 12, 8)), lampMat);
      halo = new T.Mesh(keep(new T.SphereGeometry(70, 12, 8)), haloMat);
      lamp.position.y = acc * lsc + 40; halo.position.y = acc * lsc + 40;
      lhGroup.add(lamp); lhGroup.add(halo);
      var lpt = AR[LI], lhOK = false, lhX = 0, lhZ = 0, lo;
      /* step the lateral offset outward until the spot is clear of the course; if none is clear, leave the lighthouse out */
      for (lo = -5600; lo >= -9000 && !lhOK; lo -= 400) {
        lhX = lpt.p[0] + lpt.r[0] * lo; lhZ = lpt.p[2] + lpt.r[2] * lo;
        lhOK = clearOfCourse(lhX, lhZ, 0);
      }
      lhGroup.position.set(lhX, clifftop(lpt) - 20, lhZ);
      lhGroup.rotation.y = rnd() * TAU;
      lhGroup.traverse(function (o) { o.userData.noClear = 1; });
      if (lhOK) call(ctx, 'add', lhGroup);
    }

    /* ---------- gulls: a flock of 16 circling sideways of the course, one instanced draw call */
    var gullMesh = null, gullN = 16, gAnch = [];
    if (T.InstancedMesh) {
      var gGeo = keep(gullGeometry(T));
      var gMat = keep(new T.MeshStandardMaterial({ color: 0xffffff, side: T.DoubleSide, roughness: 0.8, metalness: 0 })); mats.push(gMat);
      gullMesh = new T.InstancedMesh(gGeo, gMat, gullN); gullMesh.frustumCulled = false; gullMesh.castShadow = false;
      for (var gi = 0; gi < gullN; gi++) {
        var gpt, side, glat, gx, gz, tries = 0;
        do {
          gpt = AR[Math.floor(rnd() * PL)]; side = rnd() < 0.5 ? -1 : 1; glat = (4500 + rnd() * 2600) * side;
          gx = gpt.p[0] + gpt.r[0] * glat; gz = gpt.p[2] + gpt.r[2] * glat;
        } while (!clearOfCourse(gx, gz, 900) && ++tries < 40);   /* orbit radius is at most 800 */
        /* no clear spot after 40 tries: this gull stays hidden (zero scale) so its orbit never crosses the racing line */
        gAnch.push({ x: gx, y: gpt.p[1] + 250 + rnd() * 500, z: gz, R: 420 + rnd() * 380, ph: rnd() * TAU, sp: 0.18 + rnd() * 0.12, s: 2.0 + rnd() * 0.8, fl: 7 + rnd() * 4, off: !clearOfCourse(gx, gz, 900) });
      }
      call(ctx, 'add', gullMesh);
      var gDummy = new T.Object3D();
      var gullAnim = function (t) {
        for (var q = 0; q < gullN; q++) {
          var G = gAnch[q], a2 = t * G.sp + G.ph;
          gDummy.position.set(G.x + Math.cos(a2) * G.R, G.y + Math.sin(t * 0.6 + G.ph) * 30, G.z + Math.sin(a2) * G.R);
          gDummy.rotation.set(0, PI - a2, 0);
          var flap = 0.75 + 0.5 * Math.abs(Math.sin(t * G.fl + G.ph));
          var gk = G.off ? 0 : 1;
          gDummy.scale.set(G.s * gk, G.s * flap * gk, G.s * gk);
          gDummy.updateMatrix();
          gullMesh.setMatrixAt(q, gDummy.matrix);
        }
        gullMesh.instanceMatrix.needsUpdate = true;
      };
    }

    /* ---------- animation: sparkle drift, foam pulse, lamp flicker, gulls */
    call(ctx, 'addAnimated', function (t, dt) {
      seaTexture.offset.set(t * 0.012, t * 0.006);
      foamTexture.offset.set(t * 0.05, 0);
      foamMat.opacity = 0.8 + 0.1 * Math.sin(t * 1.7);
      if (halo) halo.material.opacity = 0.18 + 0.08 * Math.sin(t * 3.1);
      if (gullMesh) gullAnim(t);
    });

    return function () {
      for (var q = 0; q < mats.length; q++) { try { mats[q].dispose(); } catch (e) {} }
      mats.length = 0;
      for (var d = 0; d < disposables.length; d++) { try { disposables[d].dispose(); } catch (e) {} }
      disposables.length = 0;
      anim.length = 0;
    };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'coast', name: 'Coastal Cliffs', apply: themeCoast });
})();
