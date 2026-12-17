(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_wreck', cat:'hero', size:520, build:function(T, r){
    var PI=Math.PI, box=K.box(1,1,1);
    var wood=[.28,.18,.11], dwood=[.2,.13,.09], bone=[.8,.74,.6], cloth=[.78,.72,.6];
    var amber=[1.8,1.0,.35], tealDim=[.2,.6,.58], teal=[.4,1.1,1.0];
    var TL=.2+(r()-.5)*.05, c=Math.cos(TL), s=Math.sin(TL);
    var lit=[], glow=[], tealL=[];
    function H(x,y,z){ return [x*c-y*s, x*s+y*c, z||0]; }   /* hull-local -> world (tilted by TL) */
    function P(list,geo,col,pos,rot,sc,j){ list.push(K.part(geo,col,{pos:pos,rot:rot||[0,0,0],scale:sc||[1,1,1],jitter:j||0})); }
    function mast(xl,len,a){ var b=H(xl,25), d=[-Math.sin(a),Math.cos(a)];
      P(lit,K.cyl(5,7,len,6),wood,[b[0]+d[0]*len/2,b[1]+d[1]*len/2,0],[0,0,a],null,.05);
      return {top:[b[0]+d[0]*len,b[1]+d[1]*len,0], d:d}; }
    function below(p,d,k){ return [p[0]-d[0]*k,p[1]-d[1]*k,0]; }
    function sailGeo(w,h){ var sh=new T.Shape(), i, x, y;
      var pts=[[-.5,0],[.5,0],[.46,-.3],[.52,-.55],[.36,-.6],[.4,-.9],[.1,-.78],[-.08,-1],[-.3,-.82],[-.48,-.92],[-.44,-.5],[-.52,-.25]];
      for(i=0;i<pts.length;i++){ x=(pts[i][0]+(r()-.5)*.06)*w; y=(pts[i][1]+(r()-.5)*.06)*h; if(i===0) sh.moveTo(x,y); else sh.lineTo(x,y); }
      return new T.ShapeGeometry(sh); }
    function sail(p,w,h,a){ var g=sailGeo(w,h); P(lit,g,cloth,p,[0,0,a],null,.04); P(lit,g,cloth,p,[0,PI,a],null,.04); }

    /* hull: half-sunk, bow raised at +X */
    P(lit,box,wood,H(0,-20),[0,0,TL],[360,90,120],.08);
    P(lit,box,dwood,H(190,40),[0,0,TL+.6],[60,30,110],.06);
    P(lit,box,dwood,H(0,27),[0,0,TL],[350,6,122],.05);
    P(lit,box,dwood,H(0,44,60),[0,0,TL],[340,8,6],.05);
    P(lit,box,dwood,H(0,44,-60),[0,0,TL],[340,8,6],.05);

    /* masts: tall one, snapped stump with splinter, leaning broken one */
    var m1=mast(-120,330,TL), y1=below(m1.top,m1.d,30);
    P(lit,box,wood,y1,[0,0,TL],[130,5,5]);
    sail(y1,110,175,TL);
    var m2=mast(0,165,TL), y2=below(m2.top,m2.d,30);
    P(lit,box,wood,y2,[0,0,TL],[90,5,5]);
    sail(y2,80,95,TL);
    P(lit,K.cone(6,22,5),wood,[m2.top[0]+m2.d[0]*10,m2.top[1]+m2.d[1]*10,0],[0,0,TL-.35]);
    var m3=mast(115,95,TL+.85);
    sail(m3.top,55,60,TL+.85);

    /* exposed ribs: arches in the side plane */
    [-175,-95,40,140].forEach(function(x){ P(lit,K.torus(46,3.5,3,8),bone,H(x,30),[0,0,TL]); });

    /* warm lanterns on yards, rails and masts */
    var lp=[[y1[0]-60*c,y1[1]-60*s,14],[y1[0]+60*c,y1[1]+60*s,14],H(-40,40,72),H(60,50,72),H(175,70,66),[m2.top[0],m2.top[1]+10,10],[m3.top[0],m3.top[1]+8,10]];
    lp.forEach(function(p){ glow.push(K.part(K.sphere(5,6,3),amber,{pos:p})); });

    /* ghostly teal glow: a mist blob in the hold plus three wisps */
    P(tealL,K.sphere(1,8,5),tealDim,H(-40,55,0),[0,0,0],[80,32,50]);
    [[H(-75,115,35),12],[H(30,150,-25),10],[H(125,95,42),9]].forEach(function(q){ P(tealL,K.sphere(q[1],6,4),teal,q[0]); });

    var g=new T.Group();
    var litM=K.mesh(lit,r), glowM=K.mesh(glow,r,true), tealM=K.mesh(tealL,r,true);
    g.add(litM); g.add(glowM); g.add(tealM);
    g.userData.update=function(t){
      tealM.position.y=Math.sin(t*1.1)*5;
      tealM.position.x=Math.sin(t*.7)*3;
      glowM.scale.setScalar(1+Math.sin(t*7.3)*.015);
    };
    return g;
  } });
})();
