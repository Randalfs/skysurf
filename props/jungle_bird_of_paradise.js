/* Heliconia / bird-of-paradise clump: long lance-shaped blades on pale petioles, several boat-shaped orange-magenta
   beak flowers on tall stalks with glowing tips, bioluminescent veins on some blades, buttress roots and a mossy stone. */
(window.JungleProps = window.JungleProps || []).push({ id: 'bird_of_paradise', cat: 'ground', size: 220, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var leafParts = [], flowerParts = [], woodParts = [], glowParts = [], rootParts = [];
  var leafPick = [P.leaf, P.leafTeal, P.leafLight, P.fern, P.leafDeep];

  /* bake a local-frame geometry: tilt (lean) towards +Z, turn to azimuth az, then move to base (bx,by,bz) */
  function place(geo, lean, az, bx, by, bz) { geo.rotateX(lean); geo.rotateY(az); geo.translate(bx, by, bz); return geo; }
  /* unit direction of a tilted/turned local +Y axis */
  function dirOf(lean, az) { return [Math.sin(lean) * Math.sin(az), Math.cos(lean), Math.sin(lean) * Math.cos(az)]; }

  /* 1. buttress roots flaring out of the base */
  for (var k = 0; k < 4; k++) {
    var ka = k / 4 * 6.283 + (r() - .5) * .5, rc = K.cone(2.8 + r() * 1.2, 10 + r() * 4, 5);
    rc.translate(0, rc.parameters.height / 2, 0);
    rootParts.push(K.part(place(rc, .55 + r() * .25, ka, 0, 0, 0), P.root, { jitter: .1 }));
  }
  /* mossy stone at the foot of the clump */
  rootParts.push(K.part(K.rock(5, r, .3), P.stone, { pos: [2, 0, -3], scale: [1.3, .6, 1.1], jitter: .12 }));

  /* 2. long paddle-like blades, each on a pale petiole, arranged in a loose fan */
  var NL = 11;
  for (var i = 0; i < NL; i++) {
    var az = i / NL * 6.283 + (r() - .5) * .5, lean = .42 + r() * .45;
    var len = 118 + r() * 62, wid = len * (.2 + r() * .05), droop = .3 + r() * .45;
    var bx = (r() - .5) * 5, bz = (r() - .5) * 5, pl = len * .28;

    var pe = K.cyl(1.5, 2.4, pl, 5); pe.translate(0, pl / 2, 0);
    woodParts.push(K.part(place(pe, lean, az, bx, 0, bz), P.fern, { jitter: .1 }));

    var d = dirOf(lean, az), px = bx + d[0] * pl, py = d[1] * pl, pz = bz + d[2] * pl;
    var lg = J.leaf(len, wid, { shape: 'lance', segs: 8, fold: .3 + r() * .2, droop: droop, curl: r() * .25 });
    leafParts.push(K.part(place(lg, lean, az, px, py, pz), leafPick[Math.floor(r() * leafPick.length)], { jitter: .13 }));

    /* glowing vein laid on the midrib of every third blade (lifted slightly off the surface) */
    if (i % 3 === 0) {
      var vn = J.leaf(len, wid * .07, { shape: 'blade', segs: 4, fold: 0, droop: droop });
      vn.translate(0, 0, 1.5);
      glowParts.push(K.part(place(vn, lean, az, px, py, pz), P.glowCyan));
    }
  }

  /* 3. flower stalks with two boat-shaped beak bracts, glowing tip on each */
  var NF = 5;
  for (var f = 0; f < NF; f++) {
    var fa = f / NF * 6.283 + r() * .6, flean = .12 + r() * .22, h = 150 + r() * 50;
    var fbx = (r() - .5) * 4, fbz = (r() - .5) * 4;
    var sk = K.cyl(.9, 1.5, h, 5); sk.translate(0, h / 2, 0);
    woodParts.push(K.part(place(sk, flean, fa, fbx, 0, fbz), P.fern, { jitter: .08 }));

    var sd = dirOf(flean, fa), tx = fbx + sd[0] * h, ty = sd[1] * h, tz = fbz + sd[2] * h;
    var bA = J.leaf(40, 20, { shape: 'oval', segs: 4, fold: .75, droop: .25 });
    var bB = J.leaf(36, 18, { shape: 'oval', segs: 4, fold: .7, droop: .3 });
    var colA = P.flowerOrange, colB = [(P.flowerOrange[0] + P.flowerPink[0]) / 2, (P.flowerOrange[1] + P.flowerPink[1]) / 2, (P.flowerOrange[2] + P.flowerPink[2]) / 2];
    flowerParts.push(K.part(place(bA, flean + .15, fa, tx, ty, tz), colA, { jitter: .08 }));
    flowerParts.push(K.part(place(bB, flean + .05, fa + .9, tx, ty, tz), colB, { jitter: .08 }));

    /* glowing tips at the end of each bract, plus a spore glow at the stalk top */
    var dA = dirOf(flean + .15, fa), dB = dirOf(flean + .05, fa + .9);
    glowParts.push(K.part(K.ico(3.2, 0).translate(tx + dA[0] * 36, ty + dA[1] * 36, tz + dA[2] * 36), P.glowMagenta));
    glowParts.push(K.part(K.ico(2.6, 0).translate(tx + dB[0] * 32, ty + dB[1] * 32, tz + dB[2] * 32), P.glowLime));
    glowParts.push(K.part(K.ico(1.8, 0).translate(tx, ty, tz), P.glowGold));
  }

  g.add(J.leafMesh(leafParts, r));
  g.add(J.leafMesh(flowerParts, r));
  g.add(K.mesh(woodParts, r));
  g.add(K.mesh(rootParts, r));
  g.add(J.leafMesh(glowParts, r, true));
  return g;
} });
