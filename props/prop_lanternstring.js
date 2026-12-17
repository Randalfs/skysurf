(function(){ var K=SkyPropKit;
  SkyProps.push({ id:'lanternstring', cat:'sky', size:500, build:function(T, r){
    var HALF = 250, SPAN = 225, TOP = 470, SAG = 120, KCAT = 1.6;
    var PIV = TOP - SAG * 0.5;                       /* swing pivot: middle of the chord */
    var n = 10 + Math.floor(r() * 5);                /* 10..14 lanterns */
    /* sagging catenary-style curve: y = TOP - SAG*(1 - (cosh(k t)-1)/(cosh(k)-1)), t in [-1,1] */
    var cK = Math.cosh(KCAT) - 1;
    function curveY(x) { var t = x / HALF; return TOP - SAG * (1 - (Math.cosh(KCAT * t) - 1) / cK); }

    var stringParts = [], glowParts = [], poleParts = [];
    var strTop = [], i, x, y, R, hang, yc, bodyTop, bodyBot, cone, ang, a, b, dx, dy, len, mx, my;

    /* poles: slender tapered posts with gold finial at each top */
    [-HALF, HALF].forEach(function (px) {
      poleParts.push(K.part(K.cyl(8, 12, TOP, 6), K.PAL.cream, { pos: [px, TOP / 2, 0], jitter: .04 }));
      poleParts.push(K.part(K.octa(11), K.PAL.gold, { pos: [px, TOP + 9, 0], scale: [1, 1.35, 1], jitter: .05 }));
    });

    /* hook points along the string: pole top, lantern hooks, pole top */
    var hooks = [];
    for (i = 0; i < n; i++) hooks.push(-SPAN + 2 * SPAN * i / (n - 1));
    var pts = [-HALF].concat(hooks, [HALF]);
    var ys = pts.map(function (px) { return curveY(px); });

    /* string segments between consecutive points (flat in the XY plane, so only a z-rotation is needed) */
    for (i = 0; i < pts.length - 1; i++) {
      a = [pts[i], ys[i] - PIV]; b = [pts[i + 1], ys[i + 1] - PIV];
      dx = b[0] - a[0]; dy = b[1] - a[1]; len = Math.sqrt(dx * dx + dy * dy);
      ang = Math.atan2(dy, dx); mx = (a[0] + b[0]) / 2; my = (a[1] + b[1]) / 2;
      stringParts.push(K.part(K.box(len + 1.5, 1.6, 1.6), [.36, .27, .42], { pos: [mx, my, 0], rot: [0, 0, ang] }));
    }

    /* lanterns hanging from the hook points */
    for (i = 0; i < n; i++) {
      x = hooks[i]; y = curveY(x) - PIV;
      var g = ['gold', 'rose', 'peach'][Math.floor(r() * 3)];
      var c = g === 'gold' ? [1.3, .98, .52] : g === 'rose' ? [1.25, .72, .78] : [1.3, .88, .66];
      R = 12 + r() * 4;
      hang = 14 + r() * 5;                            /* string-to-lantern drop */
      yc = y - hang - R * 1.25;                       /* body centre (body is ~1.25R tall half-height) */
      bodyTop = yc + R * 1.25; bodyBot = yc - R * 1.25;

      /* glowing paper body: squashed sphere */
      glowParts.push(K.part(K.sphere(1, 6, 4), c, { pos: [x, yc, 0], scale: [R, R * 1.25, R], jitter: .06 }));

      /* small dark cap embedded in the top of the body */
      stringParts.push(K.part(K.cyl(R * .3, R * .3, R * .45, 4), K.PAL.dark, { pos: [x, bodyTop - R * .12, 0] }));

      /* tiny gold tassel hanging below the bottom cap */
      var th = 4.5 + r() * 2;
      stringParts.push(K.part(K.cone(1.5, th, 3), K.PAL.gold, { pos: [x, bodyBot - th / 2 - .5, 0], rot: [Math.PI, 0, 0], jitter: .05 }));
    }

    var group = new T.Group();
    group.add(K.mesh(poleParts, r));

    /* swinging garland pivots around the chord middle; geometry is baked relative to the pivot */
    var swing = new T.Group();
    swing.position.set(0, PIV, 0);
    swing.add(K.mesh(stringParts, r));
    swing.add(K.mesh(glowParts, r, true));
    group.add(swing);

    var ph = r() * Math.PI * 2, amp = .018 + r() * .01, spd = .8 + r() * .4;
    swing.userData.update = function (t) { swing.rotation.z = Math.sin(t * spd + ph) * amp; };
    return group;
  } });
})();
