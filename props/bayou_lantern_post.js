(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_lantern_post', cat:'island', size:720, build:function(T, r){
    var H = 640 + r() * 60;                       /* post height */
    var LEAN = (r() < .5 ? -1 : 1) * (.09 + r() * .04);
    var WOOD = [.28, .18, .11], DARK = [.2, .13, .09], MOSS = [.32, .42, .28], ROPE = [.55, .42, .25], IRON = [.3, .3, .34], STONE = [.22, .24, .24];
    var postParts = [], armParts = [], lanternGroups = [], glowLayers = [], i;

    var root = new T.Group();
    /* stone footing (static) */
    var footParts = [K.part(K.cyl(34, 40, 30, 8), STONE, { pos: [0, 15, 0], jitter: .06 }), K.part(K.cyl(26, 30, 14, 8), MOSS, { pos: [0, 34, 0], jitter: .08 })];
    root.add(K.mesh(footParts, r));

    /* leaning group: pivots at the base so the top leans */
    var lean = new T.Group();
    lean.rotation.z = LEAN;
    root.add(lean);

    /* tapered wooden post with a few bands */
    postParts.push(K.part(K.cyl(15, 22, H, 7), WOOD, { pos: [0, H / 2, 0], jitter: .06 }));
    for (i = 0; i < 3; i++) postParts.push(K.part(K.torus(18, 2.5, 3, 7), IRON, { pos: [0, 120 + i * 180 + r() * 20, 0], rot: [Math.PI / 2, 0, 0] }));
    postParts.push(K.part(K.box(20, 8, 40), DARK, { pos: [0, H - 6, 0], jitter: .05 }));  /* cap block */

    /* two horizontal arms with diagonal braces, one each side */
    var armY = [H * .86, H * .66], armDir = [1, -1], armLen = [150 + r() * 40, 120 + r() * 40];
    var hookX = [], hookY = [];
    for (i = 0; i < 2; i++) {
      var d = armDir[i], L = armLen[i], y0 = armY[i];
      armParts.push(K.part(K.box(L, 12, 12), WOOD, { pos: [d * L / 2, y0, 0], jitter: .05 }));
      armParts.push(K.part(K.box(L * .5, 6, 6), DARK, { pos: [d * L * .42, y0 - 30, 0], rot: [0, 0, -d * .7] }));
      hookX.push(d * (L - 10)); hookY.push(y0 - 12);
      /* iron hook ring at the arm end */
      armParts.push(K.part(K.torus(8, 2, 3, 6), IRON, { pos: [d * (L - 10), y0 - 22, 0], rot: [Math.PI / 2, 0, 0] }));
    }
    lean.add(K.mesh(postParts, r));
    lean.add(K.mesh(armParts, r));

    /* two hooked lanterns hanging from the arm rings; each pivots at its ring */
    var COLS = [[1.8, 1.0, .35], [1.25, .7, .28]];
    for (i = 0; i < 2; i++) {
      var g = new T.Group();
      g.position.set(hookX[i], hookY[i] - 30, 0);
      var R = 26 + r() * 6, hang = 26 + r() * 10;
      var yc = -hang - R * 1.25;                  /* body centre relative to the ring */
      var litP = [], lg = K.part(K.sphere(1, 6, 4), COLS[i], { jitter: .05 });
      /* hanger chain */
      litP.push(K.part(K.cyl(1.4, 1.4, hang, 4), IRON, { pos: [0, -hang / 2, 0] }));
      /* dark cap and a little tassel */
      litP.push(K.part(K.cyl(R * .3, R * .4, R * .4, 6), DARK, { pos: [0, yc + R * 1.25 + R * .1, 0] }));
      litP.push(K.part(K.cone(3, 10, 4), K.PAL.gold, { pos: [0, yc - R * 1.25 - 5, 0], rot: [Math.PI, 0, 0] }));
      /* iron cage bands */
      litP.push(K.part(K.torus(R * .9, 1.6, 3, 10), IRON, { pos: [0, yc, 0], rot: [Math.PI / 2, 0, 0] }));
      g.add(K.mesh(litP, r));
      var gm = K.mesh([lg], r, true);
      gm.scale.set(R, R * 1.25, R);
      gm.position.set(0, yc, 0);
      g.add(gm);
      lean.add(g);
      lanternGroups.push(g);
      glowLayers.push({ m: gm, base: R, ph: r() * Math.PI * 2, sp: 4 + r() * 3 });
    }

    var ph = r() * Math.PI * 2, amp = .02 + r() * .015, spd = .9 + r() * .4;
    var phs = [r() * 6.28, r() * 6.28];
    root.userData.update = function (t) {
      for (var j = 0; j < lanternGroups.length; j++) {
        lanternGroups[j].rotation.z = Math.sin(t * spd + phs[j]) * amp;
        var L = glowLayers[j];
        var f = 1 + .06 * Math.sin(t * L.sp + L.ph) + .03 * Math.sin(t * 2.7 * L.sp + L.ph * 2);
        L.m.scale.set(L.base * f, L.base * 1.25 * f, L.base * f);
      }
    };
    return root;
  } });
})();
