(function(){ var K=SkyPropKit, P=K.PAL;
  var DARK=[.2,.13,.09], WOOD=[.24,.16,.1], TIN=[.36,.42,.4], ROPE=[.55,.42,.25];
  var AMBER=[1.8,1.0,.35], AMBER2=[1.1,.6,.22];
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_shack_b', cat:'island', size:300, build:function(T, r){
    var outer = new T.Group(), parts=[], glow=[], legs=[], ladder=[];
    var W = 15 + r()*2, D = 13 + r()*2, H = 15 + r()*2, LEG = 12;
    var lean = -(0.08 + r()*0.05); /* the body leans, the stilts stay upright */

    /* three uneven stilts */
    [[-5,-4],[5,-4],[0,5]].forEach(function(p){
      legs.push(K.part(K.box(1.4, LEG, 1.4), DARK, {pos:[p[0], LEG/2, p[1]], rot:[(r()-.5)*.06, 0, (r()-.5)*.06], jitter:.1}));
    });
    outer.add(K.mesh(legs, r));

    /* leaning body group, pivot at the deck */
    var body = new T.Group();
    body.position.set(0, LEG, 0);
    body.rotation.z = lean;
    /* floor deck */
    parts.push(K.part(K.box(W + 2, 1.5, D + 2), WOOD, {pos:[0, .75, 0], jitter:.05}));
    /* walls */
    parts.push(K.part(K.box(W, H, D), WOOD, {pos:[0, H/2 + 1.5, 0], jitter:.08}));
    /* tin shed roof, sloping down toward the front-right */
    parts.push(K.part(K.box(W + 3, .8, D + 3), TIN, {pos:[0, H + 1.5 + .4, 0], rot:[0, 0, .22], jitter:.08}));
    /* door on the front, dark plank */
    parts.push(K.part(K.box(4, 9, .5), DARK, {pos:[-W*.2, 6, D/2 + .3]}));
    /* hanging lantern from the eave on a short rope */
    parts.push(K.part(K.box(.25, 3, .25), ROPE, {pos:[W/2 + 2, H - 1, D/2 + 2]}));
    glow.push(K.part(K.sphere(1.6, 6, 4), AMBER, {pos:[W/2 + 2, H - 4.5, D/2 + 2]}));
    /* glowing windows: front and side */
    glow.push(K.part(K.box(3, 3, .5), AMBER, {pos:[W*.25, H*.6, D/2 + .35]}));
    glow.push(K.part(K.box(.5, 3, 3), AMBER2, {pos:[W/2 + .35, H*.6, -2]}));

    var bodyMesh = K.mesh(parts, r), glowMesh = K.mesh(glow, r, true);
    body.add(bodyMesh); body.add(glowMesh);
    outer.add(body);

    /* ladder from the ground up to the front deck, leaning on the front */
    var lx = 6, lz = D/2 + 4;
    ladder.push(K.part(K.box(.5, 14, .5), DARK, {pos:[lx - 1.2, 6.5, lz], rot:[-.12, 0, 0]}));
    ladder.push(K.part(K.box(.5, 14, .5), DARK, {pos:[lx + 1.2, 6.5, lz], rot:[-.12, 0, 0]}));
    [2, 5, 8, 11].forEach(function(y){
      ladder.push(K.part(K.box(3, .4, .4), DARK, {pos:[lx, y, lz - .6], rot:[-.12, 0, 0]}));
    });
    outer.add(K.mesh(ladder, r));

    outer.scale.setScalar(8.7); /* brings the nominal height to ~300 */
    return outer;
  }});
})();
