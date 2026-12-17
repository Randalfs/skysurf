/* Prop: floating stone platform with three tall poles flying swallowtail banners,
   gold finials, and a small stone brazier with a glowing flame. */
(function(){ var K=SkyPropKit;
SkyProps.push({ id:'banners', cat:'island', size:900, build:function(T, r){
  var sc = .9 + r()*.2;
  var R = (100 + r()*20), depth = 150 + r()*40, Y0 = depth + R*.12;
  var H = 680 + r()*40;
  var root = new T.Group();

  /* glow / double-sided helpers (flags must be visible from both faces) */
  function litMat(){ return new T.MeshStandardMaterial({ vertexColors:true, roughness:.8, metalness:.05, flatShading:true, side:T.DoubleSide }); }
  function glowMat(){ return new T.MeshBasicMaterial({ vertexColors:true, fog:true, side:T.DoubleSide }); }

  /* ---- floating platform ---- */
  var pl = [];
  pl.push(K.part(K.cyl(R, R*.94, R*.12, 12), [.96,.88,.84], { pos:[0, depth + R*.06, 0], jitter:.06 }));
  pl.push(K.part(K.cone(R*.94, depth, 10), K.PAL.stone, { pos:[0, depth/2, 0], rot:[Math.PI,0,0], jitter:.12 }));
  pl.push(K.part(K.rock(R*.22, r, .4), K.PAL.stone, { pos:[R*.35, depth*.35, -R*.25], jitter:.1 }));
  root.add(K.mesh(pl, r));

  /* ---- poles, finials, banners ---- */
  var spots = [[-R*.42, R*.12], [0, -R*.36], [R*.42, R*.12]];
  var fly   = [Math.PI, 0, 0];             /* flag direction per pole: left flies -x, others +x */
  var attach= [.9, .82, .9];               /* flag top attach height (fraction of pole) */
  var bcol  = [K.PAL.rose, K.PAL.gold, K.PAL.violet];
  var ecol  = [[1.7,1.25,.55], [.85,.65,1.75], [1.8,1.45,.7]];
  var emb   = ['sun', 'star', 'sun'];
  var poleParts = [], pivots = [], base = [], ph = [];

  for (var i = 0; i < 3; i++) {
    var px = spots[i][0], pz = spots[i][1], h = H * (.97 + r()*.06);
    poleParts.push(K.part(K.cyl(3.5, 4.5, h, 6), K.PAL.deepViolet, { pos:[px, Y0 + h/2, pz], jitter:.05 }));
    poleParts.push(K.part(K.octa(10), K.PAL.gold, { pos:[px, Y0 + h + 14, pz], scale:[1, 1.6, 1] }));

    /* banner: pivot at the pole, flag hangs with its top edge at the pivot */
    var W = 120*sc, Hb = 150*sc;
    var shape = new T.Shape();
    shape.moveTo(0, 0); shape.lineTo(W, 0); shape.lineTo(W*.74, -Hb*.5); shape.lineTo(W, -Hb); shape.lineTo(0, -Hb); shape.lineTo(0, 0);
    var cloth = [K.part(new T.ShapeGeometry(shape, 1), bcol[i], { jitter:.05 })];
    var ex = W*.42, ey = -Hb*.42, ez = 1.2;
    var glowParts = [];
    if (emb[i] === 'sun') {
      glowParts.push(K.part(K.cyl(18, 18, 1.2, 8), ecol[i], { pos:[ex, ey, ez], rot:[Math.PI/2, 0, 0] }));
      for (var k = 0; k < 6; k++) {
        var a = k*Math.PI/3;
        glowParts.push(K.part(K.box(3, 10, 1), ecol[i], { pos:[ex + Math.cos(a)*27, ey + Math.sin(a)*27, ez], rot:[0, 0, a - Math.PI/2] }));
      }
    } else {
      glowParts.push(K.part(K.octa(18), ecol[i], { pos:[ex, ey, ez], scale:[.35, 1, .22] }));
      glowParts.push(K.part(K.octa(18), ecol[i], { pos:[ex, ey, ez], scale:[1, .35, .22] }));
    }

    var pivot = new T.Group();
    pivot.position.set(px, Y0 + h*attach[i], pz);
    base[i] = fly[i];
    ph[i] = i * 2.1 + r()*1.5;
    pivot.rotation.y = base[i];
    pivot.add(new T.Mesh(K.merge(cloth, r), litMat()));
    pivot.add(new T.Mesh(K.merge(glowParts, r), glowMat()));
    root.add(pivot);
    pivots.push(pivot);
  }
  root.add(K.mesh(poleParts, r));

  /* ---- stone brazier with glowing flame ---- */
  var bx = 0, bz = R*.4, bp = [];
  bp.push(K.part(K.cyl(12, 16, 22, 8), K.PAL.stone, { pos:[bx, Y0 + 11, bz], jitter:.08 }));
  bp.push(K.part(K.cyl(22, 14, 12, 8), [.9, .8, .78], { pos:[bx, Y0 + 28, bz], jitter:.06 }));
  root.add(K.mesh(bp, r));

  var flame = new T.Mesh(K.merge([K.part(K.cone(9, 26, 6), [2, 1.1, .4], { pos:[0, 13, 0] }),
                                  K.part(K.cone(5, 14, 6), [2, 1.8, .8], { pos:[0, 9, 0] })], r), glowMat());
  flame.position.set(bx, Y0 + 36, bz);
  root.add(flame);

  /* ---- animation: flags flutter about their poles, flame flickers ---- */
  root.userData.update = function(t){
    for (var j = 0; j < pivots.length; j++) {
      pivots[j].rotation.y = base[j] + Math.sin(t*2.1 + ph[j])*.22 + Math.sin(t*5.3 + ph[j]*2)*.05;
    }
    var f = Math.sin(t*9.0) * .5 + Math.sin(t*13.7 + 1.3) * .5;
    flame.scale.set(1 + f*.07, 1 + f*.12, 1 + f*.07);
  };

  return root;
} });
})();
