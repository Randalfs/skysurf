/* COASTAL CLIFFS - detail layer 1: seven hero landmarks seen from far away.
   Wraps the base 'coast' theme (theme_coast.js) and adds set pieces built from CC0 models already in
   nature/pack_coast.js (Kenney Nature Kit, Kenney Pirate Kit, Quaternius Ultimate Nature Pack) through
   NatureKit.geometry, plus one procedural rock arch (ExtrudeGeometry). No new pack file is needed.
   Landmarks: a lighthouse on a far sea stack, a sea arch, a walled headland fort with a gate arch on the
   clifftop, a cluster of monolith sea stacks, a stranded shipwreck on a reef, a long pier on stilts, and a
   palm island. Each sits 4000-14000 units sideways of the course, and every footprint clears every track point
   by 2500 units (horizontal distance, checked against all ctx.path points). Heights are relative to the nearby
   path point, because the course descends. No shadows, no per-frame allocations, no textures, and geometry
   owned here is disposed on teardown (NatureKit's cached pack geometry is shared and left alone).
   Draw calls: about 27 in total (one InstancedMesh per model and group, one Mesh per lone piece). */
(function () {
  var list = window.ThemePack || []; var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'coast') base = list[i];
  if (!base) return; var orig = base.apply;
  base.apply = function (ctx) { var d1 = orig.call(this, ctx); var d2 = null; try { d2 = build(ctx); } catch (e) { console.error('coast l1', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} }; };

  var PI = Math.PI, TAU = Math.PI * 2, PACK = 'coast', SEA = 1500, CLEAR = 2500;
  var LH_PAL = { colormap: 0xf4efe2 }, LH_KEY = 'lighthouse', HERO_KEY = 'hero';
  var TOWER_IDS = ['pk_tower-base', 'pk_tower-middle-windows', 'pk_tower-middle-windows', 'pk_tower-top', 'pk_tower-roof'];

  /* same height function as theme_coast.js (cliff top above the sea, a smooth function of the path point) */
  function cliffH(p) { return 1100 + 650 * (0.5 + 0.5 * Math.sin(p[2] * 0.00031 + p[0] * 0.00017 + 0.7)) + 180 * Math.sin(p[0] * 0.0011 + p[2] * 0.0007); }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], PL = AR.length, NK = window.NatureKit;
    if (PL < 40 || !T) return null;
    var packOK = !!(NK && window.NaturePacks && window.NaturePacks[PACK]);
    var rnd = prng(4242), tmp = new T.Object3D();
    var objs = [], geos = [], mats = [], halo = null, drawCalls = 0;

    function add(o) { ctx.add(o); objs.push(o); drawCalls++; return o; }
    function geo(id, key, pal) { return packOK ? NK.geometry(PACK, id, pal || null, key || HERO_KEY) : null; }
    function vcMat(rough) { var m = new T.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0, envMapIntensity: 0.9 }); mats.push(m); return m; }
    function solidMat(hex, rough) { var m = new T.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0, envMapIntensity: 0.9 }); mats.push(m); return m; }
    function mat(x, y, z, sx, sy, sz, ry, rx, rz) { tmp.position.set(x, y, z); tmp.rotation.set(rx || 0, ry || 0, rz || 0); tmp.scale.set(sx, sy, sz); tmp.updateMatrix(); return tmp.matrix.clone(); }
    function meshAt(g, m, x, y, z, sx, sy, sz, ry, rx, rz) {
      if (!g) return null;
      var o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0); o.scale.set(sx, sy, sz);
      o.castShadow = false; o.receiveShadow = false; return add(o);
    }
    function instanced(id, list2, m, pal, key) {
      var g = geo(id, key, pal); if (!g || !list2.length) return null;
      var im = new T.InstancedMesh(g, m, list2.length), q;
      for (q = 0; q < list2.length; q++) im.setMatrixAt(q, list2[q]);
      im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false;
      return add(im);
    }
    /* stacked tower (pirate-kit pieces, same parts as the base lighthouse), returns part list with offsets at scale s */
    function towerParts(H) {
      var out = [], gs = TOWER_IDS.map(function (id) { return geo(id, LH_KEY, LH_PAL); }), tot = 0, acc = 0, q, s;
      gs.forEach(function (g) { if (g) tot += g.userData.h; });
      if (tot <= 0) return out;
      s = H / tot;
      for (q = 0; q < TOWER_IDS.length; q++) { if (!gs[q]) continue; out.push({ id: TOWER_IDS[q], g: gs[q], y: acc * s, s: s }); acc += gs[q].userData.h; }
      return out;
    }
    /* track-clearance: every ctx.path point must be at least CLEAR (plus footprint radius R) away horizontally */
    function clear(x, z, R) {
      var lim = (R + CLEAR) * (R + CLEAR);
      for (var j = 0; j < PL; j++) { var q = AR[j].p, dx = q[0] - x, dz = q[2] - z; if (dx * dx + dz * dz < lim) return false; }
      return true;
    }
    /* anchor at path fraction f, sideways (side = +1 sea/right, -1 clifftop/left), starting at lat and pushed out until clear */
    function spot(f, side, lat, R, land) {
      var idx = Math.min(PL - 1, Math.max(0, Math.floor(PL * f))), pt = AR[idx], a = AR[Math.max(0, idx - 2)].p, b = AR[Math.min(PL - 1, idx + 2)].p;
      var rl = Math.sqrt(pt.r[0] * pt.r[0] + pt.r[2] * pt.r[2]) || 1, ux = pt.r[0] / rl * side, uz = pt.r[2] / rl * side;
      var fx = b[0] - a[0], fz = b[2] - a[2], fl = Math.sqrt(fx * fx + fz * fz) || 1; fx /= fl; fz /= fl;
      for (var L = lat; L <= lat + 2000; L += 250) {
        var x = pt.p[0] + ux * L, z = pt.p[2] + uz * L;
        if (clear(x, z, R)) return { x: x, y: pt.p[1] - SEA + (land ? cliffH(pt.p) - 6 : 0), z: z, ux: ux, uz: uz, fx: fx, fz: fz, idx: idx };
      }
      return null;
    }
    /* yaw that points local +z at the course (front face of a landmark turned toward the racers) */
    function yawToTrack(s) { return Math.atan2(-s.ux, -s.uz); }

    /* ---------- procedural rock arch: one shared geometry (Ro 300, Ri 180, depth 260, legs 140) */
    var archG = null, rockM = solidMat(0xcfc4aa, 0.85);
    if (T.ExtrudeGeometry) {
      var sh = new T.Shape(), Ro = 300, Ri = 180, LEGS = 140, DEPTH = 260;
      sh.moveTo(-Ro, 0);
      sh.absarc(0, 0, Ro, PI, 0, true);
      sh.lineTo(Ro, -LEGS); sh.lineTo(Ri, -LEGS); sh.lineTo(Ri, 0);
      sh.absarc(0, 0, Ri, 0, PI, false);
      sh.lineTo(-Ri, -LEGS); sh.lineTo(-Ro, -LEGS); sh.lineTo(-Ro, 0);
      archG = new T.ExtrudeGeometry(sh, { depth: DEPTH, bevelEnabled: false, curveSegments: 28 });
      archG.translate(0, 0, -DEPTH / 2);
      geos.push(archG);
    }
    function arch(x, y, z, sc, yaw) { return meshAt(archG, rockM, x, y, z, sc, sc, sc, yaw, 0, 0); }

    /* ---------- 1. lighthouse on a far sea stack, lamp and halo */
    function lighthouse() {
      var s = spot(0.12, 1, 12000, 520, false); if (!s || !packOK) return;
      var rockG = geo('nk_cliff_large_rock', HERO_KEY), rs = rockG ? 640 / rockG.userData.h : 0;
      meshAt(rockG, vcMat(0.9), s.x, s.y - 40, s.z, rs * 1.3, rs, rs * 1.3, rnd() * TAU, 0, 0);
      var parts = towerParts(300), tm = vcMat(0.6), top = 0;
      parts.forEach(function (p) { meshAt(p.g, tm, s.x, s.y + 600 + p.y, s.z, p.s, p.s, p.s, 0, 0, 0); top = Math.max(top, p.y + p.g.userData.h * p.s); });
      var topY = s.y + 600 + top + 20;
      var lampM = new T.MeshBasicMaterial({ color: 0xfff3cf }); mats.push(lampM);
      var haloM = new T.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.22, depthWrite: false, blending: T.AdditiveBlending }); mats.push(haloM);
      var lampG = new T.SphereGeometry(26, 12, 8), haloG = new T.SphereGeometry(110, 12, 8); geos.push(lampG, haloG);
      meshAt(lampG, lampM, s.x, topY, s.z, 1, 1, 1, 0, 0, 0);
      halo = meshAt(haloG, haloM, s.x, topY, s.z, 1, 1, 1, 0, 0, 0);
    }

    /* ---------- 2. sea arch standing in the surf, opening turned toward the course */
    function seaArch() {
      var s = spot(0.3, 1, 9000, 520, false); if (!s) return;
      arch(s.x, s.y + 20, s.z, 1.6, yawToTrack(s));
    }

    /* ---------- 3. walled headland fort on the left clifftop, four towers, rock walls and a gate arch */
    function fort() {
      var s = spot(0.5, -1, 10000, 900, true); if (!s || !packOK) return;
      var H = 230, parts = towerParts(H), yaw = Math.atan2(s.fx, s.fz), HALF = 600, wallH = 120, wallG = geo('nk_cliff_block_rock', HERO_KEY);
      var buckets = {}, corners = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
      function at(a, b) { return [s.x + s.ux * a + s.fx * b, s.z + s.uz * a + s.fz * b]; }
      corners.forEach(function (c) {
        var p2 = at(c[0] * HALF, c[1] * HALF);
        parts.forEach(function (p) {
          var b2 = buckets[p.id] = buckets[p.id] || [];
          b2.push(mat(p2[0], s.y + p.y, p2[1], p.s, p.s, p.s, 0, 0, 0));
        });
      });
      Object.keys(buckets).forEach(function (id) {
        instanced(id, buckets[id], vcMat(0.6), LH_PAL, LH_KEY);
      });
      /* walls: rock blocks along the four edges; the track-facing edge is left open around the gate */
      if (wallG) {
        var ws = wallH / wallG.userData.h, walls = [], t, q;
        var edges = [[-1, 'f'], [1, 'f'], [-1, 'u'], [1, 'u']];
        edges.forEach(function (e) {
          for (t = -HALF; t <= HALF; t += 120) {
            if (e[1] === 'f') {
              if (e[0] === -1 && Math.abs(t) < 320) continue;
              q = at(e[0] * HALF, t);
            } else {
              q = at(t, e[0] * HALF);
            }
            walls.push(mat(q[0], s.y - 6, q[1], ws, ws, ws, yaw, 0, 0));
          }
        });
        instanced('nk_cliff_block_rock', walls, vcMat(0.9), null, HERO_KEY);
      }
      /* gate arch on the track-facing edge */
      var gate = at(-HALF, 0);
      arch(gate[0], s.y, gate[1], 0.9, yawToTrack(s));
    }

    /* ---------- 4. cluster of monolith sea stacks, out in open water on the right */
    function monoliths() {
      var s = spot(0.75, 1, 12000, 800, false); if (!s || !packOK) return;
      var ids = ['nk_rock_tallA', 'nk_cliff_large_rock', 'nk_cliff_top_rock'], buckets = {}, n, k;
      for (n = 0; n < 7; n++) {
        var id = ids[Math.floor(rnd() * ids.length)], g = geo(id, HERO_KEY); if (!g) continue;
        var hgt = 1100 + rnd() * 700, sc = hgt / g.userData.h, ang = rnd() * TAU, rad = 60 + rnd() * 320;
        var x = s.x + Math.cos(ang) * rad, z = s.z + Math.sin(ang) * rad;
        (buckets[id] = buckets[id] || []).push(mat(x, s.y - 60, z, sc * 0.55, sc, sc * 0.55, rnd() * TAU, 0, 0));
      }
      for (k in buckets) instanced(k, buckets[k], vcMat(0.9), null, HERO_KEY);
    }

    /* ---------- 5. stranded shipwreck on a reef, heeled over, with reef rocks around the hull */
    function wreck() {
      var s = spot(0.42, 1, 7000, 450, false); if (!s || !packOK) return;
      var shipG = geo('pk_ship-medium', HERO_KEY);
      meshAt(shipG, vcMat(0.7), s.x, s.y - 40, s.z, 30, 30, 30, Math.atan2(s.fx, s.fz) + 0.3, 0, 0.38);
      var rg = geo('pk_rocks-b', HERO_KEY), rocks = [], n;
      if (rg) {
        var rsc = 130 / rg.userData.h;
        for (n = 0; n < 7; n++) {
          var ang = rnd() * TAU, rad = 180 + rnd() * 240;
          rocks.push(mat(s.x + Math.cos(ang) * rad, s.y - 50, s.z + Math.sin(ang) * rad, rsc, rsc, rsc, rnd() * TAU, 0, 0));
        }
        instanced('pk_rocks-b', rocks, vcMat(0.9), null, HERO_KEY);
      }
    }

    /* ---------- 6. long pier on stilts running out into the bay, deck pieces and pilings instanced */
    function pier() {
      var s = spot(0.62, 1, 8000, 3000, false); if (!s || !packOK) return;
      var yaw = Math.atan2(-s.uz, s.ux), deck = [], piles = [], t, deckSc = 80, pileSc = 60;
      for (t = -3000; t <= 3000; t += 190) deck.push(mat(s.x + s.ux * t, s.y - 20, s.z + s.uz * t, deckSc, deckSc, deckSc, yaw, 0, 0));
      for (t = -3000; t <= 3000; t += 380) piles.push(mat(s.x + s.ux * t, s.y - 90, s.z + s.uz * t, pileSc, pileSc, pileSc, yaw, 0, 0));
      instanced('pk_structure-platform-small', deck, vcMat(0.8), null, HERO_KEY);
      instanced('pk_structure-platform-dock', piles, vcMat(0.9), null, HERO_KEY);
    }

    /* ---------- 7. palm island in the open ocean, rock base, palms and bushes */
    function palmIsland() {
      var s = spot(0.9, 1, 12000, 750, false); if (!s || !packOK) return;
      var rockG = geo('nk_cliff_top_rock', HERO_KEY);
      if (rockG) meshAt(rockG, vcMat(0.9), s.x, s.y - 40, s.z, 900 / (rockG.userData.w || 1), 240 / rockG.userData.h, 900 / (rockG.userData.w || 1), rnd() * TAU, 0, 0);
      var palmIds = ['qu_PalmTree_2', 'qu_PalmTree_4'], pb = {}, n, k;
      for (n = 0; n < 7; n++) {
        var id = palmIds[n % 2], g = geo(id, HERO_KEY); if (!g) continue;
        var hgt = 380 + rnd() * 90, sc = hgt / g.userData.h, ang = rnd() * TAU, rad = 170 + rnd() * 110;
        (pb[id] = pb[id] || []).push(mat(s.x + Math.cos(ang) * rad, s.y + 200, s.z + Math.sin(ang) * rad, sc, sc, sc, rnd() * TAU, 0, 0));
      }
      for (k in pb) instanced(k, pb[k], vcMat(0.8), null, HERO_KEY);
      var bushG = geo('nk_plant_bushLarge', HERO_KEY), bl = [];
      if (bushG) {
        var bsc = 110 / bushG.userData.h;
        for (n = 0; n < 10; n++) {
          var a2 = rnd() * TAU, r2 = 200 + rnd() * 160;
          bl.push(mat(s.x + Math.cos(a2) * r2, s.y + 185, s.z + Math.sin(a2) * r2, bsc, bsc, bsc, rnd() * TAU, 0, 0));
        }
        instanced('nk_plant_bushLarge', bl, vcMat(0.8), null, HERO_KEY);
      }
    }

    lighthouse();
    seaArch();
    fort();
    monoliths();
    wreck();
    pier();
    palmIsland();

    if (halo && ctx.addAnimated) {
      ctx.addAnimated(function (t) { halo.material.opacity = 0.18 + 0.06 * Math.sin(t * 2.7); });
    }

    return function () {
      objs.forEach(function (o) { if (o.parent) o.parent.remove(o); if (o.dispose && o.isInstancedMesh) o.dispose(); });
      objs.length = 0;
      geos.forEach(function (g) { try { g.dispose(); } catch (e) {} }); geos.length = 0;
      mats.forEach(function (m) { try { m.dispose(); } catch (e) {} }); mats.length = 0;
      halo = null;
    };
  }
})();
