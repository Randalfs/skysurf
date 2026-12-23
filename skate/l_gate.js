/* SKATE CITY - the game's own hoops and finish line dressed for this world: bent steel tube with worn paint, a cloth banner on concrete
   columns, checks painted on asphalt and a mural on the end wall. Nothing is added to the track; every original comes back when the world changes */
SkateCity.layer('gate', function (ctx) {
  'use strict';
  var T = window.THREE, SC = window.SkateCity, undo = [], own = [], dead = false, GREY = [1.12, 1.22, 1.62]; /* the concrete photo is yellowish; this brings it back to grey */
  function swap(o, m) { var old = o.material; o.material = m; undo.push(function () { o.material = old; }); }
  function hide(o) { var v = o.visible; o.visible = false; undo.push(function () { o.visible = v; }); }
  function mat(c, o) { var m = new T.MeshStandardMaterial({ color: c, roughness: o && o.r || .6, metalness: o && o.m || 0, envMapIntensity: .5 }); own.push(m); return m; }
  function pic(m, name, rep, tone) { /* the picture arrives later; until then the plain colour stands in */
    SC.image('photos/' + name).then(function (i) { if (!i || dead) return; var t = new T.Texture(SC.small(i)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } t.needsUpdate = true; own.push(t); m.map = t; m.color.setRGB.apply(m.color, tone || [1, 1, 1]); m.needsUpdate = true; });
    return m;
  }

  /* ---- hoops: painted steel tube that takes light and shade. A little glow keeps them readable in the shadows */
  var paint = ['#d99a16', '#d8d3c4', '#b23a26', '#2c7d84'].map(function (c) { var m = mat(c, { r: .42, m: .15 }); m.emissive.set(c); m.emissiveIntensity = .16; return m; }), hoops = [];
  ctx.scene.traverse(function (o) { if (o.isMesh && ctx.ringMats.indexOf(o.material) >= 0) hoops.push(o); });
  /* the game draws all hoops but the last as one piece (ctx.ringMesh) and gives each its colour from ctx.ringMats, so they share one paint here; the glow takes the hoop's own colour too */
  var all = ctx.ringMesh, n = all ? all.count : 0; if (all) {
    var tube = mat('#ffffff', { r: .42, m: .15 }); tube.emissive.set('#ffffff'); tube.emissiveIntensity = .16;
    tube.onBeforeCompile = function (s) { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor;'); };
    for (var h = 0; h < n; h++) ctx.ringMats[h].color.copy(paint[h % 4].color); hoops.unshift(all);
  }
  hoops.forEach(function (o, k) { swap(o, o === all ? tube : paint[(k + n - (all ? 1 : 0)) % 4]); var c = o.castShadow; o.castShadow = true; undo.push(function () { o.castShadow = c; }); });

  /* ---- finish line */
  var fx = window.__gateFx, G = fx && fx.group; if (G) {
    var conc = pic(mat('#97938a', { r: .92 }), 'concrete_wall_008.jpg', [2, 5], GREY), side = pic(mat('#97938a', { r: .92 }), 'concrete_wall_008.jpg', [4, 2], GREY), steel = mat('#6d7275', { r: .5, m: .6 }), kerb = mat('#c08a1e', { r: .7 });
    var cloth = pic(mat('#ddd8ca', { r: .85 }), 'gate_banner.webp'), mural = pic(mat('#8f8a80', { r: .85 }), 'gate_wall.webp'), checks = null;
    G.children.slice().forEach(function (o) {
      if (o.isPoints && o.onBeforeRender !== T.Object3D.prototype.onBeforeRender) { var pm = new T.PointsMaterial({ size: 11, color: '#efe6cf' }); own.push(pm); swap(o, pm); return; } /* paper instead of neon confetti */
      if (!o.isMesh) return; var g = o.geometry, p = g.parameters || {}, m = o.material;
      if (Array.isArray(m)) swap(o, [steel, steel, steel, steel, cloth, cloth]);
      else if (m === fx.mat) { /* the light curtain: only a faint warm shimmer, and a flash when somebody crosses it */
        var c = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: fx.mat.uniforms, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader: 'varying vec2 vUv;uniform float uT,uFlash;void main(){float e=smoothstep(.86,1.,abs(vUv.x*2.-1.)),b=pow(1.-vUv.y,6.);float a=.035*e+.05*b*(.7+.3*sin(vUv.x*60.+uT*1.6))+uFlash*.65;gl_FragColor=vec4(vec3(1.,.90,.74)*(1.+uFlash),a);}' }); own.push(c); swap(o, c);
      }
      else if (g.type === 'TorusGeometry' || g.type === 'SphereGeometry') hide(o);
      else if (g.type === 'CylinderGeometry') swap(o, p.radiusTop > 40 ? conc : steel);
      else if (g.type === 'PlaneGeometry' && m.isMeshBasicMaterial) swap(o, mural);
      else if (g.type === 'PlaneGeometry' && m.isMeshPhysicalMaterial) { checks = pic(mat('#8d8a83', { r: .88 }), 'gate_floor.jpg', [4, Math.max(1, Math.round(p.height / 500))]); swap(o, checks); }
      else if (g.type === 'BoxGeometry') swap(o, m.isMeshBasicMaterial ? kerb : side);
    });
  }
  /* the block under the finish */
  (ctx.finishMats || []).forEach(function (m) { if (m.isMeshToonMaterial) m.color.set('#8b867b'); });

  return function () { dead = true; undo.reverse().forEach(function (f) { f(); }); own.forEach(function (o) { o.dispose(); }); };
});
