(function(){ var K=SkyPropKit; window.BayouProps=window.BayouProps||[];
  window.BayouProps.push({ id:'bayou_deadtree', cat:'far', size:2200, build:function(T, r){
    var TAU=Math.PI*2;
    var wood=[.28,.18,.11], dark=[.2,.13,.09], bone=[.8,.74,.6];

    /* one limb from A to B, tapering r0 -> r1 (cylinder aligned to A->B) */
    function limb(a, b, r0, r1, col){
      var A=new T.Vector3(a[0],a[1],a[2]), B=new T.Vector3(b[0],b[1],b[2]);
      var d=B.clone().sub(A), len=d.length(); d.normalize();
      var q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0), d);
      var e=new T.Euler().setFromQuaternion(q);
      var m=A.clone().add(B).multiplyScalar(.5);
      return K.part(K.cyl(r1, r0, len, 5), col, {pos:[m.x,m.y,m.z], rot:[e.x,e.y,e.z], jitter:.08});
    }

    /* gnarled branch: kinked into two segments plus a twig */
    var parts=[];
    function branch(p, dir, len, r0, bend){
      var dl=Math.sqrt(dir[0]*dir[0]+dir[1]*dir[1]+dir[2]*dir[2]);
      var dx=dir[0]/dl, dy=dir[1]/dl, dz=dir[2]/dl, L=len*(.85+.3*r());
      var A=p, mid=[p[0]+dx*L*.55+(r()-.5)*bend, p[1]+dy*L*.55+(r()-.5)*bend*.5, p[2]+dz*L*.55+(r()-.5)*bend];
      var B=[p[0]+dx*L, p[1]+dy*L, p[2]+dz*L];
      parts.push(limb(A, mid, r0, r0*.6, dark));
      parts.push(limb(mid, B, r0*.6, r0*.2, dark));
      var tw=[mid[0]+(r()-.5)*L*.5, mid[1]+L*(.25+.2*r()), mid[2]+(r()-.5)*L*.5];
      parts.push(limb(mid, tw, r0*.35, r0*.08, wood));
    }

    /* main trunk: zig-zagging segments that taper toward the top */
    var pts=[[0,0,0],[20,420,-14],[-12,860,12],[14,1280,-8],[-4,1700,6],[6,1980,0]];
    var rr=[70,54,42,32,22,12];
    for(var i=0;i<pts.length-1;i++) parts.push(limb(pts[i], pts[i+1], rr[i], rr[i+1], wood));

    /* root flares */
    for(var k=0;k<4;k++){
      var a=k/4*TAU+r()*.5;
      parts.push(K.part(K.cone(60,140,5), dark, {pos:[Math.cos(a)*40,50,Math.sin(a)*40], rot:[0,-a,0], jitter:.08}));
    }

    /* branches */
    branch(pts[1], [-1,.35,.2], 420, 40, 120);
    branch(pts[2], [1,.6,-.15], 380, 36, 100);
    branch(pts[4], [-.7,.8,.3], 300, 26, 90);
    branch(pts[4], [.5,1,-.4], 260, 22, 80);

    /* heron perch: a long horizontal limb with a small knot stub at its tip */
    var pe=[pts[3][0]+340, pts[3][1]+60, pts[3][2]-20];
    parts.push(limb(pts[3], [pts[3][0]+170, pts[3][1]+20, pts[3][2]-6], 30, 22, wood));
    parts.push(limb([pts[3][0]+170, pts[3][1]+20, pts[3][2]-6], pe, 22, 14, wood));
    parts.push(limb(pe, [pe[0]+4, pe[1]+34, pe[2]], 14, 4, bone));

    var g=new T.Group();
    g.add(K.mesh(parts, r));
    return g;
  } });
})();
