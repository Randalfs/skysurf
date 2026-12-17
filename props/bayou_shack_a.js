(function(){ var K=SkyPropKit, P=K.PAL;
  var DARK=[.2,.13,.09], WOOD=[.28,.18,.11], MOSS=[.32,.42,.28], ROPE=[.55,.42,.25];
  var AMBER=[1.8,1.0,.35], AMBER2=[1.1,.6,.22];
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_shack_a', cat:'island', size:360, build:function(T, r){
    var parts=[], glow=[];
    var W = 26 + r()*4, D = 22 + r()*3, H = 18 + r()*3, LEG = 14;
    var deckY = LEG, deckTop = deckY + 2, bodyY = deckTop + H/2;

    /* stilts: four corners plus one mid-front, slightly splayed */
    var sx = W/2 - 2, sz = D/2 - 2;
    [[-sx,-sz],[sx,-sz],[-sx,sz],[sx,sz],[0,sz]].forEach(function(p){
      parts.push(K.part(K.box(1.8, LEG + 2, 1.8), DARK, {pos:[p[0], LEG/2, p[1]], rot:[(r()-.5)*.08, 0, (r()-.5)*.08], jitter:.1}));
    });
    /* wooden deck, slightly uneven */
    parts.push(K.part(K.box(W + 4, 2, D + 4), WOOD, {pos:[0, deckY + 1, 0], rot:[0, 0, (r()-.5)*.02], jitter:.05}));
    /* hut body */
    parts.push(K.part(K.box(W, H, D), WOOD, {pos:[0, bodyY, 0], jitter:.08}));
    /* sagging pyramid roof, slightly askew */
    parts.push(K.part(K.cone(W*.72, 12, 4), MOSS, {pos:[0, deckTop + H + 6, 0], rot:[0, Math.PI/4, .06], jitter:.1}));
    /* plank door on the front */
    parts.push(K.part(K.box(5, 10, .6), DARK, {pos:[-W*.2, deckTop + 5, D/2 + .3]}));
    /* rope bundle hanging off the side */
    parts.push(K.part(K.box(.6, 6, .6), ROPE, {pos:[W/2 + 1, deckTop + 3, D/2 - 2], jitter:.05}));

    /* glowing windows: two front, one side */
    [-1, 1].forEach(function(s){
      glow.push(K.part(K.box(4, 4, .6), AMBER, {pos:[s*W*.25 + (s > 0 ? 1 : 0), bodyY + 2, D/2 + .35]}));
    });
    glow.push(K.part(K.box(.6, 4, 4), AMBER2, {pos:[W/2 + .35, bodyY + 1, -2]}));

    /* porch lantern on a hooked pole at the front-left corner */
    var px = -W/2 - 2, pz = D/2 + 2, poleH = 12;
    parts.push(K.part(K.box(1, poleH, 1), DARK, {pos:[px, deckTop + poleH/2, pz]}));
    parts.push(K.part(K.box(6, 1, 1), DARK, {pos:[px + 3, deckTop + poleH - 1, pz]}));
    glow.push(K.part(K.sphere(2.2, 6, 4), AMBER, {pos:[px + 6, deckTop + poleH - 3.5, pz]}));

    var g = new T.Group();
    g.add(K.mesh(parts, r));
    g.add(K.mesh(glow, r, true));
    g.scale.setScalar(7.5); /* brings the nominal height to ~360 */
    return g;
  }});
})();
