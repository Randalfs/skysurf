(function(){ var K=SkyPropKit;
  /* Twisted S-curve ribbon: a flat strip along a sine-wave path, width tapering at the ends.
     Built double-sided (reversed winding copy) so it reads from either side. */
  function ribbonGeo(T, len, amp, turns, width, phase, twist, segs){
    var pos=[], idx=[], i, t, ang, x, y, tx, ty, L, tw, c, s, sx, sy, sz, w, n=segs+1;
    for(i=0;i<=segs;i++){
      t=i/segs; ang=t*Math.PI*2*turns+phase;
      x=Math.sin(ang)*amp; y=(t-.5)*len;
      tx=Math.cos(ang)*amp*Math.PI*2*turns; ty=len; L=Math.sqrt(tx*tx+ty*ty); tx/=L; ty/=L;
      tw=twist*Math.sin(t*Math.PI*2+phase); c=Math.cos(tw); s=Math.sin(tw);
      sx=ty*s; sy=-tx*s; sz=tx*c; /* side = tangent x normal(0,c,s) */
      w=width*(.35+.65*Math.sin(Math.PI*t));
      pos.push(x-sx*w*.5, y-sy*w*.5, -sz*w*.5, x+sx*w*.5, y+sy*w*.5, sz*w*.5);
    }
    for(i=0;i<segs;i++){
      var a=2*i, b=2*i+1, a2=2*(i+1), b2=2*(i+1)+1;
      idx.push(a,a2,b, b,a2,b2, b,a2,a, b2,a2,b); /* front + reversed back faces */
    }
    var g=new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos,3));
    g.setIndex(idx);
    return g;
  }

  SkyProps.push({ id:'windribbons', cat:'sky', size:800, build:function(T, r){
    var grp=new T.Group(), n=5, i;
    var cols=[K.PAL.gold, K.PAL.rose, K.PAL.teal, K.PAL.cream, K.PAL.rose];
    var xs=[-260,-130,0,130,260], zs=[60,-20,30,-40,50];
    for(i=0;i<n;i++){
      var len=640+r()*160, amp=90+r()*90, turns=1+r()*.6, width=34+r()*34,
          phase=r()*Math.PI*2, twist=.5+r()*.5, segs=16;
      var geo=ribbonGeo(T, len, amp, turns, width, phase, twist, segs);
      var col=cols[i].slice();
      col[0]*=.96+r()*.08; col[1]*=.96+r()*.08; col[2]*=.96+r()*.08;
      var m=K.mesh([K.part(geo, col, { jitter:.06 })], r);
      m.position.set(xs[i]+(r()-.5)*60, (r()-.5)*60, zs[i]+(r()-.5)*40);
      m.rotation.set(0, 0, (r()-.5)*.6);
      m.userData.base=m.rotation.z;
      m.userData.sp=.5+r()*.5;
      m.userData.ph=r()*Math.PI*2;
      m.userData.amp=.05+r()*.05;
      grp.add(m);
    }
    grp.userData.update=function(t){
      var ch=grp.children, k, c;
      for(k=0;k<ch.length;k++){
        c=ch[k];
        c.rotation.z=c.userData.base+Math.sin(t*c.userData.sp+c.userData.ph)*c.userData.amp;
        c.rotation.x=Math.sin(t*c.userData.sp*.7+c.userData.ph)*.06;
      }
    };
    return grp;
  }});
})();
