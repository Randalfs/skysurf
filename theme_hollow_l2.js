/* HAUNTED HOLLOW - detail layer 2: mid-distance set dressing.
   Small story vignettes (campfire camp, parked cars, lantern grave, market stall, fence yard, car wreck, ritual circle,
   grave field, mushroom floor) plus ground cover, placed 2800-6000 units sideways on the ground below the course.
   Wraps the base 'hollow' theme: base.apply runs first, this layer is added on top and disposed with it.
   Models: nature/pack_hollow.js (g_/m_ ids) and nature/pack_hollow_l2.js (k_ Kenney Graveyard, c_ Kenney Car Kit, both CC0).
   Every instance is checked against ALL track points: nothing lies within 2600 units sideways of the course.
   Rendering: one InstancedMesh per model id (vertex-colour base, per-instance tint), Lambert, no shadows, no per-frame work. */
(function(){
  var list = window.ThemePack || []; var base = null; for (var i=0;i<list.length;i++) if (list[i].id==='hollow') base = list[i];
  if (!base) return; var orig = base.apply;
  base.apply = function(ctx){ var d1 = orig.call(this, ctx); var d2 = null; try { d2 = build(ctx); } catch(e) { console.error('hollow l2', e); }
    return function(){ try{ if (typeof d1==='function') d1(); }catch(e){} try{ if (typeof d2==='function') d2(); }catch(e){} }; };

  /* template entries: [modelId, dx, dz, yaw, scale, tintHex]; dx/dz are local offsets (rotated by the cluster yaw).
     hollow-pack ids (g_, m_) take scale in world units per raw model unit (x1000 is applied in build). */
  var TPLS = [
    /* campfire camp */
    [['g_fire-basket',0,0,0,2.7,'#ffb070'],['k_hay-bale',330,140,0.4,1,'#c9b27a'],['k_hay-bale',-210,260,1.9,1,'#b89e6a'],
     ['k_bench',60,-330,2.6,0.9,'#6b5a4e'],['k_urn-round',-300,-170,0,0.9,'#7a7088'],['k_debris-wood',140,-140,0.8,1,'#5a4a3e'],
     ['k_candle-multiple',-60,80,0,1,'#ffd9a0']],
    /* parked cars and a pit crew */
    [['c_sedan',0,0,0,0.8,'#7d4a3a'],['c_van',-1900,-700,0.15,0.8,'#3e5a6a'],['c_taxi',1900,600,-0.2,0.8,'#c9a22e'],
     ['c_wheel-default',650,-520,0.9,1,'#2a2a2e'],['c_wheel-default',-650,520,0.4,1,'#2a2a2e'],['c_box',-900,-200,0.4,1,'#8a7050'],
     ['c_cone',480,520,0,1,'#e0702a'],['c_cone',560,470,0,1,'#e0702a'],['c_debris-tire',-400,380,0.7,1,'#333338']],
    /* lantern grave */
    [['k_grave',0,0,0,1,'#8f8fa6'],['g_lantern-glass',-150,160,0,1.1,'#ffe39a'],['k_candle-multiple',150,-120,0.3,1,'#fff0c0'],
     ['k_shovel',300,90,1.1,1,'#6b5a4e'],['g_pumpkin',-260,-140,0.4,1,'#ff9a3c'],['g_gravestone-round',230,-260,0.2,1,'#a9a6c4'],
     ['k_gravestone-bevel',-340,200,-0.3,1,'#9a98b8']],
    /* night market stall */
    [['k_lightpost-single',0,0,0,1,'#4a5068'],['k_urn-round',-200,-220,0,1,'#b07a50'],['k_urn-square',-120,-300,0.5,1,'#8a6a50'],
     ['c_box',230,-120,0.4,1,'#9a7a50'],['c_box',280,-40,1.2,0.9,'#8a6a40'],['g_pumpkin',140,200,0.6,1,'#ff9a3c'],
     ['g_pumpkin-tall-carved',-160,200,0,1,'#ff9a3c'],['k_hay-bale',-330,80,1.6,1,'#c0a070']],
    /* fence yard and small crypt */
    [['k_fence-gate',0,0,0,1,'#3a3d4c'],['k_fence-damaged',-420,0,0,1,'#3a3d4c'],['k_fence-damaged',420,0,0.05,1,'#3a3d4c'],
     ['g_crypt-small',0,-560,0,1,'#9a97b8'],['g_gravestone-round',-300,-420,0.2,1,'#a9a6c4'],
     ['g_gravestone-cross-large',280,-380,-0.1,0.85,'#a9a6c4'],['k_stone-wall-damaged',0,300,0,1,'#8c8aa6']],
    /* car wreck */
    [['c_debris-bumper',0,0,0.3,1,'#3a3a40'],['c_debris-door',240,-120,1.1,1,'#4a5a6a'],['c_debris-spoiler-a',-200,140,2.0,1,'#3a3a40'],
     ['c_debris-tire',-140,-200,0.4,1,'#222226'],['c_debris-tire',-30,-260,1.0,1,'#222226'],['k_trunk-long',150,220,0.2,1,'#6b5a4e'],
     ['k_debris',-280,-40,0.8,1,'#5a5060'],['g_pine-fall-crooked',300,-240,0.5,0.5,'#7a6a50']],
    /* ritual circle with a standing zombie */
    [['k_altar-wood',0,0,0,1,'#7a6a58'],['k_candle-multiple',-120,-110,0,1,'#fff0c0'],['k_candle-multiple',120,110,0.5,1,'#fff0c0'],
     ['k_detail-chalice',60,-40,0.2,1,'#d8c890'],['k_cross-wood',-260,240,0.3,1,'#6b5a4e'],['k_character-zombie',330,-170,2.5,1,'#7c9a78'],
     ['g_gravestone-broken',-330,-160,0.8,1.5,'#a9a6c4'],['g_gravestone-decorative',230,300,-0.4,1,'#a9a6c4']],
    /* grave field */
    [['g_gravestone-round',0,0,0,1,'#a9a6c4'],['g_gravestone-cross-large',230,-180,0.3,1,'#aaa8c6'],['g_gravestone-broken',-200,160,1.2,1.5,'#9e9cba'],
     ['g_gravestone-decorative',310,220,-0.5,1,'#b0aecb'],['g_cross',-330,-230,0.2,0.7,'#b0aecb'],['k_grave',120,-60,0.6,1,'#8f8fa6'],
     ['g_lantern-glass',-40,-140,0,1.1,'#ffe39a']],
    /* glowing mushroom floor */
    [['m_Fly_Agaric_Group_1',0,0,0,2.5,'#c98cff'],['m_Bay_Bolete_Group_1',200,160,1,2.5,'#7fe9d0'],['m_Amethyst_Deceiver_Group_1',-180,220,0.5,2.5,'#c98cff'],
     ['m_Inky_Cap_Group_1',120,-210,0.2,2.5,'#9aa0c8'],['k_rocks',-260,-120,0,1,'#7a7a8a'],['k_rocks',330,-40,0.5,0.7,'#7a7a8a'],
     ['k_debris-wood',80,80,0.4,1,'#5a4a3e']]
  ];
  /* ground cover sprinkled around some clusters: [modelId, scale, tint] */
  var COVER = [['k_rocks',1,'#7a7a8a'],['k_debris-wood',1,'#5a4a3e'],['m_Fly_Agaric_Group_1',2.5,'#c98cff'],
    ['m_Bay_Bolete_Group_1',2.5,'#7fe9d0'],['m_Inky_Cap_Group_1',2.5,'#9aa0c8'],['g_pumpkin',1,'#ff9a3c'],['k_candle',1,'#fff0c0'],['k_debris',1,'#5a5060']];
  var CLUSTERS = 30, COVER_N = 10, MIN_SIDE = 2600, LAT_LO = 3000, LAT_HI = 6000, GROUND_DROP = 1100;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function packOf(id) { return (id.charAt(0) === 'k' || id.charAt(0) === 'c') ? 'hollow_l2' : 'hollow'; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, NK = window.NatureKit, NP = window.NaturePacks;
    if (!T || !NK || !NP || !NP.hollow || !NP.hollow_l2 || !ctx.path) return null;
    var path = ctx.path, PL = path.length;
    if (PL < 4) return null;

    /* flat arrays of the course: position, and unit horizontal right vector */
    var PX = new Float64Array(PL), PY = new Float64Array(PL), PZ = new Float64Array(PL), RX = new Float64Array(PL), RZ = new Float64Array(PL), j;
    for (j = 0; j < PL; j++) {
      var q = path[j], r = q.r || [1, 0, 0], rl = Math.sqrt(r[0] * r[0] + r[2] * r[2]) || 1;
      PX[j] = q.p[0]; PY[j] = q.p[1]; PZ[j] = q.p[2]; RX[j] = r[0] / rl; RZ[j] = r[2] / rl;
    }
    var rnd = prng(4242), MIN2 = MIN_SIDE * MIN_SIDE, TAU = Math.PI * 2;
    var hm = function (x, z) { var f = Math.sin(x * 0.00731 + z * 0.00413) * 43758.5453; f -= Math.floor(f); return (f - 0.5) * 400; };

    /* index of the nearest course point, or -1 if ANY course point is closer than MIN_SIDE */
    function clearIdx(x, z, minR) {
      var best = Infinity, bi = -1, lim2 = minR ? minR * minR : MIN2;
      for (var k = 0; k < PL; k++) {
        var dx = PX[k] - x, dz = PZ[k] - z, d = dx * dx + dz * dz;
        if (d < lim2) return -1;
        if (d < best) { best = d; bi = k; }
      }
      return bi;
    }

    var recs = [];
    function place(e, cx, cz, a) {
      var c = Math.cos(a), s = Math.sin(a), dx = e[1], dz = e[2];
      var wx = cx + c * dx - s * dz, wz = cz + s * dx + c * dz;
      /* the model's footprint (half its larger side, at its scale) must also clear the course by MIN_SIDE */
      var pk = packOf(e[0]), gg = NK.geometry(pk, e[0]), fp = 0;
      if (gg && gg.userData) fp = 0.5 * Math.max(gg.userData.w || 0, gg.userData.h || 0) * e[4] * (pk === 'hollow' ? 1000 : 1);
      var ni = clearIdx(wx, wz, MIN_SIDE + fp);
      if (ni < 0) return false;
      recs.push({ id: e[0], x: wx, y: PY[ni] - GROUND_DROP + hm(wx, wz), z: wz, yaw: a + e[3], sc: e[4], hex: e[5] });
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
      var pk = packOf(id), geo = NK.geometry(pk, id);
      if (!geo) return;
      var arr = byId[id], k2 = pk === 'hollow' ? 1000 : 1, im = new T.InstancedMesh(geo, mat, arr.length), n;
      for (n = 0; n < arr.length; n++) {
        var rc = arr[n];
        dummy.position.set(rc.x, rc.y, rc.z); dummy.rotation.set(0, rc.yaw, 0); dummy.scale.setScalar(rc.sc * k2); dummy.updateMatrix();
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
