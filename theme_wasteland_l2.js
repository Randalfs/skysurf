/* DUST WASTELAND - detail layer 2: mid-distance set dressing.
   Small story vignettes (dusty camp, market stall, pit crew with parked cars, lantern grave, fence yard, car wreck,
   shrine, scrap yard, grave field, dead-tree camp) plus ground cover, placed 2600-6000 units sideways on the ground
   far below the course. Wraps the base 'wasteland' theme: base.apply runs first, this layer is added on top and
   disposed with it.
   Models: nature/pack_wasteland.js (wl_ ids, base pack) and nature/pack_wasteland_l2.js (gv_ Kenney Graveyard Kit,
   cr_ Kenney Car Kit, sv_ Kenney Survival Kit; all CC0). Both packs go through NatureKit.geometry.
   Every instance is checked against ALL track points: nothing lies within 2600 units sideways of the course.
   Rendering: one InstancedMesh per model id (vertex-colour base, per-instance tint), MeshLambert, no shadows,
   no per-frame work, no textures or geometries owned here (NatureKit owns the shared geometry cache). */
(function(){
  var list = window.ThemePack || []; var base = null; for (var i=0;i<list.length;i++) if (list[i].id==='wasteland') base = list[i];
  if (!base) return; var orig = base.apply;
  base.apply = function(ctx){ var d1 = orig.call(this, ctx); var d2 = null; try { d2 = build(ctx); } catch(e) { console.error('wasteland l2', e); }
    return function(){ try{ if (typeof d1==='function') d1(); }catch(e){} try{ if (typeof d2==='function') d2(); }catch(e){} }; };

  /* template entries: [modelId, dx, dz, yaw, targetHeight, tintHex]; dx/dz are local offsets rotated by the cluster yaw.
     targetHeight is in world units (the base wasteland scatter uses 70-130 for barrels, 160-240 for tents). */
  var TPLS = [
    /* dusty camp: tent, fire, barrels and a bedroll */
    [['wl_tent',0,0,0,200,'#e6cfa8'],['wl_campfire',330,120,0,60,'#ffffff'],['wl_barrel',-260,-150,0,96,'#b06a3e'],
     ['wl_barrel_open',-300,90,0.7,90,'#9c5a34'],['sv_bedroll',150,-260,1.2,40,'#8c7f6a'],['sv_bucket',230,220,0,42,'#8a8c90'],
     ['gv_fire_basket',-120,260,0,80,'#ffb070']],
    /* market stall: crates, hay, urns and a sign */
    [['wl_box_large',0,0,0,90,'#c9a27a'],['cr_box',230,-120,0.4,70,'#9a7a50'],['sv_box_open',-200,-170,0.3,80,'#b88a58'],
     ['gv_hay',-300,120,1.6,90,'#c9b27a'],['gv_urn',140,240,0,110,'#b07a50'],['sv_bottle',40,-260,0.2,70,'#7fa68f'],
     ['sv_signpost',-60,220,0.5,150,'#8a6a46'],['wl_chest',300,-40,0.9,60,'#8a5a30']],
    /* pit crew: parked cars, tyres, cones and a workbench */
    [['cr_sedan',0,0,0,150,'#7a4a32'],['cr_van',-420,-520,0.4,190,'#4f5b66'],['cr_taxi',420,430,-0.3,140,'#b0862e'],
     ['cr_wheel',140,-170,0.9,60,'#3a3a3e'],['cr_wheel',-140,230,0.4,60,'#3a3a3e'],['cr_cone',320,-240,0,70,'#e0702a'],
     ['cr_cone',360,-190,0,70,'#e0702a'],['sv_workbench',-330,60,0,110,'#7a6a58'],['sv_tool_shovel',-120,-330,1.0,90,'#6a6a70']],
    /* lantern grave: stones, a cross, a lantern and a candle */
    [['gv_grave',0,0,0,70,'#8f8fa6'],['gv_lantern',-150,160,0,110,'#ffd98a'],['gv_candle',150,-120,0.3,80,'#fff0c0'],
     ['gv_gravestone_round',230,-260,0.2,120,'#a9a6c4'],['gv_gravestone_cross',-300,-200,-0.2,140,'#9a98b8'],
     ['gv_cross',-330,200,0.3,150,'#8a8698'],['gv_shovel',300,90,1.1,90,'#6b5a4e']],
    /* fence yard: a row of fence panels, a gate and a broken wall */
    [['sv_fence',-320,0,0,110,'#8a7a64'],['sv_fence',-150,0,0,110,'#8a7a64'],['sv_fence_door',0,0,0,130,'#8a7a64'],
     ['sv_fence',150,0,0,110,'#8a7a64'],['sv_fence',320,0,0,110,'#8a7a64'],['gv_wall_dmg',0,-380,0,160,'#9a8a74'],
     ['sv_planks',-200,300,0.5,50,'#b08a5a'],['sv_log',240,280,1.3,50,'#6a4a30']],
    /* car wreck: bumper, door, spoiler, tyres and a sedan husk */
    [['cr_debris_bumper',0,0,0.3,60,'#3a3a40'],['cr_debris_door',240,-120,1.1,90,'#4a5a6a'],['cr_debris_spoiler',-200,140,2.0,70,'#3a3a40'],
     ['cr_debris_tire',-140,-200,0.4,60,'#222226'],['cr_debris_tire',-30,-260,1.0,60,'#222226'],['wl_barrel_open',200,200,0.3,90,'#8a5a32'],
     ['gv_debris',-280,-40,0.8,70,'#5a5060'],['cr_sedan',60,40,0.6,150,'#5a4032']],
    /* shrine: a coffin, candles, a cross and a clay urn */
    [['gv_coffin',0,0,0,70,'#7a6a58'],['gv_candle',-120,-110,0,80,'#fff0c0'],['gv_candle',120,110,0.5,80,'#fff0c0'],
     ['gv_cross',-260,240,0.3,150,'#6b5a4e'],['gv_urn',330,-170,2.5,100,'#8a8078'],['gv_debris',-330,-160,0.8,50,'#7a7a8a'],
     ['gv_hay',230,300,-0.4,70,'#9a7a50']],
    /* scrap yard: containers, rubble and a bumper */
    [['wl_container_a',0,0,0,260,'#8c4a2e'],['wl_container_b',-320,140,0.3,260,'#5f6e6a'],['sv_stone',240,-120,0.9,60,'#7a7a72'],
     ['sv_rock_c',-180,-240,0,90,'#8a8270'],['cr_debris_bumper',300,240,1.2,60,'#4a4a50'],['cr_debris_tire',-340,-120,0.3,60,'#333338']],
    /* grave field: stones, a broken headstone, a cross and a lantern */
    [['gv_gravestone_round',0,0,0,110,'#a9a6c4'],['gv_gravestone_cross',230,-180,0.3,130,'#aaa8c6'],['gv_gravestone_broken',-200,160,1.2,100,'#9e9cba'],
     ['gv_gravestone_roof',310,220,-0.5,120,'#b0aecb'],['gv_cross',-330,-230,0.2,120,'#b0aecb'],['gv_grave',120,-60,0.6,70,'#8f8fa6'],
     ['gv_lantern',-40,-140,0,100,'#ffd98a']],
    /* dead-tree camp: a dead birch, stumps, a half tent and a small fire */
    [['wl_birch_dead',0,0,0,620,'#ffffff'],['wl_stump',-260,160,0.4,120,'#ffffff'],['sv_trunk',220,-180,1.4,70,'#7a5a3a'],
     ['sv_log',-120,-260,0.2,60,'#7a5a3a'],['wl_tent_half',250,200,0.9,160,'#d8bd92'],['wl_campfire',140,60,0,50,'#ffffff'],
     ['gv_hay',-300,120,0.7,70,'#c9b27a']]
  ];
  /* ground cover sprinkled around some clusters: [modelId, targetHeight, tint] */
  var COVER = [['sv_stone',50,'#7a7a72'],['sv_rock_c',70,'#8a8270'],['wl_rock_q1',80,'#8a7f70'],['wl_rock_q4',60,'#9a8a74'],
    ['sv_log',45,'#6a4a30'],['sv_trunk',55,'#7a5a3a'],['wl_barrel_open',60,'#8a5a32'],['sv_bottle',40,'#7fa68f'],
    ['gv_debris',50,'#5a5060'],['gv_candle',60,'#fff0c0']];
  var CLUSTERS = 30, COVER_N = 10, MIN_SIDE = 2600, LAT_LO = 3000, LAT_HI = 6000, GROUND_DROP = 2400;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function packOf(id) { return id.charAt(0) === 'w' ? 'wasteland' : 'wasteland_l2'; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, NK = window.NatureKit, NP = window.NaturePacks;
    if (!T || !NK || !NP || !NP.wasteland || !NP.wasteland_l2 || !ctx.path) return null;
    var path = ctx.path, PL = path.length;
    if (PL < 4) return null;

    /* flat arrays of the course: position, and unit horizontal right vector */
    var PX = new Float64Array(PL), PY = new Float64Array(PL), PZ = new Float64Array(PL), RX = new Float64Array(PL), RZ = new Float64Array(PL), j;
    for (j = 0; j < PL; j++) {
      var q = path[j], r = q.r || [1, 0, 0], rl = Math.sqrt(r[0] * r[0] + r[2] * r[2]) || 1;
      PX[j] = q.p[0]; PY[j] = q.p[1]; PZ[j] = q.p[2]; RX[j] = r[0] / rl; RZ[j] = r[2] / rl;
    }
    var rnd = prng(5151), MIN2 = MIN_SIDE * MIN_SIDE, TAU = Math.PI * 2;
    var hm = function (x, z) { var f = Math.sin(x * 0.00611 + z * 0.00367) * 43758.5453; f -= Math.floor(f); return (f - 0.5) * 400; };

    /* index of the nearest course point, or -1 if ANY course point is closer than MIN_SIDE */
    function clearIdx(x, z) {
      var best = Infinity, bi = -1;
      for (var k = 0; k < PL; k++) {
        var dx = PX[k] - x, dz = PZ[k] - z, d = dx * dx + dz * dz;
        if (d < MIN2) return -1;
        if (d < best) { best = d; bi = k; }
      }
      return bi;
    }

    var recs = [];
    function place(e, cx, cz, a) {
      var c = Math.cos(a), s = Math.sin(a), dx = e[1], dz = e[2];
      var wx = cx + c * dx - s * dz, wz = cz + s * dx + c * dz;
      var ni = clearIdx(wx, wz);
      if (ni < 0) return false;
      recs.push({ id: e[0], x: wx, y: PY[ni] - GROUND_DROP + hm(wx, wz), z: wz, yaw: a + e[3], h: e[4], hex: e[5] });
      return true;
    }

    var made = 0;
    for (var t = 0; t < 700 && made < CLUSTERS; t++) {
      var pi = Math.floor(rnd() * PL) % PL, side = rnd() < 0.5 ? -1 : 1, lat = LAT_LO + rnd() * (LAT_HI - LAT_LO);
      var cx = PX[pi] + RX[pi] * lat * side, cz = PZ[pi] + RZ[pi] * lat * side;
      if (clearIdx(cx, cz) < 0) continue;
      var tpl = TPLS[Math.floor(rnd() * TPLS.length)], a = rnd() * TAU, k;
      for (k = 0; k < tpl.length; k++) place(tpl[k], cx, cz, a);
      if (rnd() < 0.6) {
        for (k = 0; k < COVER_N; k++) {
          var cv = COVER[Math.floor(rnd() * COVER.length)], rr = 300 + rnd() * 700, th = rnd() * TAU;
          place([cv[0], Math.cos(th) * rr, Math.sin(th) * rr, rnd() * TAU, cv[1] * (0.7 + rnd() * 0.6), cv[2]], cx, cz, 0);
        }
      }
      made++;
    }

    /* one InstancedMesh per model id, so the whole layer is a few dozen draw calls */
    var byId = {}, meshes = [], mat = new T.MeshLambertMaterial({ vertexColors: true }), colCache = {}, dummy = new T.Object3D();
    for (j = 0; j < recs.length; j++) (byId[recs[j].id] = byId[recs[j].id] || []).push(recs[j]);
    Object.keys(byId).forEach(function (id) {
      var geo = NK.geometry(packOf(id), id);
      if (!geo) return;
      var arr = byId[id], im = new T.InstancedMesh(geo, mat, arr.length), n, hgt = Math.max(0.01, geo.userData.h || 1);
      for (n = 0; n < arr.length; n++) {
        var rc = arr[n];
        dummy.position.set(rc.x, rc.y, rc.z); dummy.rotation.set(0, rc.yaw, 0); dummy.scale.setScalar(rc.h / hgt); dummy.updateMatrix();
        im.setMatrixAt(n, dummy.matrix);
        im.setColorAt(n, colCache[rc.hex] || (colCache[rc.hex] = new T.Color(rc.hex)));
      }
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false; im.matrixAutoUpdate = false; im.updateMatrix();
      ctx.add(im); meshes.push(im);
    });

    return function () {
      for (var q = 0; q < meshes.length; q++) { try { if (meshes[q].parent) meshes[q].parent.remove(meshes[q]); meshes[q].dispose(); } catch (e) {} }
      meshes.length = 0;
      try { mat.dispose(); } catch (e) {}
    };
  }
})();
