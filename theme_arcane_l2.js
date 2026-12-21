/* ARCANE RUNE SANCTUMS - detail layer 2 for the 'arcane' theme (theme_arcane.js).
   Wraps the base theme's apply() and adds about ten glowing ritual sites on the void floor, on the RIGHT side of the
   course. Zone (hard rule): each site centre sits 10500..13500 units sideways from its nearest course point, and its
   footprint radius is <= 1300, so every part clears every course point by >= 9200 units. The lateral test requires the
   centre to be >= 1500 units along the course's right vector. Sites are at least 3200 apart. Bases sit on floorY
   (minY - 2500), flat decals at floorY + 30, and nothing reaches above floorY + 1750 (TOP_CAP = minY - 700).
   Recipes: summoning circle, portal gate, orrery, crystal garden, stair pyramid, colonnade. Glowing circles and
   architecture only, no spike clusters (those belong to the left-side citadel layer).
   Draw calls: one THREE.InstancedMesh per (geometry, material) bucket across all sites, about 13 in practice (hard
   maximum 22). Shadows off, no lights, no textures, no per-frame work. The group, every InstancedMesh, geometry and
   material are removed and disposed on teardown. Deterministic prng (seed 4202), Math.random is never used. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'arcane') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('arcane l2', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TWO_PI = 2 * Math.PI;
  var SEED = 4202, COUNT = 10, NRECIPE = 6;
  var ZONE_MIN = 10500, ZONE_MAX = 13500, LATERAL_MIN = 1500, SPACING = 3200;
  var LATS = [11000, 11800, 12600, 13400];
  var FLOOR_DROP = 2500, TOP_MARGIN = 700, DECAL_Y = 30;
  var ST = null; /* per-build state, only alive while build() runs */

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* ---- piece collection: every piece becomes one matrix in a bucket keyed by geometry + material ---- */
  function bucket(key, gName, mName) {
    var b = ST.buckets[key];
    if (!b) { b = ST.buckets[key] = { g: gName, m: mName, list: [] }; ST.keys.push(key); }
    return b;
  }
  /* put(): local piece transform (landmark space) composed with the site transform, stored in its bucket */
  function put(gName, mName, x, y, z, rx, ry, rz, sx, sy, sz) {
    ST.E.set(rx, ry, rz, 'XYZ'); ST.Q.setFromEuler(ST.E);
    ST.V.set(x, y, z); ST.S.set(sx, sy, sz);
    ST.A.compose(ST.V, ST.Q, ST.S);
    ST.B.multiplyMatrices(ST.site, ST.A);
    bucket(gName + '|' + mName, gName, mName).list.push(ST.B.toArray());
  }
  function setSite(cx, cz, yaw) {
    ST.E.set(0, yaw, 0, 'XYZ'); ST.Q.setFromEuler(ST.E);
    ST.V.set(cx, ST.floorY, cz); ST.S.set(1, 1, 1);
    ST.site.compose(ST.V, ST.Q, ST.S);
  }
  /* flat ring lying on the floor (radius R) */
  function flatRing(R, mk) { put('flatRing', mk, 0, DECAL_Y, 0, 0, 0, 0, R, 1, R); }
  /* torus of radius R; default lies in the XY plane (upright), rx/ry/rz rotate it */
  function torus(R, x, y, z, rx, ry, rz, mk) { put('torus', mk, x, y, z, rx, ry, rz, R, R, R); }
  /* upright disc of radius R in the XY plane */
  function disc(R, x, y, z, mk) { put('disc', mk, x, y, z, 0, 0, 0, R, R, R); }
  /* column of radius r and height h, base at y */
  function column(r, h, x, y, z, mk) { put('column', mk, x, y, z, 0, 0, 0, r, h, r); }
  /* standing block w x h x d, base at y, yaw about Y */
  function block(w, h, d, x, y, z, yaw) { put('block', 'obs', x, y, z, 0, yaw, 0, w, h, d); }
  /* gem w wide and h tall, centre at (x, y, z) */
  function gem(w, h, x, y, z, mk, yaw) { put('gem', mk, x, y, z, 0, yaw || 0, 0, w / 2, h / 2, w / 2); }
  /* sphere of radius R, centre at (x, y, z) */
  function orb(R, x, y, z, mk) { put('orb', mk, x, y, z, 0, 0, 0, R, R, R); }

  /* ---- six ritual recipes, all in landmark space (footprint centre at 0,0, y up from floorY) ---- */
  var RECIPES = [
    /* 1. summoning circle: three glowing rings, eight standing stones facing the centre, a hovering gem */
    function () {
      var k, a, c, s;
      flatRing(1250, 'glowV'); flatRing(900, 'glowV'); flatRing(500, 'glowV');
      for (k = 0; k < 8; k++) {
        a = k / 8 * TWO_PI; c = Math.cos(a); s = Math.sin(a);
        block(150, 600, 90, c * 1050, 0, s * 1050, Math.atan2(-c, -s));
      }
      gem(140, 320, 0, 1100, 0, 'glowC', 0);
    },
    /* 2. portal gate: upright ring with a veil, two pillars with glowing gems, and a floor ring */
    function () {
      torus(800, 0, 800, 0, 0, 0, 0, 'obs');
      disc(740, 0, 800, 0, 'veil');
      column(110, 1300, -1050, 0, 0, 'obs');
      column(110, 1300, 1050, 0, 0, 'obs');
      gem(80, 160, -1050, 1380, 0, 'glowM', 0);
      gem(80, 160, 1050, 1380, 0, 'glowM', 0);
      flatRing(1250, 'glowC');
    },
    /* 3. orrery: a central pillar, a glowing orb and three tilted rings around it, plus a floor ring */
    function () {
      column(90, 700, 0, 0, 0, 'obs');
      orb(220, 0, 900, 0, 'glowV');
      torus(500, 0, 900, 0, 0.3, 0, 0, 'glowC');
      torus(700, 0, 900, 0, 0.9, 0, 0, 'glowC');
      torus(780, 0, 900, 0, 1.4, 0, 0, 'glowC');
      flatRing(1200, 'glowM');
    },
    /* 4. crystal garden: two floor rings and twenty small glowing gems scattered inside radius 1100 */
    function () {
      var k, a, rr, w, h;
      flatRing(1250, 'glowC'); flatRing(1150, 'glowC');
      for (k = 0; k < 20; k++) {
        a = ST.rnd() * TWO_PI; rr = Math.sqrt(ST.rnd()) * 1100;
        w = 40 + ST.rnd() * 50; h = 150 + ST.rnd() * 270;
        gem(w, h, Math.cos(a) * rr, h / 2, Math.sin(a) * rr, (k & 1) ? 'glowM' : 'glowV', ST.rnd() * TWO_PI);
      }
    },
    /* 5. stair pyramid: five stacked square steps, a floating gem above the apex, and a floor ring */
    function () {
      var sides = [1700, 1350, 1000, 650, 300], k;
      for (k = 0; k < sides.length; k++) block(sides[k], 260, sides[k], 0, k * 260, 0, 0);
      gem(120, 240, 0, 1560, 0, 'glowM', 0);
      flatRing(1280, 'glowV');
    },
    /* 6. colonnade: twelve columns on a ring, a flat lintel torus, a floor ring and a glowing orb in the centre */
    function () {
      var k, a;
      for (k = 0; k < 12; k++) {
        a = k / 12 * TWO_PI;
        column(70, 1100, Math.cos(a) * 1100, 0, Math.sin(a) * 1100, 'obs');
      }
      torus(1100, 0, 1130, 0, PI / 2, 0, 0, 'obs');
      flatRing(700, 'glowC');
      orb(110, 0, 500, 0, 'glowC');
    }
  ];

  /* nearest course point to (x, z): horizontal distance and index */
  function scan(x, z) {
    var P = ST.PATH, best = Infinity, bi = 0, j, dx, dz, d2;
    for (j = 0; j < P.length; j++) {
      dx = P[j].p[0] - x; dz = P[j].p[2] - z; d2 = dx * dx + dz * dz;
      if (d2 < best) { best = d2; bi = j; }
    }
    return { d: Math.sqrt(best), i: bi };
  }

  function build(ctx) {
    var T = ctx && (ctx.THREE || window.THREE);
    if (!T || !ctx || !ctx.path || ctx.path.length < 8 || !ctx.add) return null;
    var PATH = ctx.path, PL = PATH.length, j, k, att, li;
    var minY = Infinity, p;
    for (j = 0; j < PL; j++) { p = PATH[j].p; if (p[1] < minY) minY = p[1]; }
    var floorY = minY - FLOOR_DROP;
    var TOP_CAP = minY - TOP_MARGIN; /* documented cap: all recipes top out at floorY + 1750 = TOP_CAP - 50 */
    var step = Math.max(1, Math.floor(PL / COUNT / 4));
    var accepted = [];

    ST = {
      T: T, PATH: PATH, floorY: floorY, rnd: prng(SEED), buckets: {}, keys: [],
      E: new T.Euler(), Q: new T.Quaternion(), V: new T.Vector3(), S: new T.Vector3(),
      A: new T.Matrix4(), B: new T.Matrix4(), site: new T.Matrix4()
    };

    for (k = 0; k < COUNT; k++) {
      var idx0 = Math.floor((k + 0.5) / COUNT * PL), placed = null, yaw, nx, nz, pt, r, rl, cx, cz, s, q, qr, ql, lateral, far, lat;
      for (att = 0; att < 8 && !placed; att++) {
        var idx = Math.min(PL - 1, idx0 + att * step);
        pt = PATH[idx]; r = pt.r;
        rl = Math.sqrt(r[0] * r[0] + r[2] * r[2]);
        if (!(rl > 1e-6)) continue;
        nx = r[0] / rl; nz = r[2] / rl;
        for (li = 0; li < LATS.length && !placed; li++) {
          lat = LATS[li];
          cx = pt.p[0] + nx * lat; cz = pt.p[2] + nz * lat;
          s = scan(cx, cz);
          if (s.d < ZONE_MIN || s.d > ZONE_MAX) continue;
          q = PATH[s.i]; qr = q.r;
          ql = Math.sqrt(qr[0] * qr[0] + qr[2] * qr[2]);
          if (!(ql > 1e-6)) continue;
          lateral = (cx - q.p[0]) * (qr[0] / ql) + (cz - q.p[2]) * (qr[2] / ql);
          if (lateral < LATERAL_MIN) continue;
          far = true;
          for (j = 0; j < accepted.length; j++) {
            if (Math.hypot(accepted[j].x - cx, accepted[j].z - cz) < SPACING) { far = false; break; }
          }
          if (!far) continue;
          placed = { x: cx, z: cz };
        }
      }
      if (!placed) continue;
      accepted.push(placed);
      yaw = ST.rnd() * TWO_PI;
      setSite(placed.x, placed.z, yaw);
      RECIPES[k % NRECIPE]();
    }

    if (!ST.keys.length) { ST = null; return null; }

    /* shared geometry and material, owned by this build and disposed on teardown */
    var geos = {
      flatRing: new T.RingGeometry(0.93, 1, 64),
      disc: new T.CircleGeometry(1, 40),
      torus: new T.TorusGeometry(1, 0.06, 6, 48),
      column: new T.CylinderGeometry(1, 1, 1, 8),
      block: new T.BoxGeometry(1, 1, 1),
      gem: new T.OctahedronGeometry(1, 0),
      orb: new T.IcosahedronGeometry(1, 1)
    };
    geos.flatRing.rotateX(-PI / 2);
    geos.column.translate(0, 0.5, 0);
    geos.block.translate(0, 0.5, 0);
    var mats = {
      obs: new T.MeshStandardMaterial({ color: 0x3b2a66, emissive: 0x2a0a60, emissiveIntensity: 0.6, roughness: 0.3, metalness: 0.4, flatShading: true }),
      glowV: new T.MeshBasicMaterial({ color: new T.Color(1.1, 0.45, 2.0), fog: false, toneMapped: false, side: T.DoubleSide }),
      glowC: new T.MeshBasicMaterial({ color: new T.Color(0.45, 1.6, 2.0), fog: false, toneMapped: false, side: T.DoubleSide }),
      glowM: new T.MeshBasicMaterial({ color: new T.Color(1.9, 0.4, 1.45), fog: false, toneMapped: false, side: T.DoubleSide }),
      veil: new T.MeshBasicMaterial({ color: new T.Color(0.3, 0.9, 1.2), transparent: true, opacity: 0.35, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide })
    };

    var group = new T.Group(), ims = [], tmp = new T.Matrix4(), b, im, n;
    for (k = 0; k < ST.keys.length; k++) {
      b = ST.buckets[ST.keys[k]];
      n = b.list.length;
      im = new T.InstancedMesh(geos[b.g], mats[b.m], n);
      for (j = 0; j < n; j++) { tmp.fromArray(b.list[j]); im.setMatrixAt(j, tmp); }
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = false;
      im.receiveShadow = false;
      im.frustumCulled = false;
      im.matrixAutoUpdate = false;
      im.userData.arena = 1;
      if (b.m === 'veil') im.renderOrder = 2;
      group.add(im);
      ims.push(im);
    }
    ctx.add(group);
    ST = null;

    var geoList = [], matList = [], gk, mk2;
    for (gk in geos) if (Object.prototype.hasOwnProperty.call(geos, gk)) geoList.push(geos[gk]);
    for (mk2 in mats) if (Object.prototype.hasOwnProperty.call(mats, mk2)) matList.push(mats[mk2]);

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (var a = 0; a < ims.length; a++) { try { ims[a].dispose(); } catch (e) {} }
      for (var g = 0; g < geoList.length; g++) { try { geoList[g].dispose(); } catch (e) {} }
      for (var m = 0; m < matList.length; m++) { try { matList[m].dispose(); } catch (e) {} }
      ims.length = 0; geoList.length = 0; matList.length = 0;
      try { group.clear(); } catch (e) {}
    };
  }
})();
