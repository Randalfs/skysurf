(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_tavern', cat:'hero', size:460, build:function(T, r){
    var box=K.box(1,1,1);
    var wood=[.28,.18,.11], dwood=[.2,.13,.09], rope=[.55,.42,.25];
    var warm=[1.9,1.25,.55], fire=[1.6,.7,.3], lamp=[1.8,1.0,.35];
    var lit=[], glow=[];
    function P(list,geo,col,pos,rot,sc,j){ list.push(K.part(geo,col,{pos:pos,rot:rot||[0,0,0],scale:sc||[1,1,1],jitter:j||0})); }

    /* rickety stilts, slightly splayed */
    [[-90,-60],[0,-60],[90,-60],[-90,60],[0,60],[90,60],[-110,125],[110,125]].forEach(function(p){
      P(lit,K.cyl(4,5,200,5),dwood,[p[0]+(r()-.5)*6,80,p[1]],[(r()-.5)*.08,0,(r()-.5)*.08],null,.1); });
    /* cross braces */
    [[0,60,-60],[0,120,-60],[0,60,60],[0,120,60]].forEach(function(p){ P(lit,box,dwood,p,null,[200,6,6],.05); });

    /* hall + gable roof */
    P(lit,box,wood,[0,230,0],null,[200,100,150],.08);
    P(lit,box,dwood,[0,303,38.5],[.55,0,0],[210,6,90],.05);
    P(lit,box,dwood,[0,303,-38.5],[-.55,0,0],[210,6,90],.05);

    /* chimney with glowing flue */
    P(lit,box,wood,[-60,335,-20],null,[18,70,18],.06);
    P(glow,box,fire,[-60,371,-20],null,[14,4,14]);
    glow.push(K.part(K.sphere(7,6,3),fire,{pos:[-60,382,-20]}));

    /* many glowing windows: front, sides, back */
    [-68,-23,23,68].forEach(function(x){ [205,255].forEach(function(y){ P(glow,box,warm,[x,y,76],null,[14,22,2],.05); }); });
    [-1,1].forEach(function(sx){ [-30,30].forEach(function(z){ P(glow,box,warm,[sx*101,230,z],null,[2,22,14],.05); }); });
    [-40,40].forEach(function(x){ P(glow,box,warm,[x,230,-76],null,[14,22,2],.05); });

    /* porch, rails, dock */
    P(lit,box,dwood,[0,182,110],null,[220,6,70],.05);
    P(lit,box,dwood,[0,196,144],null,[220,14,4],.03);
    [-1,1].forEach(function(sx){ P(lit,box,dwood,[sx*108,196,110],null,[4,14,70],.03); });
    P(lit,box,dwood,[-185,8,110],null,[150,6,40],.05);
    [-70,0,70].forEach(function(x){ glow.push(K.part(K.sphere(4,6,3),lamp,{pos:[x,200,146]})); });

    /* swinging lantern sign on a bracket arm */
    P(lit,box,rope,[120,258,96],null,[4,4,40],.02);
    var sw=new T.Group(); sw.position.set(120,258,116);
    var sl=[], sg=[];
    P(sl,box,[.36,.24,.14],[0,-26,0],null,[34,22,4],.04);
    [-15,15].forEach(function(x){ P(sl,K.cyl(1,1,16,4),rope,[x,-8,0]); });
    sg.push(K.part(K.sphere(6,6,3),lamp,{pos:[22,-30,6]}));
    sw.add(K.mesh(sl,r)); sw.add(K.mesh(sg,r,true));

    var g=new T.Group();
    g.add(K.mesh(lit,r)); g.add(K.mesh(glow,r,true)); g.add(sw);
    g.userData.update=function(t){ sw.rotation.z=Math.sin(t*1.7)*.12; };
    return g;
  } });
})();
