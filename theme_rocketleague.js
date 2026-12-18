(function () {
  'use strict';
  var T = THREE, PI = Math.PI, S3 = Math.sqrt(3);
  var BLUE = [0.12, 0.6, 1.0], ORANGE = [1.0, 0.5, 0.08];

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); if (!g) return null; return { c: c, g: g, w: w, h: h }; } catch (e) { return null; }
  }
  function hash(a, b) { var n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); }
  function sm(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  // tileable value noise on a (pw x ph) lattice
  function vnoise(x, y, pw, ph) {
    var xi = Math.floor(x), yi = Math.floor(y), fx = sm(x - xi), fy = sm(y - yi);
    var x0 = ((xi % pw) + pw) % pw, x1 = (x0 + 1) % pw, y0 = ((yi % ph) + ph) % ph, y1 = (y0 + 1) % ph;
    var a = hash(x0, y0), b = hash(x1, y0), c = hash(x0, y1), d = hash(x1, y1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function mkTex(o, srgb, rx, ry) {
    if (!o) return null;
    var t = new T.CanvasTexture(o.c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    if (rx) t.repeat.set(rx, ry || rx);
    if (srgb !== false) { try { t.colorSpace = T.SRGBColorSpace; } catch (e) {} }
    t.anisotropy = 8; t.needsUpdate = true; return t;
  }

  /* ---------------- ramp textures: bevelled hex cells, recessed with bright rims ---------------- */
  function rampTextures() {
    var W = 256, H = 512, col = cv(W, H), nor = cv(W, H), ro = cv(W, H), em = cv(W, H);
    if (!col || !nor || !ro || !em) return null;
    var ids = [col, nor, ro, em].map(function (o) { return o.g.createImageData(W, H); });
    var hgt = new Float32Array(W * H), cd = ids[0].data, rd = ids[2].data, ed = ids[3].data;
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var ux = x / W * 3, uy = y / H * 3 * S3;
      var ax = Math.round(ux / 3) * 3, ay = Math.round(uy / S3) * S3, dxa = ux - ax, dya = uy - ay;
      var bx = Math.floor(ux / 3) * 3 + 1.5, byj = Math.floor(uy / S3 - 0.5), by = (byj + 0.5) * S3, dxb = ux - bx, dyb = uy - by;
      var ha = Math.max(Math.abs(dya), 0.866 * Math.abs(dxa) + 0.5 * Math.abs(dya));
      var hb = Math.max(Math.abs(dyb), 0.866 * Math.abs(dxb) + 0.5 * Math.abs(dyb));
      var hh, type, jj;
      if (ha < hb) { hh = ha; type = 0; jj = ((Math.round(uy / S3) % 3) + 3) % 3; } else { hh = hb; type = 1; jj = ((byj % 3) + 3) % 3; }
      var e = hh / 0.866, ch = hash(type * 7 + 1, jj * 3 + 2);
      var hv, zone;
      if (e < 0.78) { hv = 0.25; zone = 0; }
      else if (e < 0.9) { hv = 0.25 + 0.75 * sm((e - 0.78) / 0.12); zone = 1; }
      else if (e < 0.96) { hv = 1; zone = 2; }
      else { hv = 1 - 0.7 * sm((e - 0.96) / 0.04); zone = 3; }
      var n1 = vnoise(x / 8, y / 8, 32, 64), n2 = vnoise(x / 2, y / 2, 128, 256);
      hv += (n2 - 0.5) * 0.04;
      hgt[y * W + x] = hv * 255;
      var i = (y * W + x) * 4;
      // base colour
      var lit = ch < 0.22, scuff = 0.8 + 0.4 * n1;
      var r, g, b;
      if (zone === 0) { r = 10 + ch * 6; g = 14 + ch * 8; b = 36 + ch * 14; if (lit) { r += 10; b += 18; } }
      else if (zone === 1) { r = 28; g = 36; b = 84; }
      else if (zone === 2) { r = 62; g = 74; b = 140; }
      else { r = 5; g = 6; b = 16; }
      cd[i] = r * scuff; cd[i + 1] = g * scuff; cd[i + 2] = b * scuff; cd[i + 3] = 255;
      var rg = zone === 0 ? 34 + n1 * 40 : zone === 3 ? 140 : 80 + n1 * 70;
      rd[i] = 255; rd[i + 1] = rg; rd[i + 2] = 255; rd[i + 3] = 255;
      // emissive: bright rim on the inner bevel foot, team colour flows blue (centre) -> orange (tile edge)
      var tw = 0.5 + 0.5 * Math.cos(x / W * 2 * PI), tr = 0, tg = 0, tb = 0;
      var bw = 1 - tw; // 1 at centre = blue
      var cr = ORANGE[0] * tw + BLUE[0] * bw, cgc = ORANGE[1] * tw + BLUE[1] * bw, cb = ORANGE[2] * tw + BLUE[2] * bw;
      var rim = 0, fillv = 0;
      if (e > 0.74 && e < 0.84) rim = 1 - Math.abs(e - 0.79) / 0.05;
      if (rim < 0) rim = 0;
      var on = ch < 0.4 ? 1 : 0.28;
      if (zone === 0 && lit) fillv = 0.1;
      if (zone === 2 && ch > 0.8) fillv = 0.12;
      var ev = (rim * on * 1.0 + fillv) * 255;
      ed[i] = cr * ev; ed[i + 1] = cgc * ev; ed[i + 2] = cb * ev; ed[i + 3] = 255;
    }
    var nd = ids[1].data, k = 2.6;
    for (var y2 = 0; y2 < H; y2++) for (var x2 = 0; x2 < W; x2++) {
      var l = hgt[y2 * W + (x2 + W - 1) % W], rr = hgt[y2 * W + (x2 + 1) % W], u = hgt[((y2 + H - 1) % H) * W + x2], d = hgt[((y2 + 1) % H) * W + x2];
      var nx = (l - rr) / 255 * k, ny = (u - d) / 255 * k, il = 1 / Math.sqrt(nx * nx + ny * ny + 1), j = (y2 * W + x2) * 4;
      nd[j] = (nx * il * 0.5 + 0.5) * 255; nd[j + 1] = (ny * il * 0.5 + 0.5) * 255; nd[j + 2] = (il * 0.5 + 0.5) * 255; nd[j + 3] = 255;
    }
    col.g.putImageData(ids[0], 0, 0); nor.g.putImageData(ids[1], 0, 0); ro.g.putImageData(ids[2], 0, 0); em.g.putImageData(ids[3], 0, 0);
    return { col: col, nor: nor, ro: ro, em: em };
  }

  /* ---------------- ball texture (equirect): dark panels + glowing seams ---------------- */
  function ballTextures() {
    var W = 512, H = 256, col = cv(W, H), em = cv(W, H);
    if (!col || !em) return null;
    var g = col.g, q = em.g;
    g.fillStyle = '#0b1030'; g.fillRect(0, 0, W, H); q.fillStyle = '#000'; q.fillRect(0, 0, W, H);
    var R = 22, sx = R * 1.5, sy = R * S3;
    for (var j = -1; j < H / sy + 1; j++) for (var i = -1; i < W / sx + 1; i++) {
      var cx = i * sx, cy = (j + (i & 1 ? 0.5 : 0)) * sy, sh = hash(i, j);
      g.beginPath();
      for (var s = 0; s < 6; s++) { var a = s * PI / 3; var px = cx + Math.cos(a) * R * 0.9, py = cy + Math.sin(a) * R * 0.9; if (s) g.lineTo(px, py); else g.moveTo(px, py); }
      g.closePath(); g.fillStyle = sh < 0.5 ? '#16204f' : sh < 0.8 ? '#1d2a66' : '#2a1a58'; g.fill();
      q.beginPath();
      for (var s2 = 0; s2 < 6; s2++) { var a2 = s2 * PI / 3; var px2 = cx + Math.cos(a2) * R * 0.94, py2 = cy + Math.sin(a2) * R * 0.94; if (s2) q.lineTo(px2, py2); else q.moveTo(px2, py2); }
      q.closePath(); q.lineWidth = 2.2; q.strokeStyle = sh < 0.5 ? '#2fb4ff' : '#ff8a22'; q.stroke();
    }
    return { col: col, em: em };
  }

  /* ---------------- geometry helpers ---------------- */
  function mergeGeos(list) {
    var n = 0, i; for (i = 0; i < list.length; i++) n += list[i].attributes.position.count;
    var P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), o = 0;
    for (i = 0; i < list.length; i++) {
      var g = list[i], c = g.attributes.position.count;
      P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); C.set(g.attributes.color.array, o * 3); o += c; g.dispose();
    }
    var m = new T.BufferGeometry();
    m.setAttribute('position', new T.BufferAttribute(P, 3)); m.setAttribute('normal', new T.BufferAttribute(N, 3)); m.setAttribute('color', new T.BufferAttribute(C, 3));
    return m;
  }
  var _m4 = new T.Matrix4();
  function boxM(list, cx, cy, cz, sx, sy, sz, a, b, col) {
    var g = new T.BoxGeometry(sx, sy, sz).toNonIndexed();
    if (a) { _m4.makeBasis(new T.Vector3(a[0], 0, a[2]), new T.Vector3(0, 1, 0), new T.Vector3(b[0], 0, b[2])); _m4.setPosition(cx, cy, cz); } else _m4.makeTranslation(cx, cy, cz);
    g.applyMatrix4(_m4);
    var n = g.attributes.position.count, C = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) { C[i * 3] = col[0]; C[i * 3 + 1] = col[1]; C[i * 3 + 2] = col[2]; }
    g.setAttribute('color', new T.BufferAttribute(C, 3)); list.push(g);
  }
  function pAt(ctx, i, lat, up) {
    var q = ctx.path[Math.max(0, Math.min(ctx.path.length - 1, i))];
    return [q.p[0] + q.r[0] * lat, q.p[1] + q.r[1] * lat + up, q.p[2] + q.r[2] * lat];
  }
  function addMesh(ctx, m) { call(ctx, 'add', m); return m; }

  /* ---------------- shaders ---------------- */
  var BEAM_VS = 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }';
  var BEAM_FS = 'uniform vec3 color; uniform float time; uniform float opacity; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float along=1.0-vUv.y; float f=abs(dot(normalize(vN),normalize(vV))); float soft=pow(f,1.6); float fade=smoothstep(0.0,0.06,along)*pow(max(1.0-along,0.0),1.35); float dust=0.85+0.15*sin(along*38.0-time*0.7+vUv.x*12.0); gl_FragColor=vec4(color*soft*fade*dust*opacity,1.0); }';
  var NET_VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }';
  var NET_FS = 'uniform vec3 color; uniform float time; uniform vec2 cells; varying vec2 vUv; void main(){ vec2 p=vUv*cells; vec2 gq=abs(fract(p+vec2(p.y*0.0))-0.5); vec2 d=abs(fract(vec2(p.x+p.y,p.x-p.y)*0.5)-0.5); float l=1.0-smoothstep(0.0,0.07,min(d.x,d.y)); float sweep=0.5+0.5*sin(vUv.x*6.0+vUv.y*4.0-time*1.6); float a=l*(0.55+0.9*sweep)+0.05; gl_FragColor=vec4(color*a,1.0); }';
  var SP_VS = 'uniform float time; uniform vec3 cam; uniform float range; attribute vec4 seed; attribute vec3 pcol; varying vec3 vC; varying float vA; void main(){ vec3 b=position; float fall=seed.w; vec3 q=b; q.y=b.y-time*fall; q.x+=sin(time*0.7+seed.x*6.28)*60.0; q.z+=cos(time*0.6+seed.y*6.28)*60.0; vec3 o=mod(q-cam+range*0.5,range)-range*0.5; vec3 wp=cam+o; vec4 mv=viewMatrix*vec4(wp,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(seed.z*900.0/max(1.0,-mv.z),1.0,14.0); float tw=0.6+0.4*sin(time*6.0+seed.x*40.0); vC=pcol*tw; vA=smoothstep(range*0.5,range*0.3,length(o)); }';
  var SP_FS = 'varying vec3 vC; varying float vA; void main(){ vec2 c=gl_PointCoord-0.5; float d=length(c); if(d>0.5) discard; gl_FragColor=vec4(vC*vA*(1.0-d*1.4)*1.8,1.0); }';

  function themeRL(ctx) {
    var rnd = ctx.rnd || Math.random, disposables = [], tx = rampTextures();
    function dis(o) { disposables.push(o); return o; }
    call(ctx, 'setSky', [0.012, 0.02, 0.1], [0.1, 0.07, 0.32], [0.3, 0.12, 0.5], 0.5);
    call(ctx, 'setEnv', 2.0);
    call(ctx, 'setLights', { hemi: 0.5, sun: 0.55, sunColor: 0xa8c4ff, hemiSky: 0x4a50ff, hemiGround: 0xff7a22 });
    call(ctx, 'setTone', 1.1, 'aces');
    call(ctx, 'recolorRamps', [0xffffff], 0.8, 1.15);
    call(ctx, 'rimColor', 0x2ab4ff);
    try { if (ctx.rimMat && ctx.rimMat.color) ctx.rimMat.color.multiplyScalar(3.2); } catch (e) {}
    call(ctx, 'streakColor', 0x4cc8ff);
    call(ctx, 'setHud', { font: '"Impact","Arial Black",sans-serif', accent: '#2ab4ff', accent2: '#ff8a1e', text: '#ffffff' });
    call(ctx, 'setPost', { bloom: 1.45, bloomThreshold: 0.55, saturation: 1.22, contrast: 1.12, exposure: 1.05, tint: [0.95, 1.0, 1.09], lift: [0.025, 0.0, 0.05], vignette: 0.44, grain: 0.025, aberration: 0.0024, speedBlur: 0.3, rays: 0.9 });
    call(ctx, 'setGodRays', 0.9, [0.72, 0.86, 1.0]);
    call(ctx, 'setPixelation', 1);
    if (ctx.fog) { ctx.fog.near = 3500; ctx.fog.far = 25000; }
    if (ctx.clouds) ctx.clouds.visible = false;

    var rm = ctx.rampMat, emTex = null;
    if (rm) {
      if (tx) {
        call(ctx, 'setRampMaps', { map: tx.col.c, normalMap: tx.nor.c, roughnessMap: tx.ro.c, normalScale: [1.3, 1.3] });
        emTex = dis(mkTex(tx.em, true));
        rm.emissive = rm.emissive || new T.Color(); rm.emissive.setRGB(1, 1, 1); rm.emissiveMap = emTex; rm.emissiveIntensity = 2.4;
      }
      rm.roughness = 1.0; rm.metalness = 0.4; rm.envMapIntensity = 2.4;
      try { rm.clearcoat = 1; rm.clearcoatRoughness = 0.04; rm.anisotropy = 0.5; } catch (e) {}
    }
    call(ctx, 'setRampFx', { macro: 0.15, wear: 0.12, detail: 0.15, scale: 1, wet: 0.2, wetColor: [0.2, 0.45, 0.9], dust: 0, clearcoat: 1, clearcoatRoughness: 0.04, sheen: 0, anisotropy: 0.5, iridescence: 0.15 });
    var sl = ctx.slabMat;
    if (sl) { try { sl.color.setHex(0x080c30); sl.roughness = 0.25; sl.metalness = 0.8; } catch (e) {} }

    /* ---- shared materials ---- */
    var blueM = dis(new T.MeshBasicMaterial({ color: new T.Color(0.3, 1.5, 3.2) })), orangeM = dis(new T.MeshBasicMaterial({ color: new T.Color(3.4, 1.5, 0.3) }));
    var vcBasic = dis(new T.MeshBasicMaterial({ vertexColors: true }));
    var standM = dis(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.4, envMapIntensity: 1.2 }));
    var topTex = tx ? dis(mkTex(tx.col, true, 2, 2)) : null;
    var plateMat = dis(new T.MeshPhysicalMaterial({ color: 0xffffff, map: topTex, roughness: 0.18, metalness: 0.5, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 2.2, emissive: 0x0a1a5a, emissiveIntensity: 0.5 }));
    var underMat = dis(new T.MeshStandardMaterial({ color: 0x0a0f30, roughness: 0.3, metalness: 0.75, envMapIntensity: 1.5 }));
    var hexG = dis(new T.CylinderGeometry(1, 0.97, 1, 6)), underG = dis(new T.CylinderGeometry(1, 0.12, 1, 6)), ringG = dis(new T.RingGeometry(0.8, 0.88, 6)), ballG = dis(new T.SphereGeometry(1, 28, 18)), ballLo = dis(new T.SphereGeometry(1, 16, 10));
    var bt = ballTextures(), btC = bt ? dis(mkTex(bt.col, true)) : null, btE = bt ? dis(mkTex(bt.em, true)) : null;
    function ballMat(hexc) { return dis(new T.MeshPhysicalMaterial({ color: 0xffffff, map: btC, emissive: hexc, emissiveMap: btE, emissiveIntensity: 2.2, roughness: 0.18, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 2 })); }
    var ballB = ballMat(0x3a9cff), ballO = ballMat(0xff7a1a);

    function goalGeo(c) {
      var l = [], W = 1000, Hh = 500, D = 360;
      boxM(l, -W / 2, Hh / 2, 0, 36, Hh, 36, null, null, c); boxM(l, W / 2, Hh / 2, 0, 36, Hh, 36, null, null, c); boxM(l, 0, Hh, 0, W + 36, 36, 36, null, null, c);
      boxM(l, -W / 2, 12, -D / 2, 24, 24, D, null, null, c); boxM(l, W / 2, 12, -D / 2, 24, 24, D, null, null, c);
      boxM(l, -W / 2, Hh, -D / 2, 24, 24, D, null, null, c); boxM(l, W / 2, Hh, -D / 2, 24, 24, D, null, null, c);
      boxM(l, -W / 2, Hh / 2, -D, 24, Hh, 24, null, null, c); boxM(l, W / 2, Hh / 2, -D, 24, Hh, 24, null, null, c); boxM(l, 0, Hh, -D, W, 24, 24, null, null, c);
      return mergeGeos(l);
    }
    function netGeo() {
      var W = 1000, Hh = 500, D = 360, parts = [];
      function pl(w, h, px, py, pz, ry, rx) { var g = new T.PlaneGeometry(w, h); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(px, py, pz); parts.push(g); }
      pl(W, Hh, 0, Hh / 2, -D, 0, 0); pl(D, Hh, -W / 2, Hh / 2, -D / 2, PI / 2, 0); pl(D, Hh, W / 2, Hh / 2, -D / 2, PI / 2, 0); pl(W, D, 0, Hh, -D / 2, 0, PI / 2);
      var n = 0, i; for (i = 0; i < parts.length; i++) n += parts[i].attributes.position.count;
      var P = new Float32Array(n * 3), U = new Float32Array(n * 2), idx = [], o = 0;
      for (i = 0; i < parts.length; i++) {
        var g = parts[i], c = g.attributes.position.count; P.set(g.attributes.position.array, o * 3); U.set(g.attributes.uv.array, o * 2);
        for (var k = 0; k < g.index.count; k++) idx.push(g.index.array[k] + o); o += c; g.dispose();
      }
      var m = new T.BufferGeometry(); m.setAttribute('position', new T.BufferAttribute(P, 3)); m.setAttribute('uv', new T.BufferAttribute(U, 2)); m.setIndex(idx); return m;
    }
    var goalB = dis(goalGeo([0.25, 1.4, 3.2])), goalO = dis(goalGeo([3.2, 1.4, 0.25])), netG = dis(netGeo());
    var netUniB = { color: { value: new T.Color(0.15, 0.75, 1.8) }, time: { value: 0 }, cells: { value: new T.Vector2(16, 16) } };
    var netUniO = { color: { value: new T.Color(1.9, 0.7, 0.12) }, time: { value: 0 }, cells: { value: new T.Vector2(16, 16) } };
    function netMat(u) { return dis(new T.ShaderMaterial({ uniforms: u, vertexShader: NET_VS, fragmentShader: NET_FS, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); }
    var netMB = netMat(netUniB), netMO = netMat(netUniO);

    /* ---- islands: bevelled glossy hex arena platforms ---- */
    var topG = dis(new T.CylinderGeometry(0.93, 1, 0.1, 6));
    call(ctx, 'replaceIslands', function (THREE_, r, size) {
      var g = new THREE_.Group(), isB = r() < 0.5, trim = isB ? blueM : orangeM, other = isB ? orangeM : blueM;
      var plate = new THREE_.Mesh(hexG, plateMat); plate.scale.set(size, 40, size); plate.position.y = -20; g.add(plate);
      var cap = new THREE_.Mesh(topG, plateMat); cap.scale.set(size, size * 0.4, size); cap.position.y = -2; cap.scale.y = 40; g.add(cap);
      var band = new THREE_.Mesh(hexG, trim); band.scale.set(size * 1.012, 8, size * 1.012); band.position.y = -26; g.add(band);
      var ring = new THREE_.Mesh(ringG, trim); ring.scale.set(size, size, 1); ring.rotation.x = -PI / 2; ring.position.y = 2.5; g.add(ring);
      var ring2 = new THREE_.Mesh(ringG, other); ring2.scale.set(size * 0.55, size * 0.55, 1); ring2.rotation.x = -PI / 2; ring2.position.y = 2.6; g.add(ring2);
      var under = new THREE_.Mesh(underG, underMat); under.scale.set(size * 0.95, size * 0.8, size * 0.95); under.position.y = -40 - size * 0.4; g.add(under);
      var k = r();
      if (k < 0.3) {
        var f = new THREE_.Mesh(isB ? goalB : goalO, vcBasic); var s = size / 650; f.scale.set(s, s, s); f.position.z = size * 0.25; f.rotation.y = (r() < 0.5 ? 0 : PI) + (r() - 0.5) * 0.4; g.add(f);
        var n = new THREE_.Mesh(netG, isB ? netMB : netMO); n.scale.copy(f.scale); n.position.copy(f.position); n.rotation.copy(f.rotation); g.add(n);
      } else if (k < 0.62) {
        var pad = new THREE_.Mesh(hexG, other); pad.scale.set(size * 0.18, 4, size * 0.18); pad.position.set((r() - 0.5) * size * 0.8, 4, (r() - 0.5) * size * 0.8); g.add(pad);
        var pr = new THREE_.Mesh(ringG, trim); pr.scale.set(size * 0.27, size * 0.27, 1); pr.rotation.x = -PI / 2; pr.position.set(pad.position.x, 7, pad.position.z); g.add(pr);
      } else if (k < 0.85) {
        var b = new THREE_.Mesh(ballLo, isB ? ballB : ballO); var rr = size * (0.14 + r() * 0.08); b.scale.set(rr, rr, rr); b.position.set((r() - 0.5) * size * 0.5, rr + 3, (r() - 0.5) * size * 0.5); b.rotation.set(r() * 6, r() * 6, 0); g.add(b);
      }
      return g;
    });
    call(ctx, 'replaceClouds', function (THREE_) { var g = new THREE_.Group(); g.visible = false; return g; });

    var N = ctx.path ? ctx.path.length : 1;
    function pick(n, fn) { for (var k = 0; k < n; k++) { var i = Math.max(0, Math.min(N - 1, Math.floor((k + 0.2 + rnd() * 0.6) / n * N))); fn(i, k); } }

    /* ---- floodlight pylons + volumetric beams ---- */
    var beamGeo = dis(new T.CylinderGeometry(40, 560, 6200, 32, 1, true)); beamGeo.translate(0, -3100, 0);
    function beamMat(c, op) { return dis(new T.ShaderMaterial({ uniforms: { color: { value: new T.Color(c[0], c[1], c[2]) }, time: { value: 0 }, opacity: { value: op } }, vertexShader: BEAM_VS, fragmentShader: BEAM_FS, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); }
    var bmB = beamMat([0.35, 0.65, 1.0], 0.55), bmW = beamMat([0.8, 0.9, 1.0], 0.45), bmO = beamMat([1.0, 0.55, 0.2], 0.5), beams = [], pyl = [];
    pick(16, function (i, k) {
      var side = k % 2 ? 1 : -1, hgt = 2600 + rnd() * 1600, lp = pAt(ctx, i, side * (2500 + rnd() * 1500), hgt), q = ctx.path[i], isO = k % 3 === 0;
      var base = pAt(ctx, i, side * (2500 + rnd() * 100), -700);
      var cc = isO ? [3.2, 1.6, 0.4] : [2.6, 3.2, 4.2], a = [q.f[0], 0, q.f[2]], b = [q.r[0], 0, q.r[2]];
      boxM(pyl, lp[0], (lp[1] - 700) / 2 + 0, lp[2], 90, lp[1] + 700, 90, a, b, [0.03, 0.04, 0.12]);
      boxM(pyl, lp[0], lp[1], lp[2], 520, 300, 80, a, b, [0.02, 0.03, 0.08]);
      for (var u = -1; u <= 1; u++) for (var v = -1; v <= 0; v++) boxM(pyl, lp[0] + a[0] * u * 150 * 0, lp[1] + v * 110 + 55, lp[2], 130, 90, 20, a, b, cc);
      if (k % 2) return; // 8 animated beams, not 16: each one is its own draw call
      var bm = new T.Mesh(beamGeo, isO ? bmO : (k % 4 === 1 ? bmW : bmB)); bm.position.set(lp[0], lp[1] - 160, lp[2]);
      var rz = -side * (0.18 + rnd() * 0.25), rx = (rnd() - 0.5) * 0.35;
      bm.rotation.set(rx, 0, rz); bm.frustumCulled = false; addMesh(ctx, bm); beams.push({ m: bm, ph: rnd() * 6.28, rz: rz, rx: rx });
    });
    if (pyl.length) addMesh(ctx, new T.Mesh(dis(mergeGeos(pyl)), vcBasic));
    var bmats = [bmB, bmW, bmO];
    call(ctx, 'addAnimated', function (t) {
      for (var i = 0; i < beams.length; i++) { var o = beams[i]; o.m.rotation.z = o.rz + Math.sin(t * 0.25 + o.ph) * 0.1; o.m.rotation.x = o.rx + Math.cos(t * 0.2 + o.ph) * 0.08; }
      for (var j = 0; j < 3; j++) bmats[j].uniforms.time.value = t;
    });

    /* ---- stadium stands: tiered silhouettes with thousands of emissive crowd lights ---- */
    var standL = [], strip = [], crowdP = [], crowdC = [], pal = [[0.3, 0.7, 2.2], [2.4, 1.1, 0.25], [1.8, 1.8, 2.2], [1.3, 0.5, 2.2], [0.2, 1.6, 1.8]];
    pick(12, function (i, k) {
      var side = k % 2 ? 1 : -1, q = ctx.path[i], a = [q.f[0], 0, q.f[2]], b = [q.r[0] * side, 0, q.r[2] * side], L = 3200, tiers = 7;
      var al = Math.hypot(a[0], a[2]) || 1; a = [a[0] / al, 0, a[2] / al]; var bl = Math.hypot(b[0], b[2]) || 1; b = [b[0] / bl, 0, b[2] / bl];
      var base = pAt(ctx, i, side * (5200 + rnd() * 1200), -800 - rnd() * 500);
      for (var t = 0; t < tiers; t++) {
        var d = t * 330, h = 260 + t * 330, cy = base[1] + h / 2 + t * 40, cxp = base[0] + b[0] * d, czp = base[2] + b[2] * d;
        boxM(standL, cxp + b[0] * 165, cy, czp + b[2] * 165, L, h, 330, a, b, [0.03 + t * 0.006, 0.035 + t * 0.006, 0.1 + t * 0.012]);
        var tc = (Math.floor(i / 12) + t) % 2 ? [0.3, 1.2, 3] : [3.2, 1.3, 0.3];
        boxM(strip, cxp, base[1] + h + t * 40 + 8, czp, L, 16, 20, a, b, tc);
        var cnt = 40;
        for (var c = 0; c < cnt; c++) {
          var along = (rnd() - 0.5) * L, pc = pal[(rnd() * pal.length) | 0], dd = rnd() * 280;
          crowdP.push(base[0] + a[0] * along + b[0] * (d - dd * 0 + 20 + dd), base[1] + h + t * 40 + 30 + rnd() * 90, base[2] + a[2] * along + b[2] * (d + 20 + dd)); crowdC.push(pc[0], pc[1], pc[2]);
        }
      }
    });
    if (standL.length) addMesh(ctx, new T.Mesh(dis(mergeGeos(standL)), standM));
    if (strip.length) addMesh(ctx, new T.Mesh(dis(mergeGeos(strip)), vcBasic));
    var cg = dis(new T.BufferGeometry()); cg.setAttribute('position', new T.BufferAttribute(new Float32Array(crowdP), 3)); cg.setAttribute('color', new T.BufferAttribute(new Float32Array(crowdC), 3));
    var crowdMat = dis(new T.PointsMaterial({ size: 70, vertexColors: true, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
    var crowd = new T.Points(cg, crowdMat); crowd.frustumCulled = false; addMesh(ctx, crowd);
    // distant bokeh crowd specks high in the haze
    var bn = 1400, bp = new Float32Array(bn * 3), bc = new Float32Array(bn * 3);
    for (var j = 0; j < bn; j++) {
      var idx = Math.floor(rnd() * N), sd = rnd() < 0.5 ? -1 : 1, qq = pAt(ctx, idx, sd * (7500 + rnd() * 7000), -2000 + rnd() * 3500), pc2 = pal[(rnd() * pal.length) | 0];
      bp[j * 3] = qq[0]; bp[j * 3 + 1] = qq[1]; bp[j * 3 + 2] = qq[2]; bc[j * 3] = pc2[0]; bc[j * 3 + 1] = pc2[1]; bc[j * 3 + 2] = pc2[2];
    }
    var bg = dis(new T.BufferGeometry()); bg.setAttribute('position', new T.BufferAttribute(bp, 3)); bg.setAttribute('color', new T.BufferAttribute(bc, 3));
    var bokMat = dis(new T.PointsMaterial({ size: 130, vertexColors: true, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
    var bok = new T.Points(bg, bokMat); bok.frustumCulled = false; addMesh(ctx, bok);

    /* ---- goal-frame arches with glowing nets ---- */
    pick(8, function (i, k) {
      var side = k % 2 ? 1 : -1, p = pAt(ctx, i, side * (2700 + rnd() * 900), -300 + rnd() * 500), q = ctx.path[i], s = 2.4 + rnd() * 1.2;
      var ry = Math.atan2(-q.f[2], q.f[0]) + (side > 0 ? PI / 2 : -PI / 2);
      var f = new T.Mesh(k % 2 ? goalB : goalO, vcBasic); f.scale.set(s, s, s); f.position.set(p[0], p[1], p[2]); f.rotation.y = ry; addMesh(ctx, f);
      var n = new T.Mesh(netG, k % 2 ? netMB : netMO); n.scale.copy(f.scale); n.position.copy(f.position); n.rotation.copy(f.rotation); addMesh(ctx, n);
    });

    /* ---- giant floating balls ---- */
    var balls = [];
    pick(8, function (i, k) {
      var side = k % 2 ? 1 : -1, p = pAt(ctx, i, side * (3800 + rnd() * 2500), 1300 + rnd() * 1800), rr = 450 + rnd() * 600;
      var b = new T.Mesh(ballG, k % 2 ? ballB : ballO); b.scale.set(rr, rr, rr); b.position.set(p[0], p[1], p[2]); addMesh(ctx, b);
      balls.push({ m: b, y: p[1], ph: rnd() * 6.28, sp: 0.06 + rnd() * 0.08 });
    });
    call(ctx, 'addAnimated', function (t) {
      for (var i = 0; i < balls.length; i++) { var b = balls[i]; b.m.rotation.y = t * b.sp + i; b.m.rotation.x = t * 0.04; b.m.position.y = b.y + Math.sin(t * 0.5 + b.ph) * 120; }
      netUniB.time.value = t; netUniO.time.value = t;
    });

    /* ---- boost-pad hex discs along lane edges (instanced) ---- */
    var padCnt = 16, padG = dis(new T.CylinderGeometry(1, 1, 1, 6)), padMB = dis(new T.MeshBasicMaterial({ color: new T.Color(0.4, 1.6, 3.4) })), padMO = dis(new T.MeshBasicMaterial({ color: new T.Color(3.4, 1.5, 0.3) }));
    var imB = new T.InstancedMesh(padG, padMB, padCnt), imO = new T.InstancedMesh(padG, padMO, padCnt), cb = 0, co = 0, m4 = new T.Matrix4(), pq = new T.Quaternion(), ps = new T.Vector3(), pp = new T.Vector3(), rgm = [];
    pick(padCnt * 2, function (i, k) {
      var side = k % 2 ? 1 : -1, p = pAt(ctx, i, side * (1850 + rnd() * 700), -400 + rnd() * 900), sc = 150 + rnd() * 90, isB = k % 4 < 2;
      ps.set(sc, 5, sc); pp.set(p[0], p[1], p[2]); m4.compose(pp, pq, ps);
      if (isB) { if (cb < padCnt) imB.setMatrixAt(cb++, m4); } else if (co < padCnt) imO.setMatrixAt(co++, m4);
      var rg = new T.Mesh(ringG, isB ? padMO : padMB); rg.scale.set(sc * 1.7, sc * 1.7, 1); rg.rotation.x = -PI / 2; rg.position.set(p[0], p[1] + 7, p[2]); addMesh(ctx, rg); rgm.push(rg);
    });
    imB.count = cb; imO.count = co; imB.frustumCulled = false; imO.frustumCulled = false; addMesh(ctx, imB); addMesh(ctx, imO);
    var rimBase = rm ? 2.4 : 0;
    call(ctx, 'addAnimated', function (t) {
      var pl = 0.8 + 0.25 * Math.sin(t * 3.2); padMB.color.setRGB(0.4 * pl * 1.2, 1.6 * pl, 3.4 * pl); padMO.color.setRGB(3.4 * pl, 1.5 * pl, 0.3 * pl);
      crowdMat.opacity = 0.85 + Math.sin(t * 5) * 0.08 + Math.sin(t * 1.7) * 0.06;
      if (rm && emTex) rm.emissiveIntensity = rimBase + Math.sin(t * 1.4) * 0.35;
    });

    /* ---- outside the arena: CC0 Kenney Nature Kit stone pillars and signs (pack arena_kenney) plus CC0 Kenney Racing Kit
       (pack arena2): giant orange/blue toy cars on floating pads, cones, grandstands, flags, light towers, banners ---- */
    var NAT = window.NatureKit && window.NaturePacks && (NaturePacks.arena_kenney || NaturePacks.arena2), nat = null, minY = 1e9, gY, gnd;
    for (var pi = 0; pi < N; pi++) minY = Math.min(minY, ctx.path[pi].p[1]);
    gY = minY - 1800;
    gnd = new T.Mesh(dis(new T.CircleGeometry(30000, 48)), dis(new T.MeshStandardMaterial({ color: 0x0a0f2c, roughness: 0.6, metalness: 0.3 })));
    gnd.rotation.x = -PI / 2; gnd.position.y = gY; addMesh(ctx, gnd);
    if (NAT) {
      var AP = { leafsGreen: 0x33d6ff, leafsDark: 0x1d6fd1, woodBark: 0xff8a2a, woodBarkDark: 0xc85a14, wood: 0xffb347, woodDark: 0x8a3a10, stone: 0x5b6399, _defaultMat: 0xe9eefc };
      /* arena2 palette: bright team colours (orange / blue cars and pads), light greys so they read at night */
      var AP2 = { bodyO: 0xff7a00, padO: 0xff8a1a, bodyB: 0x1e90ff, padB: 0x2a7dff, pylon: 0xff6a00, red: 0xff6a1a, grey: 0xdfe6ff, road: 0x2b3f8a, _defaultMat: 0xffffff };
      /* floating pads hover well above the dark floor, deterministic height (no Math.random) */
      var floatY = function (x, z) { return gY + 900 + 1100 * (0.5 + 0.5 * Math.sin(x * 0.0013 + z * 0.0007)); };
      nat = NatureKit.scatter(ctx, { path: ctx.path, groundY: function () { return gY; }, seed: 777, chunks: 6, far: 16000, items: [
        { pack: 'arena_kenney', palette: AP, palKey: 'arena', ids: ['stone_tallA', 'stone_tallB'], n: 150, h: [1500, 2600], lat: [4500, 12000], bias: 1.2, sway: 0, jitter: .2 },
        { pack: 'arena_kenney', palette: AP, palKey: 'arena', ids: ['sign'], n: 80, h: [420, 640], lat: [1500, 4000], sway: 0 },
        { pack: 'arena2', palette: AP2, palKey: 'arena2', ids: ['car_orange', 'car_blue'], n: 16, h: [1150, 1350], lat: [3600, 9000], bias: 1.1, tilt: .18, sway: 0, y: floatY },
        { pack: 'arena2', palette: AP2, palKey: 'arena2', ids: ['pylon'], n: 260, h: [360, 520], lat: [3500, 7000], sway: 0 },
        { pack: 'arena2', palette: AP2, palKey: 'arena2', ids: ['grandStandAwning'], n: 14, h: [1300, 1600], lat: [4500, 9000], sway: 0 },
        { pack: 'arena2', palette: AP2, palKey: 'arena2', ids: ['flagCheckers'], n: 60, h: [1100, 1500], lat: [3500, 7000], sway: 0 },
        { pack: 'arena2', palette: AP2, palKey: 'arena2', ids: ['lightPostModern'], n: 50, h: [2000, 2800], lat: [3500, 9000], sway: 0 },
        { pack: 'arena2', palette: AP2, palKey: 'arena2', ids: ['bannerTowerRed'], n: 30, h: [1800, 2400], lat: [3600, 9000], sway: 0 }
      ] });
    }
    call(ctx, 'addAnimated', function (t) { if (nat) nat.update(ctx.camera, t); });

    /* ---- sparks & confetti around the camera ---- */
    var spN = 2200, spP = new Float32Array(spN * 3), spS = new Float32Array(spN * 4), spC = new Float32Array(spN * 3), spRange = 7000, cp = [[0.3, 0.8, 2.4], [2.6, 1.2, 0.3], [2.2, 2.2, 2.4], [2.2, 0.4, 1.6]];
    for (var s = 0; s < spN; s++) {
      spP[s * 3] = rnd() * spRange; spP[s * 3 + 1] = rnd() * spRange; spP[s * 3 + 2] = rnd() * spRange;
      spS[s * 4] = rnd(); spS[s * 4 + 1] = rnd(); spS[s * 4 + 2] = 0.5 + rnd() * 1.1; spS[s * 4 + 3] = 40 + rnd() * 140;
      var pc3 = cp[(rnd() * 4) | 0]; spC[s * 3] = pc3[0]; spC[s * 3 + 1] = pc3[1]; spC[s * 3 + 2] = pc3[2];
    }
    var sg = dis(new T.BufferGeometry()); sg.setAttribute('position', new T.BufferAttribute(spP, 3)); sg.setAttribute('seed', new T.BufferAttribute(spS, 4)); sg.setAttribute('pcol', new T.BufferAttribute(spC, 3));
    var spU = { time: { value: 0 }, cam: { value: new T.Vector3() }, range: { value: spRange } };
    var spMat = dis(new T.ShaderMaterial({ uniforms: spU, vertexShader: SP_VS, fragmentShader: SP_FS, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
    var sparks = new T.Points(sg, spMat); sparks.frustumCulled = false; addMesh(ctx, sparks);
    call(ctx, 'addAnimated', function (t) { spU.time.value = t; if (ctx.camera) spU.cam.value.copy(ctx.camera.position); });

    return function () {
      for (var i = 0; i < disposables.length; i++) { try { disposables[i].dispose(); } catch (e) {} }
      if (nat) nat.dispose();
      disposables.length = 0; beams.length = 0; balls.length = 0;
    };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'rocketleague', name: 'Rocket League-like', apply: themeRL });
})();
