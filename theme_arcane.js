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

  // camera-relative drifting particles that wrap around the camera
  function motes(ctx, n, R, cols, size, drift, opacity) {
    var pos = new Float32Array(n * 3), col = new Float32Array(n * 3), rnd = ctx.rnd || Math.random, i;
    for (i = 0; i < n; i++) {
      pos[i * 3] = (rnd() - 0.5) * 2 * R; pos[i * 3 + 1] = (rnd() - 0.5) * 2 * R; pos[i * 3 + 2] = (rnd() - 0.5) * 2 * R;
      var c = new T.Color(cols[i % cols.length]); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    var m = new T.PointsMaterial({ size: size, vertexColors: true, transparent: true, opacity: opacity, blending: T.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false });
    var pts = new T.Points(g, m); pts.frustumCulled = false; addMesh(ctx, pts);
    var D = 2 * R;
    call(ctx, 'addAnimated', function (t, dt) {
      var cp = ctx.camera ? ctx.camera.position : { x: 0, y: 0, z: 0 };
      dt = dt || 0.016;
      for (var j = 0; j < n; j++) {
        var k = j * 3;
        pos[k] += Math.sin(t * 0.7 + j) * drift * dt; pos[k + 1] += drift * 0.6 * dt; pos[k + 2] += Math.cos(t * 0.6 + j * 1.3) * drift * dt;
        pos[k] = cp.x + ((pos[k] - cp.x + R) % D + D) % D - R;
        pos[k + 1] = cp.y + ((pos[k + 1] - cp.y + R) % D + D) % D - R;
        pos[k + 2] = cp.z + ((pos[k + 2] - cp.z + R) % D + D) % D - R;
      }
      g.attributes.position.needsUpdate = true;
    });
  }
  // stars on a sphere that follows the camera
  function stars(ctx, n, rad, cols, size, minY) {
    var pos = new Float32Array(n * 3), col = new Float32Array(n * 3), rnd = ctx.rnd || Math.random;
    for (var i = 0; i < n; i++) {
      var u = rnd() * 2 - 1, a = rnd() * PI * 2, s = Math.sqrt(1 - u * u);
      if (u < minY) u = -u;
      pos[i * 3] = Math.cos(a) * s * rad; pos[i * 3 + 1] = u * rad; pos[i * 3 + 2] = Math.sin(a) * s * rad;
      var c = new T.Color(cols[i % cols.length]), b = 0.4 + rnd() * 0.6; col[i * 3] = c.r * b; col[i * 3 + 1] = c.g * b; col[i * 3 + 2] = c.b * b;
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    var pts = new T.Points(g, new T.PointsMaterial({ size: size, vertexColors: true, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
    pts.frustumCulled = false; addMesh(ctx, pts);
    call(ctx, 'addAnimated', function () { if (ctx.camera) pts.position.copy(ctx.camera.position); });
    return pts;
  }
  // billboard-ish sky plane that sits at a fixed world direction from the camera
  function skyPlane(ctx, mat, w, h, dir, dist) {
    var m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.frustumCulled = false; m.renderOrder = -5; addMesh(ctx, m);
    var d = new T.Vector3(dir[0], dir[1], dir[2]).normalize();
    call(ctx, 'addAnimated', function () {
      if (!ctx.camera) return;
      m.position.copy(ctx.camera.position).addScaledVector(d, dist); m.lookAt(ctx.camera.position);
    });
    return m;
  }
  function courseDir(ctx) {
    var p = ctx.path, a = p[0].p, b = p[p.length - 1].p, x = b[0] - a[0], z = b[2] - a[2], l = Math.sqrt(x * x + z * z) || 1;
    return [x / l, 0, z / l];
  }
  function beamGeo(h, r) {
    var g = new T.CylinderGeometry(r * 0.04, r, h, 20, 1, true), pa = g.attributes.position, c = new Float32Array(pa.count * 3);
    for (var i = 0; i < pa.count; i++) { var f = 1 - (h / 2 - pa.getY(i)) / h * 0.0; var t = (pa.getY(i) + h / 2) / h; f = Math.pow(t, 1.5); c[i * 3] = f; c[i * 3 + 1] = f; c[i * 3 + 2] = f; }
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    return g;
  }


  /* ============================================================ ARCANE SINGULARITY */
  function wrapDraw(o, fn) {
    var g = o.g, dx, dy;
    for (dx = -1; dx <= 1; dx++) for (dy = -1; dy <= 1; dy++) { g.save(); g.translate(dx * o.w, dy * o.h); fn(g); g.restore(); }
  }
  function arTextures() {
    var W = 256, H = 512, col = cv(W, H), ht = cv(W, H), ro = cv(W, H), em = cv(W, H), rnd = prng(1337), i;
    if (!col) return null;
    // obsidian base: deep violet-black with conchoidal facets
    var gr = col.g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#0c0618'); gr.addColorStop(0.5, '#120a24'); gr.addColorStop(1, '#0c0618');
    col.g.fillStyle = gr; col.g.fillRect(0, 0, W, H); fill(ht, grey(128)); fill(ro, grey(40));
    var facets = [];
    for (i = 0; i < 46; i++) {
      var cx = rnd() * W, cy = rnd() * H, r = 30 + rnd() * 60, a0 = rnd() * 6.28, pts = [], k, v = 90 + rnd() * 80;
      for (k = 0; k < 5; k++) { var a = a0 + k / 5 * 6.28 + rnd() * 0.6, rr = r * (0.6 + rnd() * 0.5); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 1.5]); }
      facets.push({ p: pts, v: v, s: 14 + rnd() * 26 });
    }
    function poly(g, p) { g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (var j = 1; j < p.length; j++) g.lineTo(p[j][0], p[j][1]); g.closePath(); }
    wrapDraw(col, function (g) { facets.forEach(function (f) { poly(g, f.p); g.fillStyle = 'rgba(' + (f.s | 0) + ',' + ((f.s * 0.5) | 0) + ',' + ((f.s * 1.8) | 0) + ',0.16)'; g.fill(); }); });
    wrapDraw(ht, function (g) { facets.forEach(function (f) { poly(g, f.p); g.fillStyle = grey(f.v); g.fill(); }); });
    speck(col, 2200, rnd, 30, 140, 0.05, 2); speck(ht, 3000, rnd, 100, 160, 0.3, 2);
    speck(ro, 1500, rnd, 60, 130, 0.3, 3);
    // energy veins: branching random walks
    var segs = [];
    function vein(x, y, ang, steps, wd, depth) {
      for (var s = 0; s < steps; s++) {
        ang += (rnd() - 0.5) * 0.7; var nx = x + Math.cos(ang) * 9, ny = y + Math.sin(ang) * 9;
        segs.push([x, y, nx, ny, wd]); x = nx; y = ny;
        if (depth > 0 && rnd() < 0.07) vein(x, y, ang + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.7), 6 + (rnd() * 14 | 0), wd * 0.65, depth - 1);
      }
    }
    for (i = 0; i < 9; i++) vein(rnd() * W, rnd() * H, (rnd() < 0.5 ? 1.57 : -1.57) + (rnd() - 0.5) * 1.2, 26 + (rnd() * 20 | 0), 3.2, 2);
    function stroke(o, passes, hot) {
      passes.forEach(function (ps) {
        wrapDraw(o, function (g) {
          g.lineCap = 'round'; segs.forEach(function (s) {
            g.lineWidth = s[4] * ps[0]; g.strokeStyle = ps[1]; g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); g.stroke();
          });
        });
      });
    }
    fill(em, '#000');
    stroke(em, [[7, 'rgba(120,30,255,0.10)'], [4, 'rgba(160,40,255,0.25)'], [2.2, 'rgba(210,90,255,0.7)'], [1, 'rgba(120,240,255,1)'], [0.4, 'rgba(255,255,255,1)']]);
    // cyan nodes at junctions
    wrapDraw(em, function (g) { for (var n = 0; n < segs.length; n += 17) { var s = segs[n], rg = g.createRadialGradient(s[0], s[1], 0, s[0], s[1], 9); rg.addColorStop(0, 'rgba(180,255,255,0.9)'); rg.addColorStop(1, 'rgba(120,60,255,0)'); g.fillStyle = rg; g.fillRect(s[0] - 9, s[1] - 9, 18, 18); } });
    stroke(col, [[3, 'rgba(70,20,140,0.6)']]);
    stroke(ht, [[3.2, 'rgba(40,40,40,0.9)']]);
    stroke(ro, [[3, 'rgba(150,150,150,0.8)']]);
    return { col: col, nor: normalFrom(ht, 3.0), ro: ro, em: em };
  }
  function nebulaTex(seed, hue) {
    var o = cv(256, 256); if (!o) return null; var g = o.g, rnd = prng(seed);
    for (var i = 0; i < 26; i++) {
      var x = 128 + (rnd() - 0.5) * 110, y = 128 + (rnd() - 0.5) * 110, r = 30 + rnd() * 60, h = hue + (rnd() - 0.5) * 50;
      var rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, 'hsla(' + h + ',90%,60%,0.22)'); rg.addColorStop(1, 'hsla(' + h + ',90%,40%,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
    }
    var m = g.createRadialGradient(128, 128, 20, 128, 128, 128); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = m; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = 'source-over';
    return o;
  }

  var BH_VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }';
  var BH_FRAG = [
    'varying vec2 vUv; uniform float uT;',
    'float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }',
    'float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }',
    'vec3 ramp(float x){ vec3 a=vec3(2.6,2.4,2.8), b=vec3(0.5,1.9,2.6), c=vec3(2.2,0.3,1.9), d=vec3(0.45,0.08,1.2);',
    '  return x<0.33? mix(a,b,x/0.33) : x<0.66? mix(b,c,(x-0.33)/0.33) : mix(c,d,clamp((x-0.66)/0.34,0.0,1.0)); }',
    'void main(){',
    '  vec2 p=(vUv-0.5)*2.0; float r=length(p);',
    '  if(r>1.0) discard;',
    '  vec3 col=vec3(0.0); float a=0.0;',
    '  // lensed halo: back of the disc bent over and under the hole',
    '  float rh=length(p*vec2(1.0,1.0)); float halo=exp(-pow((rh-0.30)/0.07,2.0));',
    '  float ang=atan(p.y,p.x); float sw=0.6+0.4*sin(ang*5.0+rh*30.0-uT*2.0)*vn(vec2(ang*3.0,rh*12.0-uT));',
    '  col+=ramp(clamp((rh-0.2)*6.0,0.0,1.0))*halo*sw*(1.0+0.7*smoothstep(0.0,1.0,p.x*0.5+0.5));',
    '  // photon ring',
    '  float ph=exp(-pow((rh-0.215)/0.012,2.0)); col+=vec3(3.0,2.6,3.4)*ph;',
    '  // tilted accretion disc',
    '  vec2 q=vec2(p.x,p.y/0.2); float rd=length(q); float dm=smoothstep(0.32,0.4,rd)*(1.0-smoothstep(0.78,1.0,rd));',
    '  float an=atan(q.y,q.x); float sp=an+uT*(0.9/(rd+0.2));',
    '  float bands=0.55+0.45*sin(rd*70.0+sp*2.0)*vn(vec2(sp*2.5,rd*20.0));',
    '  float dop=0.45+0.9*smoothstep(-1.0,1.0,-q.x/ max(rd,0.01));',
    '  vec3 dc=ramp(clamp((rd-0.32)/0.6,0.0,1.0))*dm*bands*dop*1.5;',
    '  bool front=p.y<0.0; bool inHole=rh<0.2;',
    '  col+= dc;',
    '  float lum=max(col.r,max(col.g,col.b));',
    '  a=clamp(lum,0.0,1.0);',
    '  // event horizon: black unless the near side of the disc passes in front',
    '  if(inHole && !(front && dm>0.02)){ col=vec3(0.0); a=1.0; }',
    '  // soft outer glow',
    '  float gl=exp(-r*r*5.0)*0.12; col+=vec3(0.5,0.12,0.9)*gl; a=max(a,gl*1.5);',
    '  a*=1.0-smoothstep(0.85,1.0,r);',
    '  gl_FragColor=vec4(col,a);',
    '}'
  ].join('\n');

  function themeArcane(ctx) {
    var tx = arTextures(), rnd = ctx.rnd || Math.random, undo = null, disposables = [], uT = { value: 0 }, k, i;
    function keep(o) { disposables.push(o); return o; }
    call(ctx, 'setSky', [0.004, 0.0, 0.025], [0.06, 0.012, 0.15], [0.24, 0.04, 0.34], 0.5);
    call(ctx, 'setEnv', 1.7);
    call(ctx, 'setLights', { hemi: 0.5, sun: 0.35, sunColor: 0xb07aff, hemiSky: 0x6a2cff, hemiGround: 0x2a0a50 });
    call(ctx, 'setTone', 1.05, 'aces');
    call(ctx, 'recolorRamps', [0xffffff, 0xd8c8ff, 0xf0d0ff], 0.7, 1.25);
    call(ctx, 'rimColor', 0xa550ff);
    try { if (ctx.rimMat) { if (ctx.rimMat.emissive) { ctx.rimMat.emissive.setHex(0xa550ff); ctx.rimMat.emissiveIntensity = 3.5; } else if (ctx.rimMat.color) ctx.rimMat.color.multiplyScalar(2.8); } } catch (e) {}
    call(ctx, 'streakColor', 0xc080ff);
    call(ctx, 'setHud', { font: '"Cinzel","Trajan Pro","Georgia",serif', accent: '#c07aff', accent2: '#4de8ff', text: '#f0e6ff' });
    call(ctx, 'setPost', { bloom: 1.25, bloomThreshold: 0.72, saturation: 1.22, contrast: 1.15, exposure: 1.0, tint: [1.0, 0.94, 1.1], lift: [0.02, 0, 0.05], vignette: 0.55, grain: 0.035, aberration: 0.006, distortion: 0.05, speedBlur: 0.3, rays: 0.35 });
    call(ctx, 'setGodRays', 0.35, [0.7, 0.4, 1.0]);
    call(ctx, 'setPixelation', 1);
    setProp(ctx.fog, 'near', 2500); setProp(ctx.fog, 'far', 22000);
    var rm = ctx.rampMat;
    if (tx) { rampSet(ctx, tx.col, tx.nor, tx.ro, [1.2, 1.2]); undo = setEmissiveMap(ctx, tx.em, 2.4, 0xffffff); }
    setProp(rm, 'roughness', 0.32); setProp(rm, 'metalness', 0.25); setProp(rm, 'envMapIntensity', 1.9);
    setProp(rm, 'clearcoat', 1); setProp(rm, 'clearcoatRoughness', 0.05);
    call(ctx, 'setRampFx', { macro: 0.22, wear: 0.1, detail: 0.4, scale: 1.1, wet: 0.25, wetColor: [0.35, 0.12, 0.7], dust: 0, clearcoat: 1, clearcoatRoughness: 0.04, iridescence: 0.7, sheen: 0.5, sheenColor: [0.4, 0.15, 0.9] });
    setProp(rm, 'iridescence', 0.7);
    var sl = ctx.slabMat; if (sl) { setHex(sl, 0x08030f); setProp(sl, 'roughness', 0.2); setProp(sl, 'metalness', 0.85); }
    call(ctx, 'addAnimated', function (t) { uT.value = t; if (rm) rm.emissiveIntensity = 2.4 + Math.sin(t * 1.3) * 0.45 + Math.sin(t * 3.7) * 0.15; });

    // ---------- shared materials
    var obs = keep(new T.MeshPhysicalMaterial({ color: 0x120a22, roughness: 0.25, metalness: 0.3, envMapIntensity: 1.8, clearcoat: 1, clearcoatRoughness: 0.05, flatShading: true }));
    try { obs.iridescence = 0.6; obs.iridescenceIOR = 1.5; } catch (e) {}
    var glowM = keep(new T.MeshBasicMaterial({ color: new T.Color(1.6, 0.5, 2.6), fog: false, toneMapped: false }));
    var glowC = keep(new T.MeshBasicMaterial({ color: new T.Color(0.4, 2.0, 2.6), fog: false, toneMapped: false }));
    var vcol = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.5, envMapIntensity: 2.0, emissive: 0x2a0a60, emissiveIntensity: 0.6, flatShading: true }));

    // ---------- shared geometries
    function lumpy(det, amp, sy, seed) {
      var g = new T.IcosahedronGeometry(1, det), pa = g.attributes.position, r = prng(seed);
      var map = {}, key, v;
      for (v = 0; v < pa.count; v++) {
        key = Math.round(pa.getX(v) * 1000) + '_' + Math.round(pa.getY(v) * 1000) + '_' + Math.round(pa.getZ(v) * 1000);
        if (map[key] === undefined) map[key] = 1 + (r() - 0.5) * amp;
        var s = map[key]; pa.setXYZ(v, pa.getX(v) * s, pa.getY(v) * s * sy, pa.getZ(v) * s);
      }
      g.computeVertexNormals(); return keep(g);
    }
    var rocks = [lumpy(2, 0.55, 0.38, 11), lumpy(2, 0.6, 0.32, 23), lumpy(2, 0.5, 0.42, 37), lumpy(2, 0.65, 0.3, 51)];
    var dripG = keep(new T.ConeGeometry(1, 1, 7, 1)); dripG.translate(0, -0.5, 0); dripG.rotateX(PI);
    var spikeG = keep(new T.ConeGeometry(1, 1, 5, 1)); spikeG.translate(0, 0.5, 0);
    var shardG = keep(new T.OctahedronGeometry(1, 0));

    call(ctx, 'replaceIslands', function (THREE_, r, size) {
      var g = new THREE_.Group();
      var rk = new THREE_.Mesh(rocks[(r() * rocks.length) | 0], obs); rk.scale.set(size, size, size); rk.position.y = -size * 0.2; rk.rotation.y = r() * 6.28; g.add(rk);
      var dr = new THREE_.Mesh(dripG, obs); dr.scale.set(size * 0.5, size * (1.0 + r() * 1.4), size * 0.5); dr.position.y = -size * 0.4; dr.rotation.y = r() * 6; g.add(dr);
      var nc = 3 + ((r() * 4) | 0);
      for (var j = 0; j < nc; j++) {
        var a = r() * 6.28, d = size * (0.1 + r() * 0.6), h = size * (0.2 + r() * 0.7), w = size * (0.04 + r() * 0.06);
        var cs = new THREE_.Mesh(spikeG, r() < 0.65 ? glowM : glowC); cs.scale.set(w, h, w); cs.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); cs.rotation.set((r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5); g.add(cs);
      }
      return g;
    });

    // nebula wisps instead of clouds
    var nm = [], nt = [nebulaTex(3, 280), nebulaTex(4, 190), nebulaTex(5, 320)];
    for (k = 0; k < 3; k++) if (nt[k]) nm.push(keep(new T.MeshBasicMaterial({ map: keep(tex(nt[k])), transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false, fog: true, side: T.DoubleSide })));
    var nplane = keep(new T.PlaneGeometry(1, 1));
    if (nm.length) call(ctx, 'replaceClouds', function (THREE_, r) {
      var g = new THREE_.Group(), m = nm[(r() * nm.length) | 0], s = 900 + r() * 1800;
      for (var j = 0; j < 3; j++) { var p = new THREE_.Mesh(nplane, m); p.scale.set(s, s * (0.5 + r() * 0.4), 1); p.rotation.set((r() - 0.5) * 0.3, j * 1.05 + r() * 0.4, 0); p.position.set((r() - 0.5) * s * 0.3, (r() - 0.5) * s * 0.15, (r() - 0.5) * s * 0.3); g.add(p); }
      return g;
    }); else if (ctx.clouds) ctx.clouds.visible = false;

    // ---------- the singularity
    var cd = courseDir(ctx), hd = new T.Vector3(cd[0], 0.3, cd[2]).normalize(), HDIST = 24000, HS = 11000;
    var bhM = keep(new T.ShaderMaterial({ uniforms: { uT: uT }, vertexShader: BH_VERT, fragmentShader: BH_FRAG, transparent: true, depthWrite: false, fog: false }));
    skyPlane(ctx, bhM, HS, HS, [hd.x, hd.y, hd.z], HDIST);
    var glT = true;
    if (glT) skyPlane(ctx, keep(new T.MeshBasicMaterial({ map: keep(tex(nebulaTex(8, 270))), color: new T.Color(1.3, 0.8, 2.0), transparent: true, blending: T.AdditiveBlending, fog: false, depthWrite: false })), 36000, 36000, [hd.x, hd.y, hd.z], 25000);
    // distant nebula banks
    var nd = [[0.7, 0.35, -0.5], [-0.8, 0.25, -0.1], [0.1, 0.5, 0.9], [-0.4, 0.4, -0.9]];
    for (k = 0; k < nd.length; k++) if (nt[k % 3]) skyPlane(ctx, keep(new T.MeshBasicMaterial({ map: keep(tex(nt[k % 3])), color: new T.Color(0.9, 0.7, 1.4), transparent: true, opacity: 0.6, blending: T.AdditiveBlending, fog: false, depthWrite: false })), 20000, 16000, nd[k], 25500);

    // stars
    stars(ctx, 2200, 23000, [0xffffff, 0xc8b0ff, 0x9af0ff, 0xff9ae8], 2, 0.0);

    // spaghettified debris spiralling into the singularity
    (function () {
      var n = 280, SEG = 6, pos = new Float32Array(n * SEG * 6), col = new Float32Array(n * SEG * 6), ra = new Float32Array(n), an = new Float32Array(n), sp = new Float32Array(n), wob = new Float32Array(n), cc = [[1.0, 0.4, 2.0], [0.3, 1.6, 2.0], [2.0, 0.3, 1.5], [1.6, 1.4, 2.2]], j, s;
      for (j = 0; j < n; j++) {
        ra[j] = 900 + rnd() * 4300; an[j] = rnd() * 6.283; sp[j] = 0.7 + rnd() * 0.8; wob[j] = rnd() * 6.28;
        var c = cc[j % 4];
        for (s = 0; s < SEG; s++) {
          var f0 = 1 - s / SEG, f1 = 1 - (s + 1) / SEG, b = (j * SEG + s) * 6;
          col[b] = c[0] * f0; col[b + 1] = c[1] * f0; col[b + 2] = c[2] * f0; col[b + 3] = c[0] * f1; col[b + 4] = c[1] * f1; col[b + 5] = c[2] * f1;
        }
      }
      var g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
      var ls = new T.LineSegments(g, keep(new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false, fog: false })));
      ls.frustumCulled = false; addMesh(ctx, ls);
      var ex = -cd[2], ez = cd[0], cy = 24000 * hd.y;
      call(ctx, 'addAnimated', function (t, dt) {
        var cp = ctx.camera ? ctx.camera.position : { x: 0, y: 0, z: 0 }; dt = dt || 0.016;
        var cx = cp.x + hd.x * 23800, cz = cp.z + hd.z * 23800, cyy = cp.y + cy;
        for (var q = 0; q < n; q++) {
          var r = ra[q]; var om = sp[q] * 5200 / (r + 300) * 0.9;
          an[q] += om * dt * 0.6; ra[q] = r - (60 + 2200000 / (r + 400)) * dt * 0.12;
          if (ra[q] < 780) { ra[q] = 4600 + rnd() * 700; an[q] = rnd() * 6.283; }
          var stretch = 0.05 + 900 / (r + 100) * 0.3, a0 = an[q];
          for (var u = 0; u < SEG; u++) {
            var aa = a0 - u * stretch / SEG * 1.0, rr = r + u * stretch * r * 0.15 / SEG;
            var ca = Math.cos(aa), sa = Math.sin(aa), px = ca * rr, pz = sa * rr * 0.2, pyy = Math.sin(wob[q] + aa) * rr * 0.02;
            var b = (q * SEG + u) * 6, aa2 = a0 - (u + 1) * stretch / SEG, rr2 = r + (u + 1) * stretch * r * 0.15 / SEG, c2 = Math.cos(aa2), s2 = Math.sin(aa2);
            var qx = c2 * rr2, qz = s2 * rr2 * 0.2;
            pos[b] = cx + ex * px; pos[b + 1] = cyy + pz * 0.9 + pyy; pos[b + 2] = cz + ez * px;
            pos[b + 3] = cx + ex * qx; pos[b + 4] = cyy + qz * 0.9 + pyy; pos[b + 5] = cz + ez * qx;
          }
        }
        g.attributes.position.needsUpdate = true;
      });
    })();

    // ---------- hero props: stretched obsidian monoliths + orbit rings + shards
    var shardParts = [], rr_ = prng(99);
    for (k = 0; k < 7; k++) {
      var sx = (rr_() - 0.5) * 260, sz = (rr_() - 0.5) * 260, hh = 600 + rr_() * 1100, ww = 50 + rr_() * 90;
      shardParts.push({ g: new T.OctahedronGeometry(1, 0), m: M4(sx, hh * 0.5, sz, ww, hh * 0.5, ww, (rr_() - 0.5) * 0.25, rr_() * 6, (rr_() - 0.5) * 0.25), c: 0x1a0f33 });
      shardParts.push({ g: new T.OctahedronGeometry(1, 0), m: M4(sx, hh * 0.5, sz, ww * 0.35, hh * 0.52, ww * 0.35, 0, 0, 0), c: 0x6a28ff });
    }
    var clusterG = keep(mergeGeos(shardParts));
    var hero = [];
    pick(ctx, 14, function (idx, kk) {
      var side = kk % 2 ? 1 : -1, p = pAt(ctx, idx, side * (1900 + rnd() * 2600), 500 + rnd() * 3000), s = 1 + rnd() * 2.2;
      var m = new T.Mesh(clusterG, vcol); m.scale.set(s, s * (1.4 + rnd()), s); m.position.set(p[0], p[1], p[2]); m.rotation.set(0, rnd() * 6, (rnd() - 0.5) * 0.35);
      m.userData.by = p[1]; m.userData.ph = rnd() * 6; addMesh(ctx, m); hero.push(m);
    });
    var ringG = keep(new T.TorusGeometry(1, 0.012, 6, 56)), ringsA = [];
    pick(ctx, 6, function (idx, kk) {
      var side = kk % 2 ? -1 : 1, p = pAt(ctx, idx + 3, side * (2600 + rnd() * 2000), 1500 + rnd() * 2500), s = 700 + rnd() * 900;
      var g = new T.Group(), a = new T.Mesh(ringG, kk % 3 ? glowM : glowC); a.scale.setScalar(s); g.add(a);
      var b = new T.Mesh(ringG, glowC); b.scale.setScalar(s * 0.7); b.rotation.x = 1.0; g.add(b);
      var core = new T.Mesh(shardG, obs); core.scale.set(s * 0.09, s * 0.22, s * 0.09); g.add(core);
      g.position.set(p[0], p[1], p[2]); g.rotation.set(rnd() * 1.5, rnd() * 3, 0); addMesh(ctx, g); ringsA.push(g);
    });
    call(ctx, 'addAnimated', function (t) {
      var i2, o;
      for (i2 = 0; i2 < hero.length; i2++) { o = hero[i2]; o.rotation.y += 0.0015 * (i2 % 2 ? 1 : -1); o.position.y = o.userData.by + Math.sin(t * 0.3 + o.userData.ph) * 40; }
      for (i2 = 0; i2 < ringsA.length; i2++) { o = ringsA[i2]; o.rotation.y += 0.004; o.children[1].rotation.z = t * 0.5 + i2; }
    });

    // low violet ground mist (additive gradient bands following the camera)
    var mt = nebulaTex(21, 275), mist = [];
    if (mt) {
      var mg = keep(new T.PlaneGeometry(1, 1));
      for (k = 0; k < 4; k++) {
        var mtx = keep(tex(mt)); mtx.repeat.set(3, 1);
        var mm = keep(new T.MeshBasicMaterial({ map: mtx, color: new T.Color(0.6, 0.3, 1.1), transparent: true, opacity: 0.12, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide }));
        var mesh = new T.Mesh(mg, mm); mesh.scale.set(50000, 2400, 1); mesh.renderOrder = -4; mesh.frustumCulled = false; addMesh(ctx, mesh); mist.push({ m: mesh, tx: mtx, y: 200 + k * 500, sp: 0.003 + k * 0.001 });
      }
      call(ctx, 'addAnimated', function (t) {
        var cp = ctx.camera ? ctx.camera.position : null; if (!cp) return;
        for (var q = 0; q < mist.length; q++) { var o = mist[q]; o.tx.offset.x = (t * o.sp) % 1; o.m.position.set(cp.x + cd[0] * 20000, o.y, cp.z + cd[2] * 20000); o.m.lookAt(cp.x, o.y, cp.z); }
      });
    }
    motes(ctx, 240, 2600, [0xb070ff, 0x4de8ff, 0xff50d0], 20, 90, 0.8);

    /* ---------- real CC0 arcane scenery: Kenney Space Kit crystal spires/shards + meteors, Nature Kit island base (nature/pack_arcane.js) via NatureKit ---------- */
    var nat = [];
    if (window.NatureKit && window.NaturePacks && NaturePacks.arcane && ctx.path && ctx.path.length > 4) {
      var AP = 'arcane', AR = ctx.path, minY = 1e9, ai;
      for (ai = 0; ai < AR.length; ai += 3) minY = Math.min(minY, AR[ai].p[1]);
      /* deterministic (no Math.random) height jitter from world x,z */
      var hY = function (x, z, a, b) { var f = Math.sin(x * 0.00731 + z * 0.00413) * 43758.5453; f -= Math.floor(f); return a + (b - a) * f; };
      /* dark obsidian bases; crystal values are HDR (>1) so they glow through bloom under Lambert shading */
      var ARK = { rock: 0x3b2a66, rockTrack: 0x2a1c4d };
      var PAL_ISLE = { stone: 0x6a3fd6, stoneDark: 0x2a1560, grass: 0x35e6d6, dirt: 0x3d2a7a, dirtDark: 0x1c1040, rock: 0x4a2f80, rockTrack: 0x34205e, crystal: [0.5, 1.5, 1.9] };
      var PAL_MET = { rock: [0.22, 0.14, 0.38], rockTrack: [0.2, 0.12, 0.34], crystal: [1.1, 0.45, 2.0] };
      var PAL_SPV = { rock: ARK.rock, rockTrack: ARK.rockTrack, crystal: [1.1, 0.45, 2.0] };
      var PAL_SPM = { rock: ARK.rock, rockTrack: ARK.rockTrack, crystal: [1.9, 0.4, 1.45] };
      var PAL_SHD = { rock: ARK.rock, rockTrack: ARK.rockTrack, crystal: [0.45, 1.6, 2.0] };
      /* floating islands are now a mix of Nature Kit rock platforms and CC0 meteors (crystal-studded), drifting around track height */
      nat.push(NatureKit.scatter(ctx, { path: AR, seed: 9117, chunks: 6, far: 17000, items: [
        { pack: AP, palette: PAL_ISLE, palKey: 'isle', ids: ['arc_isle_a'], n: 40, h: [900, 1700], lat: [3500, 9000], bias: 1.2, sway: 0, jitter: .25,
          y: function (x, z, pt) { return pt.p[1] + hY(x, z, -900, 500); }, tilt: .08 },
        { pack: AP, palette: PAL_MET, palKey: 'met', ids: ['arc_meteor_a', 'arc_meteor_b'], n: 55, h: [700, 1300], lat: [3500, 9000], bias: 1.2, sway: 0, jitter: .2,
          y: function (x, z, pt) { return pt.p[1] + hY(x, z, -400, 1200); }, tilt: .4 },
        /* crystal spires rising from the void floor below the run */
        { pack: AP, palette: PAL_SPV, palKey: 'spV', ids: ['arc_spire_a', 'arc_spire_b'], n: 130, h: [1400, 2300], lat: [2600, 6000], bias: 1.1, sway: 0, jitter: .3, tilt: .06,
          y: function (x, z, pt) { return minY - 2000; }, sink: .05 },
        { pack: AP, palette: PAL_SPM, palKey: 'spM', ids: ['arc_spire_c'], n: 60, h: [1400, 2300], lat: [2600, 6000], bias: 1.1, sway: 0, jitter: .3, tilt: .06,
          y: function (x, z, pt) { return minY - 2000; }, sink: .05 },
        /* crystal shards hovering near the track */
        { pack: AP, palette: PAL_SHD, palKey: 'sh', ids: ['arc_shard_a', 'arc_shard_b'], n: 180, h: [120, 340], lat: [1400, 4500], bias: 1.0, sway: .02, jitter: .35,
          y: function (x, z, pt) { return pt.p[1] + hY(x, z, -300, 900); } }
      ] }));
      /* the stock sky islands are replaced by the NatureKit islands above */
      if (ctx.islands) ctx.islands.visible = false;
      call(ctx, 'addAnimated', function (t) { for (var ni = 0; ni < nat.length; ni++) nat[ni].update(ctx.camera, t); });
    }

    return function () {
      if (undo) undo();
      for (var nd = 0; nd < nat.length; nd++) { try { nat[nd].dispose(); } catch (e) {} }
      nat.length = 0;
      for (var q = 0; q < disposables.length; q++) { try { disposables[q].dispose(); } catch (e) {} }
      disposables.length = 0;
    };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'arcane', name: 'Arcane Singularity', apply: themeArcane });
})();
