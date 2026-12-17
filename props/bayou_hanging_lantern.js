(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_hanging_lantern', cat:'sky', size:700, build:function(T, r){
    var R = 62 + r() * 10;                      /* lantern half-width */
    var CH = 330 + r() * 60;                    /* chain length: unseen anchor sits CH above the lantern centre */
    var IRON = [.3, .3, .34], DARK = [.2, .13, .09], BRASS = K.PAL.gold;
    var chainParts = [], litParts = [], i, y;

    /* root origin = lantern centre. anchor = pivot point, CH above it, and it swings. */
    var root = new T.Group();
    var anchor = new T.Group();
    anchor.position.set(0, CH, 0);
    root.add(anchor);

    /* chain links from the anchor (local y=0) down to the lantern top; alternating orientation */
    var topY = R * 1.3 + 8, step = 14;
    for (i = 0, y = -6; y > -CH + topY; i++, y -= step) {
      chainParts.push(K.part(K.cyl(1.6, 1.6, step * 1.1, 4), IRON, { pos: [0, y - step / 2, 0], rot: [0, 0, i % 2 ? Math.PI / 2 : 0], jitter: .05 }));
    }
    /* brass eye where the chain meets the unseen hook */
    chainParts.push(K.part(K.torus(6, 1.8, 3, 6), BRASS, { pos: [0, 2, 0] }));
    anchor.add(K.mesh(chainParts, r));

    /* lantern assembly, centred at (0, -CH, 0) inside the anchor */
    var lantern = new T.Group();
    lantern.position.set(0, -CH, 0);
    anchor.add(lantern);

    var cx = R * .8;
    [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz) {
      litParts.push(K.part(K.box(4, R * 2.6, 4), DARK, { pos: [sx * cx, 0, sz * cx] }));
    }); });
    litParts.push(K.part(K.cone(R * 1.05, R * .5, 4), DARK, { pos: [0, R * 1.3 + R * .22, 0], rot: [0, Math.PI / 4, 0] }));
    litParts.push(K.part(K.cone(R * .75, R * .3, 4), DARK, { pos: [0, -R * 1.3 - R * .14, 0], rot: [Math.PI, Math.PI / 4, 0] }));
    litParts.push(K.part(K.octa(7), BRASS, { pos: [0, R * 1.3 + R * .55, 0], jitter: .05 }));
    litParts.push(K.part(K.cone(3, 16, 4), BRASS, { pos: [0, -R * 1.3 - 26, 0], rot: [Math.PI, 0, 0], jitter: .05 }));
    litParts.push(K.part(K.torus(R * .95, 2.2, 4, 12), BRASS, { pos: [0, R * .55, 0], rot: [Math.PI / 2, 0, 0] }));
    litParts.push(K.part(K.torus(R * .95, 2.2, 4, 12), BRASS, { pos: [0, -R * .55, 0], rot: [Math.PI / 2, 0, 0] }));
    lantern.add(K.mesh(litParts, r));

    /* glow layers: scaled around their own centre for flicker */
    var bodyGlow = K.mesh([K.part(K.sphere(1, 6, 4), [1.8, 1.0, .35], { jitter: .05 })], r, true);
    bodyGlow.scale.set(R, R * 1.3, R);
    var coreGlow = K.mesh([K.part(K.octa(R * .32), [1.9, 1.35, .7])], r, true);
    lantern.add(bodyGlow);
    lantern.add(coreGlow);

    var ph = r() * Math.PI * 2, amp = .05 + r() * .03, spd = .6 + r() * .3;
    var ph2 = r() * Math.PI * 2, ph3 = r() * Math.PI * 2, sp2 = 6 + r() * 3, base = R;
    root.userData.update = function (t) {
      anchor.rotation.z = Math.sin(t * spd + ph) * amp;
      anchor.rotation.x = Math.sin(t * spd * .7 + ph3) * amp * .35;
      var f = 1 + .05 * Math.sin(t * sp2 + ph2) + .025 * Math.sin(t * 2.1 * sp2 + ph2 * 2);
      bodyGlow.scale.set(base * f, base * 1.3 * f, base * f);
      coreGlow.scale.setScalar(f);
    };
    return root;
  } });
})();
