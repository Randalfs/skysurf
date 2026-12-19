/* SKYHOLD KINGDOM - detail layer 4: three hero landmarks in the mid and far distance.
   Wraps the base 'skyhold' theme (theme_skyhold.js) the same way layers 1-3 do.
   Heroes are modelled procedurally rather than stacked from pack models: tapered and bevelled forms, tubes for
   bones and arches, shapes for torn membrane, each material merged into one BufferGeometry, so a whole hero is
   only a handful of draw calls. Materials are MeshStandard with canvas-generated grain, streaks, engraving and
   water shimmer, plus roughness and metalness variation.
     1. The Fallen Wyrm: a dragon skeleton sunk into the valley, ribcage, horned skull still raised, torn wing.
     2. The Broken Aqueduct: two-tier arcade on octagonal piers, a collapsed span, moss, a water channel that ends
        in mid-air, rubble and scrub at the foot.
     3. The Sundial of the Last Hour: stepped plinth, bronze gnomon, twelve obelisks, one of them broken.
   Track safety: each hero is placed only where every one of its sample points is at least 2600 units plus its
   own radius from every path point (all ctx.path points, not only the nearest one), and where the ground under it
   is flat enough to sit on. Nothing is placed over the course. Everything created is disposed on teardown.
   No shadows. The layer uses NatureKit only for scrub at the aqueduct foot (cached pack geometry, not owned). */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'skyhold') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('skyhold l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = PI * 2, PACK = 'skyhold', HW = 16000;
  var CLEAR = 2600, MARGIN = 150, SEP = 5200, CULL = 22000, SINK = 120;
  var ID = [0, 0, 0], ONE = [1, 1, 1];

  /* ---------- small helpers */
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function cvs(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }
  function xform(T, p, e, s) {
    var q = new T.Quaternion().setFromEuler(new T.Euler(e[0], e[1], e[2], 'XYZ'));
    return new T.Matrix4().compose(new T.Vector3(p[0], p[1], p[2]), q, new T.Vector3(s[0], s[1], s[2]));
  }

  /* ---------- procedural canvases (sRGB colour maps, shared by several materials) */
  function stoneCanvas(seed) {
    var o = cvs(256, 256); if (!o) return null;
    var g = o.g, r = prng(seed), i, x, y, a;
    g.fillStyle = '#eadfc8'; g.fillRect(0, 0, 256, 256);
    for (i = 0; i < 120; i++) {
      x = r() * 256; y = r() * 256; a = 8 + r() * 30;
      g.fillStyle = r() < 0.5 ? 'rgba(120,96,64,0.07)' : 'rgba(255,255,245,0.08)';
      g.beginPath(); g.arc(x, y, a, 0, TAU); g.fill();
    }
    for (i = 0; i < 16; i++) {
      y = r() * 256; g.strokeStyle = 'rgba(90,70,45,' + (0.07 + r() * 0.09).toFixed(3) + ')'; g.lineWidth = 1 + r() * 2.5;
      g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(70, y + (r() - 0.5) * 24, 180, y + (r() - 0.5) * 24, 256, y + (r() - 0.5) * 10); g.stroke();
    }
    for (i = 0; i < 1400; i++) { g.fillStyle = 'rgba(40,30,20,' + (0.05 + r() * 0.12).toFixed(3) + ')'; g.fillRect(r() * 256, r() * 256, 1 + r() * 1.5, 1 + r() * 1.5); }
    return o.c;
  }
  function boneCanvas() {
    var o = cvs(256, 256); if (!o) return null;
    var g = o.g, r = prng(55), i, x;
    g.fillStyle = '#eee4cc'; g.fillRect(0, 0, 256, 256);
    for (i = 0; i < 220; i++) {
      x = r() * 256; g.strokeStyle = 'rgba(120,100,70,' + (0.05 + r() * 0.12).toFixed(3) + ')'; g.lineWidth = 0.6 + r() * 1.8;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - 0.5) * 8, 256); g.stroke();
    }
    for (i = 0; i < 7; i++) {
      x = r() * 256; g.strokeStyle = 'rgba(70,55,40,0.35)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, r() * 256); g.lineTo(x + (r() - 0.5) * 40, r() * 256); g.stroke();
    }
    return o.c;
  }
  function dialCanvas() {
    var S = 1024, o = cvs(S, S); if (!o) return null;
    var g = o.g, c = S / 2, i, a, r = prng(4242), L0, w, d;
    g.fillStyle = '#e6d4a6'; g.fillRect(0, 0, S, S);
    for (i = 0; i < 1600; i++) { g.fillStyle = 'rgba(90,70,40,' + (0.03 + r() * 0.05).toFixed(3) + ')'; g.fillRect(r() * S, r() * S, 2 + r() * 4, 1 + r() * 2); }
    g.strokeStyle = '#7d4f1a'; g.fillStyle = '#7d4f1a';
    for (i = 0; i < 60; i++) {
      a = i / 60 * TAU - PI / 2; L0 = (i % 5 === 0) ? 380 : 428; w = (i % 5 === 0) ? 10 : 4;
      g.lineWidth = w; g.beginPath(); g.moveTo(c + Math.cos(a) * L0, c + Math.sin(a) * L0); g.lineTo(c + Math.cos(a) * 480, c + Math.sin(a) * 480); g.stroke();
    }
    g.strokeStyle = 'rgba(184,128,36,0.95)'; g.lineWidth = 4;
    for (i = 0; i < 12; i++) { a = i / 12 * TAU - PI / 2; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * 370, c + Math.sin(a) * 370); g.stroke(); }
    g.beginPath(); g.arc(c, c, 350, 0, TAU); g.stroke();
    for (i = 0; i < 12; i++) {
      a = i / 12 * TAU - PI / 2; d = 318;
      g.beginPath(); g.moveTo(c + Math.cos(a) * d, c + Math.sin(a) * d - 22); g.lineTo(c + Math.cos(a) * d + 16, c + Math.sin(a) * d);
      g.lineTo(c + Math.cos(a) * d, c + Math.sin(a) * d + 22); g.lineTo(c + Math.cos(a) * d - 16, c + Math.sin(a) * d); g.closePath(); g.fill();
    }
    return o.c;
  }
  function waterCanvas() {
    var o = cvs(256, 256); if (!o) return null;
    var g = o.g, r = prng(818), i;
    g.fillStyle = '#5fb6de'; g.fillRect(0, 0, 256, 256);
    for (i = 0; i < 70; i++) {
      g.fillStyle = 'rgba(255,255,255,' + (0.08 + r() * 0.22).toFixed(3) + ')';
      g.beginPath(); g.ellipse(r() * 256, r() * 256, 8 + r() * 26, 1.5 + r() * 2.5, 0, 0, TAU); g.fill();
    }
    return o.c;
  }

  /* ---------- geometry helpers: collect pieces per material, then merge each material into one geometry */
  function mergeAll(T, geos) {
    var nv = 0, ni = 0, i, j, g, pa, na, ua, ia, cnt, base = 0, P, N, U, I, io = 0;
    for (i = 0; i < geos.length; i++) { g = geos[i]; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    P = new Float32Array(nv * 3); N = new Float32Array(nv * 3); U = new Float32Array(nv * 2); I = new Uint32Array(ni);
    for (i = 0; i < geos.length; i++) {
      g = geos[i]; pa = g.attributes.position; na = g.attributes.normal; ua = g.attributes.uv; ia = g.index; cnt = pa.count;
      for (j = 0; j < cnt; j++) {
        var o = base + j;
        P[o * 3] = pa.getX(j); P[o * 3 + 1] = pa.getY(j); P[o * 3 + 2] = pa.getZ(j);
        if (na) { N[o * 3] = na.getX(j); N[o * 3 + 1] = na.getY(j); N[o * 3 + 2] = na.getZ(j); } else N[o * 3 + 1] = 1;
        if (ua) { U[o * 2] = ua.getX(j); U[o * 2 + 1] = ua.getY(j); }
      }
      if (ia) for (j = 0; j < ia.count; j++) I[io++] = ia.getX(j) + base;
      else for (j = 0; j < cnt; j++) I[io++] = base + j;
      base += cnt;
    }
    var out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(P, 3));
    out.setAttribute('normal', new T.BufferAttribute(N, 3));
    out.setAttribute('uv', new T.BufferAttribute(U, 2));
    out.setIndex(new T.BufferAttribute(I, 1));
    out.computeBoundingSphere();
    return out;
  }
  function Bag(T) { this.T = T; this.parts = {}; this.order = []; }
  Bag.prototype.put = function (key, geo, m) {
    if (m) geo.applyMatrix4(m);
    if (!this.parts[key]) { this.parts[key] = []; this.order.push(key); }
    this.parts[key].push(geo);
  };
  /* merges each material bucket into one mesh; returns { key: Mesh } and records the merged geometry for disposal */
  Bag.prototype.flush = function (env, mats) {
    var out = {}, self = this;
    this.order.forEach(function (key) {
      if (!mats[key]) throw new Error('skyhold l4: no material for ' + key);
      var list = self.parts[key], g = mergeAll(env.T, list);
      list.forEach(function (x) { x.dispose(); });
      env.own.push(g);
      out[key] = new env.T.Mesh(g, mats[key]);
    });
    return out;
  };
  /* per-vertex colour from a function of the local position (used for moss and grime) */
  function colorize(T, geo, fn) {
    var pa = geo.attributes.position, n = pa.count, c = new Float32Array(n * 3), col = [1, 1, 1], i;
    for (i = 0; i < n; i++) {
      fn(pa.getX(i), pa.getY(i), pa.getZ(i), col);
      c[i * 3] = col[0]; c[i * 3 + 1] = col[1]; c[i * 3 + 2] = col[2];
    }
    geo.setAttribute('color', new T.BufferAttribute(c, 3));
  }
  /* a lumpy rock: icosahedron with jittered vertices (non-indexed, so each facet can break) */
  function rock(T, bag, rnd, x, y, z, s, sy) {
    var g = new T.IcosahedronGeometry(1, 1), pos = g.attributes.position, j, jit;
    for (j = 0; j < pos.count; j++) { jit = 0.8 + rnd() * 0.4; pos.setXYZ(j, pos.getX(j) * jit, pos.getY(j) * jit * 0.8, pos.getZ(j) * jit); }
    g.computeVertexNormals();
    bag.put('stone', g, xform(T, [x, y, z], [rnd() * 3, rnd() * 3, rnd() * 3], [s, s * sy, s * (0.8 + rnd() * 0.4)]));
  }

  /* ---------- hero 1: the fallen wyrm */
  function heroWyrm(env) {
    var T = env.T, rnd = env.rnd, bag = new Bag(T), i, k, u, p, rad, sgn, ri, c, W, Hh, E, S, tips, shp, eyeMat, j;
    var spine = new T.CatmullRomCurve3([
      new T.Vector3(-2300, 360, 0), new T.Vector3(-1700, 470, 40), new T.Vector3(-900, 560, 0),
      new T.Vector3(0, 580, 0), new T.Vector3(800, 600, 0), new T.Vector3(1250, 740, 0), new T.Vector3(1560, 1030, 0)
    ]);
    /* vertebrae: spheres that taper toward the tail, with spinous processes on every other one */
    var NV = 30;
    for (i = 0; i < NV; i++) {
      u = i / (NV - 1) * 0.96; p = spine.getPoint(u);
      rad = 38 + 70 * smooth(u * 2.5) * (1 - 0.25 * u);
      bag.put('bone', new T.SphereGeometry(1, 12, 8), xform(T, [p.x, p.y, p.z], ID, [rad * 1.25, rad * 0.9, rad]));
      if (i % 2 === 0 && u > 0.03) {
        var sh = 90 + rad * 1.1;
        bag.put('bone', new T.ConeGeometry(14 + rad * 0.12, sh, 6, 1), xform(T, [p.x, p.y + rad * 0.7 + sh / 2, p.z], ID, ONE));
      }
    }
    /* ribcage: twelve pairs of arching ribs that rise from the spine and dig into the ground */
    for (ri = 0; ri < 12; ri++) {
      u = 0.14 + ri * 0.045; c = spine.getPoint(u);
      W = 520 * (0.55 + 0.45 * Math.sin(Math.min(1, u * 1.6) * PI / 2));
      Hh = 330 + 150 * Math.sin(Math.min(1, u * 2) * PI / 2);
      for (sgn = -1; sgn <= 1; sgn += 2) {
        var rp = [
          new T.Vector3(c.x, c.y, 0), new T.Vector3(c.x, c.y + Hh * 0.8, sgn * W * 0.35),
          new T.Vector3(c.x, c.y + Hh, sgn * W * 0.8), new T.Vector3(c.x, c.y + Hh * 0.35, sgn * W * 1.05),
          new T.Vector3(c.x, 40, sgn * W * 1.2)
        ];
        bag.put('bone', new T.TubeGeometry(new T.CatmullRomCurve3(rp), 28, 24 + 6 * Math.sin(u * 9), 7, false));
      }
    }
    /* skull: cranium, tapered snout, jaw, two rows of teeth, back-swept horns, ember eyes */
    E = spine.getPoint(1);
    bag.put('bone', new T.SphereGeometry(1, 16, 12), xform(T, [E.x + 40, E.y + 10, 0], ID, [330, 240, 290]));
    bag.put('bone', new T.CylinderGeometry(60, 150, 520, 8, 1), xform(T, [E.x + 400, E.y - 40, 0], [0, 0, -PI / 2], ONE));
    bag.put('bone', new T.BoxGeometry(470, 70, 220), xform(T, [E.x + 330, E.y - 170, 0], ID, ONE));
    for (k = 0; k < 9; k++) for (sgn = -1; sgn <= 1; sgn += 2) {
      bag.put('bone', new T.ConeGeometry(20, 90, 6, 1), xform(T, [E.x + 190 + k * 42, E.y - 210, sgn * 70], [0, 0, PI], ONE));
    }
    for (k = 0; k < 8; k++) for (sgn = -1; sgn <= 1; sgn += 2) {
      bag.put('bone', new T.ConeGeometry(18, 80, 6, 1), xform(T, [E.x + 200 + k * 42, E.y - 105, sgn * 70], ID, ONE));
    }
    for (sgn = -1; sgn <= 1; sgn += 2) {
      bag.put('bone', new T.ConeGeometry(55, 520, 8, 1), xform(T, [E.x - 80, E.y + 180, sgn * 150], [sgn * 0.35, 0, 0.75], ONE));
      bag.put('ember', new T.SphereGeometry(52, 12, 10), xform(T, [E.x + 170, E.y + 60, sgn * 245], ID, ONE));
    }
    eyeMat = env.std({ color: 0xffb070, emissive: 0xff5a10, emissiveIntensity: 1.3, roughness: 0.4 });

    /* torn wing on the shoulder: five finger bones, a membrane with a ragged trailing edge in the wing plane */
    S = spine.getPoint(0.42); S = new T.Vector3(S.x, S.y + 90, 0);
    var FING = [[0.12, 1050], [0.42, 1320], [0.8, 1160], [1.12, 860], [1.42, 520]];
    tips = FING.map(function (f) { return { a: Math.sin(f[0]) * f[1], b: Math.cos(f[0]) * f[1] }; });
    shp = new T.Shape(); shp.moveTo(0, 0);
    for (k = 0; k < tips.length; k++) {
      shp.lineTo(tips[k].a, tips[k].b);
      if (k < tips.length - 1) shp.lineTo((tips[k].a + tips[k + 1].a) * 0.31 + (rnd() - 0.5) * 140, (tips[k].b + tips[k + 1].b) * 0.31 + (rnd() - 0.5) * 140);
    }
    shp.lineTo(0, 0);
    /* the shape lives in (span, height); rotating a quarter turn about Y puts it in the YZ plane, spanning -Z */
    bag.put('membrane', new T.ShapeGeometry(shp, 1), xform(T, [S.x, S.y, S.z], [0, PI / 2, 0], ONE));
    for (k = 0; k < tips.length; k++) {
      var tip = new T.Vector3(S.x, S.y + tips[k].b, S.z - tips[k].a);
      bag.put('bone', new T.TubeGeometry(new T.LineCurve3(S, tip), 6, 15 - k * 2, 6, false));
    }
    bag.put('bone', new T.SphereGeometry(70, 12, 10), xform(T, [S.x, S.y, S.z], ID, ONE));

    /* broken ground: rubble and fallen plates around the ribs */
    for (j = 0; j < 16; j++) rock(T, bag, rnd, -1800 + rnd() * 3200, 40, (rnd() - 0.5) * 1200, 70 + rnd() * 150, 0.6);

    var mats = {
      bone: env.std({ color: 0xffffff, map: env.bone, roughness: 0.66, metalness: 0 }),
      stone: env.std({ color: 0xa39a8c, map: env.stone, roughness: 0.92 }),
      ember: eyeMat,
      membrane: env.std({ color: 0x3d2f4c, roughness: 0.95, side: T.DoubleSide, transparent: true, opacity: 0.8, depthWrite: false })
    };
    var group = new T.Group(), meshes = bag.flush(env, mats);
    Object.keys(meshes).forEach(function (key) { group.add(meshes[key]); });

    /* clearance samples: the spine (ribs reach 680 out), and the wing span */
    var pts = [], pj;
    for (pj = 0; pj <= 22; pj++) { p = spine.getPoint(pj / 22); pts.push([p.x, p.z, 680]); }
    for (pj = 0; pj < 5; pj++) pts.push([S.x, -pj * 330, 420]);
    return {
      group: group, pts: pts, R: 2600, cy: 500, maxVar: 320, lmin: 5200, lmax: 9000, align: false,
      anim: function (t) { eyeMat.emissiveIntensity = 1.0 + 0.5 * Math.sin(t * 1.7); }
    };
  }

  /* ---------- hero 2: the broken aqueduct */
  function heroAqueduct(env) {
    var T = env.T, rnd = env.rnd, bag = new Bag(T), N = 10, SP = 440, H1 = 1150, R1 = SP / 2, i, k, xs = [], xm, L, DL, x, z, s, bm;
    for (i = 0; i < N; i++) xs.push((i - (N - 1) / 2) * SP);
    L = (N - 1) * SP; DL = L + 460;
    var BROKEN = 3, NP2 = 7;

    /* tier 1: octagonal piers, a capped row of double arches, a deck with battlements */
    for (i = 0; i < N; i++) {
      bag.put('stone', new T.CylinderGeometry(120, 165, H1, 8, 1), xform(T, [xs[i], H1 / 2, 0], ID, ONE));
      bag.put('stone', new T.CylinderGeometry(190, 212, 150, 8, 1), xform(T, [xs[i], 75, 0], [0, PI / 8, 0], ONE));
      bag.put('stone', new T.BoxGeometry(300, 70, 420), xform(T, [xs[i], H1 + 35, 0], ID, ONE));
    }
    for (i = 0; i < N - 1; i++) {
      xm = (xs[i] + xs[i + 1]) / 2;
      if (i === BROKEN) {
        /* the collapsed span: its arch lies on the ground beside the piers */
        bag.put('stone', new T.TorusGeometry(R1, 56, 10, 32, PI * 0.55), xform(T, [xm, 170, 0], [-PI / 2, 0, 0.12], ONE));
        continue;
      }
      bag.put('stone', new T.TorusGeometry(R1, 56, 10, 32, PI), xform(T, [xm, H1, -120], ID, ONE));
      bag.put('stone', new T.TorusGeometry(R1, 56, 10, 32, PI), xform(T, [xm, H1, 120], ID, ONE));
    }
    bag.put('stone', new T.BoxGeometry(DL, 140, 420), xform(T, [0, H1 + R1 + 70, 0], ID, ONE));
    for (k = -1; k <= 1; k += 2) {
      bag.put('stone', new T.BoxGeometry(DL, 90, 40), xform(T, [0, H1 + R1 + 185, k * 190], ID, ONE));
      for (x = -DL / 2 + 60; x < DL / 2 - 40; x += 230) bag.put('stone', new T.BoxGeometry(110, 70, 44), xform(T, [x, 1635, k * 190], ID, ONE));
    }

    /* tier 2: slimmer piers and a shorter arcade on the deck, ending at the broken seventh pier */
    var TOP2 = 1890;
    for (i = 0; i < NP2; i++) {
      /* piers run up to the channel slab underside (y 2110), so the slab is carried by piers and not only by arch crowns */
      bag.put('stone', new T.CylinderGeometry(72, 88, 600, 8, 1), xform(T, [xs[i], 1810, 0], ID, ONE));
      bag.put('stone', new T.BoxGeometry(200, 50, 200), xform(T, [xs[i], TOP2 + 25, 0], ID, ONE));
    }
    for (i = 0; i < NP2 - 1; i++) {
      xm = (xs[i] + xs[i + 1]) / 2;
      bag.put('stone', new T.TorusGeometry(R1, 44, 10, 28, PI), xform(T, [xm, TOP2, 0], ID, ONE));
    }

    /* the water channel on the tier-2 crowns: a slab, two walls, and the water surface inside */
    var xA = xs[0] - 200, xB = xs[NP2 - 1] + 200, LC = xB - xA, xC = (xA + xB) / 2;
    bag.put('stone', new T.BoxGeometry(LC, 140, 340), xform(T, [xC, 2180, 0], ID, ONE));
    for (k = -1; k <= 1; k += 2) bag.put('stone', new T.BoxGeometry(LC, 160, 50), xform(T, [xC, 2330, k * 145], ID, ONE));
    bag.put('water', new T.PlaneGeometry(LC - 60, 230), xform(T, [xC, 2290, 0], [-PI / 2, 0, 0], ONE));

    /* rubble at the foot of the collapsed span and beside the broken end */
    xm = (xs[BROKEN] + xs[BROKEN + 1]) / 2;
    for (k = 0; k < 14; k++) rock(T, bag, rnd, xm + (rnd() - 0.5) * 700, 60 + rnd() * 30, (rnd() < 0.5 ? -1 : 1) * (260 + rnd() * 160), 50 + rnd() * 110, 0.55);
    /* (the rubble and scrub above stay within 760 of the centre line, which the clearance samples cover) */
    for (k = 0; k < 12; k++) rock(T, bag, rnd, xs[7] - 200 + rnd() * (xs[9] - xs[7] + 400), 60 + rnd() * 40, (rnd() < 0.5 ? -1 : 1) * (300 + rnd() * 220), 60 + rnd() * 120, 0.6);

    var mats = {
      stone: env.std({ color: 0xffffff, map: env.stone, vertexColors: true, roughness: 0.9, metalness: 0 }),
      water: env.std({ color: 0x5cc0ea, map: env.water, transparent: true, opacity: 0.84, roughness: 0.08, metalness: 0.1, depthWrite: false, envMapIntensity: 1.4 })
    };
    var group = new T.Group(), meshes = bag.flush(env, mats);
    /* moss creeping up from the foot, grime at the base, a little streak variation */
    colorize(T, meshes.stone.geometry, function (px, py, pz, col) {
      var nz = 0.5 + 0.5 * Math.sin(px * 0.013 + py * 0.006) * Math.sin(pz * 0.02 + px * 0.002);
      var w = smooth((820 - py) / 620) * clamp(nz * 1.4 - 0.25, 0, 1), d = py < 160 ? 0.78 : 1;
      col[0] = lerp(1, 0.66, w) * d; col[1] = lerp(1, 0.82, w) * d; col[2] = lerp(1, 0.52, w) * d;
    });
    Object.keys(meshes).forEach(function (key) { group.add(meshes[key]); });

    /* scrub along the foot, from NatureKit's pack (cached geometry, shared; skipped if the pack has a texture) */
    var NK = window.NatureKit, packs = window.NaturePacks;
    if (NK && packs && packs[PACK]) {
      var scrubMat = env.track(new T.MeshLambertMaterial({ vertexColors: true, color: 0xffffff }));
      var gB = NK.geometry(PACK, 'Bush_1'), gF = NK.geometry(PACK, 'Flowers'), k2, list2;
      if (gB && !gB.userData.tex) {
        list2 = [];
        for (k2 = 0; k2 < 26; k2++) {
          x = xs[0] - 200 + rnd() * (L + 400); z = (rnd() < 0.5 ? -1 : 1) * (250 + rnd() * 150); s = (120 + rnd() * 90) / gB.userData.h;
          list2.push(xform(T, [x, 0, z], [0, rnd() * TAU, 0], [s, s, s]));
        }
        group.add(env.instanced(gB, scrubMat, list2));
      }
      if (gF && !gF.userData.tex) {
        list2 = [];
        for (k2 = 0; k2 < 22; k2++) {
          x = xs[0] - 200 + rnd() * (L + 400); z = (rnd() < 0.5 ? -1 : 1) * (240 + rnd() * 200); s = (50 + rnd() * 40) / gF.userData.h;
          list2.push(xform(T, [x, 0, z], [0, rnd() * TAU, 0], [s, s, s]));
        }
        group.add(env.instanced(gF, scrubMat, list2));
      }
    }

    /* clearance samples: along the whole length on the centre line, radius 760 so that the rubble (reaches ~740 out)
       and the scrub (reaches ~545 out) are covered too; every point within 760 of the centre line is then 2600+ from the course */
    var pts = [], px2;
    for (px2 = -L / 2 - 260; px2 <= L / 2 + 260; px2 += 110) pts.push([px2, 0, 760]);
    for (px2 = xs[0] - 200; px2 <= xs[NP2 - 1] + 200; px2 += 330) pts.push([px2, 420, 300], [px2, -420, 300]);
    var waterTex = env.water;
    return {
      group: group, pts: pts, R: L / 2 + 300, cy: 1100, maxVar: 420, lmin: 9000, lmax: 12000, align: true,
      anim: function (t) { if (waterTex) waterTex.offset.x = (t * 0.02) % 1; }
    };
  }

  /* ---------- hero 3: the sundial of the last hour */
  function heroSundial(env) {
    var T = env.T, rnd = env.rnd, bag = new Bag(T), i, k, a, c, s, top, gs, x;
    /* stepped plinth: three tiers, a dial disc on top, and three steps on one side */
    bag.put('stone', new T.CylinderGeometry(2000, 2050, 130, 56, 1), xform(T, [0, 65, 0], ID, ONE));
    bag.put('stone', new T.CylinderGeometry(1650, 1700, 130, 56, 1), xform(T, [0, 195, 0], ID, ONE));
    bag.put('stone', new T.CylinderGeometry(1300, 1340, 110, 56, 1), xform(T, [0, 315, 0], ID, ONE));
    bag.put('stone', new T.CylinderGeometry(1060, 1090, 40, 56, 1), xform(T, [0, 370, 0], ID, ONE));
    for (k = 0; k < 3; k++) {
      top = 130 - 36 * (k + 1);
      bag.put('stone', new T.BoxGeometry(300, top, 520), xform(T, [2150 + k * 300, top / 2, 0], ID, ONE));
    }
    bag.put('dial', new T.CircleGeometry(1060, 64), xform(T, [0, 390.5, 0], [-PI / 2, 0, 0], ONE));

    /* the gnomon: a beveled bronze wedge whose sloped edge points at the sky, with a gold tip */
    gs = new T.Shape(); gs.moveTo(0, 0); gs.lineTo(1000, 0); gs.lineTo(0, 1150); gs.lineTo(0, 0);
    bag.put('bronze', new T.ExtrudeGeometry(gs, { depth: 90, bevelEnabled: true, bevelThickness: 14, bevelSize: 14, bevelSegments: 2, curveSegments: 1 }), xform(T, [-500, 390, -45], ID, ONE));
    bag.put('gold', new T.SphereGeometry(75, 14, 10), xform(T, [-500, 1540, 0], ID, ONE));
    bag.put('gold', new T.TorusGeometry(120, 22, 10, 48), xform(T, [0, 395, 0], [-PI / 2, 0, 0], ONE));

    /* twelve obelisks on the outer ledge; the sixth is broken off, its tip lying on the ledge */
    for (k = 0; k < 12; k++) {
      a = k / 12 * TAU; c = Math.cos(a) * 1820; s = Math.sin(a) * 1820;
      var broken = (k === 5), sh = broken ? 230 : 560;
      bag.put('stone', new T.BoxGeometry(150, 40, 150), xform(T, [c, 150, s], ID, ONE));
      bag.put('stone', new T.CylinderGeometry(42, 62, sh, 4, 1), xform(T, [c, 170 + sh / 2, s], [0, PI / 4, 0], ONE));
      if (!broken) bag.put('gold', new T.ConeGeometry(68, 170, 4, 1), xform(T, [c, 170 + sh + 85, s], [0, PI / 4, 0], ONE));
    }
    a = 5 / 12 * TAU + 0.25; c = Math.cos(a) * 1930; s = Math.sin(a) * 1930;
    bag.put('gold', new T.ConeGeometry(68, 170, 4, 1), xform(T, [c, 130 + 68, s], [0, 0.4, PI / 2], ONE));

    var mats = {
      stone: env.std({ color: 0xffffff, map: env.stone, roughness: 0.86, metalness: 0 }),
      dial: env.std({ color: 0xffffff, map: env.dial, roughness: 0.5, metalness: 0 }),
      bronze: env.std({ color: 0xc39a48, roughness: 0.34, metalness: 0.9 }),
      gold: env.std({ color: 0xf2c561, roughness: 0.22, metalness: 1 })
    };
    var group = new T.Group(), meshes = bag.flush(env, mats);
    Object.keys(meshes).forEach(function (key) { group.add(meshes[key]); });

    /* clearance samples: the plaza centre and its rim, the obelisk ring, and the steps */
    var pts = [[0, 0, 2150]];
    for (k = 0; k < 12; k++) { a = k / 12 * TAU; pts.push([Math.cos(a) * 1900, Math.sin(a) * 1900, 460]); }
    for (x = 2300; x <= 2900; x += 300) pts.push([x, 0, 320]);
    return { group: group, pts: pts, R: 3300, cy: 400, maxVar: 180, lmin: 5600, lmax: 9000, align: false, anim: null };
  }

  /* ---------- build: heroes are placed on the valley floor after checking every sample against the course */
  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path, PL, KEEP = [], GEOS = [], TEXS = [], MESHES = [], placed = [], rnd = prng(4404), fr = 0, q;
    if (!T || !AR || AR.length < 8) return null;
    PL = AR.length;
    var TX = new Float64Array(PL), TZ = new Float64Array(PL);
    for (q = 0; q < PL; q++) { TX[q] = AR[q].p[0]; TZ[q] = AR[q].p[2]; }

    function nearest(x, z) {
      var best = 1e30, bi = 0, n, dx, dz, d;
      for (n = 0; n < PL; n++) { dx = TX[n] - x; dz = TZ[n] - z; d = dx * dx + dz * dz; if (d < best) { best = d; bi = n; } }
      return { d: Math.sqrt(best), i: bi };
    }
    /* the valley ribbon exactly as theme_skyhold.js builds it (same wobble, same 0.25 grid) */
    function ribAt(P, fq, s) { return P.p[1] - 1600 - Math.abs(s) * 600 + (Math.sin(fq * 0.37 + s * 5) + Math.sin(fq * 0.11 - s * 9)) * 180; }
    function rowGround(fq, x, z) {
      var P = AR[fq], dx = x - P.p[0], dz = z - P.p[2], fs = clamp((dx * P.r[0] + dz * P.r[2]) / HW, -1, 1);
      var g = Math.min(0.75, -1 + Math.floor((fs + 1) * 4) / 4), t = clamp((fs - g) * 4, 0, 1);
      return lerp(ribAt(P, fq, g), ribAt(P, fq, g + 0.25), t);
    }
    function groundAt(x, z, idx) {
      var a = Math.floor(idx / 3) * 3, last = Math.floor((PL - 1) / 3) * 3, b = Math.min(a + 3, last), t = b > a ? clamp((idx - a) / (b - a), 0, 1) : 0;
      return lerp(rowGround(a, x, z), rowGround(b, x, z), t);
    }

    var env = {
      T: T, rnd: rnd, own: GEOS, meshes: MESHES, keep: KEEP,
      std: function (o) { var m = new T.MeshStandardMaterial(o); KEEP.push(m); return m; },
      track: function (m) { KEEP.push(m); return m; },
      instanced: function (geo, mat, mats) {
        var im = new T.InstancedMesh(geo, mat, mats.length), n;
        for (n = 0; n < mats.length; n++) im.setMatrixAt(n, mats[n]);
        im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.matrixAutoUpdate = true;
        MESHES.push(im); return im;
      },
      stone: null, bone: null, dial: null, water: null
    };
    function ctex(c, rx, ry) {
      if (!c) return null;
      var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1);
      t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; TEXS.push(t); return t;
    }
    env.stone = ctex(stoneCanvas(31), 2, 2);
    env.bone = ctex(boneCanvas(), 1, 1);
    env.dial = ctex(dialCanvas(), 1, 1);
    env.water = ctex(waterCanvas(), 3, 1);

    var heroes = [];
    [heroWyrm, heroAqueduct, heroSundial].forEach(function (mk, n) {
      try {
        var H = mk(env);
        if (H && H.group) heroes.push(H);
      } catch (e) { console.error('skyhold l4 hero ' + n, e); }
    });

    /* a candidate spot is good when every sample is clear of the course and the ground under it is flat enough */
    function evaluate(cx, cz, yaw, H, maxVar) {
      var c = Math.cos(yaw), s = Math.sin(yaw), mn = 1e9, mx = -1e9, k, lx, lz, wx, wz, nr, g, pt;
      for (k = 0; k < H.pts.length; k++) {
        pt = H.pts[k]; lx = pt[0]; lz = pt[1];
        wx = cx + lx * c + lz * s; wz = cz - lx * s + lz * c;
        nr = nearest(wx, wz);
        if (nr.d < CLEAR + pt[2] + MARGIN) return null;
        g = groundAt(wx, wz, nr.i);
        if (g < mn) mn = g;
        if (g > mx) mx = g;
      }
      if (mx - mn > maxVar) return null;
      return { minG: mn };
    }

    heroes.forEach(function (H) {
      var spot = null, pass, tries, idx, P, side, lat, rl, cx, cz, yaw, a0, b0, ev, k2, clash, mv;
      for (pass = 0; pass < 3 && !spot; pass++) {
        for (tries = 0; tries < 400 && !spot; tries++) {
          idx = (rnd() * PL) | 0; P = AR[idx]; side = rnd() < 0.5 ? -1 : 1;
          lat = (H.lmin + rnd() * (H.lmax - H.lmin)) * (pass === 2 ? 1.4 : 1);
          rl = Math.sqrt(P.r[0] * P.r[0] + P.r[2] * P.r[2]) || 1;
          cx = P.p[0] + P.r[0] / rl * side * lat; cz = P.p[2] + P.r[2] / rl * side * lat;
          if (H.align) {
            a0 = Math.max(0, idx - 2); b0 = Math.min(PL - 1, idx + 2);
            yaw = Math.atan2(-(AR[b0].p[2] - AR[a0].p[2]), AR[b0].p[0] - AR[a0].p[0]);
          } else yaw = rnd() * TAU;
          mv = H.maxVar * (pass === 0 ? 1 : pass === 1 ? 1.3 : 1.6);
          ev = evaluate(cx, cz, yaw, H, mv);
          if (!ev) continue;
          clash = false;
          for (k2 = 0; k2 < placed.length; k2++) {
            var dx = placed[k2].s.x - cx, dz = placed[k2].s.z - cz;
            if (dx * dx + dz * dz < SEP * SEP) { clash = true; break; }
          }
          if (clash) continue;
          spot = { x: cx, y: ev.minG - SINK, z: cz, yaw: yaw, R: H.R, cy: H.cy };
        }
      }
      if (!spot) return;
      H.group.position.set(spot.x, spot.y, spot.z);
      H.group.rotation.y = spot.yaw;
      ctx.add(H.group);
      placed.push({ H: H, s: spot });
    });

    /* far heroes are hidden beyond the cull distance; motion runs every frame while they are visible */
    ctx.addAnimated(function (t, dt) {
      if (ctx.camera && (fr++ % 15) === 0) {
        var cp = ctx.camera.position;
        placed.forEach(function (o) {
          var dx = cp.x - o.s.x, dy = cp.y - (o.s.y + o.s.cy), dz = cp.z - o.s.z;
          o.H.group.visible = Math.sqrt(dx * dx + dy * dy + dz * dz) - o.s.R < CULL;
        });
      }
      placed.forEach(function (o) { if (o.H.anim && o.H.group.visible) o.H.anim(t, dt); });
    });

    return function () {
      placed.forEach(function (o) { if (o.H.group.parent) o.H.group.parent.remove(o.H.group); });
      placed.length = 0;
      MESHES.splice(0).forEach(function (m) { try { m.dispose(); } catch (e) {} });
      GEOS.splice(0).forEach(function (g) { try { g.dispose(); } catch (e) {} });
      TEXS.splice(0).forEach(function (t) { try { t.dispose(); } catch (e) {} });
      KEEP.splice(0).forEach(function (m) { try { m.dispose(); } catch (e) {} });
    };
  }
})();
