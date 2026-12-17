(function(){ var K=SkyPropKit;
  SkyProps.push({ id:'skysail', cat:'sky', size:500, build:function(T, r){
    var P=K.PAL;
    /* vertex warp helper: fn(x,y,z)->[x,y,z], then recompute normals */
    function warp(geo, fn){
      var A=geo.attributes.position, i, v;
      for(i=0;i<A.count;i++){ v=fn(A.getX(i),A.getY(i),A.getZ(i)); A.setXYZ(i,v[0],v[1],v[2]); }
      geo.computeVertexNormals(); return geo;
    }
    var L=0.9+r()*0.2;                 /* overall length jitter */
    var hullLen=260*L, hw=27+r()*5, deckY=18;

    /* ---- lit parts ---- */
    var lit=[];
    /* hull: tapered box, prow lifted and pointed, stern narrowed */
    var hullGeo=warp(new T.BoxGeometry(2*hw, 36, hullLen, 2, 1, 6), function(x,y,z){
      var h=hullLen/2;
      if(z>0){ var t=z/h; var f=1-0.55*t*t; return [x*f, y*f+30*t*t, z]; }
      var s=-z/h; var g=1-0.22*s*s; return [x*g, y*g, z];
    });
    lit.push(K.part(hullGeo, [.86,.6,.46], {jitter:.06}));
    /* light deck strip */
    lit.push(K.part(K.box(2*hw*0.78, 3, hullLen*0.86), [.97,.84,.66], {pos:[0,deckY,-4], jitter:.04}));
    /* curled prow: arc of a torus standing in the ZY plane */
    lit.push(K.part(new T.TorusGeometry(24, 4.5, 5, 12, Math.PI*1.3), [.86,.6,.46], {pos:[0,46,hullLen/2+10], rot:[0,Math.PI/2,0], jitter:.05}));
    /* masts, yards and sails */
    var masts=[ {z:-hullLen*0.12, h:230*(0.95+r()*0.1)}, {z:hullLen*0.14, h:0} ];
    masts[1].h=masts[0].h*(0.8+r()*0.05);
    var emblems=[];
    masts.forEach(function(m){
      var top=deckY+m.h*0.88, bot=deckY+m.h*0.3, sh=top-bot, cy=(top+bot)/2, sw=hw*2.6*(0.95+r()*0.1);
      lit.push(K.part(K.cyl(2.5,3.5,m.h,6), [.56,.4,.42], {pos:[0,deckY+m.h/2-2,m.z], jitter:.04}));
      lit.push(K.part(K.cyl(1.8,1.8,sw*1.08,5), [.56,.4,.42], {pos:[0,top,m.z], rot:[0,0,Math.PI/2]}));
      lit.push(K.part(K.cyl(1.6,1.6,sw*1.08,5), [.56,.4,.42], {pos:[0,bot,m.z], rot:[0,0,Math.PI/2]}));
      /* billowed cream sail: plane bulged forward in the middle */
      var sailGeo=warp(new T.PlaneGeometry(sw, sh, 4, 4), function(x,y,z){
        var u=x/(sw/2), v=y/(sh/2);
        return [x, y, z+16*(1-u*u)*(1-0.4*v*v)];
      });
      lit.push(K.part(sailGeo, [1,.95,.86], {pos:[0,cy,m.z+2], jitter:.03}));
      /* back face of the same sail (single-sided material) */
      lit.push(K.part(sailGeo, [1,.95,.86], {pos:[0,cy,m.z+2], rot:[0,Math.PI,0], jitter:.03}));
      /* gold emblem on the front of each sail */
      emblems.push({x:0, y:cy, z:m.z+2+16});
    });
    emblems.forEach(function(e){
      lit.push(K.part(K.ico(9,0), [1,.82,.48], {pos:[e.x,e.y,e.z+3], scale:[1,1.3,0.35]}));
    });
    /* ---- glowing parts ---- */
    var glow=[];
    /* stern lantern: pole plus glowing orb */
    var sternZ=-hullLen/2-4;
    glow.push(K.part(K.sphere(8,8,6), [1.9,1.35,.55], {pos:[0,deckY+26,sternZ]}));
    lit.push(K.part(K.cyl(2.5,2.5,26,5), [.2,.15,.28], {pos:[0,deckY+13,sternZ]}));
    /* translucent-looking fin wings: teal glow panels on both sides, two pairs */
    [-1,1].forEach(function(s){
      [-hullLen*0.22, hullLen*0.02].forEach(function(z){
        var fin=new T.PlaneGeometry(72, 30, 2, 1);
        glow.push(K.part(fin, [.5,.84,.82], {pos:[s*(hw+34), 6, z], rot:[0,0,s*0.35]}));
        glow.push(K.part(fin, [.5,.84,.82], {pos:[s*(hw+34), 6, z], rot:[0,Math.PI,s*0.35]}));
      });
    });

    /* ---- assemble: inner group animates, outer group is returned ---- */
    var group=new T.Group();
    var hullGroup=new T.Group();
    hullGroup.add(K.mesh(lit, r));
    hullGroup.add(K.mesh(glow, r, true));
    group.add(hullGroup);

    var ph=r()*6.283, amp=5+r()*3;
    group.userData.update=function(t, dt){
      hullGroup.position.y = Math.sin(t*0.9+ph)*amp;
      hullGroup.rotation.z = Math.sin(t*0.7+ph)*0.05;
      hullGroup.rotation.x = Math.sin(t*0.5+ph*0.7)*0.02;
    };
    return group;
  } });
})();
