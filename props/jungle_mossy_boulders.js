(window.JungleProps = window.JungleProps || []).push({ id: 'mossy_boulders', cat: 'ground', size: 90, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var rocks = [], caps = [], fernParts = [], leafParts = [], stemParts = [], veinParts = [], specks = [];
  var leafCols = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal, P.fern];
  function mix(A, B, t) { return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]; }
  /* place a leaf-local geometry (base at origin, +Y blade, +Z face): tilt out, spin to azimuth, move to point */
  function place(geo, x, y, z, az, tilt) { geo.rotateX(-tilt); geo.rotateY(az); geo.translate(x, y, z); return geo; }

  /* boulder pile: 4 rocks, largest at the back, each half-sunk into the floor */
  var spec = [
    { x: 0, z: -4, R: 24, sy: .72 },
    { x: -22, z: 8, R: 17, sy: .66 },
    { x: 18, z: 10, R: 14, sy: .7 },
    { x: 4, z: 22, R: 10, sy: .62 }
  ];
  spec.forEach(function (s, i) {
    var base = mix(P.stoneDark, P.stone, r() * .5);
    rocks.push(K.part(K.rock(s.R, r, .42), base, { pos: [s.x, s.R * .18, s.z], rot: [0, r() * 6.283, 0], scale: [1.15, s.sy, 1 + r() * .2], jitter: .12 }));
    /* moss cap on top of each rock, flattened */
    caps.push(K.part(K.ico(s.R * .62, 0), mix(P.moss, P.fern, r()), { pos: [s.x + (r() - .5) * 4, s.R * .55, s.z + (r() - .5) * 4], rot: [0, r() * 6.283, 0], scale: [1.2, .32, 1.1], jitter: .15 }));
  });

  /* fern fronds sprouting from the cracks at the base of the rocks */
  var cracks = [
    { x: -6, z: 4, az: .4, n: 5 }, { x: 10, z: 2, az: 2.1, n: 5 }, { x: -16, z: 15, az: 3.6, n: 4 }
  ];
  cracks.forEach(function (c) {
    var fr = J.frond(54 + r() * 16, c.n, 20 + r() * 6, { arch: .8 + r() * .3, droop: .8 + r() * .3 });
    fr.rotateY(c.az); fr.translate(c.x, 6, c.z);
    fernParts.push(K.part(fr, mix(P.fern, P.leafLight, r() * .5), { jitter: .1 }));
    /* a thin root stub under the frond */
    stemParts.push(K.part(K.cyl(1.1, 1.8, 14, 4), P.root, { pos: [c.x, 6, c.z], rot: [0, c.az, 0], jitter: .1 }));
  });

  /* small layered leaves poking out of the stone seams */
  var seamLeaves = 14;
  for (var i = 0; i < seamLeaves; i++) {
    var s = spec[i % spec.length], a = r() * 6.283, rad = s.R * (.55 + r() * .4);
    var lx = s.x + Math.cos(a) * rad, lz = s.z + Math.sin(a) * rad, ly = s.R * (.2 + r() * .35);
    var Ll = 22 + r() * 18, lg = J.leaf(Ll, Ll * (.6 + r() * .25), { shape: r() < .5 ? 'oval' : 'lance', segs: 4, fold: .3 + r() * .2, droop: .7 + r() * .6, curl: (r() - .5) * .4 });
    leafParts.push(K.part(place(lg, lx, ly, lz, a + (r() - .5) * .6, .7 + r() * .6), leafCols[Math.floor(r() * leafCols.length)], { jitter: .13 }));
  }

  /* glowing veins on a few leaves (thin strips over the midrib) */
  for (var v = 0; v < 4; v++) {
    var va = v / 4 * 6.283 + .3, vr = 22 + r() * 6;
    /* thin glowing strip on the ground-level leaf midrib */
    var vg = J.leaf(20, 2.2, { shape: 'blade', segs: 3, fold: 0, droop: .8 });
    var vs = spec[v % spec.length];
    veinParts.push(K.part(place(vg, vs.x + Math.cos(va) * vr, 6 + r() * 6, vs.z + Math.sin(va) * vr, va, .9), r() < .5 ? P.glowTeal : P.glowCyan, {}));
  }

  /* lichen speckles: tiny glowing octahedra on the rock faces */
  for (var k = 0; k < 12; k++) {
    var sp = spec[k % spec.length], sa = r() * 6.283, sy = sp.R * (.25 + r() * .4), sr = 1 + r() * .7;
    specks.push(K.part(K.octa(sr), r() < .6 ? P.glowLime : P.glowMagenta, { pos: [sp.x + Math.cos(sa) * sp.R * .9, sy, sp.z + Math.sin(sa) * sp.R * .9] }));
  }

  g.add(K.mesh(rocks, r));
  g.add(K.mesh(caps, r));
  g.add(K.mesh(stemParts, r));
  g.add(J.leafMesh(fernParts.concat(leafParts), r));
  g.add(J.leafMesh(veinParts, r, true));
  g.add(K.mesh(specks, r, true));
  return g;
} });
