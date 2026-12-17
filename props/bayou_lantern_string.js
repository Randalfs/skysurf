(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_lantern_string', cat:'sky', size:420, build:function(T, r){
    var HALF = 260, TOP = 300, SAG = 70, KC = 1.6, SPAN = 215, N = 8;
    var PIV = TOP - SAG * 0.5;                          /* sway pivot: middle of the sag */
    var cK = Math.cosh(KC) - 1;
    function curveY(x) { var t = x / HALF; return TOP - SAG * (1 - (Math.cosh(KC * t) - 1) / cK); }

    var DARK = [.2, .13, .09], WOOD = [.28, .18, .11], ROPE = [.55, .42, .25], BONE = [.8, .74, .6], IRON = [.3, .3, .34];
    var posts = [], rope = [], lit = [], glowLayers = [], i, x, y, dx, dy, len, ang, mx, my;

    /* weathered stilt-posts with bone caps and footing blocks (static, not swaying) */
    var stat = new T.Group();
    var postParts = [];
    [-HALF, HALF].forEach(function (px) {
      postParts.push(K.part(K.cyl(7, 11, TOP, 6), WOOD, { pos: [px, TOP / 2, 0], jitter: .06 }));
      postParts.push(K.part(K.box(30, 16, 22), DARK, { pos: [px, 8, 0], jitter: .05 }));
      postParts.push(K.part(K.cone(9, 14, 5), BONE, { pos: [px, TOP + 7, 0], jitter: .04 }));
    });
    stat.add(K.mesh(postParts, r));

    /* swaying garland, baked relative to the pivot */
    var swing = new T.Group(); swing.position.set(0, PIV, 0);

    /* rope: segments between the two post tops through every lantern hook */
    var hooks = [], pts, ys, k;
    for (i = 0; i < N; i++) hooks.push(-SPAN + 2 * SPAN * i / (N - 1));
    pts = [-HALF].concat(hooks, [HALF]);
    ys = pts.map(function (px) { return curveY(px) - PIV; });
    for (i = 0; i < pts.length - 1; i++) {
      dx = pts[i + 1] - pts[i]; dy = ys[i + 1] - ys[i]; len = Math.sqrt(dx * dx + dy * dy);
      ang = Math.atan2(dy, dx); mx = (pts[i] + pts[i + 1]) / 2; my = (ys[i] + ys[i + 1]) / 2;
      rope.push(K.part(K.box(len + 1.5, 2, 2), ROPE, { pos: [mx, my, 0], rot: [0, 0, ang], jitter: .05 }));
    }

    /* lanterns: each hangs from its hook; glow mesh is its own layer so it can flicker */
    var LANTERN_COLS = [[1.8, 1.0, .35], [1.1, .6, .22]];
    for (i = 0; i < N; i++) {
      x = hooks[i]; y = ys[i + 1];
      var R = 12 + r() * 3, hang = 16 + r() * 4;
      var yc = y - hang - R * 1.25;                    /* body centre */
      var c = LANTERN_COLS[r() < .6 ? 0 : 1];

      /* dark hanger chain and cap, and bottom tassel */
      rope.push(K.part(K.cyl(.9, .9, hang + 2, 4), IRON, { pos: [x, y - hang / 2, 0] }));
      lit.push(K.part(K.cyl(R * .32, R * .42, R * .4, 6), DARK, { pos: [x, yc + R * 1.25 + R * .15, 0] }));
      lit.push(K.part(K.cone(1.4, 5 + r() * 2, 3), K.PAL.gold, { pos: [x, yc - R * 1.25 - 3, 0], rot: [Math.PI, 0, 0] }));

      /* glowing paper body, positioned at its own centre so the flicker scales in place */
      var gm = K.mesh([K.part(K.sphere(1, 6, 4), c, { jitter: .06 })], r, true);
      gm.scale.set(R, R * 1.25, R);
      gm.position.set(x, yc, 0);
      swing.add(gm);
      glowLayers.push({ m: gm, base: R, ph: r() * Math.PI * 2, sp: 5 + r() * 4 });
    }

    /* paper-thin bright core in each lantern */
    for (i = 0; i < N; i++) {
      var cy = curveY(hooks[i]) - PIV - 30;
      lit.push(K.part(K.octa(1.5), [1.9, 1.35, .7], { pos: [hooks[i], cy, 0] }));
    }

    swing.add(K.mesh(rope, r));
    swing.add(K.mesh(lit, r));

    var group = new T.Group();
    group.add(stat);
    group.add(swing);

    var ph = r() * Math.PI * 2, amp = .018 + r() * .01, spd = .8 + r() * .4;
    group.userData.update = function (t) {
      swing.rotation.z = Math.sin(t * spd + ph) * amp;
      for (var j = 0; j < glowLayers.length; j++) {
        var L = glowLayers[j];
        var f = 1 + .05 * Math.sin(t * L.sp + L.ph) + .025 * Math.sin(t * 2.3 * L.sp + L.ph * 2);
        L.m.scale.set(L.base * f, L.base * 1.25 * f, L.base * f);
      }
    };
    return group;
  } });
})();
