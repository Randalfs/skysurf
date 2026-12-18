(window.JungleProps = window.JungleProps || []).push({ id: 'bromeliad_rosettes', cat: 'ground', size: 120, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var leafParts = [], veinParts = [], cupParts = [], poolParts = [], bractParts = [], tipParts = [], mossParts = [];
  var RED = [.72, .07, .12], RED2 = [.95, .2, .28], CUP = [.1, .07, .05];
  var centers = [[0, 0, 1.0], [135, 35, .78], [-120, 60, .7], [50, -125, .9], [-95, -105, .74]];

  /* place a rosette-local geometry: tilt the blade out/up, spin to azimuth, move to rosette centre */
  function place(geo, cx, cy, cz, az, tilt) { geo.rotateX(-tilt); geo.rotateY(az); geo.translate(cx, cy, cz); return geo; }

  centers.forEach(function (c, ci) {
    var cx = c[0], cz = c[1], s = c[2], a0 = r() * 6.283, base = 8 * s;

    /* tank cup: short tapered cylinder, dark bark/leaf base (24 tris) */
    cupParts.push(K.part(K.cyl(7 * s, 9 * s, 10 * s, 6), P.leafDeep, { pos: [cx, 5 * s, cz], jitter: .1 }));

    /* glowing water pool sitting in the cup (24 tris) */
    poolParts.push(K.part(K.cyl(5.5 * s, 5.5 * s, .6 * s, 6), r() < .5 ? P.glowCyan : P.glowTeal, { pos: [cx, 10.3 * s, cz] }));

    /* outer spiky leaves: stiff, reclined outward, V-folded (24 tris each) */
    for (var i = 0; i < 6; i++) {
      var az = a0 + i / 6 * 6.283 + (r() - .5) * .35, L = (80 + r() * 25) * s, W = L * (.12 + r() * .05);
      var tilt = .75 + r() * .35, droop = .25 + r() * .25;
      var lg = J.leaf(L, W, { shape: 'lance', segs: 3, fold: .35 + r() * .15, droop: droop, curl: (r() - .5) * .3 });
      leafParts.push(K.part(place(lg, cx, base, cz, az, tilt), r() < .6 ? P.leaf : P.leafTeal, { jitter: .12 }));
      /* glowing midrib vein on the first outer leaf of each rosette (24 tris) */
      if (i === 0) {
        var vg = J.leaf(L * .92, W * .12, { shape: 'blade', segs: 3, fold: .05, droop: droop, curl: 0 });
        vg.translate(0, 0, W * .05);
        veinParts.push(K.part(place(vg, cx, base, cz, az, tilt), r() < .5 ? P.glowTeal : P.glowLime, {}));
      }
    }

    /* inner upright leaves forming the cup, lighter green (24 tris each) */
    for (var j = 0; j < 4; j++) {
      var ia = a0 + j / 4 * 6.283 + .6, IL = (50 + r() * 12) * s, IW = IL * .13;
      var ilg = J.leaf(IL, IW, { shape: 'lance', segs: 3, fold: .4, droop: .15 + r() * .2, curl: (r() - .5) * .25 });
      leafParts.push(K.part(place(ilg, cx, base, cz, ia, .3 + r() * .15), P.leafLight, { jitter: .1 }));
    }

    /* red bracts in the centre, small and stiff (16 tris each) */
    for (var b = 0; b < 3; b++) {
      var ba = a0 + b / 3 * 6.283 + .2, BL = 22 * s, BW = BL * .45;
      var blg = J.leaf(BL, BW, { shape: 'lance', segs: 2, fold: .3, droop: .1, curl: 0 });
      bractParts.push(K.part(place(blg, cx, base + 2 * s, cz, ba, .2 + b * .08), b === 1 ? RED2 : RED, { jitter: .1 }));
    }

    /* glowing spore tip above the pool (8 tris) */
    tipParts.push(K.part(K.octa(1.6 * s), P.glowMagenta, { pos: [cx, 14 * s, cz] }));

    /* moss mound at the base, half-buried (20 tris) */
    mossParts.push(K.part(K.ico(10 * s, 0), P.moss, { pos: [cx + 12 * s * (r() - .5), 0, cz + 12 * s * (r() - .5)], scale: [1.3, .45, 1.1], jitter: .15 }));
  });

  g.add(J.leafMesh(leafParts, r));
  g.add(J.leafMesh(veinParts, r, true));
  g.add(K.mesh(cupParts, r));
  g.add(K.mesh(bractParts, r));
  g.add(K.mesh(mossParts, r));
  g.add(K.mesh(poolParts, r, true));
  g.add(K.mesh(tipParts, r, true));
  return g;
} });
