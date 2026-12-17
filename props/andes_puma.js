(function(){ var K=SkyPropKit;
  var STONE=[.42,.4,.36], DARK=[.26,.25,.23], SUN=[.62,.58,.5], MOSS=[.16,.32,.1], BMOSS=[.28,.5,.14], LEAF=[.35,.6,.16], FERN=[.12,.38,.14];
  var JADE=[.4,1.5,.7];
  var S=3.7; /* overall scale so the statue reads ~650 units tall */
  (window.AndesProps=window.AndesProps||[]).push({ id:'andes_puma', cat:'island', size:650, build:function(T, r){
    var lit=[], glow=[];
    var sc=0.92+0.16*r();
    var BW=130*sc, B=61; /* plinth top sits at B */
    /* mossy carved plinth */
    lit.push(K.part(K.box(BW,50,BW), STONE, {pos:[0,25,0], jitter:.06}));
    lit.push(K.part(K.box(BW+10,8,BW+10), SUN, {pos:[0,54,0], jitter:.04}));
    lit.push(K.part(K.cyl(BW*.48,BW*.5,6,8), MOSS, {pos:[0,B,0], jitter:.15}));
    /* geometric carved bands on the plinth front */
    [14,25,36].forEach(function(y){ lit.push(K.part(K.box(BW*.6,4,2.5), DARK, {pos:[0,y,BW/2+1]})); });
    /* crouched puma body (faces +Z) */
    lit.push(K.part(K.sphere(40,6,5), SUN, {pos:[0,B+42,0], scale:[.9,.85,1.7], jitter:.05}));
    lit.push(K.part(K.sphere(30,6,5), SUN, {pos:[0,B+40,-32], jitter:.05}));
    lit.push(K.part(K.sphere(28,6,5), SUN, {pos:[0,B+42,38], jitter:.05}));
    lit.push(K.part(K.sphere(26,6,5), SUN, {pos:[0,B+80,58], scale:[.95,1,.95], jitter:.05}));
    lit.push(K.part(K.box(22,16,22), SUN, {pos:[0,B+70,82]}));
    lit.push(K.part(K.cone(7,18,4), DARK, {pos:[-14,B+102,52]}));
    lit.push(K.part(K.cone(7,18,4), DARK, {pos:[14,B+102,52]}));
    /* legs: folded front pair, haunch pair */
    lit.push(K.part(K.box(18,36,22), SUN, {pos:[-24,B+18,40]}));
    lit.push(K.part(K.box(18,36,22), SUN, {pos:[24,B+18,40]}));
    lit.push(K.part(K.box(24,40,36), SUN, {pos:[-30,B+20,-40]}));
    lit.push(K.part(K.box(24,40,36), SUN, {pos:[30,B+20,-40]}));
    /* tail curling along the plinth */
    lit.push(K.part(K.cyl(7,4,60,6), SUN, {pos:[0,B+10,-80], rot:[Math.PI/2,0,0]}));
    /* grass tufts and fern fronds around the base */
    var i, a, rad, h;
    for(i=0;i<10;i++){
      a=i/10*Math.PI*2+r()*.3; rad=BW*.5+4+r()*12; h=20+r()*22;
      lit.push(K.part(K.cone(2.5+r()*1.5,h,4), i%2?LEAF:BMOSS, {pos:[Math.cos(a)*rad,h/2-2,Math.sin(a)*rad], rot:[(r()-.5)*.3,0,(r()-.5)*.3], jitter:.2}));
    }
    for(i=0;i<6;i++){
      a=i/6*Math.PI*2+r()*.5; rad=BW*.5+10+r()*6;
      lit.push(K.part(K.octa(1), FERN, {pos:[Math.cos(a)*rad,14,Math.sin(a)*rad], rot:[-.35,-a,0], scale:[1,.18,12+r()*4], jitter:.15}));
    }
    lit.push(K.part(K.sphere(10,4,3), BMOSS, {pos:[-BW*.45,6,BW*.45], scale:[1,.4,1]}));
    lit.push(K.part(K.sphere(10,4,3), BMOSS, {pos:[BW*.45,6,-BW*.45], scale:[1,.4,1]}));
    /* glowing jade eyes */
    glow.push(K.part(K.octa(5), JADE, {pos:[-11,B+86,78]}));
    glow.push(K.part(K.octa(5), JADE, {pos:[11,B+86,78]}));
    /* glowing spiral markings on both flanks */
    var side, sx, arc;
    for(side=-1;side<=1;side+=2){
      sx=side*38;
      glow.push(K.part(new T.TorusGeometry(12,2.2,4,12,Math.PI*1.6), JADE, {pos:[sx,B+46,-8], rot:[0,side*Math.PI/2,0]}));
      glow.push(K.part(new T.TorusGeometry(6.5,1.8,4,10,Math.PI*1.4), JADE, {pos:[sx,B+46,-8], rot:[0,side*Math.PI/2,Math.PI*.8]}));
    }
    /* jade disc set into the plinth front */
    glow.push(K.part(K.cyl(10,10,2,10), JADE, {pos:[0,30,BW/2+2], rot:[Math.PI/2,0,0]}));
    var g=new T.Group();
    g.add(K.mesh(lit, r, false));
    g.add(K.mesh(glow, r, true));
    g.scale.setScalar(S);
    return g;
  }});
})();
