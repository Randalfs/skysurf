(function(){ var K=SkyPropKit;
(window.AndesProps=window.AndesProps||[]).push({ id:'andes_temple', cat:'hero', size:2600, build:function(T, r){
  var stone=[.42,.4,.36], bleached=[.62,.58,.5], dark=[.26,.25,.23], door=[.12,.11,.1];
  var moss=[.16,.32,.1], bmoss=[.28,.5,.14], jungle=[.06,.2,.08], leaf=[.35,.6,.16], fern=[.12,.38,.14], bark=[.2,.13,.08];
  var cyan=[.3,1.6,1.4], cyanCore=[1.2,2,1.9];
  var lit=[], glow=[];
  var s=0.96+r()*0.08;

  /* trapezoid prism: bottom width wb, top width wt, height h, depth d (wider at base, Inca style) */
  function trap(wb,wt,h,d){
    var g=new T.BoxGeometry(wb,h,d), Pz=g.attributes.position, f=wt/wb;
    for(var i=0;i<Pz.count;i++){ if(Pz.getY(i)>0) Pz.setX(i,Pz.getX(i)*f); }
    return g;
  }

  /* stepped pyramid platform: three tiers, top of tier1 at y=500 */
  lit.push(K.part(K.box(1400,500,1000), stone, {pos:[0,250,0], jitter:.05}));
  lit.push(K.part(K.box(1050,450,750), stone, {pos:[0,725,0], jitter:.05}));
  lit.push(K.part(K.box(700,400,500), bleached, {pos:[0,1150,0], jitter:.04}));

  /* moss and grass cover on each tier top */
  lit.push(K.part(K.box(1390,14,990), moss, {pos:[0,507,0], jitter:.12}));
  lit.push(K.part(K.box(1040,14,740), moss, {pos:[0,957,0], jitter:.12}));
  lit.push(K.part(K.box(690,14,490), moss, {pos:[0,1357,0], jitter:.12}));

  /* long staircase up the front (+Z) of tier1, tallest step against the platform */
  for(var i=0;i<10;i++){
    var top=(i+1)*50, z=500+100*(9-i)+50;
    lit.push(K.part(K.box(260,top,100), i%3===0?bleached:stone, {pos:[0,top/2,z], jitter:.06}));
  }

  /* moss lumps and hanging vines on the platform edges */
  for(var j=0;j<6;j++){
    var x=(r()-.5)*1200;
    lit.push(K.part(K.ico(70*s,0), j%2?bmoss:moss, {pos:[x, 470+r()*40, 490+r()*30], scale:[1.2,.55,.8], jitter:.15}));
  }
  [-520,380].forEach(function(vx){
    lit.push(K.part(K.box(14,220,10), moss, {pos:[vx,390,505], jitter:.12}));
  });

  /* roofless chamber on tier3: four walls, open top */
  lit.push(K.part(K.box(560,700,70), stone, {pos:[0,1700,155], jitter:.04})); /* front */
  lit.push(K.part(K.box(560,700,70), dark, {pos:[0,1700,-155], jitter:.04}));  /* back */
  lit.push(K.part(K.box(70,700,380), stone, {pos:[-245,1700,0], jitter:.04})); /* left */
  lit.push(K.part(K.box(70,700,380), stone, {pos:[245,1700,0], jitter:.04}));  /* right */

  /* three trapezoid doorways on the front wall (dark openings, centre one tallest) */
  lit.push(K.part(trap(180*s,120*s,420,10), door, {pos:[0,1350+210,195]}));
  lit.push(K.part(trap(130*s,90*s,360,10), door, {pos:[-190,1350+180,195]}));
  lit.push(K.part(trap(130*s,90*s,360,10), door, {pos:[190,1350+180,195]}));

  /* glowing carved lines: two on tier2 front, a band over the doorways */
  glow.push(K.part(K.box(700,6,6), cyan, {pos:[0,700,378]}));
  glow.push(K.part(K.box(420,6,6), cyan, {pos:[0,770,378]}));
  glow.push(K.part(K.box(360,6,6), cyan, {pos:[0,1880,193]}));

  /* trees growing from the four corners of tier1 */
  [[-600,-380],[600,-380],[-600,380],[600,380]].forEach(function(c,i){
    var tx=c[0], tz=c[1], h=(640+r()*120)*s, lean=(r()-.5)*0.2;
    lit.push(K.part(K.cyl(36*s,50*s,h,6), bark, {pos:[tx,500+h/2,tz], rot:[0,0,lean], jitter:.08}));
    lit.push(K.part(K.ico(230*s,0), fern, {pos:[tx,500+h+40,tz], scale:[1.25,.85,1.25], jitter:.18}));
    lit.push(K.part(K.ico(160*s,0), i%2?leaf:fern, {pos:[tx+70,500+h+160,tz-40], jitter:.18}));
    lit.push(K.part(K.cone(90*s,320*s,6), jungle, {pos:[tx-120,500+h-120,tz+60], rot:[0,0,0.9], jitter:.12}));
    lit.push(K.part(K.cone(80*s,280*s,6), jungle, {pos:[tx+110,500+h-150,tz-80], rot:[0,0,-0.8], jitter:.12}));
  });

  /* sun-gate: glowing cyan disc above the central door, with ring and core */
  glow.push(K.part(K.cyl(130*s,130*s,14,16), cyan, {pos:[0,2170,200], rot:[Math.PI/2,0,0]}));
  glow.push(K.part(K.torus(150*s,12,3,12), cyanCore, {pos:[0,2170,210]}));
  glow.push(K.part(K.octa(45*s), cyanCore, {pos:[0,2170,215], scale:[1,1.4,.5]}));

  var g=new T.Group();
  g.add(K.mesh(lit, r));
  g.add(K.mesh(glow, r, true));
  return g;
}});
})();
