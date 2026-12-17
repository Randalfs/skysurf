(function(){ var K=SkyPropKit, P=K.PAL;
  var DARK=[.2,.13,.09], WOOD=[.28,.18,.11], DWOOD=[.2,.13,.09], MOSS=[.32,.42,.28], ROPE=[.55,.42,.25];
  var AMBER=[1.8,1.0,.35], AMBER2=[1.1,.6,.22];
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_shack_big', cat:'hero', size:1000, build:function(T, r){
    var parts=[], glow=[];
    var W = 40 + r()*2, D = 28 + r()*2;
    var deckY = 20; /* top of the stilt deck */
    var bodyTop1 = 34, bodyTop2 = 46;

    /* eight stilts in two rows under the deck */
    [-1, 1].forEach(function(sx){
      [-1, 0, 1, 2].forEach(function(i){
        parts.push(K.part(K.box(2, deckY + 2, 2), DARK, {pos:[sx*(W/2 - 3), deckY/2, -D/2 + 4 + i*(D - 8)/3], rot:[(r()-.5)*.05, 0, (r()-.5)*.05], jitter:.1}));
      });
    });
    /* ground-floor deck */
    parts.push(K.part(K.box(W + 2, 2, D + 2), WOOD, {pos:[0, deckY + 1, 0], jitter:.05}));
    /* two storeys of walls */
    parts.push(K.part(K.box(36, bodyTop1 - deckY - 2, 24), WOOD, {pos:[0, (deckY + 2 + bodyTop1)/2, 0], jitter:.08}));
    parts.push(K.part(K.box(32, bodyTop2 - bodyTop1, 20), WOOD, {pos:[0, (bodyTop1 + bodyTop2)/2, 0], jitter:.08}));
    /* second-floor balcony along the front, with posts and a top rail */
    var balZ = 10 + 3;
    parts.push(K.part(K.box(34, 1.2, 6), DWOOD, {pos:[0, bodyTop1 + 1, balZ], jitter:.05}));
    for (var i = 0; i < 9; i++) {
      parts.push(K.part(K.box(.5, 4, .5), DARK, {pos:[-16 + i*4, bodyTop1 + 3, balZ + 2.5]}));
    }
    parts.push(K.part(K.box(34, .5, .5), DARK, {pos:[0, bodyTop1 + 5, balZ + 2.5]}));
    /* hipped moss roof */
    parts.push(K.part(K.cone(W*.7, 14, 4), MOSS, {pos:[0, bodyTop2 + 7, 0], rot:[0, Math.PI/4, 0], jitter:.1}));
    /* front door */
    parts.push(K.part(K.box(5, 12, .6), DARK, {pos:[-4, deckY + 2 + 6, D/2 + 1 + .3]}));
    /* rope bridge stub off the right side */
    for (var p = 0; p < 4; p++) {
      parts.push(K.part(K.box(3, .6, 4), DWOOD, {pos:[W/2 + 3 + p*3.2, deckY + 2, 0], jitter:.05}));
    }
    [-1.6, 1.6].forEach(function(z){
      parts.push(K.part(K.box(14, .3, .3), ROPE, {pos:[W/2 + 9, deckY + 5, z]}));
    });
    parts.push(K.part(K.box(1, 8, 1), DARK, {pos:[W/2 + 16, deckY - 2, 0]}));

    /* warm windows, front and sides, both storeys */
    [-12, -4, 4, 12].forEach(function(x){ glow.push(K.part(K.box(3, 4, .6), AMBER, {pos:[x, bodyTop1 - 6, 12.3]})); });
    [-10, -2, 6, 13].forEach(function(x){ glow.push(K.part(K.box(3, 4, .6), AMBER, {pos:[x, bodyTop2 - 5, 10.3]})); });
    [-8, 8].forEach(function(z){ glow.push(K.part(K.box(.6, 4, 3), AMBER2, {pos:[W/2 + .3, bodyTop1 - 6, z]})); });
    [-6, 6].forEach(function(z){ glow.push(K.part(K.box(.6, 4, 3), AMBER2, {pos:[18.3, bodyTop2 - 5, z]})); });

    /* lanterns hanging from the balcony rail and the bridge post */
    [-15, 15].forEach(function(x){
      glow.push(K.part(K.sphere(1.8, 6, 4), AMBER, {pos:[x, bodyTop1 - 1.5, balZ + 3.5]}));
    });
    glow.push(K.part(K.sphere(1.8, 6, 4), AMBER, {pos:[W/2 + 16, deckY + 7, 0]}));
    glow.push(K.part(K.sphere(1.6, 6, 4), AMBER, {pos:[0, bodyTop2 + 1, D/2 + 1.5]}));

    var g = new T.Group();
    g.add(K.mesh(parts, r));
    g.add(K.mesh(glow, r, true));
    g.scale.setScalar(16); /* brings the nominal height to ~1000 */
    return g;
  }});
})();
