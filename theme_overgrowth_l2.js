/* ABYSSAL OVERGROWTH - layer 2: mid-distance reef citadels on the LEFT side of the course plus left seabed detail.
   Wraps the 'overgrowth' ThemePack apply (theme_overgrowth.js must load first; theme_overgrowth_arena.js is independent).
   Everything is computed from ctx.path on each apply, nothing per frame, no textures, no shadows.
   - 9 floating reef islands (big versions of the replaceIslands rocks), left band only, each with one of 4 crowns:
     coral crown, tube sponge organ, table coral terraces, anemone. Every island is kept >= 3600 from every course
     point, its top stays >= 700 under the lowest course point within reach, and it is >= 2700 from other islands.
   - Left seabed: 60 dark boulders and 80 glow patches sitting on the arena floor, >= 2700 clear of the course.
   Draw calls: 13 InstancedMesh (11 for islands, 2 for seabed). Teardown removes and disposes everything. */
(function(){'use strict'; var list=window.ThemePack||[],base=null,i; for(i=0;i<list.length;i++) if(list[i].id==='overgrowth') base=list[i]; if(!base||base.__ogL2||typeof base.apply!=='function') return; base.__ogL2=1; var orig=base.apply; base.apply=function(ctx){ var d1=orig.call(this,ctx),d2=null; try{d2=build(ctx);}catch(e){console.error('overgrowth l2',e);} return function(){ try{if(typeof d1==='function')d1();}catch(e){} try{if(typeof d2==='function')d2();}catch(e){} }; };

  function prng(seed){ var s=seed>>>0; return function(){ s=(s*1664525+1013904223)>>>0; return s/4294967296; }; }

  function build(ctx){
    var T=ctx.THREE||window.THREE, PI=Math.PI, TAU=2*PI;
    var path=ctx.path, NP=path?path.length:0;
    if(!T||!path||NP<8||!ctx.add) return null;

    /* ---------- course copy (once) ---------- */
    var PX=new Float64Array(NP), PY=new Float64Array(NP), PZ=new Float64Array(NP);
    var RX=new Float64Array(NP), RZ=new Float64Array(NP);
    var minY=Infinity, i, j, k, n, e, a, h, bx, bz, tp, q, rr, dist, rad, tilt, tb, sh, dr, tx, tz, s2, ring;
    for(i=0;i<NP;i++){
      var f=path[i];
      PX[i]=f.p[0]; PY[i]=f.p[1]; PZ[i]=f.p[2];
      var rx=f.r?f.r[0]:1, rz=f.r?f.r[2]:0, rl=Math.sqrt(rx*rx+rz*rz)||1;
      RX[i]=rx/rl; RZ[i]=rz/rl;
      if(PY[i]<minY) minY=PY[i];
    }
    var FLOOR_Y=minY-2500;
    var R=950, K=R/1000, HF=1150, SEP=2*R+800;
    var rnd=prng(9202);

    /* nearest course point distance, and (when reach>0) the lowest course y within reach */
    var SC={d:0,i:0,minY:Infinity};
    function scan(x,z,reach){
      var best=Infinity, bi=0, my=Infinity, R2=reach*reach;
      for(var q2=0;q2<NP;q2++){
        var dx=x-PX[q2], dz=z-PZ[q2], d2=dx*dx+dz*dz;
        if(d2<best){ best=d2; bi=q2; }
        if(d2<R2 && PY[q2]<my) my=PY[q2];
      }
      SC.d=Math.sqrt(best); SC.i=bi; SC.minY=my; return SC;
    }
    function leftOf(x,z,idx){ return (x-PX[idx])*RX[idx]+(z-PZ[idx])*RZ[idx] < 0; }

    /* ---------- island placement ---------- */
    var islands=[];
    function tryIsland(x,z){
      var s=scan(x,z,0), d0=s.d;
      if(d0<3600 || d0+R>6900) return null;
      var reach=Math.max(d0+600, 2500+R+1500);
      s=scan(x,z,reach);
      if(s.d<3600 || s.d+R>6900) return null;
      if(!leftOf(x,z,s.i)) return null;
      for(var m=0;m<islands.length;m++){
        var ddx=x-islands[m].x, ddz=z-islands[m].z;
        if(ddx*ddx+ddz*ddz < SEP*SEP) return null;
      }
      if(!isFinite(s.minY)) return null;
      var capY=s.minY-700;
      var plateauY=capY-HF-rnd()*500;
      return {x:x, z:z, capY:capY, plateauY:plateauY, yaw:rnd()*TAU, variant:0};
    }
    var step=Math.max(1,Math.floor(NP/36));
    for(k=0;k<9;k++){
      var idx0=Math.floor((k+0.5)/9*NP), got=null;
      for(var att=0;att<8 && !got;att++){
        var idx=(idx0+att*step)%NP;
        for(var lat=3900;lat<=5700 && !got;lat+=300){
          got=tryIsland(PX[idx]-RX[idx]*lat, PZ[idx]-RZ[idx]*lat);
        }
      }
      if(got){ got.variant=k%4; islands.push(got); }
    }

    /* ---------- transform buckets ---------- */
    var IDM=new T.Matrix4(), curM=IDM;
    var P=new T.Vector3(), S=new T.Vector3(), Q=new T.Quaternion(), L=new T.Matrix4(), W=new T.Matrix4();
    var YA=new T.Vector3(0,1,0);
    var B={rock:[],cap:[],tend:[],bulb:[],bulbC:[],teal:[],mag:[],tube:[],rim:[],stem:[],disc:[],dome:[],boulder:[],patch:[],patchC:[]};
    function put(arr,px,py,pz,qq,sx,sy,sz,cols,col){
      P.set(px,py,pz); S.set(sx,sy,sz);
      if(qq) Q.copy(qq); else Q.set(0,0,0,1);
      L.compose(P,Q,S); W.multiplyMatrices(curM,L);
      arr.push(W.clone()); if(cols) cols.push(col);
    }
    function putB(x,y,z,s,col){ put(B.bulb,x,y,z,null,s,s,s,B.bulbC,col); }
    function yawQ(an){ return new T.Quaternion().setFromAxisAngle(YA,an); }
    /* outward lean: tilt the up axis toward the radial direction (cos a, 0, sin a) */
    function lean(an,tl){ return new T.Quaternion().setFromAxisAngle(new T.Vector3(Math.sin(an),0,-Math.cos(an)),tl); }
    /* tip of a cone/tube of height h placed at (x,y,z) with rotation qq (local island space) */
    function tipOf(x,y,z,qq,hh){ var v=new T.Vector3(0,hh,0); if(qq) v.applyQuaternion(qq); return [x+v.x,y+v.y,z+v.z]; }

    var CY=new T.Color(0.5,2.2,1.8), MG=new T.Color(2.4,0.5,1.8);
    var PCY=new T.Color(0.2,0.9,0.75), PMG=new T.Color(0.9,0.2,0.7);

    /* ---------- islands ---------- */
    for(n=0;n<islands.length;n++){
      var isl=islands[n], pY=isl.plateauY, v=isl.variant;
      curM=new T.Matrix4().compose(new T.Vector3(isl.x,pY,isl.z), yawQ(isl.yaw), new T.Vector3(1,1,1));

      /* body: rock top at plateau-20, moss cap top at plateau+4, hanging tendrils below */
      var rockH=R*(1+0.4*rnd());
      put(B.rock,0,-20,0,yawQ(rnd()*TAU),0.9*R,rockH,0.9*R);
      put(B.cap,0,4,0,null,0.95*R,30,0.95*R);
      for(j=0;j<5;j++){
        a=j/5*TAU+rnd()*0.6; rr=R*(0.3+0.3*rnd());
        put(B.tend,Math.cos(a)*rr,-0.5*rockH,Math.sin(a)*rr,null,40,500+rnd()*400,40);
      }
      for(j=0;j<6;j++){
        a=rnd()*TAU; rr=R*(0.2+0.55*rnd()); s2=14+rnd()*16;
        putB(Math.cos(a)*rr,4+s2*0.3,Math.sin(a)*rr,s2, rnd()<0.5?MG:CY);
      }

      /* set pieces (local units for R=1000, multiplied by K) */
      if(v===0){
        /* A) coral crown */
        put(B.teal,0,0,0,null,120*K,1100*K,120*K);
        putB(0,1100*K,0,30*K,CY);
        for(j=0;j<7;j++){
          a=j/7*TAU; h=(600+rnd()*200)*K; bx=Math.cos(a)*520*K; bz=Math.sin(a)*520*K; q=lean(a,0.25);
          put(B.mag,bx,0,bz,q,80*K,h,80*K);
          tp=tipOf(bx,0,bz,q,h); putB(tp[0],tp[1],tp[2],30*K,CY);
        }
        for(j=0;j<12;j++){
          a=j/12*TAU+0.1; bx=Math.cos(a)*800*K; bz=Math.sin(a)*800*K;
          put(B.teal,bx,0,bz,lean(a,0.4),45*K,300*K,45*K);
        }
      } else if(v===1){
        /* B) tube sponge organ */
        put(B.tube,0,0,0,null,170*K,1000*K,170*K);
        put(B.rim,0,1000*K,0,null,170*K,170*K,170*K);
        for(j=0;j<8;j++){
          a=j/8*TAU+(rnd()-0.5)*0.4; dist=(420+rnd()*220)*K; rad=(90+rnd()*50)*K; h=(450+rnd()*400)*K;
          bx=Math.cos(a)*dist; bz=Math.sin(a)*dist;
          put(B.tube,bx,0,bz,null,rad,h,rad);
          put(B.rim,bx,h,bz,null,rad,rad,rad);
        }
      } else if(v===2){
        /* C) table coral terraces */
        var tabs=[[0,0,950,520],[-420,300,600,420],[380,-360,330,360]];
        for(j=0;j<3;j++){
          tb=tabs[j]; sh=tb[2]*K; dr=tb[3]*K; tx=tb[0]*K; tz=tb[1]*K;
          put(B.stem,tx,0,tz,null,70*K,sh,70*K);
          put(B.disc,tx,sh,tz,null,dr,50*K,dr);
          for(e=0;e<5;e++){
            a=e/5*TAU+0.3;
            putB(tx+Math.cos(a)*dr*0.95, sh-12*K, tz+Math.sin(a)*dr*0.95, 18*K, CY);
          }
        }
      } else {
        /* D) anemone */
        put(B.dome,0,0,0,null,380*K,300*K,380*K);
        for(j=0;j<16;j++){
          ring=j<8?0:1;
          a=(j%8)/8*TAU+(ring?PI/8:0);
          rr=(ring?420:250)*K; tilt=ring?0.7:0.35;
          bx=Math.cos(a)*rr; bz=Math.sin(a)*rr; q=lean(a,tilt);
          put(B.mag,bx,0,bz,q,45*K,700*K,45*K);
          tp=tipOf(bx,0,bz,q,700*K); putB(tp[0],tp[1],tp[2],30*K,MG);
        }
      }
    }

    /* ---------- left seabed detail (world space, identity transform) ---------- */
    curM=IDM;
    var cand=[];
    for(i=0;i<NP;i++) if(PY[i]-FLOOR_Y<=9000) cand.push(i);
    if(cand.length){
      var c, tries, sz, Lw, ci, sc2;
      for(c=0;c<60;c++){
        for(tries=0;tries<30;tries++){
          ci=cand[Math.floor(rnd()*cand.length)];
          Lw=3300+rnd()*2900; sz=250+rnd()*450;
          bx=PX[ci]-RX[ci]*Lw; bz=PZ[ci]-RZ[ci]*Lw;
          sc2=scan(bx,bz,0);
          if(sc2.d-sz>=2700 && sc2.d+sz<=6800 && leftOf(bx,bz,sc2.i)){
            put(B.boulder,bx,FLOOR_Y,bz,yawQ(rnd()*TAU),sz,0.5*sz,sz);
            break;
          }
        }
      }
      for(c=0;c<80;c++){
        for(tries=0;tries<30;tries++){
          ci=cand[Math.floor(rnd()*cand.length)];
          Lw=3300+rnd()*2900; sz=150+rnd()*350;
          bx=PX[ci]-RX[ci]*Lw; bz=PZ[ci]-RZ[ci]*Lw;
          sc2=scan(bx,bz,0);
          if(sc2.d-sz>=2700 && sc2.d+sz<=6800 && leftOf(bx,bz,sc2.i)){
            put(B.patch,bx,FLOOR_Y+15,bz,null,sz,1,sz,B.patchC, rnd()<0.5?PCY:PMG);
            break;
          }
        }
      }
    }

    /* ---------- geometry (shared, one InstancedMesh per bucket) ---------- */
    var geos=[], mats=[], ims=[], grp=new T.Group();
    function G(g){ geos.push(g); return g; }
    function M(m){ mats.push(m); return m; }

    var rockGeo=G(new T.CylinderGeometry(1,0.12,1,10,3,false));
    (function(){
      var pa=rockGeo.attributes.position;
      for(var v2=0;v2<pa.count;v2++){
        var x=pa.getX(v2), y=pa.getY(v2), z=pa.getZ(v2), t=0.5-y, an=Math.atan2(z,x);
        var nn=1+(Math.sin(an*3+t*5)*0.14+Math.sin(an*7+t*9)*0.08)*(0.4+t);
        pa.setXYZ(v2,x*nn,y,z*nn);
      }
      rockGeo.translate(0,-0.5,0); rockGeo.computeVertexNormals();
    })();
    var capGeo=G(new T.CylinderGeometry(1,1,1,14,1,false)); capGeo.translate(0,-0.5,0);
    var tendGeo=G(new T.ConeGeometry(1,1,5,1,false)); tendGeo.rotateX(PI); tendGeo.translate(0,-0.5,0);
    var bulbGeo=G(new T.IcosahedronGeometry(1,0));
    var coneGeo=G(new T.ConeGeometry(1,1,6,1,false)); coneGeo.translate(0,0.5,0);
    var tubeGeo=G(new T.CylinderGeometry(1,0.8,1,10,1,true)); tubeGeo.translate(0,0.5,0);
    var rimGeo=G(new T.TorusGeometry(1,0.1,5,14)); rimGeo.rotateX(PI/2);
    var stemGeo=G(new T.CylinderGeometry(1,1,1,8,1,false)); stemGeo.translate(0,0.5,0);
    var discGeo=G(new T.CylinderGeometry(1,0.85,1,16,1,false)); discGeo.translate(0,0.5,0);
    var domeGeo=G(new T.SphereGeometry(1,12,6,0,TAU,0,PI/2));
    var bouldGeo=G(new T.IcosahedronGeometry(1,1));
    var patchGeo=G(new T.CircleGeometry(1,16)); patchGeo.rotateX(-PI/2);

    /* ---------- materials ---------- */
    var rockM=M(new T.MeshStandardMaterial({color:0x24484a, roughness:0.85, metalness:0.02}));
    var capM=M(new T.MeshLambertMaterial({color:0x2a7a46, emissive:0x0a4030, emissiveIntensity:0.6}));
    var tendM=M(new T.MeshLambertMaterial({color:0x0e4a36, emissive:0x1ec8a4, emissiveIntensity:0.35}));
    var bulbM=M(new T.MeshBasicMaterial({color:0xffffff}));
    var tealM=M(new T.MeshLambertMaterial({color:0x1d8a56, emissive:0x1ec8a4, emissiveIntensity:0.45}));
    var magM=M(new T.MeshLambertMaterial({color:0xc0307f, emissive:0xff6ad0, emissiveIntensity:0.5}));
    var tubeM=M(new T.MeshLambertMaterial({color:0x7bd84a, emissive:0x1d8a56, emissiveIntensity:0.3, side:T.DoubleSide}));
    var rimBase=new T.Color(0.3,1.3,1.1);
    var rimM=M(new T.MeshBasicMaterial({color:rimBase.clone()}));
    var stemM=M(new T.MeshLambertMaterial({color:0x0e4a36}));
    var discM=M(new T.MeshLambertMaterial({color:0x2a7a46, emissive:0x1ec8a4, emissiveIntensity:0.25}));
    var domeM=M(new T.MeshLambertMaterial({color:0xc0307f, emissive:0x7a4dff, emissiveIntensity:0.4}));
    var bouldM=M(new T.MeshStandardMaterial({color:0x1a2c38, roughness:0.92, metalness:0}));
    var patchM=M(new T.MeshBasicMaterial({color:0xffffff, transparent:true, opacity:0.5, blending:T.AdditiveBlending, depthWrite:false}));

    /* ---------- InstancedMesh buckets ---------- */
    function makeIM(geo,mat,arr,cols){
      if(!arr.length) return null;
      var im=new T.InstancedMesh(geo,mat,arr.length), m;
      for(m=0;m<arr.length;m++){
        im.setMatrixAt(m,arr[m]);
        if(cols) im.setColorAt(m,cols[m]);
      }
      im.instanceMatrix.needsUpdate=true;
      if(cols && im.instanceColor) im.instanceColor.needsUpdate=true;
      im.castShadow=false; im.receiveShadow=false; im.frustumCulled=false;
      im.matrixAutoUpdate=false; im.updateMatrix();
      ims.push(im); grp.add(im);
      return im;
    }
    makeIM(rockGeo,rockM,B.rock);
    makeIM(capGeo,capM,B.cap);
    makeIM(tendGeo,tendM,B.tend);
    makeIM(bulbGeo,bulbM,B.bulb,B.bulbC);
    makeIM(coneGeo,tealM,B.teal);
    makeIM(coneGeo,magM,B.mag);
    makeIM(tubeGeo,tubeM,B.tube);
    makeIM(rimGeo,rimM,B.rim);
    makeIM(stemGeo,stemM,B.stem);
    makeIM(discGeo,discM,B.disc);
    makeIM(domeGeo,domeM,B.dome);
    makeIM(bouldGeo,bouldM,B.boulder);
    makeIM(patchGeo,patchM,B.patch,B.patchC);
    ctx.add(grp);

    /* ---------- pulse the glow rims (no allocations per frame) ---------- */
    var dead=false;
    if(typeof ctx.addAnimated==='function'){
      ctx.addAnimated(function(t){
        if(dead || !rimM) return;
        rimM.color.copy(rimBase).multiplyScalar(0.75+0.25*Math.sin(t*1.3));
      });
    }

    return function(){
      dead=true;
      ims.forEach(function(m){ try{ if(m.parent) m.parent.remove(m); }catch(err){} try{ m.dispose(); }catch(err){} });
      try{ if(grp.parent) grp.parent.remove(grp); }catch(err){}
      geos.forEach(function(g){ try{ g.dispose(); }catch(err){} });
      mats.forEach(function(m){ try{ m.dispose(); }catch(err){} });
      ims.length=0; geos.length=0; mats.length=0;
    };
  }
})();
