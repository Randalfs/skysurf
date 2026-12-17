(function(){ var K=SkyPropKit;
  (window.AndesProps=window.AndesProps||[]).push({ id:'andes_amaru', cat:'hero', size:1800, build:function(T, r){
    var STONE=[.42,.4,.36], DARK=[.26,.25,.23], MOSS=[.16,.32,.1], BMOSS=[.28,.5,.14], FERN=[.12,.38,.14], JADE=[.4,1.5,.7];
    var H=1650+r()*100, TURNS=3, N=24, R0=330, PHASE=r()*Math.PI*2;

    /* spine: three rising coils, radius shrinking toward the head */
    var pts=[];
    for(var i=0;i<=N;i++){
      var t=i/N, rad=R0*(1-.42*t)*(.97+.06*r()), a=PHASE+t*TURNS*2*Math.PI;
      pts.push(new T.Vector3(Math.cos(a)*rad, H*Math.pow(t,.9), Math.sin(a)*rad));
    }
    var curve=new T.CatmullRomCurve3(pts);

    var lit=[], glow=[], i2, t2, p, tg, yaw, ox, oz, len, k;

    /* carved stone body */
    lit.push(K.part(new T.TubeGeometry(curve, 48, 58, 5, false), STONE, {jitter:.06}));

    /* geometric scale pattern along the back of the coils (stone with moss patches) */
    for(i2=0;i2<18;i2++){
      t2=(i2+.5)/18; p=curve.getPointAt(t2); tg=curve.getTangentAt(t2);
      yaw=Math.atan2(tg.x,tg.z); ox=p.x; oz=p.z; len=Math.sqrt(ox*ox+oz*oz)||1;
      k=(i2%3===0)?BMOSS:((i2%2)?STONE:DARK);
      lit.push(K.part(K.octa(34), k, {
        pos:[p.x+ox/len*50, p.y, p.z+oz/len*50],
        rot:[0,yaw,0],
        scale:[1,.45,1.4*(.9+.2*r())], jitter:.12
      }));
    }

    /* glowing jade stripe along the spine */
    for(i2=0;i2<14;i2++){
      t2=.03+i2*(.94/14); p=curve.getPointAt(t2); tg=curve.getTangentAt(t2);
      yaw=Math.atan2(tg.x,tg.z); ox=p.x; oz=p.z; len=Math.sqrt(ox*ox+oz*oz)||1;
      glow.push(K.part(K.box(10,12,60), JADE, {
        pos:[p.x+ox/len*56, p.y, p.z+oz/len*56], rot:[0,yaw,0]
      }));
    }

    /* horned head at the tip of the spine */
    var P=curve.getPointAt(1), tip=curve.getTangentAt(1);
    var yw=Math.atan2(tip.x,tip.z), c=Math.cos(yw), s=Math.sin(yw);
    function L(lx,ly,lz){ return [P.x+lx*c+lz*s, P.y+ly, P.z-lx*s+lz*c]; }
    lit.push(K.part(K.box(96,90,130), STONE, {pos:L(0,0,0), rot:[0,yw,0], jitter:.05}));
    lit.push(K.part(K.box(90,40,110), DARK, {pos:L(0,-55,-10), rot:[0,yw,0], jitter:.05}));
    lit.push(K.part(K.box(60,50,70), STONE, {pos:L(0,-5,95), rot:[0,yw,0], jitter:.05}));
    lit.push(K.part(K.cone(18,150,4), DARK, {pos:L(-48,110,-20), rot:[0,yw,-.7], jitter:.05}));
    lit.push(K.part(K.cone(18,150,4), DARK, {pos:L(48,110,-20), rot:[0,yw,.7], jitter:.05}));
    /* jade eyes */
    glow.push(K.part(K.octa(20), JADE, {pos:L(-44,12,48), scale:[1,.7,1], rot:[0,yw,0]}));
    glow.push(K.part(K.octa(20), JADE, {pos:L(44,12,48), scale:[1,.7,1], rot:[0,yw,0]}));

    /* ferns at the base */
    var NF=6, base=R0+70;
    for(var f=0;f<NF;f++){
      var ang=f/NF*Math.PI*2+r()*.5, bx=Math.cos(ang)*base, bz=Math.sin(ang)*base;
      for(var l=0;l<2;l++){
        var lean=.5+.3*r(), la=ang+(l?1.2:-1.2)+(r()-.5)*.4;
        lit.push(K.part(K.cone(70,260,4), l?BMOSS:FERN, {
          pos:[bx+Math.cos(la)*40, 120, bz+Math.sin(la)*40],
          rot:[lean*Math.sin(la)*-1*0, la+Math.PI/2, lean*(l?.6:-.6)],
          scale:[1,1,.35], jitter:.15
        }));
      }
    }
    /* mossy plinth */
    lit.push(K.part(K.ico(260,0), BMOSS, {pos:[0,-40,0], scale:[1.6,.25,1.6], jitter:.1}));

    var g=new T.Group();
    g.add(K.mesh(lit, r));
    g.add(K.mesh(glow, r, true));
    return g;
  }});
})();
