(function () {
  'use strict';
  var T = THREE;
  var PI = Math.PI;

  /* ------------------------------------------------------------ helpers */
  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try {
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var g = c.getContext('2d'); return { c: c, g: g, w: w, h: h };
    } catch (e) { return null; }
  }
  function fill(o, col) { o.g.fillStyle = col; o.g.fillRect(0, 0, o.w, o.h); }
  function grey(v) { v = Math.max(0, Math.min(255, v | 0)); return 'rgb(' + v + ',' + v + ',' + v + ')'; }
  // speckle noise wrapped around the tile edges (seamless)
  function speck(o, n, rnd, lo, hi, alpha, size) {
    var g = o.g, w = o.w, h = o.h;
    for (var i = 0; i < n; i++) {
      var v = lo + rnd() * (hi - lo), x = rnd() * w, y = rnd() * h, s = 1 + rnd() * size;
      g.fillStyle = 'rgba(' + (v | 0) + ',' + (v | 0) + ',' + (v | 0) + ',' + alpha + ')';
      g.fillRect(x, y, s, s);
      if (x + s > w) g.fillRect(x - w, y, s, s);
      if (y + s > h) g.fillRect(x, y - h, s, s);
      if (x + s > w && y + s > h) g.fillRect(x - w, y - h, s, s);
    }
  }
  function normalFrom(src, k) {
    var w = src.w, h = src.h, o = cv(w, h);
    if (!o) return src;
    try {
      var d = src.g.getImageData(0, 0, w, h).data, out = o.g.createImageData(w, h), od = out.data;
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var l = d[(y * w + (x + w - 1) % w) * 4], r = d[(y * w + (x + 1) % w) * 4];
        var u = d[(((y + h - 1) % h) * w + x) * 4], dn = d[(((y + 1) % h) * w + x) * 4];
        var nx = (l - r) / 255 * k, ny = (u - dn) / 255 * k, nz = 1, il = 1 / Math.sqrt(nx * nx + ny * ny + 1);
        var i = (y * w + x) * 4;
        od[i] = (nx * il * 0.5 + 0.5) * 255; od[i + 1] = (ny * il * 0.5 + 0.5) * 255; od[i + 2] = (nz * il * 0.5 + 0.5) * 255; od[i + 3] = 255;
      }
      o.g.putImageData(out, 0, 0);
    } catch (e) {}
    return o;
  }
  function tex(o, nearest, rx, ry) {
    var t = new T.Texture(o.c || o);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    if (rx) t.repeat.set(rx, ry || rx);
    if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
    if (nearest) { t.magFilter = T.NearestFilter; t.minFilter = T.NearestFilter; t.generateMipmaps = false; }
    else t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  }
  // hex lattice, anisotropic so it tiles on w x h with cols x rows (rows even)
  function hexGrid(g, w, h, cols, rows, lw, stroke, fillFn) {
    var cw = w / cols, ph = h / rows, sx = cw / 1.7320508, sy = ph / 1.5;
    g.lineWidth = lw; g.strokeStyle = stroke;
    for (var r = -1; r <= rows; r++) for (var c = -1; c <= cols; c++) {
      var cx = c * cw + ((r & 1) ? cw / 2 : 0), cy = r * ph;
      g.beginPath();
      for (var k = 0; k < 6; k++) {
        var a = PI / 6 + k * PI / 3, x = cx + Math.cos(a) * sx, y = cy + Math.sin(a) * sy;
        if (k) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.closePath();
      if (fillFn) { var f = fillFn(c, r); if (f) { g.fillStyle = f; g.fill(); } }
      if (lw > 0) g.stroke();
    }
  }
  function pAt(ctx, i, off, dy) {
    var n = ctx.path[i];
    return [n.p[0] + n.r[0] * off, n.p[1] + n.r[1] * off + (dy || 0), n.p[2] + n.r[2] * off];
  }
  function pick(ctx, count, fn) {
    var p = ctx.path; if (!p || p.length < 3) return;
    for (var k = 0; k < count; k++) fn(Math.min(p.length - 1, Math.floor(p.length * (k + 0.5) / count)), k);
  }
  function addMesh(ctx, o) { call(ctx, 'add', o); return o; }
  function setEmissiveMap(ctx, o, intensity, hexCol) {
    var m = ctx.rampMat; if (!m || !o) return null;
    var t = tex(o);
    try {
      var b = m.map; if (b && b.repeat) t.repeat.copy(b.repeat);
      if (b && b.offset) t.offset.copy(b.offset);
      m.emissiveMap = t; if (m.emissive) m.emissive.setHex(hexCol); m.emissiveIntensity = intensity; m.needsUpdate = true;
    } catch (e) {}
    return function () { try { m.emissiveMap = null; m.needsUpdate = true; } catch (e) {} };
  }
  function rampSet(ctx, col, nor, rough, ns) {
    call(ctx, 'setRampMaps', { map: col.c || col, normalMap: nor && (nor.c || nor), roughnessMap: rough && (rough.c || rough), normalScale: ns || [1, 1] });
  }
  function setProp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
  function setHex(o, h) { try { if (o && o.color) o.color.setHex(h); } catch (e) {} }
  // merge list of {g: BufferGeometry, m: Matrix4, c: hex} into one non-indexed geometry with vertex colours
  function mergeGeos(parts, uvScale) {
    var P = [], N = [], U = [], C = [];
    parts.forEach(function (p) {
      var g = p.g.index ? p.g.toNonIndexed() : p.g.clone();
      g.applyMatrix4(p.m || new T.Matrix4());
      var pa = g.attributes.position.array, na = g.attributes.normal.array, ua = g.attributes.uv ? g.attributes.uv.array : null;
      var col = new T.Color(p.c === undefined ? 0xffffff : p.c);
      for (var i = 0; i < pa.length / 3; i++) {
        P.push(pa[i * 3], pa[i * 3 + 1], pa[i * 3 + 2]); N.push(na[i * 3], na[i * 3 + 1], na[i * 3 + 2]);
        U.push(ua ? ua[i * 2] : 0, ua ? ua[i * 2 + 1] : 0); C.push(col.r, col.g, col.b);
      }
      g.dispose();
    });
    var o = new T.BufferGeometry();
    o.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    o.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    o.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    o.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    return o;
  }
  function M4(x, y, z, sx, sy, sz, rx, ry, rz) {
    var m = new T.Matrix4();
    m.compose(new T.Vector3(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx || 1, sy || 1, sz || 1));
    return m;
  }
  function boxP(x, y, z, w, h, d, c, ry) { return { g: new T.BoxGeometry(1, 1, 1), m: M4(x, y, z, w, h, d, 0, ry || 0, 0), c: c }; }
  function cylP(x, y, z, r1, r2, h, seg, c, rx, rz) { return { g: new T.CylinderGeometry(r2, r1, h, seg), m: M4(x, y, z, 1, 1, 1, rx || 0, 0, rz || 0), c: c }; }
  function triCount(g) { return g.index ? g.index.count / 3 : g.attributes.position.count / 3; }

  function courseDir(ctx) {
    var p = ctx.path, a = p[0].p, b = p[p.length - 1].p, x = b[0] - a[0], z = b[2] - a[2], l = Math.sqrt(x * x + z * z) || 1;
    return [x / l, 0, z / l];
  }
  // draw fn(dx,dy) with wrap copies so canvas tiles seamlessly
  function wrapDraw(o, x, y, r, fn) {
    for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) {
      var dx = ox * o.w, dy = oy * o.h;
      if (x + dx + r < 0 || x + dx - r > o.w || y + dy + r < 0 || y + dy - r > o.h) continue;
      fn(dx, dy);
    }
  }
  function blob(o, x, y, r, rgb, a) {
    wrapDraw(o, x, y, r, function (dx, dy) {
      var g = o.g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
      o.g.fillStyle = g; o.g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    });
  }
  function veins(o, rnd, n, col, lw, glow) {
    var g = o.g;
    g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = col; g.shadowColor = col; g.shadowBlur = glow;
    for (var i = 0; i < n; i++) {
      var x = rnd() * o.w, y = rnd() * o.h, a = rnd() * PI * 2, steps = 6 + (rnd() * 10 | 0), w = lw * (0.6 + rnd() * 0.8);
      var pts = [[x, y]];
      for (var s = 0; s < steps; s++) { a += (rnd() - 0.5) * 1.1; x += Math.cos(a) * (10 + rnd() * 14); y += Math.sin(a) * (10 + rnd() * 14); pts.push([x, y]); }
      for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) {
        g.lineWidth = w; g.beginPath();
        for (var k = 0; k < pts.length; k++) { var px = pts[k][0] + ox * o.w, py = pts[k][1] + oy * o.h; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
        g.stroke();
      }
    }
    g.shadowBlur = 0;
  }
  function rampTextures() {
    var W = 256, H = 512, col = cv(W, H), ht = cv(W, H), ro = cv(W, H), em = cv(W, H), rnd = prng(311), i;
    if (!col) return null;
    fill(col, '#0e3a34'); fill(ht, '#808080'); fill(ro, '#8a8a8a'); fill(em, '#000000');
    // mossy undertone patches
    var greens = ['22,92,62', '14,70,66', '40,120,70', '10,52,58', '70,140,60'];
    for (i = 0; i < 260; i++) blob(col, rnd() * W, rnd() * H, 20 + rnd() * 50, greens[i % 5], 0.3);
    // moss clumps: height bumps + bright tips
    for (i = 0; i < 700; i++) {
      var x = rnd() * W, y = rnd() * H, r = 3 + rnd() * 9, v = rnd();
      blob(ht, x, y, r, v < 0.6 ? '255,255,255' : '0,0,0', 0.35);
      if (v < 0.6) blob(col, x, y, r * 0.9, rnd() < 0.5 ? '110,190,80' : '60,160,110', 0.28);
      else blob(col, x, y, r, '3,22,26', 0.35);
      blob(ro, x, y, r, v < 0.6 ? '230,230,230' : '40,40,40', 0.3);
    }
    // fine speckle
    speck(col, 2200, rnd, 20, 200, 0.18, 2); speck(ht, 3000, rnd, 40, 220, 0.25, 2);
    // wet dark channels (low roughness) running along the course
    for (i = 0; i < 40; i++) { var yy = rnd() * H, xx = rnd() * W; blob(ro, xx, yy, 18 + rnd() * 26, '25,25,25', 0.4); blob(col, xx, yy, 20 + rnd() * 20, '2,18,24', 0.25); }
    // bioluminescent veins: three passes (wide halo, mid, hot core)
    var sd = rnd() * 1e5 | 0;
    veins(em, prng(sd), 26, 'rgba(0,255,200,0.35)', 7, 14);
    veins(em, prng(sd), 26, 'rgba(60,255,220,0.9)', 2.6, 6);
    veins(em, prng(sd), 26, 'rgba(230,255,250,1)', 1, 0);
    var sd2 = sd + 77;
    veins(em, prng(sd2), 8, 'rgba(255,70,220,0.5)', 4, 10);
    veins(em, prng(sd2), 8, 'rgba(255,170,240,1)', 1.2, 0);
    // glowing polyp nodes
    for (i = 0; i < 40; i++) blob(em, rnd() * W, rnd() * H, 4 + rnd() * 6, i % 4 ? '80,255,210' : '255,90,220', 0.95);
    // veins also darken/groove the albedo & height
    veins(ht, prng(sd), 26, 'rgba(20,20,20,0.6)', 3, 0);
    var nor = normalFrom(ht, 3.2);
    return { col: col, nor: nor, ro: ro, em: em };
  }
  function glowTex(rgb) {
    var o = cv(128, 128); if (!o) return null;
    var g = o.g.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, 'rgba(' + rgb + ',1)'); g.addColorStop(0.25, 'rgba(' + rgb + ',0.35)'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    o.g.fillStyle = g; o.g.fillRect(0, 0, 128, 128); return o;
  }
  function shaftTex() {
    var o = cv(64, 256); if (!o) return null; var g = o.g;
    var h = g.createLinearGradient(0, 0, 64, 0);
    h.addColorStop(0, 'rgba(255,255,255,0)'); h.addColorStop(0.5, 'rgba(255,255,255,1)'); h.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = h; g.fillRect(0, 0, 64, 256);
    var rnd = prng(9);
    for (var i = 0; i < 40; i++) { var x = rnd() * 64; g.fillStyle = 'rgba(0,0,0,' + (0.1 + rnd() * 0.25) + ')'; g.fillRect(x, 0, 1 + rnd() * 3, 256); }
    return o;
  }

  // ---- custom ribbon geometry builder: pos/normal/colour/sway weight
  function Builder() { this.P = []; this.C = []; this.W = []; this.I = []; this.n = 0; }
  Builder.prototype.v = function (x, y, z, c, w) { this.P.push(x, y, z); this.C.push(c.r, c.g, c.b); this.W.push(w); return this.n++; };
  Builder.prototype.tri = function (a, b, c) { this.I.push(a, b, c); };
  // ribbon along curve fn(t)->[x,y,z], width fn(t), tangent-perp direction angle ang, colours c0->c1, bulb: tip glow
  Builder.prototype.ribbon = function (seg, curve, width, ang, c0, c1, wBase, wTop) {
    var ca = Math.cos(ang), sa = Math.sin(ang), base = this.n, cc = new T.Color();
    for (var i = 0; i <= seg; i++) {
      var t = i / seg, p = curve(t), w = width(t);
      cc.copy(c0).lerp(c1, t);
      var wt = wBase + (wTop - wBase) * t;
      this.v(p[0] - ca * w, p[1], p[2] - sa * w, cc, wt); this.v(p[0] + ca * w, p[1], p[2] + sa * w, cc, wt);
      if (i) { var k = base + (i - 1) * 2; this.tri(k, k + 1, k + 2); this.tri(k + 1, k + 3, k + 2); }
    }
  };
  Builder.prototype.tube = function (seg, rad, curve, radius, c0, c1, wBase, wTop) {
    var base = this.n, cc = new T.Color();
    for (var i = 0; i <= seg; i++) {
      var t = i / seg, p = curve(t), r = radius(t);
      cc.copy(c0).lerp(c1, t); var wt = wBase + (wTop - wBase) * t;
      for (var j = 0; j < rad; j++) { var a = j / rad * PI * 2; this.v(p[0] + Math.cos(a) * r, p[1], p[2] + Math.sin(a) * r, cc, wt); }
      if (i) for (var j2 = 0; j2 < rad; j2++) {
        var a0 = base + (i - 1) * rad + j2, a1 = base + (i - 1) * rad + (j2 + 1) % rad, b0 = a0 + rad, b1 = a1 + rad;
        this.tri(a0, b0, a1); this.tri(a1, b0, b1);
      }
    }
  };
  Builder.prototype.build = function () {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.C, 3));
    g.setAttribute('sw', new T.Float32BufferAttribute(this.W, 1));
    g.setIndex(this.I); g.computeVertexNormals();
    return g;
  };
  function addGeo(b, parts) { /* helper placeholder for readability */ return b; }

  var SWAY_VS = [
    'uniform float uT; uniform float uAmp; uniform vec3 uFogC; uniform vec2 uFogR;',
    'attribute float sw; varying vec3 vC; varying vec3 vN; varying float vF; varying float vW; varying vec3 vV;',
    'void main(){',
    ' vC=color; vW=sw; vec3 p=position;',
    ' vec4 w0=modelMatrix*vec4(0.,0.,0.,1.);',
    ' float ph=uT*0.9+w0.x*0.0007+w0.z*0.0009+position.y*0.0016;',
    ' float s=sw*sw*uAmp/max(length(modelMatrix[0].xyz),1.);', // uAmp is in world units, the shapes are 1 unit big and scaled up: without this the tips fly across the whole sky
    ' p.x+=(sin(ph)+0.5*sin(ph*2.3+1.7))*s; p.z+=(cos(ph*0.8+0.6)+0.4*sin(ph*1.9))*0.7*s;',
    ' p.y-=abs(sin(ph))*0.12*s;',
    ' vec4 wp=modelMatrix*vec4(p,1.); vN=normalize(mat3(modelMatrix)*normal);',
    ' vec4 mv=viewMatrix*wp; vV=normalize(cameraPosition-wp.xyz);',
    ' vF=smoothstep(uFogR.x,uFogR.y,length(mv.xyz));',
    ' gl_Position=projectionMatrix*mv; }'
  ].join('\n');
  var SWAY_FS = [
    'uniform vec3 uFogC; uniform vec3 uGlow; uniform float uT; varying vec3 vC; varying vec3 vN; varying float vF; varying float vW; varying vec3 vV;',
    'void main(){',
    ' vec3 n=normalize(vN); if(dot(n,vV)<0.) n=-n;',
    ' vec3 L=normalize(vec3(.5,.45,-.6));',
    ' float d=dot(n,L); float wrap=clamp(d*.5+.5,0.,1.);',
    ' float trans=pow(clamp(dot(-vV,L),0.,1.),3.)*(1.-abs(dot(n,L)))*0.9;', // translucency when backlit
    ' float rim=pow(1.-clamp(dot(n,vV),0.,1.),3.);',
    ' vec3 amb=mix(vec3(.01,.06,.06),vec3(.08,.28,.24),n.y*.5+.5);',
    ' vec3 c=vC*(amb*1.6+vec3(.35,.8,.6)*wrap*.55)+vC*vec3(.5,1.,.7)*trans*1.4;',
    ' float tip=smoothstep(.55,1.,vW);',
    ' float pulse=.65+.35*sin(uT*1.4+vW*9.+vC.g*14.);',
    ' c+=uGlow*(rim*.5+tip*.9*pulse);',
    ' c=mix(c,uFogC,vF); gl_FragColor=vec4(c,1.); }'
  ].join('\n');

  function themeOG(ctx) {
    var tx = rampTextures(), rnd = ctx.rnd || Math.random, undo = null, disposables = [], k, i;
    var uT = { value: 0 };
    function keep(o) { disposables.push(o); return o; }
    var fogC = new T.Color(0.05, 0.3, 0.3);
    call(ctx, 'setSky', [0.005, 0.045, 0.085], [0.04, 0.3, 0.32], [0.08, 0.5, 0.42], 1.3);
    call(ctx, 'setEnv', 1.35);
    call(ctx, 'setLights', { hemi: 0.75, sun: 0.9, sunColor: 0x9ff7e0, hemiSky: 0x3fc7b5, hemiGround: 0x0a3a30 });
    call(ctx, 'setTone', 1.05, 'aces');
    call(ctx, 'recolorRamps', [0xffffff, 0xd8ffee, 0xeaffe0], 0.62, 1.12);
    call(ctx, 'rimColor', 0x45ffd0);
    try { if (ctx.rimMat) { if (ctx.rimMat.emissive) { ctx.rimMat.emissive.setHex(0x45ffd0); ctx.rimMat.emissiveIntensity = 3.2; } else if (ctx.rimMat.color) ctx.rimMat.color.set(0x45ffd0).multiplyScalar(2.6); } } catch (e) {}
    call(ctx, 'streakColor', 0x70ffe0);
    call(ctx, 'setHud', { font: '"Trebuchet MS","Gill Sans",sans-serif', accent: '#4dffd2', accent2: '#ff5ce0', text: '#e2fff6' });
    call(ctx, 'setPost', { bloom: 1.05, bloomThreshold: 0.72, saturation: 1.18, contrast: 1.1, exposure: 1.08, tint: [0.94, 1.04, 1.0], lift: [0, 0.03, 0.03], vignette: 0.4, grain: 0.035, aberration: 0.0025, scanlines: 0, speedBlur: 0.3, rays: 1.0 });
    call(ctx, 'setGodRays', 1.1, [0.45, 1.0, 0.85]);
    call(ctx, 'setPixelation', 1);
    setProp(ctx.fog, 'near', 1800); setProp(ctx.fog, 'far', 17000);
    var rm = ctx.rampMat;
    if (tx) { rampSet(ctx, tx.col, tx.nor, tx.ro, [1.3, 1.3]); undo = setEmissiveMap(ctx, tx.em, 1.6, 0xffffff); }
    setProp(rm, 'roughness', 0.62); setProp(rm, 'metalness', 0.05); setProp(rm, 'envMapIntensity', 1.4);
    setProp(rm, 'clearcoat', 0.55); setProp(rm, 'clearcoatRoughness', 0.2);
    setProp(rm, 'sheen', 1); try { if (rm && rm.sheenColor) rm.sheenColor.setHex(0x6dffc0); setProp(rm, 'sheenRoughness', 0.5); } catch (e) {}
    call(ctx, 'setRampFx', { macro: 0.35, wear: 0.2, detail: 0.9, scale: 1.1, wet: 0.5, wetColor: [0.1, 0.5, 0.45], dust: 0, clearcoat: 0.6, clearcoatRoughness: 0.2, sheen: 1, sheenColor: [0.4, 1, 0.75], iridescence: 0.15 });
    var sl = ctx.slabMat; if (sl) { setHex(sl, 0x082a26); setProp(sl, 'roughness', 0.8); setProp(sl, 'metalness', 0.05); }
    if (ctx.clouds) ctx.clouds.visible = true;
    call(ctx, 'addAnimated', function (t) {
      uT.value = t;
      if (rm) rm.emissiveIntensity = 1.5 + Math.sin(t * 1.3) * 0.35 + Math.sin(t * 3.1) * 0.12;
      if (ctx.fog && ctx.fog.color) fogC.copy(ctx.fog.color);
    });

    function swayMat(glow, amp) {
      return keep(new T.ShaderMaterial({
        uniforms: { uT: uT, uAmp: { value: amp }, uFogC: { value: fogC }, uFogR: { value: new T.Vector2(1800, 17000) }, uGlow: { value: new T.Color(glow[0], glow[1], glow[2]) } },
        vertexColors: true, side: T.DoubleSide, fog: false, vertexShader: SWAY_VS, fragmentShader: SWAY_FS
      }));
    }
    var frondMat = swayMat([0.2, 1.2, 0.9], 160), kelpMat = swayMat([0.15, 0.9, 0.5], 220), coralMat = swayMat([1.4, 0.3, 1.1], 22), tendMat = swayMat([0.3, 1.3, 1.0], 60);

    var cGreenD = new T.Color(0x06392f), cGreen = new T.Color(0x1d8a56), cTeal = new T.Color(0x1ec8a4), cLime = new T.Color(0x7bd84a), cKelpD = new T.Color(0x0b3b22), cKelpL = new T.Color(0x5fae3c);
    var cMag = new T.Color(0xc0307f), cMagL = new T.Color(0xff6ad0), cStem = new T.Color(0x0e4a36), cTip = new T.Color(0x66ffe2);

    // ---- giant frond palm: stalk + arched leaves with serrations
    function buildFrond(seed) {
      var r = prng(seed), b = new Builder(), H = 1;
      var lean = (r() - 0.5) * 0.25;
      b.tube(8, 6, function (t) { return [lean * t * t * 0.3, t * 0.78, 0]; }, function (t) { return 0.028 * (1 - t * 0.6); }, cStem, cGreenD, 0.0, 0.18);
      var nl = 7;
      for (var l = 0; l < nl; l++) {
        var ang = l / nl * PI * 2 + r() * 0.4, len = 0.55 + r() * 0.3, rise = 0.25 + r() * 0.3, droop = 0.35 + r() * 0.35;
        var ca = Math.cos(ang), sa = Math.sin(ang), bx = lean * 0.3, by = 0.78;
        b.ribbon(7, function (t) { var d = len * t; return [bx + ca * d, by + rise * Math.sin(t * PI * 0.5) * (1 - t * 0.2) - droop * t * t * 0.9 + (r() * 0), sa * d]; },
          function (t) { return 0.075 * Math.sin(Math.pow(t, 0.7) * PI) + 0.006; }, ang + PI / 2, cGreenD.clone().lerp(cGreen, 0.4), l % 3 ? cTeal : cLime, 0.2, 1.0);
      }
      return b.build();
    }
    // ---- kelp clump: long wavy ribbons, bulbs
    function buildKelp(seed) {
      var r = prng(seed), b = new Builder();
      for (var l = 0; l < 6; l++) {
        var ox = (r() - 0.5) * 0.12, oz = (r() - 0.5) * 0.12, ph = r() * 6, wv = 2 + r() * 2, hh = 0.7 + r() * 0.3, ang = r() * PI, am = 0.03 + r() * 0.05;
        b.ribbon(12, function (t) { return [ox + Math.sin(t * wv + ph) * am * t, t * hh, oz + Math.cos(t * wv * 0.8 + ph) * am * t]; },
          function (t) { return 0.012 + 0.03 * Math.sin(t * PI) * (1 - t * 0.5); }, ang, cKelpD, cKelpL, 0.0, 1.0);
      }
      return b.build();
    }
    // ---- coral / tendril props for islands (unit radius ~1, up to ~1 high)
    function buildCoral(seed) {
      var r = prng(seed), b = new Builder(), n = 3 + (r() * 3 | 0);
      for (var l = 0; l < n; l++) {
        var ang = r() * PI * 2, rad = r() * 0.55, x0 = Math.cos(ang) * rad, z0 = Math.sin(ang) * rad, h = 0.25 + r() * 0.55, lean = (r() - 0.5) * 0.5, la = r() * PI * 2;
        var magenta = r() < 0.45, c0 = magenta ? cMag : cGreen, c1 = magenta ? cMagL : cTip;
        if (r() < 0.55) { // branching spire tube with fork
          b.tube(5, 5, function (t) { return [x0 + Math.cos(la) * lean * t * t, t * h, z0 + Math.sin(la) * lean * t * t]; }, function (t) { return 0.04 * (1 - t * 0.85) + 0.004; }, c0, c1, 0.2, 1);
          b.tube(3, 4, function (t) { return [x0 + Math.cos(la) * lean * 0.3 + 0.12 * t * Math.cos(la + 1), h * 0.5 + t * h * 0.45, z0 + 0.12 * t * Math.sin(la + 1)]; }, function (t) { return 0.025 * (1 - t) + 0.003; }, c0, c1, 0.4, 1);
        } else { // fan ribbon tendril that curls
          b.ribbon(7, function (t) { return [x0 + Math.cos(la) * (lean + 0.4) * t * t * 0.6, t * h * 1.1, z0 + Math.sin(la) * (lean + 0.4) * t * t * 0.6]; }, function (t) { return 0.05 * Math.sin(t * PI * 0.9) + 0.004; }, la, c0, c1, 0.15, 1);
        }
      }
      return b.build();
    }
    function buildTendril(seed) {
      var r = prng(seed), b = new Builder();
      for (var l = 0; l < 3; l++) {
        var ox = (r() - 0.5) * 0.3, oz = (r() - 0.5) * 0.3, a = r() * 6.28, cu = 0.2 + r() * 0.4;
        b.tube(6, 4, function (t) { return [ox + Math.cos(a) * cu * t * t, -t * 0.9, oz + Math.sin(a) * cu * t * t]; }, function (t) { return 0.03 * (1 - t * 0.9) + 0.003; }, cKelpD, cTip, 0.0, 1.0);
      }
      return b.build();
    }
    var frondGeos = [keep(buildFrond(11)), keep(buildFrond(27)), keep(buildFrond(53))];
    var kelpGeos = [keep(buildKelp(5)), keep(buildKelp(19)), keep(buildKelp(41))];
    var coralGeos = [keep(buildCoral(2)), keep(buildCoral(7)), keep(buildCoral(13)), keep(buildCoral(29)), keep(buildCoral(31))];
    var tendGeo = keep(buildTendril(3));

    // ---- islands
    var rockMat = keep(new T.MeshStandardMaterial({ color: 0x24484a, roughness: 0.85, metalness: 0.02, envMapIntensity: 0.9 }));
    var mossMat = keep(new T.MeshStandardMaterial({ color: 0x2a7a46, roughness: 0.7, metalness: 0, envMapIntensity: 1.1, emissive: 0x0a4030, emissiveIntensity: 0.6, map: tx ? keep(tex(tx.col, false, 2, 2)) : null }));
    var bulbMat = keep(new T.MeshBasicMaterial({ color: new T.Color(0.5, 2.2, 1.8), fog: true }));
    var bulbMatM = keep(new T.MeshBasicMaterial({ color: new T.Color(2.4, 0.5, 1.8), fog: true }));
    function rockGeo(seed) {
      var r = prng(seed), g = new T.CylinderGeometry(1, 0.12, 1, 10, 3, false), pa = g.attributes.position;
      for (var v = 0; v < pa.count; v++) {
        var x = pa.getX(v), y = pa.getY(v), z = pa.getZ(v), t = 0.5 - y;
        var n = 1 + (Math.sin(Math.atan2(z, x) * 3 + seed + t * 5) * 0.14 + Math.sin(Math.atan2(z, x) * 7 + t * 9) * 0.08) * (0.4 + t);
        pa.setXYZ(v, x * n, (y - 0.5) * (1 + t * 0.4 * Math.sin(seed + x * 2)) , z * n);
      }
      g.translate(0, 0, 0); g.computeVertexNormals(); return keep(g);
    }
    var rockG = [rockGeo(1), rockGeo(2), rockGeo(3), rockGeo(4)];
    var capG = keep(new T.CylinderGeometry(1, 1, 1, 12, 1, false)); capG.translate(0, -0.5, 0);
    (function () { var pa = capG.attributes.position, r = prng(8); for (var v = 0; v < pa.count; v++) { if (pa.getY(v) > -0.1) pa.setY(v, pa.getY(v) + (r() - 0.5) * 0.25 * 0 + Math.sin(pa.getX(v) * 4 + pa.getZ(v) * 3) * 0.1); } capG.computeVertexNormals(); })();
    var bulbG = keep(new T.IcosahedronGeometry(1, 0));

    call(ctx, 'replaceIslands', function (THREE_, r, size) {
      var g = new THREE_.Group(), rk = rockG[(r() * 4) | 0];
      var rock = new THREE_.Mesh(rk, rockMat); rock.scale.set(size * 0.95, size * (0.7 + r() * 0.5), size * 0.95); rock.position.y = -rock.scale.y * 0.5 - 8; rock.rotation.y = r() * 6.28; g.add(rock);
      var cap = new THREE_.Mesh(capG, mossMat); cap.scale.set(size, 26, size); cap.rotation.y = r() * 6.28; cap.position.y = 2; g.add(cap);
      var nc = r() < 0.3 ? 2 : 1;
      for (var i = 0; i < nc; i++) {
        var cm = new THREE_.Mesh(coralGeos[(r() * 5) | 0], coralMat), a = r() * 6.28, d = size * (0.1 + r() * 0.55), s = size * (0.45 + r() * 0.5);
        cm.position.set(Math.cos(a) * d, 4, Math.sin(a) * d); cm.scale.set(s, s * (0.9 + r() * 0.8), s); cm.rotation.y = r() * 6.28; g.add(cm);
      }
      var fr = new THREE_.Mesh(frondGeos[(r() * 3) | 0], frondMat), fs = size * (0.7 + r() * 0.9), fa = r() * 6.28;
      fr.scale.set(fs, fs * (1 + r() * 0.8), fs); fr.position.set(Math.cos(fa) * size * 0.3, 4, Math.sin(fa) * size * 0.3); fr.rotation.y = r() * 6.28; if (r() < 0.65) g.add(fr);
      var td = new THREE_.Mesh(tendGeo, tendMat), ts = size * (0.8 + r() * 0.6); td.scale.set(ts, ts * 1.4, ts); td.position.set(0, rock.position.y - rock.scale.y * 0.45 + ts * 0.9, 0); td.position.y = -rock.scale.y * 0.9; td.rotation.y = r() * 6.28; g.add(td);
      for (var j = 0; j < 3; j++) {
        var bm = new THREE_.Mesh(bulbG, r() < 0.4 ? bulbMatM : bulbMat), ba = r() * 6.28, bd = size * (0.15 + r() * 0.7), bs = size * (0.03 + r() * 0.04);
        bm.scale.set(bs, bs, bs); bm.position.set(Math.cos(ba) * bd, 14 + bs, Math.sin(ba) * bd); g.add(bm);
      }
      return g;
    });
    // clouds -> soft drifting plankton murk
    var murkG = keep(new T.IcosahedronGeometry(1, 1));
    var murkG0 = keep(new T.IcosahedronGeometry(1, 0));
    var murkMat = keep(new T.MeshBasicMaterial({ color: new T.Color(0.12, 0.5, 0.45), transparent: true, opacity: 0.1, depthWrite: false, blending: T.AdditiveBlending, fog: true }));
    call(ctx, 'replaceClouds', function (THREE_, r) {
      var g = new THREE_.Group(), n = 1 + ((r() * 2) | 0);
      for (var i = 0; i < n; i++) { var m = new THREE_.Mesh(i ? murkG0 : murkG, murkMat), s = 260 + r() * 420; m.scale.set(s * 1.6, s * 0.5, s); m.position.set((r() - 0.5) * 500, (r() - 0.5) * 100, (r() - 0.5) * 400); g.add(m); }
      return g;
    });

    // ---- hero fronds and kelp forests silhouetted over the ramp tops
    var swayers = [];
    pick(ctx, 22, function (i, kk) {
      var side = kk % 2 ? 1 : -1, p = pAt(ctx, i, side * (2000 + rnd() * 3200), -1200 - rnd() * 1500), s = 2600 + rnd() * 2600;
      var m = new T.Mesh(frondGeos[kk % 3], frondMat); m.scale.set(s, s * (0.9 + rnd() * 0.5), s); m.position.set(p[0], p[1], p[2]); m.rotation.y = rnd() * 6.28; m.frustumCulled = false; addMesh(ctx, m);
    });
    pick(ctx, 34, function (i, kk) {
      var side = kk % 2 ? 1 : -1, p = pAt(ctx, Math.min(ctx.path.length - 1, i + (kk % 5)), side * (1900 + rnd() * 3800), -1400 - rnd() * 1200), s = 2200 + rnd() * 3400;
      var m = new T.Mesh(kelpGeos[kk % 3], kelpMat); m.scale.set(s * (0.6 + rnd() * 0.5), s, s * (0.6 + rnd() * 0.5)); m.position.set(p[0], p[1], p[2]); m.rotation.y = rnd() * 6.28; m.frustumCulled = false; addMesh(ctx, m);
    });
    // ---- giant glowing jellyfish drifting in the water column
    var jg = (function () {
      var pts = [], n = 8; for (var q = 0; q <= n; q++) { var a = q / n * PI / 2; pts.push(new T.Vector2(Math.sin(a) * (1 + 0.1 * Math.sin(a * 6)), Math.cos(a) * 0.7)); }
      pts.push(new T.Vector2(0.9, -0.02));
      return keep(new T.LatheGeometry(pts, 20));
    })();
    var jellyVS = 'uniform float uT; varying vec3 vN; varying vec3 vV; varying float vY; uniform float uPh; void main(){ vec3 p=position; float pulse=sin(uT*1.6+uPh); p.xz*=1.0+0.1*pulse*(1.0-p.y*0.5); p.y*=1.0-0.07*pulse; vec4 wp=modelMatrix*vec4(p,1.); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-wp.xyz); vY=position.y; gl_Position=projectionMatrix*viewMatrix*wp; }';
    var jellyFS = 'uniform vec3 uC; uniform float uT; uniform float uPh; varying vec3 vN; varying vec3 vV; varying float vY; void main(){ float f=pow(1.0-abs(dot(normalize(vN),normalize(vV))),2.0); float rib=0.5+0.5*sin(atan(vN.z,vN.x)*14.0); vec3 c=uC*(0.25+f*1.6+rib*0.25*(0.5+0.5*sin(uT*1.6+uPh)))*(0.7+0.5*vY); gl_FragColor=vec4(c,0.35+f*0.5); }';
    var jellies = [], jcols = [[0.3, 1.6, 1.4], [1.5, 0.4, 1.3], [0.6, 1.0, 1.8]], tentLines = [];
    var tg = (function () { var P = [], r = prng(4); for (var l = 0; l < 14; l++) { var a = r() * 6.28, rr = r() * 0.7, x = Math.cos(a) * rr, z = Math.sin(a) * rr; for (var s = 0; s < 8; s++) { var y0 = -s * 0.22, y1 = -(s + 1) * 0.22; P.push(x + Math.sin(s * 0.9 + l) * 0.06, y0, z, x + Math.sin((s + 1) * 0.9 + l) * 0.06, y1, z); } } var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); return keep(g); })();
    pick(ctx, 26, function (i, kk) {
      var side = kk % 2 ? 1 : -1, p = pAt(ctx, i, side * (1900 + rnd() * 3500), 300 + rnd() * 2800), s = 160 + rnd() * 420, c = jcols[kk % 3], ph = rnd() * 6;
      var mat = keep(new T.ShaderMaterial({ uniforms: { uT: uT, uC: { value: new T.Color(c[0], c[1], c[2]) }, uPh: { value: ph } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false, vertexShader: jellyVS, fragmentShader: jellyFS }));
      var grp = new T.Group(), bell = new T.Mesh(jg, mat); bell.scale.set(s, s, s); grp.add(bell);
      var tl = new T.LineSegments(tg, keep(new T.LineBasicMaterial({ color: new T.Color(c[0] * 0.8, c[1] * 0.8, c[2] * 0.8), transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false })));
      tl.scale.set(s, s * 1.6, s); tl.position.y = -0.0; grp.add(tl);
      var halo = glowTex(Math.round(c[0] * 120) + ',' + Math.round(c[1] * 120) + ',' + Math.round(c[2] * 120));
      grp.position.set(p[0], p[1], p[2]); grp.rotation.y = rnd() * 6.28; grp.userData.base = p[1]; grp.userData.ph = ph; grp.frustumCulled = false; addMesh(ctx, grp); jellies.push(grp);
    });
    call(ctx, 'addAnimated', function (t) {
      for (var j = 0; j < jellies.length; j++) { var o = jellies[j]; o.position.y = o.userData.base + Math.sin(t * 0.35 + o.userData.ph) * 90; o.rotation.y += 0.0015; }
    });

    // ---- caustic light shafts from above (sun direction), additive, flickering
    var st = shaftTex(), shafts = [], sdir = new T.Vector3(0.5, 0.45, -0.6).normalize();
    if (st) {
      var stx = keep(tex(st)), sg = keep(new T.PlaneGeometry(1, 1)); sg.translate(0, -0.5, 0);
      var smat = keep(new T.ShaderMaterial({ uniforms: { uT: uT, uMap: { value: stx }, uC: { value: new T.Color(0.35, 1.0, 0.85) } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false,
        vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: 'uniform sampler2D uMap; uniform vec3 uC; uniform float uT; varying vec2 vU; void main(){ float a=texture2D(uMap,vec2(vU.x,fract(vU.y*1.5-uT*0.02))).r; float fl=0.6+0.4*sin(uT*0.7+vU.x*6.0); float fade=smoothstep(0.0,0.15,vU.y)*(1.0-smoothstep(0.6,1.0,vU.y)); gl_FragColor=vec4(uC*a*fl*fade*0.22,1.0); }' }));
      pick(ctx, 16, function (i, kk) {
        var side = kk % 2 ? 1 : -1, p = pAt(ctx, i, side * (2300 + rnd() * 3000), 2000 + rnd() * 1000), w = 700 + rnd() * 900;
        var m = new T.Mesh(sg, smat), m2 = new T.Mesh(sg, smat);
        [m, m2].forEach(function (q, qi) { q.scale.set(w, 9000, 1); q.position.set(p[0] + sdir.x * 2000, p[1] + 1500, p[2] + sdir.z * 2000); q.frustumCulled = false; q.renderOrder = -3; addMesh(ctx, q); q.userData.yaw = rnd() * PI + qi * PI / 2; });
        shafts.push(m, m2);
      });
      var tmpQ = new T.Quaternion(), upV = new T.Vector3(0, -1, 0), dn = new T.Vector3(-sdir.x, -sdir.y, -sdir.z).normalize(), yawQ = new T.Quaternion(), yAx = new T.Vector3(0, 1, 0);
      tmpQ.setFromUnitVectors(upV, dn);
      for (k = 0; k < shafts.length; k++) { yawQ.setFromAxisAngle(dn, shafts[k].userData.yaw); shafts[k].quaternion.copy(yawQ).multiply(tmpQ); }
    }

    // ---- spore particles, wrapped around the camera entirely on the GPU
    (function () {
      var n = 900, R = 2600, pos = new Float32Array(n * 3), cl = new Float32Array(n * 3), ph = new Float32Array(n), pal = [[0.3, 1.5, 1.2], [0.5, 1.8, 0.7], [1.6, 0.4, 1.3], [0.7, 1.2, 1.8]];
      for (i = 0; i < n; i++) {
        pos[i * 3] = rnd() * 2 * R; pos[i * 3 + 1] = rnd() * 2 * R; pos[i * 3 + 2] = rnd() * 2 * R;
        var c = pal[i % 4]; cl[i * 3] = c[0]; cl[i * 3 + 1] = c[1]; cl[i * 3 + 2] = c[2]; ph[i] = rnd() * 6.28;
      }
      var g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(cl, 3)); g.setAttribute('ph', new T.BufferAttribute(ph, 1));
      var m = keep(new T.ShaderMaterial({ uniforms: { uT: uT, uR: { value: R } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, vertexColors: true,
        vertexShader: 'attribute float ph; uniform float uT; uniform float uR; varying vec3 vC; void main(){ vec3 p=position; p.x+=sin(uT*0.4+ph*3.0)*60.0; p.z+=cos(uT*0.3+ph*5.0)*60.0; p.y+=uT*18.0+sin(uT*0.7+ph)*30.0; vec3 d=mod(p-cameraPosition+uR,2.0*uR)-uR; vec4 mv=viewMatrix*vec4(cameraPosition+d,1.0); float tw=0.6+0.4*sin(uT*2.0+ph*7.0); vC=color*tw*(1.0-smoothstep(uR*0.6,uR,length(d))); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(900.0/max(-mv.z,1.0),1.5,9.0)*(0.7+0.5*tw); }',
        fragmentShader: 'varying vec3 vC; void main(){ float a=smoothstep(0.5,0.0,length(gl_PointCoord-0.5)); gl_FragColor=vec4(vC*a,a); }' }));
      var pts = new T.Points(g, m); pts.frustumCulled = false; addMesh(ctx, pts);
    })();

    // ---- low murky fog banks
    var fg0 = glowTex('60,200,170');
    if (fg0) {
      var cdir = courseDir(ctx), fm = keep(new T.MeshBasicMaterial({ map: keep(tex(fg0)), color: new T.Color(0.35, 0.9, 0.75), transparent: true, opacity: 0.18, blending: T.AdditiveBlending, depthWrite: false, fog: false })), fgeo = keep(new T.PlaneGeometry(1, 1));
      var banks = [];
      for (k = 0; k < 5; k++) { var b = new T.Mesh(fgeo, fm); b.scale.set(40000, 3000 + k * 600, 1); b.renderOrder = -4; b.frustumCulled = false; addMesh(ctx, b); banks.push(b); }
      call(ctx, 'addAnimated', function (t) {
        var cp = ctx.camera ? ctx.camera.position : null; if (!cp) return;
        for (var q = 0; q < banks.length; q++) { banks[q].position.set(cp.x + cdir[0] * (16000 + q * 1500), -400 + q * 500 + Math.sin(t * 0.1 + q) * 80, cp.z + cdir[2] * (16000 + q * 1500)); banks[q].lookAt(cp.x, banks[q].position.y, cp.z); }
      });
    }

    // ---- real CC0 nature via NatureKit (pack_abyss2): giant bioluminescent fungi, glowing fern mounds, willows and glowing logs
    var nat = null;
    if (window.NatureKit && window.NaturePacks && NaturePacks.abyss2) {
      try {
        var OP = 'abyss2', depth = function (x, z, pt) { var h = Math.abs(Math.sin(x * 0.0013 + z * 0.0021) * 43758.5453) % 1; return pt.p[1] - 1100 - h * 2000; };
        var PALA = { Green: 0x1f9f7a, DarkGreen: 0x0c4a44, Rock: 0x2a4f5c, Wood: 0x2b3a4a, Berry: 0xff4fd8, Cyan: 0x45ffe0, Yellow: 0xc9ff4a, Mushroom_Top: 0x7a4dff, Mushroom_Bottom: 0xd8fff0 };
        nat = NatureKit.scatter(ctx, { path: ctx.path, seed: 777, chunks: 6, far: 17000, items: [
          { pack: OP, palette: PALA, palKey: 'ab2', ids: ['abyss2_mush_big'], n: 50, h: [1400, 2300], lat: [3600, 7500], y: depth, tilt: 0.25, sway: 0.01, jitter: 0.2 },
          { pack: OP, palette: PALA, palKey: 'ab2', ids: ['abyss2_mush_cluster', 'abyss2_mush_bolete'], n: 90, h: [350, 900], lat: [2000, 6000], y: depth, tilt: 0.35, sway: 0.01, jitter: 0.2 },
          { pack: OP, palette: PALA, palKey: 'ab2', ids: ['abyss2_mound'], n: 36, h: [350, 800], lat: [2000, 6000], y: depth, tilt: 0.3, sway: 0.01, jitter: 0.2 },
          { pack: OP, palette: PALA, palKey: 'ab2', ids: ['abyss2_willow'], n: 20, h: [1800, 2600], lat: [3800, 7500], y: depth, tilt: 0.1, sway: 0.04, jitter: 0.15 },
          { pack: OP, palette: PALA, palKey: 'ab2', ids: ['abyss2_berry'], n: 40, h: [220, 420], lat: [1800, 5000], y: depth, tilt: 0.3, sway: 0.03, jitter: 0.2 },
          { pack: OP, palette: PALA, palKey: 'ab2', ids: ['abyss2_flowers', 'abyss2_fern'], n: 110, h: [120, 330], lat: [1800, 5500], y: depth, tilt: 0.4, sway: 0.05, jitter: 0.25 },
          { pack: OP, palette: PALA, palKey: 'ab2', ids: ['abyss2_log'], n: 22, h: [180, 380], lat: [2000, 5000], y: depth, tilt: 0.2, sway: 0, jitter: 0.15 }
        ] });
        call(ctx, 'addAnimated', function (t) { if (nat) nat.update(ctx.camera, t); });
      } catch (e) { nat = null; }
    }

    return function () {
      if (undo) undo();
      if (nat) { try { nat.dispose(); } catch (e) {} nat = null; }
      for (var q = 0; q < disposables.length; q++) { try { disposables[q].dispose(); } catch (e) {} }
      disposables.length = 0;
    };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'overgrowth', name: 'Abyssal Overgrowth', apply: themeOG });
})();
