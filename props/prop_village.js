(function(){ var K=SkyPropKit, P=K.PAL;
  SkyProps.push({ id:'village', cat:'island', size:600, build:function(T, r){
    var parts=[], glow=[];
    var R = 230 + r()*30, depth = 170 + r()*40, h = R*0.12;
    var topY = depth + h; /* grassy top surface of the island */
    /* island: grassy top cap + tapering rocky underside, bottom tip at y=0 */
    parts.push(K.part(K.cyl(R, R*0.94, h, 14), P.grass, {pos:[0, depth + h/2, 0], jitter:.08}));
    parts.push(K.part(K.cone(R*0.94, depth, 10), P.stone, {pos:[0, depth/2, 0], rot:[Math.PI,0,0], jitter:.12}));

    /* central plaza + well */
    var wy = topY + 6;
    parts.push(K.part(K.cyl(74, 78, 6, 16), P.cream, {pos:[0, topY + 3, 0], jitter:.04}));
    parts.push(K.part(K.cyl(22, 24, 18, 10), P.stone, {pos:[0, wy + 9, 0], jitter:.06}));
    glow.push(K.part(K.cyl(16, 16, 2, 10), P.teal.map(function(c){ return c*1.3; }), {pos:[0, wy + 18.5, 0]}));
    [-18, 18].forEach(function(sx){ parts.push(K.part(K.box(4, 40, 4), P.dark, {pos:[sx, wy + 38, 0]})); });
    parts.push(K.part(K.cone(26, 16, 4), P.violet, {pos:[0, wy + 66, 0], rot:[0, Math.PI/4, 0], jitter:.04}));

    /* village huts on a ring around the plaza, all facing the centre */
    var n = 4 + Math.floor(r()*3), roofCols = [P.rose, P.violet];
    var hx = 0, hz = 0, hr = 0, hc = 1, hs = 0; /* current hut anchor, yaw, cos/sin */
    function W(lx, ly, lz){ return [hx + lx*hc + lz*hs, topY + ly, hz - lx*hs + lz*hc]; }
    for (var i = 0; i < n; i++) {
      var a = (i/n)*Math.PI*2 + (r()-.5)*0.5 + 0.3, d = 120 + r()*25;
      hx = Math.cos(a)*d; hz = Math.sin(a)*d;
      hr = Math.atan2(-hx, -hz); hc = Math.cos(hr); hs = Math.sin(hr);
      var w = 50 + r()*10, hh = 40 + r()*10, dd = 46;
      var rot = [0, hr, 0];
      parts.push(K.part(K.box(w, hh, dd), P.cream, {pos:W(0, hh/2, 0), rot:rot, jitter:.03}));
      parts.push(K.part(K.cone(w*.78, 34, 4), roofCols[i % 2], {pos:W(0, hh + 17, 0), rot:[0, hr + Math.PI/4, 0], jitter:.04}));
      parts.push(K.part(K.box(12, 20, 2), P.deepViolet, {pos:W(0, 10, dd/2 + 1), rot:rot}));
      [-1, 1].forEach(function(sg){
        glow.push(K.part(K.box(10, 12, 1.5), [1.6, 1.3, .78], {pos:W(sg*w*.26, hh*.6, dd/2 + .8), rot:rot}));
      });
    }

    /* bunting strung between two poles across the village */
    var py = topY + 44, pz = -40, sag = 9, N = 7;
    [-66, 66].forEach(function(px){
      parts.push(K.part(K.box(3, 44, 3), P.dark, {pos:[px, topY + 22, pz]}));
      glow.push(K.part(K.sphere(4, 6, 4), [1.5, 1.23, .72], {pos:[px, py + 2, pz]}));
    });
    var pts = [];
    for (var s = 0; s <= 8; s++) { var t = s/8; pts.push([-66 + 132*t, py - sag*4*t*(1 - t), pz]); }
    for (var q = 0; q < 8; q++) {
      var A = pts[q], B = pts[q+1], dx = B[0]-A[0], dy = B[1]-A[1];
      parts.push(K.part(K.box(Math.sqrt(dx*dx + dy*dy), .9, .9), P.dark, {
        pos:[(A[0]+B[0])/2, (A[1]+B[1])/2, pz], rot:[0, 0, Math.atan2(dy, dx)] }));
    }
    /* pennant geometry: a double-sided triangle hanging from its top edge */
    var pg = new T.BufferGeometry();
    pg.setAttribute('position', new T.Float32BufferAttribute([
      -6.5,0,0,  0,-13,0,  6.5,0,0,   /* front face (+Z) */
      -6.5,0,0,  6.5,0,0,  0,-13,0    /* back face  (-Z) */
    ], 3));
    var cols = [P.rose, P.gold, P.teal, P.violet, P.peach, P.cream, P.rose];
    for (var k = 0; k < N; k++) {
      var tt = (k + .5)/N;
      parts.push(K.part(pg, cols[k], {pos:[-66 + 132*tt, py - sag*4*tt*(1 - tt), pz], jitter:.05}));
    }

    var g = new T.Group();
    g.add(K.mesh(parts, r));
    g.add(K.mesh(glow, r, true));
    g.scale.setScalar(1.8); /* brings the nominal height to ~600 */
    return g;
  }});
})();
