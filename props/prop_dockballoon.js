/* prop: dockballoon - small floating island dock with a striped hot-air balloon moored by ropes */
(function(){ var K=SkyPropKit;
SkyProps.push({ id:'dockballoon', cat:'island', size:900, build:function(T, r){
  var P=K.PAL, WOOD=[0.8,0.6,0.46], WOOD_D=[0.6,0.42,0.3], WICKER=[0.84,0.62,0.42], CRATE=[0.9,0.72,0.5];
  var R=170+r()*40, DEPTH=180, deckLen=R+70;
  var root=new T.Group();

  /* ---- static lit parts: island, pier, crates, lantern post ---- */
  var lit=K.islandBase(R, DEPTH, r, P.grass, P.stone);
  lit.push(K.part(K.box(54,10,deckLen), WOOD, {pos:[0,1,deckLen/2], jitter:.05}));
  [[-22,R+20],[22,R+20],[-22,deckLen-8],[22,deckLen-8]].forEach(function(p){
    lit.push(K.part(K.cyl(3,3.5,60,6), WOOD_D, {pos:[p[0],-30,p[1]], jitter:.05}));
  });
  lit.push(K.part(K.box(26,26,26), CRATE, {pos:[-44,13,30], rot:[0,r()*0.3,0], jitter:.06}));
  lit.push(K.part(K.box(20,20,20), CRATE, {pos:[-44,39,30], rot:[0,r()*0.6,0], jitter:.06}));
  lit.push(K.part(K.box(24,24,24), CRATE, {pos:[-20,13,deckLen*0.45], rot:[0,r()*0.4,0], jitter:.06}));
  lit.push(K.part(K.cyl(3.5,4.5,130,6), WOOD_D, {pos:[36,65,40], jitter:.05}));
  lit.push(K.part(K.cone(18,16,6), P.rose, {pos:[36,153,40], jitter:.05}));
  root.add(K.mesh(lit, r));

  var glow=[K.part(K.sphere(12,6,4), [1.8,1.5,0.9], {pos:[36,138,40]})];
  root.add(K.mesh(glow, r, true));

  /* ---- floating air parts: balloon, basket, ropes, basket lamps ---- */
  var float=new T.Group(); root.add(float);
  var Rb=140+r()*12, SY=1.3, CY=590, rotY=r()*Math.PI*2;
  var stripes=[P.rose,P.cream,P.violet];
  var air=[];
  for(var g=0; g<6; g++){
    var geo=new T.SphereGeometry(Rb, 6, 5, g*Math.PI/3, Math.PI/3, 0, Math.PI);
    air.push(K.part(geo, stripes[g%3], {pos:[0,CY,0], rot:[0,rotY,0], scale:[1,SY,1], jitter:.05}));
  }
  var envBottom=CY-Rb*SY;
  air.push(K.part(K.cyl(22,26,24,6), P.deepViolet, {pos:[0,envBottom-10,0], jitter:.05}));
  air.push(K.part(K.box(44,34,44), WICKER, {pos:[0,282,0], jitter:.06}));
  air.push(K.part(K.box(50,6,50), WOOD_D, {pos:[0,301,0], jitter:.05}));
  [[-20,-20],[20,-20],[-20,20],[20,20]].forEach(function(c){
    air.push(K.part(K.cyl(1.4,1.4,100,4), P.dark, {pos:[c[0],350,c[1]]}));
  });
  float.add(K.mesh(air, r));
  var lamps=[K.part(K.sphere(5,5,3), [1.9,1.5,0.8], {pos:[22,282,23]}), K.part(K.sphere(5,5,3), [1.9,1.5,0.8], {pos:[-22,282,23]})];
  float.add(K.mesh(lamps, r, true));

  /* gentle bob and sway, no allocations */
  root.userData.update=function(t){
    float.position.y=Math.sin(t*0.9)*5;
    float.rotation.z=Math.sin(t*0.6)*0.02;
  };
  return root;
}});
})();
