(window.JungleProps = window.JungleProps || []).push({ id: 'spore_cloud', cat: 'float', size: 150, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var CX = 0, CY = 78, CZ = 0;               /* centre of the dandelion seed head */
  var woodParts = [], bractParts = [], veinParts = [], strandParts = [], tipParts = [], sporeParts = [], glowParts = [];
  var glowCols = [P.glowTeal, P.glowCyan, P.glowMagenta, P.glowLime];

  /* tether: thin wet stalk hanging from the origin up to the seed head */
  var tether = J.vine([[0, 0, 0], [4, 22, 2], [-3, 48, -1], [CX, CY - 8, CZ]], 1.5, { segs: 10, radial: 5 });
  woodParts.push(K.part(tether.stem, P.barkWet, { jitter: .12 }));

  /* dark seed core with a bright inner glow */
  var core = K.ico(6.5, 1);
  woodParts.push(K.part(core, P.stoneDark, { pos: [CX, CY, CZ], jitter: .1 }));
  glowParts.push(K.part(K.ico(3.2, 0), P.glowCyan, { pos: [CX, CY + 1, CZ] }));

  /* calyx: eight leaves cupping the seed head from below, each with a glowing vein strip */
  for (var k = 0; k < 8; k++) {
    var a = k / 8 * Math.PI * 2 + r() * .3, L = 18 + r() * 8, W = L * (.42 + r() * .18);
    var lf = J.leaf(L, W, { shape: r() < .5 ? 'oval' : 'lance', segs: 6, fold: .3, droop: .4 + r() * .4, curl: .15 });
    var lean = -.7 - r() * .35;
    lf.rotateX(lean); lf.rotateY(a); lf.translate(CX, CY - 8, CZ);
    bractParts.push(K.part(lf, r() < .5 ? P.leaf : P.leafTeal, { jitter: .12 }));
    var vein = J.leaf(L * .85, W * .07, { shape: 'blade', segs: 4, fold: 0, droop: .4 });
    vein.translate(0, 0, .5); vein.rotateX(lean); vein.rotateY(a); vein.translate(CX, CY - 8, CZ);
    veinParts.push(K.part(vein, glowCols[k % 2]));
  }

  /* pappus: radial filaments, each with a tiny glowing spore tip */
  var NS = 16;
  for (var i = 0; i < NS; i++) {
    var ang = i / NS * Math.PI * 2 + r() * .15, tilt = .55 + r() * .45, len = 30 + r() * 14;
    var dx = -Math.sin(tilt) * Math.cos(ang), dy = Math.cos(tilt), dz = Math.sin(tilt) * Math.sin(ang);
    var st = K.cyl(.22, .05, len, 3); st.translate(0, len / 2, 0);
    strandParts.push(K.part(st, P.teal, { pos: [CX, CY, CZ], rot: [0, ang, -tilt], jitter: .05 }));
    var tipCol = glowCols[i % 4];
    glowParts.push(K.part(K.ico(1.1 + r() * .5, 0), tipCol, { pos: [CX + dx * len, CY + dy * len, CZ + dz * len] }));
  }

  /* drifting spores of different sizes around the seed head */
  var NP = 18;
  for (var j = 0; j < NP; j++) {
    var pa = j / NP * Math.PI * 2 + r() * .35, pr = 26 + r() * 34, py = CY + (r() - .5) * 46;
    var big = j % 6 === 0;
    var sz = big ? 6 + r() * 2.5 : 2 + r() * 4;
    var px = CX + Math.cos(pa) * pr, pz = CZ + Math.sin(pa) * pr;
    sporeParts.push(K.part(K.ico(sz, 0), r() < .5 ? P.leafTeal : P.stoneDark, { pos: [px, py, pz], rot: [r() * 3, r() * 3, 0], jitter: .15 }));
    if (j % 3 === 0) {
      glowParts.push(K.part(K.ico(sz * .42, 0), glowCols[(j + 1) % 4], { pos: [px, py, pz] }));
    }
  }

  /* build meshes */
  var coreM = K.mesh(woodParts, r);
  var bractM = J.leafMesh(bractParts, r);
  var veinM = J.leafMesh(veinParts, r, true);
  var strandM = K.mesh(strandParts, r);
  var sporeM = K.mesh(sporeParts, r);
  var glowM = K.mesh(glowParts, r, true);

  g.add(coreM); g.add(bractM); g.add(veinM); g.add(strandM); g.add(sporeM); g.add(glowM);

  /* slow bob of the glow layer and a lazy drift of the filaments; allocation-free */
  g.userData.update = function (t, dt) {
    glowM.position.y = Math.sin(t * .8) * 2.2;
    sporeM.position.y = Math.sin(t * .6 + 1.3) * 1.4;
    strandM.rotation.y = Math.sin(t * .25) * .06;
    veinM.position.y = glowM.position.y;
  };
  coreM.userData.update = g.userData.update;
  return g;
} });
