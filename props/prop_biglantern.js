(function(){ var K=SkyPropKit;
SkyProps.push({ id:'biglantern', cat:'hero', size:2000, build:function(T, r){
  var H = 2000*(0.92+0.16*r());          /* overall height incl. spire */
  var W = 0.2*H;                         /* tier half-width */
  var P = K.PAL;
  var GOLD = P.gold, GOLD2 = [.95,.7,.36];
  var litParts=[], pedParts=[], glowParts=[], orbParts=[];

  /* stone plinth (static, stays on the ground) */
  var pedH = 0.12*H;
  pedParts.push(K.part(K.cyl(W*.62, W*.78, pedH, 8), P.stone, {pos:[0,pedH/2,0], jitter:.06}));
  pedParts.push(K.part(K.cyl(W*.84, W*.84, .02*H, 8), GOLD, {pos:[0,pedH+.01*H,0]}));
  var pedMesh = K.mesh(pedParts, r);

  /* three open pagoda tiers: gold pillars, top rails, tiered roofs with upturned corners */
  var bodyH = .12*H, roofH = .08*H, tiers = [1, .78, .56];
  var tierRoofY = [], y = pedH + .02*H, sx, sz, i;
  for (i = 0; i < 3; i++) {
    var R = W*tiers[i], a = R*.72, roofY = y + bodyH;
    tierRoofY.push(roofY);
    for (sx = -1; sx <= 1; sx += 2) for (sz = -1; sz <= 1; sz += 2)
      litParts.push(K.part(K.box(.035*H, bodyH, .035*H), GOLD2, {pos:[sx*a, y+bodyH/2, sz*a], jitter:.04}));
    /* top rails, front/back and sides */
    litParts.push(K.part(K.box(2*a+.05*H, .03*H, .03*H), GOLD, {pos:[0, y+bodyH-.015*H, a]}));
    litParts.push(K.part(K.box(2*a+.05*H, .03*H, .03*H), GOLD, {pos:[0, y+bodyH-.015*H, -a]}));
    litParts.push(K.part(K.box(.03*H, .03*H, 2*a+.05*H), GOLD, {pos:[a, y+bodyH-.015*H, 0]}));
    litParts.push(K.part(K.box(.03*H, .03*H, 2*a+.05*H), GOLD, {pos:[-a, y+bodyH-.015*H, 0]}));
    /* pyramid roof, rotated so its corners sit on the diagonals */
    litParts.push(K.part(K.cone(R*1.42, roofH, 4), i==2 ? P.deepViolet : P.violet, {pos:[0, roofY+roofH/2, 0], rot:[0, Math.PI/4, 0], jitter:.05}));
    /* upturned gold eave tips */
    for (sx = -1; sx <= 1; sx += 2) for (sz = -1; sz <= 1; sz += 2)
      litParts.push(K.part(K.cone(.022*H, .08*H, 3), GOLD2, {pos:[sx*R*1.0, roofY+.03*H, sz*R*1.0], rot:[sz*.45, 0, -sx*.45]}));
    y = roofY + roofH*.92 + .01*H;
  }
  var topY = tierRoofY[2] + roofH;

  /* hanging tassels from the bottom roof's corners */
  for (sx = -1; sx <= 1; sx += 2) for (sz = -1; sz <= 1; sz += 2)
    litParts.push(K.part(K.cone(.018*H, .1*H, 4), (sx+sz > 0) ? P.rose : P.violet, {pos:[sx*W, tierRoofY[0]-.05*H, sz*W], rot:[Math.PI, 0, 0], jitter:.05}));

  /* ornate gold spire, finial and hanging chain */
  litParts.push(K.part(K.cone(.07*H, .28*H, 6), GOLD2, {pos:[0, topY+.14*H, 0]}));
  litParts.push(K.part(K.octa(.03*H), GOLD, {pos:[0, topY+.30*H, 0]}));
  for (i = 0; i < 3; i++)
    litParts.push(K.part(K.cyl(.008*H, .008*H, .07*H, 5), GOLD, {pos:[0, topY+.36*H+i*.08*H, 0], rot:[0, 0, i%2 ? Math.PI/2 : 0]}));

  /* gold rings around the core */
  var coreY = (tierRoofY[0] + tierRoofY[1]) / 2;
  var rings = [];
  rings.push(K.part(K.torus(W*.38, .012*H, 5, 10), GOLD, {pos:[0, coreY, 0], rot:[Math.PI/2, 0, 0]}));
  rings.push(K.part(K.torus(W*.38, .012*H, 5, 10), GOLD, {pos:[0, coreY, 0], rot:[0, 0, 0]}));
  litParts = litParts.concat(rings);

  /* glowing warm core */
  glowParts.push(K.part(K.sphere(W*.3, 10, 8), [1.9, 1.35, .7], {pos:[0, coreY, 0]}));

  /* four small orbiting lanterns */
  for (i = 0; i < 4; i++) {
    var ang = i*Math.PI/2 + r()*.3, rad = W*1.9;
    orbParts.push(K.part(K.octa(.035*H), [1.6, 1.05, .55], {pos:[Math.cos(ang)*rad, coreY + (i%2 ? .07*H : -.05*H), Math.sin(ang)*rad]}));
  }

  /* soft sparkle cloud around the lantern */
  var sp = [], spc = [], q;
  for (q = 0; q < 120; q++) {
    var th = r()*Math.PI*2, ph = Math.acos(2*r()-1), rr = W*(1.1 + 1.1*r());
    sp.push(Math.sin(ph)*Math.cos(th)*rr, coreY + Math.cos(ph)*rr*.8, Math.sin(ph)*Math.sin(th)*rr);
    spc.push(1, .85 + .15*r(), .55 + .3*r());
  }
  var spG = new T.BufferGeometry();
  spG.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
  spG.setAttribute('color', new T.Float32BufferAttribute(spc, 3));
  var spM = new T.PointsMaterial({ size: .012*H, vertexColors: true, transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
  var pts = new T.Points(spG, spM);

  /* assemble: plinth static at root, everything else in a bobbing body group */
  var body = new T.Group();
  body.add(K.mesh(litParts, r));
  body.add(K.mesh(glowParts, r, true));
  var orbit = new T.Group();
  orbit.add(K.mesh(orbParts, r, true));
  body.add(orbit);
  body.add(pts);

  var root = new T.Group();
  root.add(pedMesh);
  root.add(body);
  root.userData.update = function (t) {
    body.position.y = Math.sin(t*.9) * .008*H;
    body.rotation.y = t*.12;
    body.rotation.z = Math.sin(t*.5) * .02;
    orbit.rotation.y = -t*.5;
    pts.rotation.y = t*.04;
  };
  return root;
} });
})();
