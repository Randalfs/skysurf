/* Theme: Apu Spirit Ruins - Andean cloud-forest at golden hour: mossy Inca stone, jungle canopy, grass, falling leaves, glowing sacred runes. */
(function () {
  'use strict';
  var T = THREE, PI = Math.PI;
  function call(ctx, n) { var a = Array.prototype.slice.call(arguments, 2); try { if (ctx && typeof ctx[n] === 'function') return ctx[n].apply(ctx, a); } catch (e) { console.error('andes ' + n, e); } }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  var DROP = 1500;

  function glowTex() {
    var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
  }

  /* ---------- jungle floor: layered noise moss / earth / flat stone slabs / leaf litter ---------- */
  var GR_VS = 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }';
  var GR_FS = [
    'uniform float uT; uniform vec3 uSun; uniform vec3 uFog; uniform vec2 uFogR; varying vec3 vW;',
    'float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }',
    'float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }',
    'float fbm(vec2 p){ float a=.5, s=0.0; for(int i=0;i<5;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }',
    'void main(){',
    '  vec3 V = cameraPosition - vW; float d = length(V);',
    '  vec2 p = vW.xz;',
    '  float big = fbm(p*.0006), mid = fbm(p*.004+3.0), fine = fbm(p*.03), tiny = n(p*.12);',
    '  vec3 moss = mix(vec3(.05,.17,.05), vec3(.18,.38,.08), mid);',
    '  vec3 dark = vec3(.03,.1,.04);',
    '  vec3 col = mix(dark, moss, smoothstep(.25,.7,big+fine*.4));',
    '  /* flat flagstones: voronoi-ish grid with mortar lines */',
    '  vec2 g = p*.0028; vec2 gi = floor(g), gf = fract(g); float rr = h(gi);',
    '  float edge = min(min(gf.x,1.0-gf.x), min(gf.y,1.0-gf.y)); float slab = smoothstep(.02,.07,edge) * step(.62, h(gi+7.0));',
    '  vec3 stone = mix(vec3(.28,.27,.24), vec3(.4,.38,.32), fine) * (.7+.3*rr);',
    '  col = mix(col, mix(stone, moss*.8, smoothstep(.35,.8,mid)), slab*.85);',
    '  /* leaf litter / flowers */',
    '  float lit = step(.84, tiny) * .6; col = mix(col, vec3(.45,.3,.08), lit*.5);',
    '  float fl = step(.985, h(floor(p*.02))) ; col = mix(col, vec3(.8,.15,.4), fl*.6);',
    '  col *= .65 + .5*fine;',
    '  /* dapple: sunlit patches under canopy */',
    '  float dap = smoothstep(.45,.75, fbm(p*.0011+vec2(uT*.01,0.0))); col *= .55 + .9*dap; col += vec3(.18,.13,.03)*dap*.6;',
    '  float f = clamp((d - uFogR.x)/(uFogR.y-uFogR.x), 0.0, 1.0); f = f*f*(3.0-2.0*f);',
    '  gl_FragColor = vec4(mix(col, uFog, f), 1.0);',
    '}'
  ].join('\n');

  /* ---------- falling leaves / rising spirit motes (camera-relative wrap) ---------- */
  var PT_VS = [
    'uniform float uT; uniform vec3 uCam; uniform float uPx; uniform float uFall; uniform float uBox; attribute vec4 aS; varying float vA; varying vec3 vC;',
    'void main(){',
    '  vec3 p = aS.xyz*uBox;',
    '  float w = aS.w;',
    '  p.x += sin(uT*.6+w*20.0)*180.0 + uT*60.0; p.z += cos(uT*.5+w*13.0)*180.0; p.y += uFall*uT*(70.0+w*90.0) + sin(uT*1.4+w*30.0)*80.0;',
    '  vec3 rel = mod(p - uCam + vec3(uBox*.5), vec3(uBox)) - vec3(uBox*.5);',
    '  vec3 wp = uCam + rel;',
    '  vec4 mv = viewMatrix*vec4(wp,1.0); gl_Position = projectionMatrix*mv;',
    '  vA = smoothstep(uBox*.5, uBox*.3, length(rel)) * (.55+.45*sin(uT*(1.5+w*2.0)+w*50.0));',
    '  vC = mix(vec3(.45,.8,.2), mix(vec3(1.0,.7,.15), vec3(.9,.35,.1), fract(w*7.0)), step(.35,fract(w*3.0)));',
    '  gl_PointSize = uPx*(.6+w)*(420.0/-mv.z); }'
  ].join('\n');
  var LEAF_FS = 'varying float vA; varying vec3 vC; void main(){ vec2 q=gl_PointCoord-.5; q.x*=1.6; float r=length(q)*2.0; float a=smoothstep(1.0,.6,r)*vA; gl_FragColor=vec4(vC*(.55+.45*vA),a); }';
  var MOTE_FS = 'varying float vA; varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2.0; float a=pow(max(1.0-r,0.0),2.0)*vA; gl_FragColor=vec4(vec3(.35,1.7,1.5)*a, a); }';

  /* CLEAN: drop the old procedural clutter (floating islands, clouds, glow motes, runes, braziers, statue props, striped backdrop, loader props) */
  var CLEAN = window.ANDES_CLEAN !== false;
  function themeAndes(ctx) {
    var made = [], alive = true;
    function keep(o) { made.push(o); return o; }
    var rnd = prng(0xA4DE5), path = ctx.path || [], PL = path.length, i, cam = ctx.camera, sunRef = ctx.sun;

    call(ctx, 'setSky', [0.12, 0.32, 0.36], [0.62, 0.74, 0.5], [0.98, 0.78, 0.38], 0.7);
    call(ctx, 'setLights', { hemi: 1.05, sun: 1.55, sunColor: 0xffd596, hemiSky: 0xbfe0b0, hemiGround: 0x1d3a16 });
    call(ctx, 'setEnv', 0.7);
    call(ctx, 'setTone', 1.02, 'aces');
    call(ctx, 'streakColor', 0xffd36a);
    call(ctx, 'setHud', { font: 'Georgia,"Palatino Linotype",serif', accent: '#f3c14b', accent2: '#4fe0c8', text: '#f4ecd0' });
    call(ctx, 'setPost', { bloom: 0.75, bloomThreshold: 0.78, saturation: 1.12, contrast: 1.08, exposure: 1.02, tint: [1.04, 1.0, 0.9], lift: [0.012, 0.012, 0.0],
      vignette: 0.45, grain: 0.035, aberration: 0.0016, speedBlur: 0.22, rays: 0.9, distortion: 0.1, haze: 0.8 });
    call(ctx, 'setGodRays', 0.85, [1.0, 0.82, 0.45]);
    call(ctx, 'setPixelation', 1);
    (ctx.ringMats || []).forEach(function (m, k) { try { m.color.setRGB.apply(m.color, [[2.0, 1.5, .3], [.3, 1.8, 1.5], [1.7, 1.2, .3]][k % 3]); } catch (e) {} });
    (ctx.finishMats || []).forEach(function (m) { try { if (m.color) m.color.multiplyScalar(.7); } catch (e) {} });
    if (ctx.fog) { ctx.fog.near = 2600; ctx.fog.far = 18000; if (ctx.fog.color) ctx.fog.color.setRGB(0.5, 0.62, 0.46); }
    call(ctx, 'recolorRamps', [0x6c7266, 0x5f6657, 0x787c6e, 0x566450, 0x686b60], 0.9, 0.9);
    call(ctx, 'rimColor', 0xf0c24a);
    try { if (ctx.rimMat && ctx.rimMat.color) ctx.rimMat.color.setRGB(2.2, 1.6, .45); if (ctx.rampMat && ctx.rampMat.emissive) { ctx.rampMat.emissive.setRGB(.02, .05, .02); ctx.rampMat.emissiveIntensity = .5; } } catch (e) {}
    if (CLEAN) { if (ctx.islands) ctx.islands.visible = false; if (ctx.clouds) ctx.clouds.visible = false; }
    call(ctx, 'setRampFx', { macro: 0.55, wear: 0.8, detail: 0.9, scale: 1.0, wet: 0.35, wetColor: [0.1, 0.22, 0.1], dust: 0.15, clearcoat: 0.05, clearcoatRoughness: 0.7 });

    /* sky islands -> mossy earth chunks with stone underbelly */
    var islGeo = (function () {
      var g = new T.IcosahedronGeometry(1, 2), p = g.attributes.position, col = [], r = prng(77), c = new T.Color(), k;
      for (k = 0; k < p.count; k++) {
        var y = p.getY(k), q = 1 + (r() - .5) * .4; p.setXYZ(k, p.getX(k) * q, y > 0 ? y * .3 : y * 1.6 * (0.55 + r() * .6), p.getZ(k) * q);
        if (y > 0) c.setRGB(.12 + r() * .08, .3 + r() * .14, .08 + r() * .04); else c.setRGB(.2 + r() * .08, .15 + r() * .05, .1);
        col.push(c.r, c.g, c.b);
      }
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return keep(g);
    })();
    var islMat = keep(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    call(ctx, 'replaceIslands', function (THREE_, r, size) { var g = new THREE_.Group(), m = new THREE_.Mesh(islGeo, islMat); m.scale.set(size * .6, size * .38, size * .6); m.rotation.y = r() * 6; g.add(m); return g; });
    var cloudGeo = keep(new T.IcosahedronGeometry(1, 1)), cloudMat = keep(new T.MeshBasicMaterial({ color: new T.Color(1.0, .98, .85), transparent: true, opacity: .32, depthWrite: false, fog: false }));
    call(ctx, 'replaceClouds', function (THREE_, r) { var g = new THREE_.Group(), m = new THREE_.Mesh(cloudGeo, cloudMat), s = 300 + r() * 420; m.scale.set(s, s * .2, s * .9); g.add(m); return g; });
    if (CLEAN) { if (ctx.islands) ctx.islands.visible = false; if (ctx.clouds) ctx.clouds.visible = false; }

    /* ---------- jungle floor ---------- */
    var gMat = keep(new T.ShaderMaterial({ vertexShader: GR_VS, fragmentShader: GR_FS, fog: false, uniforms: {
      uT: { value: 0 }, uSun: { value: new T.Vector3(.3, .8, .4) }, uFog: { value: new T.Color(.5, .62, .46) }, uFogR: { value: new T.Vector2(2600, 18000) } } }));
    /* static terrain: grid over the path bbox + padding, y = nearest path point - DROP, box-blurred; sloped skirt beyond the edge */
    var groundY = function () { return PL ? path[0].p[1] - DROP : -DROP; };
    function buildTerrain() {
      var N = 200, W = N + 1, PAD = 12000, CS = 2000, RMAX = 8, k, ix, iz, pass, s, c, ax, az, minX = 1e30, maxX = -1e30, minZ = 1e30, maxZ = -1e30, bucket = {}, q, key;
      for (k = 0; k < PL; k++) { q = path[k].p; if (q[0] < minX) minX = q[0]; if (q[0] > maxX) maxX = q[0]; if (q[2] < minZ) minZ = q[2]; if (q[2] > maxZ) maxZ = q[2]; }
      if (!PL) { minX = maxX = minZ = maxZ = 0; }
      function cxOf(x) { return Math.floor((x - minX) / CS); }
      function czOf(z) { return Math.floor((z - minZ) / CS); }
      var GW = cxOf(maxX) + 1, GH = czOf(maxZ) + 1;
      for (k = 0; k < PL; k++) { q = path[k].p; key = czOf(q[2]) * GW + cxOf(q[0]); (bucket[key] = bucket[key] || []).push(k); }
      function cellB(i, j) { return (i < 0 || j < 0 || i >= GW || j >= GH) ? null : bucket[j * GW + i]; }
      function nearestY(x, z) {
        var cx = cxOf(x), cz = czOf(z), best = 1e30, by = 0, found = false, r, dx, dz, st, b, j, d;
        for (r = 0; r <= RMAX; r++) {
          for (dx = -r; dx <= r; dx++) {
            st = Math.abs(dx) === r ? 1 : 2 * r;
            for (dz = -r; dz <= r; dz += st) {
              b = cellB(cx + dx, cz + dz); if (!b) continue;
              for (j = 0; j < b.length; j++) { q = path[b[j]].p; d = (q[0] - x) * (q[0] - x) + (q[2] - z) * (q[2] - z); if (d < best) { best = d; by = q[1]; found = true; } }
            }
          }
          if (found && (r * CS) * (r * CS) >= best) return by;
        }
        if (found) return by;
        for (j = 0; j < PL; j++) { q = path[j].p; d = (q[0] - x) * (q[0] - x) + (q[2] - z) * (q[2] - z); if (d < best) { best = d; by = q[1]; } }
        return by;
      }
      var mnX = minX - PAD, mnZ = minZ - PAD, spX = (maxX - minX + 2 * PAD) / N, spZ = (maxZ - minZ + 2 * PAD) / N, H = new Float32Array(W * W), tmp, pos = [], ind = [], minH = 1e30;
      for (iz = 0; iz < W; iz++) for (ix = 0; ix < W; ix++) H[iz * W + ix] = nearestY(mnX + ix * spX, mnZ + iz * spZ) - DROP;
      for (pass = 0; pass < 3; pass++) {
        tmp = new Float32Array(W * W);
        for (iz = 0; iz < W; iz++) for (ix = 0; ix < W; ix++) {
          s = 0; c = 0;
          for (az = iz - 1; az <= iz + 1; az++) for (ax = ix - 1; ax <= ix + 1; ax++) { s += H[Math.min(N, Math.max(0, az)) * W + Math.min(N, Math.max(0, ax))]; c++; }
          tmp[iz * W + ix] = s / c;
        }
        H = tmp;
      }
      var HF = H; groundY = function (x, z) { var fx = Math.min(N - 1e-3, Math.max(0, (x - mnX) / spX)), fz = Math.min(N - 1e-3, Math.max(0, (z - mnZ) / spZ)), x0 = Math.floor(fx), z0 = Math.floor(fz), tx = fx - x0, tz = fz - z0, i0 = z0 * W + x0;
        return (HF[i0] * (1 - tx) + HF[i0 + 1] * tx) * (1 - tz) + (HF[i0 + W] * (1 - tx) + HF[i0 + W + 1] * tx) * tz; };
      for (iz = 0; iz < W; iz++) for (ix = 0; ix < W; ix++) { var hy = H[iz * W + ix]; if (hy < minH) minH = hy; pos.push(mnX + ix * spX, hy, mnZ + iz * spZ); }
      function idxOf(x, z) { return z * W + x; }
      /* perimeter loop of the grid, then the outer skirt ring pushed far out and slightly below the lowest terrain */
      var perim = [], m, P, OB, cxw = mnX + N * spX * .5, czw = mnZ + N * spZ * .5, ox, oz;
      for (ix = 0; ix < N; ix++) perim.push(idxOf(ix, 0));
      for (iz = 0; iz < N; iz++) perim.push(idxOf(N, iz));
      for (ix = N; ix > 0; ix--) perim.push(idxOf(ix, N));
      for (iz = N; iz > 0; iz--) perim.push(idxOf(0, iz));
      P = perim.length; OB = W * W;
      for (m = 0; m < P; m++) { ox = cxw + (pos[perim[m] * 3] - cxw) * 6; oz = czw + (pos[perim[m] * 3 + 2] - czw) * 6; pos.push(ox, minH - 300, oz); }
      /* triangles are wound so the normal points up (y+) */
      function tri(a, b, c3) {
        var yc = (pos[b * 3 + 2] - pos[a * 3 + 2]) * (pos[c3 * 3] - pos[a * 3]) - (pos[b * 3] - pos[a * 3]) * (pos[c3 * 3 + 2] - pos[a * 3 + 2]);
        if (yc < 0) { var t = b; b = c3; c3 = t; }
        ind.push(a, b, c3);
      }
      for (iz = 0; iz < N; iz++) for (ix = 0; ix < N; ix++) {
        var A = idxOf(ix, iz), B = idxOf(ix, iz + 1), C = idxOf(ix + 1, iz), D = idxOf(ix + 1, iz + 1);
        tri(A, B, C); tri(B, D, C);
      }
      for (m = 0; m < P; m++) { var m2 = (m + 1) % P, a = perim[m], b2 = perim[m2], oa = OB + m, ob = OB + m2; tri(a, b2, ob); tri(a, ob, oa); }
      var tg = new T.BufferGeometry(); tg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); tg.setIndex(ind);
      return keep(tg);
    }
    var ground = new T.Mesh(buildTerrain(), gMat); ground.frustumCulled = false; ground.renderOrder = -1; ctx.add(ground);
    var frame = 0;

    /* ---------- canopy leaf clumps + tree trunks (instanced) along the valley floor ---------- */
    function floorPos(idx, latMin, latMax) {
      var pt = path[Math.min(PL - 1, idx)], side = rnd() < .5 ? -1 : 1, lat = (latMin + rnd() * (latMax - latMin)) * side;
      return [pt.p[0] + pt.r[0] * lat, pt.p[1] - DROP, pt.p[2] + pt.r[2] * lat, pt];
    }
    /* ---------- real CC0 nature (Kenney Nature Kit + Poly Haven plants) via NatureKit ---------- */
    var NAT = window.NatureKit && window.NaturePacks && NaturePacks.kenney_nature, nat = null;
    if (NAT) {
      var JP = { leafsGreen: 0x52a032, leafsDark: 0x2f7424, grass: 0x5fa636, woodBark: 0x5e4129, woodBarkDark: 0x4a3322, wood: 0x6e4d31, dirt: 0x4d3623, dirtDark: 0x3c2a1c, stone: 0x77776c, stoneDark: 0x55554d, colorRed: 0xc8323a, colorYellow: 0xf2b43a, colorPurple: 0x9a5bd6, colorTan: 0xd9a066, colorWhite: 0xe8e8e0 };
      var KP = 'kenney_nature', PH = 'ph_plants';
      nat = NatureKit.scatter(ctx, { path: path, groundY: groundY, seed: 4242, chunks: 10, far: 17000, items: [
        { pack: KP, palette: JP, palKey: 'jungle', ids: ['tree_palmDetailedTall', 'tree_palmTall', 'tree_palmBend', 'tree_palmDetailedShort'], n: 420, h: [1500, 3200], lat: [1500, 9000], bias: 1.4, sway: .012, jitter: .35 },
        { pack: KP, palette: JP, palKey: 'jungle', ids: ['tree_fat', 'tree_detailed', 'tree_oak', 'tree_default'], n: 300, h: [1800, 3600], lat: [2600, 11000], sway: .006, jitter: .4 },
        { pack: KP, palette: JP, palKey: 'jungle', ids: ['plant_bushLarge', 'plant_bushDetailed', 'plant_bush', 'plant_bushLargeTriangle'], n: 700, h: [200, 520], lat: [1300, 8000], sway: .04, jitter: .35 },
        { pack: KP, palette: JP, palKey: 'jungle', ids: ['plant_flatTall', 'plant_flatShort', 'grass_large', 'grass_leafsLarge', 'crops_bambooStageB'], n: 900, h: [120, 420], lat: [1200, 7000], sway: .08, jitter: .3 },
        { pack: KP, palette: JP, palKey: 'jungle', ids: ['log_large', 'stump_oldTall', 'rock_largeA', 'rock_largeB', 'rock_tallA', 'mushroom_redGroup', 'mushroom_tanGroup'], n: 260, h: [90, 500], lat: [1300, 8000], sink: .08, tilt: .2, sway: 0, jitter: .3 },
        { pack: KP, palette: JP, palKey: 'jungle', ids: ['flower_redA', 'flower_yellowA', 'flower_purpleA'], n: 400, h: [50, 120], lat: [1200, 5000], sway: .1 },
        { pack: PH, ids: ['fern_a', 'fern_d', 'fern_a', 'fern_b'], n: 420, h: [180, 420], lat: [1200, 6000], sway: .05, jitter: .25 },
        { pack: PH, ids: ['calathea_d', 'calathea_d', 'calathea_b'], n: 160, h: [160, 380], lat: [1200, 4500], sway: .05, jitter: .2 },
        { pack: PH, ids: ['shrub_b', 'shrub_d'], n: 70, h: [300, 700], lat: [1400, 6000], sway: .03, jitter: .25 }
      ] });
    }
    var NC = NAT ? 0 : 760, canG = keep(window.JungleKit && JungleKit.canopy ? JungleKit.canopy(prng(31)) : window.JungleKit ? window.JungleKit.leafClump(56, prng(31)) : new T.IcosahedronGeometry(1, 1)), canM = keep(new T.MeshLambertMaterial(window.JungleKit ? { vertexColors: true } : { flatShading: true })), cans = new T.InstancedMesh(canG, canM, NC), dm = new T.Object3D(), col = new T.Color();
    var greens = [[.07, .22, .07], [.12, .32, .08], [.2, .42, .1], [.05, .17, .08], [.3, .5, .12], [.1, .28, .16]];
    var JT = window.JungleKit && JungleKit.treeTrunk, NT = JT ? NC : Math.floor(NC / 2), trG = keep(JT ? JungleKit.treeTrunk(prng(57)) : new T.CylinderGeometry(.55, 1, 1, 6)), trM = keep(new T.MeshLambertMaterial(JT ? { vertexColors: true } : { color: 0x4a3524, flatShading: true })), trs = new T.InstancedMesh(trG, trM, NT);
    var ti = 0;
    for (i = 0; i < NC && PL > 4; i++) {
      var idx = Math.floor((i / NC) * PL + rnd() * 1.3), fp = floorPos(idx, 2400, 9000), th = 700 + rnd() * 1300, cs = 380 + rnd() * 560;
      if (JT) { var tw = (60 + rnd() * 70) / .06; dm.position.set(fp[0], fp[1] - 40, fp[2]); dm.scale.set(tw, th + cs * .25, tw); dm.rotation.set(0, rnd() * 6, 0); dm.updateMatrix(); trs.setMatrixAt(ti++, dm.matrix); }
      else if (i % 2 === 0 && ti < NT) { dm.position.set(fp[0], fp[1] + th * .5, fp[2]); dm.scale.set(60 + rnd() * 70, th, 60 + rnd() * 70); dm.rotation.set(0, rnd() * 6, 0); dm.updateMatrix(); trs.setMatrixAt(ti++, dm.matrix); }
      dm.position.set(fp[0], fp[1] + th + cs * .2, fp[2]); if (JT) { dm.scale.set(cs * 1.35, cs * (.8 + rnd() * .3), cs * 1.35); dm.rotation.set(rnd() * .15, rnd() * 6, rnd() * .15); } else { dm.scale.set(cs, cs * (.5 + rnd() * .3), cs); dm.rotation.set(rnd(), rnd() * 6, rnd() * .3); } dm.updateMatrix();
      cans.setMatrixAt(i, dm.matrix); var gc = greens[Math.floor(rnd() * greens.length)]; col.setRGB(gc[0] * (.8 + rnd() * .5), gc[1] * (.8 + rnd() * .5), gc[2] * (.8 + rnd() * .5)); if (JT) col.setRGB(.7 + col.r, .7 + col.g, .7 + col.b * .5); cans.setColorAt(i, col);
    }
    for (; ti < NT; ti++) { dm.position.set(0, -1e5, 0); dm.scale.set(1, 1, 1); dm.updateMatrix(); trs.setMatrixAt(ti, dm.matrix); }
    cans.instanceMatrix.needsUpdate = true; if (cans.instanceColor) cans.instanceColor.needsUpdate = true; trs.instanceMatrix.needsUpdate = true; cans.frustumCulled = false; trs.frustumCulled = false; ctx.add(cans); ctx.add(trs);

    /* ---------- grass tufts (crossed blade cards, instanced) ---------- */
    var bladeG = (function () {
      var pos = [], cl = [], k, a;
      for (k = 0; k < 3; k++) {
        a = k * PI / 3; var cx = Math.cos(a), sz = Math.sin(a);
        [[-1, 0, 0], [1, 0, 0], [0, 1, 0]].forEach(function (v) { var x = v[0] * .5, y = v[1]; pos.push(x * cx, y, x * sz); cl.push(v[1] ? .7 : .25, v[1] ? 1 : .55, v[1] ? .3 : .15); });
        [[-1, 0, 0], [0, 1, 0], [-.18, 1, 0]].forEach(function (v) { });
      }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); g.computeVertexNormals(); return keep(g);
    })();
    var NG = 2600, grM = keep(new T.MeshLambertMaterial({ vertexColors: true })), grass = new T.InstancedMesh(bladeG, grM, NG);
    for (i = 0; i < NG && PL > 4; i++) {
      var gp = floorPos(Math.floor(rnd() * PL), 300, 8000), gs = 110 + rnd() * 240;
      dm.position.set(gp[0], gp[1], gp[2]); dm.scale.set(gs * (.8 + rnd() * .8), gs * (.9 + rnd() * .9), gs * .3); dm.rotation.set(0, rnd() * 6, 0); dm.updateMatrix(); grass.setMatrixAt(i, dm.matrix);
      col.setRGB(.5 + rnd() * .6, .7 + rnd() * .5, .35 + rnd() * .3); grass.setColorAt(i, col);
    }
    grass.instanceMatrix.needsUpdate = true; if (grass.instanceColor) grass.instanceColor.needsUpdate = true; grass.frustumCulled = false; ctx.add(grass);

    /* ---------- falling leaves + rising spirit motes ---------- */
    function pts(n, fs, px, fall, box, seed) {
      var r = prng(seed), a = new Float32Array(n * 4), k;
      for (k = 0; k < n; k++) { a[k * 4] = r(); a[k * 4 + 1] = r(); a[k * 4 + 2] = r(); a[k * 4 + 3] = r(); }
      var g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aS', new T.BufferAttribute(a, 4));
      var m = keep(new T.ShaderMaterial({ vertexShader: PT_VS, fragmentShader: fs, transparent: true, depthWrite: false, fog: false, blending: fs === MOTE_FS ? T.AdditiveBlending : T.NormalBlending,
        uniforms: { uT: { value: 0 }, uCam: { value: new T.Vector3() }, uPx: { value: px }, uFall: { value: fall }, uBox: { value: box } } }));
      var p = new T.Points(g, m); p.frustumCulled = false; ctx.add(p); return m;
    }
    var leafM = pts(220, LEAF_FS, 15, -1, 6000, 5), moteM = pts(CLEAN ? 0 : 180, MOTE_FS, 14, .6, 7000, 9);

    /* ---------- sacred runes + stone braziers on the ramp rims ---------- */
    var RIMW = 836 + 30, RIMH = 999, rd = [], rc = [], rph = [], lq = prng(404), STEP = 2;
    for (i = 1; i < (CLEAN ? 1 : PL - 1); i += STEP) {
      var q = path[i], s2;
      for (s2 = -1; s2 <= 1; s2 += 2) { rd.push(q.p[0] + q.r[0] * RIMW * s2, q.p[1] + RIMH + 6, q.p[2] + q.r[2] * RIMW * s2); if (lq() < .5) rc.push(1.0, .8, .3); else rc.push(.3, 1.0, .9); rph.push(lq() * 40); }
    }
    var rg = keep(new T.BufferGeometry()); rg.setAttribute('position', new T.Float32BufferAttribute(rd, 3)); rg.setAttribute('ph', new T.Float32BufferAttribute(rph, 1)); rg.setAttribute('col', new T.Float32BufferAttribute(rc, 3));
    var rMat = keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, uniforms: { uT: { value: 0 } },
      vertexShader: 'uniform float uT; attribute float ph; attribute vec3 col; varying float vF; varying vec3 vC; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; vF = .7+.3*sin(uT*2.2+ph*3.0); vC = col; gl_PointSize = clamp(2200.0/-mv.z, 3.0, 26.0)*vF; }',
      fragmentShader: 'varying float vF; varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2.0; float a=pow(max(1.0-r,0.0),1.7); float core=pow(max(1.0-r*2.2,0.0),2.0); gl_FragColor=vec4(vC*(1.6*a+2.0*core)*vF, a*.9); }' }));
    var runes = new T.Points(rg, rMat); runes.frustumCulled = false; ctx.add(runes);
    var NP = rd.length / 3, pilG = keep(new T.BoxGeometry(16, 90, 16)), pilM = keep(new T.MeshLambertMaterial({ color: 0x6f6d62, flatShading: true })), orbG = keep(new T.IcosahedronGeometry(9, 0)), orbM = keep(new T.MeshBasicMaterial({ color: new T.Color(2.0, 1.6, .5), fog: false }));
    var pil = new T.InstancedMesh(pilG, pilM, NP), orb = new T.InstancedMesh(orbG, orbM, NP);
    for (i = 0; i < NP; i++) {
      dm.rotation.set(0, lq() * 6, 0); dm.scale.set(1, 1, 1); dm.position.set(rd[i * 3], rd[i * 3 + 1] - 40, rd[i * 3 + 2]); dm.updateMatrix(); pil.setMatrixAt(i, dm.matrix);
      dm.position.set(rd[i * 3], rd[i * 3 + 1] + 14, rd[i * 3 + 2]); dm.updateMatrix(); orb.setMatrixAt(i, dm.matrix);
    }
    pil.frustumCulled = false; orb.frustumCulled = false; ctx.add(pil); ctx.add(orb);

    /* ---------- props (Quechua shrines, gods, ruins, flora) ---------- */
    var P = window.AndesProps || [], by = {}, pk = window.SkyPropKit;
    P.forEach(function (p) { (by[p.cat] = by[p.cat] || []).push(p); });
    var CFG = { island: { n: 44, lat: [1900, 5600], dy: [-1500, -350], tg: [650, 1300], earth: 1 }, far: { n: 7, lat: [9000, 14000], dy: [-1500, -1500], tg: [4500, 7000] },
      hero: { n: 12, lat: [3300, 6800], dy: [-1500, -700], tg: [1900, 3400], earth: 1 }, sky: { n: 20, lat: [1700, 5200], dy: [250, 1500], tg: [500, 1100] } };
    var props = [], updaters = [], pq = [], grow = [], pqi = 0;
    if (!CLEAN && pk && PL > 4) Object.keys(CFG).forEach(function (cat) {
      var list = by[cat]; if (!list || !list.length) return; var c = CFG[cat], bag = [], k;
      for (k = 0; k < c.n; k++) {
        if (!bag.length) bag = list.slice().sort(function () { return rnd() - .5; });
        var def = bag.pop(); pq.push(mkJob(def, c, k, Math.floor(rnd() * 1e9), rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd()));
      }
    });
    function mkJob(def, c, k, seed, r1, r2, r3, r4, r5, r6, r7) { return function () {
        var o, i0 = 0, rr = [r1, r2, r3, r4, r5, r6, r7], rnd = function () { return rr[i0++ % 7]; };
        try { o = def.build(T, pk.rng(seed)); } catch (e) { console.error('andes prop ' + def.id, e); return; }
        var idx = Math.min(PL - 1, Math.floor((k + rnd() * .9) / c.n * PL)), pt = path[idx], side = rnd() < .5 ? -1 : 1, lat = c.lat[0] + rnd() * (c.lat[1] - c.lat[0]);
        var sc = (c.tg[0] + rnd() * (c.tg[1] - c.tg[0])) / (def.size || 400); o.scale.multiplyScalar(sc);
        var py = pt.p[1] + c.dy[0] + rnd() * (c.dy[1] - c.dy[0]), px = pt.p[0] + pt.r[0] * lat * side, pz = pt.p[2] + pt.r[2] * lat * side;
        o.position.set(px, py, pz); o.rotation.y = rnd() * PI * 2; ctx.add(o); props.push(o);
        if (c.earth && py > pt.p[1] - DROP + 120) { /* floating earth chunk under props that hover above the floor */
          var e = new T.Mesh(islGeo, islMat), er = (def.size || 400) * sc * .55 + 300; e.scale.set(er, er * .55, er); e.position.set(px, py - er * .05, pz); e.rotation.y = rnd() * 6; ctx.add(e); props.push(e);
        }
        o.traverse(function (m) { if (m.userData && typeof m.userData.update === 'function') updaters.push(m); });
        o.userData.__fs = o.scale.clone(); o.userData.__b = -1; o.scale.multiplyScalar(.001); grow.push(o);
    }; }

    var bd = null;
    if (!CLEAN && window.JungleBackdrop && PL) { var mnY = 1e9, sx = 0, sz = 0; for (i = 0; i < PL; i++) { mnY = Math.min(mnY, path[i].p[1]); sx += path[i].p[0]; sz += path[i].p[2]; }
      bd = JungleBackdrop.build({ center: new T.Vector3(sx / PL, 0, sz / PL), radius: 22000, baseY: mnY - DROP - 200, seed: 7, fogColor: (ctx.fog && ctx.fog.color) ? ctx.fog.color.clone() : new T.Color(.5, .62, .46) }); ctx.add(bd.group); }
    ctx.addAnimated(function (t, dt) {
      if (!alive) return; frame++; if (nat) nat.update(cam, t); if (bd) bd.update(cam.position, t);
      if (pqi < pq.length) { var t0 = performance.now(); while (pqi < pq.length && performance.now() - t0 < 3) pq[pqi++](); }
      for (var gi = grow.length - 1; gi >= 0; gi--) { var go = grow[gi]; if (go.userData.__b < 0) go.userData.__b = t; var gk = Math.min(1, (t - go.userData.__b) / .7), ge = 1 - Math.pow(1 - gk, 3); go.scale.copy(go.userData.__fs).multiplyScalar(.001 + .999 * ge); if (gk >= 1) grow.splice(gi, 1); }
      gMat.uniforms.uT.value = t; leafM.uniforms.uT.value = t; moteM.uniforms.uT.value = t; rMat.uniforms.uT.value = t;
      leafM.uniforms.uCam.value.copy(cam.position); moteM.uniforms.uCam.value.copy(cam.position);
      if (ctx.fog && ctx.fog.color) gMat.uniforms.uFog.value.copy(ctx.fog.color);
      for (var u = 0; u < updaters.length; u++) updaters[u].userData.update(t, dt);
    });

    if (window.AndesAudio) window.AndesAudio.start();
    return function () {
      alive = false; if (window.AndesAudio) window.AndesAudio.stop(); if (nat) nat.dispose(); if (bd) bd.dispose();
      made.forEach(function (g) { try { g.dispose(); } catch (e) {} });
      props.forEach(function (o) { o.traverse(function (m) { if (m.geometry && m.geometry !== islGeo) m.geometry.dispose(); }); });
    };
  }
  (window.ThemePack = window.ThemePack || []).push({ id: 'andes', name: 'Apu Spirit Ruins (Quechua)', apply: themeAndes });
})();
