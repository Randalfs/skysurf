/* Andes prop: crumbling Inca ashlar wall section with trapezoid doorway, niches, moss, grass and a hanging vine. */
(function(){ var K=SkyPropKit;
  var STONE=[.42,.4,.36], DARK=[.26,.25,.23], SUN=[.62,.58,.5];
  var MOSS=[.16,.32,.1], BMOSS=[.28,.5,.14], LEAF=[.35,.6,.16], JUNGLE=[.06,.2,.08];
  var GOLD=[2.0,1.4,.4], CYAN=[.3,1.6,1.4];
  var HALF=320, COURSE=130, COURSES=5, LIMIT=[1,1,.92,.74,.55];
  var DOOR_HALF=70, DOOR_H=230;
  (window.AndesProps=window.AndesProps||[]).push({ id:'andes_wall', cat:'island', size:700,
    build:function(T, r){
      var lit=[], glow=[], lims=[], exposed=[];
      var c, yb, hh, lim, x, w, cx, hz, col, i;
      for(c=0;c<COURSES;c++){
        lims.push(HALF*LIMIT[c]*(0.9+r()*0.1));
      }
      for(c=0;c<COURSES;c++){
        yb=c*COURSE; hh=COURSE*(0.94+r()*0.08); lim=lims[c]; x=-HALF;
        while(x<lim){
          w=70+r()*90; if(x+w>lim) w=lim-x; if(w<40) break;
          cx=x+w/2; hz=(r()-.5)*12;
          col = r()<.3 ? SUN : (r()<.5 ? DARK : STONE);
          lit.push(K.part(K.box(w-4,hh-6,90), col, {pos:[cx,yb+hh/2,hz], rot:[0,0,(r()-.5)*0.04], jitter:.1}));
          var nextLim = c+1<COURSES ? lims[c+1] : 0;
          if(c===COURSES-1 || Math.abs(cx)>nextLim) exposed.push({cx:cx, top:yb+hh, w:w, hz:hz});
          x+=w;
        }
      }
      /* trapezoid doorway: dark opening, leaning jambs, lintel */
      glow.length=0;
      lit.push(K.part(K.box(DOOR_HALF*2-4,DOOR_H,4), DARK, {pos:[0,DOOR_H/2,47]}));
      lit.push(K.part(K.box(26,DOOR_H+10,14), STONE, {pos:[-DOOR_HALF-10,DOOR_H/2+5,50], rot:[0,0,0.05]}));
      lit.push(K.part(K.box(26,DOOR_H+10,14), STONE, {pos:[DOOR_HALF+10,DOOR_H/2+5,50], rot:[0,0,-0.05]}));
      lit.push(K.part(K.box(180,36,16), STONE, {pos:[0,DOOR_H+18,50], jitter:.08}));
      /* two niches with glowing sun-discs inside */
      [-200,200].forEach(function(nx){
        lit.push(K.part(K.box(70,90,6), DARK, {pos:[nx,400,47]}));
        lit.push(K.part(K.box(92,14,16), STONE, {pos:[nx,452,50]}));
        glow.push(K.part(K.sphere(18,6,4), GOLD, {pos:[nx,400,52]}));
      });
      /* carved sun disc and glowing carved line */
      glow.push(K.part(K.cyl(30,30,4,8), GOLD, {pos:[0,520,50], rot:[Math.PI/2,0,0]}));
      glow.push(K.part(K.box(240,6,4), CYAN, {pos:[0,560,47]}));
      /* moss and grass tufts on exposed tops */
      exposed.forEach(function(e){
        if(r()<0.7) lit.push(K.part(K.ico(1,0), r()<.5?MOSS:BMOSS, {pos:[e.cx,e.top,e.hz], scale:[e.w*.45,14+r()*10,40+r()*20], jitter:.15}));
      });
      for(i=0;i<8 && exposed.length;i++){
        var e=exposed[Math.floor(r()*exposed.length)];
        lit.push(K.part(K.cone(9+r()*6,40+r()*50,4), r()<.5?LEAF:BMOSS, {pos:[e.cx+(r()-.5)*e.w*.6,e.top+30,e.hz+(r()-.5)*30], rot:[(r()-.5)*.3,0,(r()-.5)*.3], jitter:.12}));
      }
      /* ground tufts and rubble at the base */
      for(i=0;i<6;i++){
        lit.push(K.part(K.cone(10+r()*6,30+r()*30,4), r()<.5?BMOSS:LEAF, {pos:[(r()-.5)*(HALF*1.8),15,60+r()*40], jitter:.12}));
      }
      lit.push(K.part(K.ico(26+r()*14,0), STONE, {pos:[-HALF-20,10,70], scale:[1,.6,1], jitter:.15}));
      lit.push(K.part(K.ico(20+r()*10,0), DARK, {pos:[HALF*.6,6,90], scale:[1,.5,1], jitter:.15}));
      /* hanging vine down the front face, sways slowly */
      var vx=-120, vtop=640;
      for(i=0;i<6;i++){
        var sway=Math.sin(i*.7)*12, vy=vtop-i*80-40;
        lit.push(K.part(K.cyl(3,4,86,4), JUNGLE, {pos:[vx+sway,vy,52]}));
        lit.push(K.part(K.ico(12,0), i%2?LEAF:JUNGLE, {pos:[vx+sway+(i%2?16:-16),vy-30,58], scale:[1.2,.5,.7], rot:[0,r()*3,r()*.5], jitter:.15}));
      }
      var group=new T.Group();
      var litMesh=K.mesh(lit, r);
      var glowMesh=K.mesh(glow, r, true);
      group.add(litMesh); group.add(glowMesh);
      group.userData.update=function(t){ glowMesh.scale.y=1+.04*Math.sin(t*1.2); };
      return group;
    }
  });
})();
