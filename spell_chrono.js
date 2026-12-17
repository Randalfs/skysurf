(function () {
  'use strict';
  (window.SpellPack = window.SpellPack || []).push({
    id: 'chrono',
    name: 'Chrono Fracture',
    create: function (env) {
      var THREE = env.THREE;
      var PI = Math.PI, TAU = PI * 2;
      var N = 300, NV = 3, PER = 100, NM = 28, NSLOT = 2;
      var T_EXP = 0.6, T_HOLD = 2.6, T_REL = 3.6, T_END = 4.5;
      var R0 = 650;
      var rnd = env.rnd;

      function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
      function eo(u) { u = clamp(u, 0, 1); var k = 1 - u; return 1 - k * k * k; }
      function hash(a, b) { var x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); }

      // ---------- textures (4 canvases) ----------
      function mkCanvas(s) { var c = document.createElement('canvas'); c.width = s; c.height = s; return c; }
      function ringTex(variant) {
        var c = mkCanvas(512), g = c.getContext('2d');
        g.clearRect(0, 0, 512, 512);
        g.translate(256, 256);
        g.strokeStyle = '#ffffff'; g.fillStyle = '#ffffff';
        g.lineWidth = 3;
        g.beginPath(); g.arc(0, 0, 250, 0, TAU); g.stroke();
        g.lineWidth = 2;
        g.beginPath(); g.arc(0, 0, 232, 0, TAU); g.stroke();
        for (var i = 0; i < 60; i++) {
          g.save(); g.rotate(i / 60 * TAU);
          var major = i % 5 === 0;
          g.lineWidth = major ? 5 : 2;
          g.beginPath(); g.moveTo(0, -232); g.lineTo(0, major ? -205 : -218); g.stroke();
          g.restore();
        }
        if (variant) {
          g.lineWidth = 3;
          g.setLineDash && g.setLineDash([14, 10]);
          g.beginPath(); g.arc(0, 0, 190, 0, TAU); g.stroke();
          g.setLineDash && g.setLineDash([]);
          for (var k = 0; k < 12; k++) {
            g.save(); g.rotate(k / 12 * TAU); g.beginPath(); g.moveTo(-8, -190); g.lineTo(0, -178); g.lineTo(8, -190); g.closePath(); g.fill(); g.restore();
          }
        } else {
          g.font = 'bold 26px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          for (var h = 1; h <= 12; h++) {
            var a = h / 12 * TAU;
            g.fillText(String(h), Math.sin(a) * 178, -Math.cos(a) * 178);
          }
        }
        var t = new THREE.CanvasTexture(c); return t;
      }
      function handsTex() {
        var c = mkCanvas(512), g = c.getContext('2d');
        g.clearRect(0, 0, 512, 512);
        g.translate(256, 256);
        g.fillStyle = '#ffffff'; g.strokeStyle = '#ffffff';
        g.beginPath(); g.moveTo(-6, 30); g.lineTo(-3, -215); g.lineTo(0, -235); g.lineTo(3, -215); g.lineTo(6, 30); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(-9, 20); g.lineTo(-5, -130); g.lineTo(0, -150); g.lineTo(5, -130); g.lineTo(9, 20); g.closePath(); g.fill();
        g.beginPath(); g.arc(0, 0, 14, 0, TAU); g.fill();
        g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 24, 0, TAU); g.stroke();
        return new THREE.CanvasTexture(c);
      }
      function glowTex() {
        var c = mkCanvas(128), g = c.getContext('2d');
        var gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        gr.addColorStop(0, 'rgba(255,255,255,1)');
        gr.addColorStop(0.3, 'rgba(255,255,255,0.35)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
        return new THREE.CanvasTexture(c);
      }
      var texA = ringTex(0), texB = ringTex(1), texH = handsTex(), texG = glowTex();

      // ---------- shard geometry ----------
      var seeds = new Float32Array(N);
      for (var si = 0; si < N; si++) seeds[si] = rnd();
      function shardGeo(seed, sides) {
        var s = seed;
        function r() { s = (s * 16807) % 2147483647; return s / 2147483647; }
        var pts = [], i;
        var top = [0, 1.0 + r() * 0.6, 0], bot = [(r() - .5) * .3, -(0.8 + r() * 0.6), (r() - .5) * .3];
        for (i = 0; i < sides; i++) {
          var a = i / sides * TAU + (r() - .5) * 0.5, rad = 0.3 + r() * 0.35;
          pts.push([Math.cos(a) * rad, (r() - .5) * 0.7, Math.sin(a) * rad]);
        }
        var P = [], B = [];
        function tri(a, b, c) {
          P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
          B.push(1, 0, 0, 0, 1, 0, 0, 0, 1);
        }
        for (i = 0; i < sides; i++) {
          var n = (i + 1) % sides;
          tri(top, pts[i], pts[n]);
          tri(bot, pts[n], pts[i]);
        }
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        g.setAttribute('bary', new THREE.Float32BufferAttribute(B, 3));
        g.computeVertexNormals();
        return g;
      }
      var shardGeos = [shardGeo(11, 5), shardGeo(7919, 4), shardGeo(104729, 5)];
      for (var gv = 0; gv < NV; gv++) {
        var sa = new Float32Array(PER);
        for (var q = 0; q < PER; q++) sa[q] = seeds[q * NV + gv];
        shardGeos[gv].setAttribute('aSeed', new THREE.InstancedBufferAttribute(sa, 1));
      }

      var shardVS = [
        'attribute vec3 bary; attribute float aSeed;',
        'varying vec3 vN; varying vec3 vW; varying vec3 vB; varying float vS;',
        'void main(){ mat4 m = modelMatrix * instanceMatrix; vec4 wp = m * vec4(position,1.0);',
        ' vN = normalize(mat3(m) * normal); vW = wp.xyz; vB = bary; vS = aSeed;',
        ' gl_Position = projectionMatrix * viewMatrix * wp; }'
      ].join('\n');
      var shardFS = [
        'uniform float uAlpha; uniform float uTick;',
        'varying vec3 vN; varying vec3 vW; varying vec3 vB; varying float vS;',
        'void main(){',
        ' vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);',
        ' if(!gl_FrontFacing) N = -N;',
        ' float fr = pow(1.0 - abs(dot(N,V)), 3.0);',
        ' vec3 Rf = reflect(-V, N);',
        ' vec3 sky = mix(vec3(0.01,0.04,0.08), vec3(0.1,0.35,0.5), smoothstep(-0.3,0.8,Rf.y));',
        ' sky += vec3(0.6,1.2,1.6) * pow(max(dot(Rf, normalize(vec3(0.4,0.8,0.3))),0.0), 24.0);',
        ' float e = min(min(vB.x,vB.y),vB.z);',
        ' float edge = 1.0 - smoothstep(0.0, 0.04, e);',
        ' vec3 col = vec3(0.01,0.04,0.07) + sky * (0.25 + 0.6*fr);',
        ' col += vec3(0.0, 0.5*fr, 0.8*fr) * 0.5;',
        ' vec3 ec = vec3(0.1,1.3,1.9);',
        ' if(vS > 0.6 && vS < 0.8) ec = vec3(1.6,1.0,0.25);',
        ' float a = 0.72 + 0.28*fr + edge;',
        ' if(vS > 0.8){ col = vec3(0.02,0.018,0.016) + sky*0.1; ec = vec3(0.1,0.7,1.0); a = 0.9; }',
        ' col += ec * edge * (0.8 + 0.3*uTick);',
        ' gl_FragColor = vec4(col, clamp(a,0.0,1.0) * uAlpha); }'
      ].join('\n');

      var shellVS = [
        'varying vec3 vN; varying vec3 vW; varying vec3 vL;',
        'void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vW = wp.xyz; vL = position;',
        ' vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }'
      ].join('\n');
      var shellFS = [
        'uniform float uAlpha; uniform float uTick;',
        'varying vec3 vN; varying vec3 vW; varying vec3 vL;',
        'void main(){ vec3 V = normalize(cameraPosition - vW); float f = 1.0 - abs(dot(normalize(vN),V));',
        ' float rim = pow(f, 2.5);',
        ' float band = step(0.96, fract(vL.y * 6.0 + uTick * 0.5)) * 0.5;',
        ' float seam = step(0.97, fract(atan(vL.z, vL.x) * 1.9099 + uTick * 0.25)) * 0.4;',
        ' vec3 c = vec3(0.05,0.55,0.9) * rim + vec3(0.7,0.5,0.15) * (band + seam) * (0.3 + f);',
        ' c += vec3(0.0, rim * 0.1, rim * 0.3);',
        ' gl_FragColor = vec4(c * uAlpha, 1.0); }'
      ].join('\n');

      // ---------- shared geometry ----------
      var planeGeo = new THREE.PlaneGeometry(2, 2);
      var shellGeo = new THREE.SphereGeometry(1, 24, 16);
      var shockGeo = new THREE.RingGeometry(0.92, 1, 48);
      var torusGeo = new THREE.TorusGeometry(1, 0.06, 6, 24);
      var moteGeo = new THREE.TetrahedronGeometry(1, 0);
      var heldSphGeo = new THREE.SphereGeometry(0.04, 12, 8);
      var heldIcoGeo = new THREE.IcosahedronGeometry(0.058, 0);

      function addMat(color, map, extra) {
        var m = new THREE.MeshBasicMaterial({ map: map || null, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        m.color.setRGB(color[0], color[1], color[2]);
        return m;
      }
      function spriteMat(color) {
        var m = new THREE.SpriteMaterial({ map: texG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
        m.color.setRGB(color[0], color[1], color[2]);
        return m;
      }

      var disposables = [texA, texB, texH, texG, planeGeo, shellGeo, shockGeo, torusGeo, moteGeo, heldSphGeo, heldIcoGeo];
      shardGeos.forEach(function (g) { disposables.push(g); });

      // ---------- held ----------
      var held = new THREE.Group();
      var hSph = new THREE.Mesh(heldSphGeo, (function () { var m = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9 }); m.color.setRGB(0.15, 0.9, 1.4); return m; })());
      var hIco = new THREE.Mesh(heldIcoGeo, (function () { var m = new THREE.MeshBasicMaterial({ wireframe: true, transparent: true, opacity: 0.9 }); m.color.setRGB(0.4, 1.3, 1.7); return m; })());
      var hRing = new THREE.Mesh(planeGeo, addMat([0.25, 1.0, 1.4], texA));
      hRing.scale.setScalar(0.085);
      var hHand = new THREE.Mesh(planeGeo, addMat([1.3, 0.8, 0.2], texH));
      hHand.scale.setScalar(0.085);
      var hTilt = new THREE.Group(); hTilt.rotation.x = 1.1; hTilt.add(hRing); hTilt.add(hHand);
      var hGlow = new THREE.Sprite(spriteMat([0.1, 0.5, 0.8])); hGlow.scale.setScalar(0.22);
      held.add(hSph); held.add(hIco); held.add(hTilt); held.add(hGlow);
      disposables.push(hSph.material, hIco.material, hRing.material, hHand.material, hGlow.material);

      // ---------- slots ----------
      var _v = new THREE.Vector3(), _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3(), _n = new THREE.Vector3();
      var _q = new THREE.Quaternion(), _z = new THREE.Vector3(0, 0, 1), _up = new THREE.Vector3(0, 1, 0), _x = new THREE.Vector3(1, 0, 0);
      var _o = new THREE.Object3D();
      var ringR = [0.62, 0.9, 1.2];
      var ringTilt = [[1.35, 0.2, 0.0], [0.5, 0.3, 0.9], [-0.7, 0.9, -0.4]];

      function makeSlot(idx) {
        var s = { idx: idx, state: 0, t: 0, root: new THREE.Group() };
        s.root.visible = false;
        // bolt
        s.bolt = new THREE.Group();
        s.boltRing = [];
        var bm = addMat([0.25, 1.1, 1.6]);
        for (var i = 0; i < 2; i++) { var r = new THREE.Mesh(torusGeo, bm); s.bolt.add(r); s.boltRing.push(r); }
        s.boltGlow = new THREE.Sprite(spriteMat([0.15, 0.7, 1.1])); s.boltGlow.scale.setScalar(260);
        s.bolt.add(s.boltGlow);
        s.boltMat = bm;
        s.root.add(s.bolt);
        // motes
        s.motes = new THREE.InstancedMesh(moteGeo, (function () { var m = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95 }); m.color.setRGB(0.3, 1.3, 1.8); return m; })(), NM);
        s.motes.frustumCulled = false;
        s.moteAge = new Float32Array(NM).fill(-1);
        s.moteP = new Float32Array(NM * 3);
        s.moteA = new Float32Array(NM * 3);
        s.moteS = new Float32Array(NM);
        s.moteNext = 0; s.moteAcc = 0;
        s.root.add(s.motes);
        // bubble
        s.bubble = new THREE.Group(); s.bubble.visible = false; s.root.add(s.bubble);
        s.shMat = new THREE.ShaderMaterial({ vertexShader: shardVS, fragmentShader: shardFS, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uAlpha: { value: 1 }, uTick: { value: 0 } } });
        s.shards = [];
        for (var v = 0; v < NV; v++) {
          var im = new THREE.InstancedMesh(shardGeos[v], s.shMat, PER);
          im.frustumCulled = false; s.shards.push(im); s.bubble.add(im);
        }
        s.shellMat = new THREE.ShaderMaterial({ vertexShader: shellVS, fragmentShader: shellFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide, uniforms: { uAlpha: { value: 1 }, uTick: { value: 0 } } });
        s.shell = new THREE.Mesh(shellGeo, s.shellMat); s.shell.frustumCulled = false; s.bubble.add(s.shell);
        s.ringGroup = new THREE.Group(); s.bubble.add(s.ringGroup);
        s.mRingA = addMat([0.2, 0.95, 1.4], texA); s.mRingB = addMat([1.3, 0.8, 0.2], texB); s.mHand = addMat([1.4, 0.9, 0.25], texH);
        s.rings = []; s.hands = [];
        for (var k = 0; k < 3; k++) {
          var gr = new THREE.Group(); gr.rotation.set(ringTilt[k][0], ringTilt[k][1], ringTilt[k][2]);
          var rm = new THREE.Mesh(planeGeo, k === 1 ? s.mRingB : s.mRingA);
          var hm = new THREE.Mesh(planeGeo, s.mHand); hm.position.z = 0.5;
          rm.frustumCulled = false; hm.frustumCulled = false;
          gr.add(rm); gr.add(hm); s.ringGroup.add(gr); s.rings.push(rm); s.hands.push(hm);
          s.rings[k].userData.g = gr;
        }
        s.shockMat = addMat([0.2, 1.2, 1.9]);
        s.shock = new THREE.Mesh(shockGeo, s.shockMat); s.shock.visible = false; s.shock.frustumCulled = false; s.bubble.add(s.shock);
        s.core = new THREE.Sprite(spriteMat([0.15, 0.7, 1.1])); s.bubble.add(s.core);
        // shard data
        s.S = new Float32Array(N * 3); s.F = new Float32Array(N * 3); s.D = new Float32Array(N * 3);
        s.RD = new Float32Array(N); s.AX = new Float32Array(N * 3); s.A0 = new Float32Array(N); s.SP = new Float32Array(N); s.SC = new Float32Array(N);
        s.center = new THREE.Vector3(); s.point = new THREE.Vector3(); s.normal = new THREE.Vector3(); s.dir = new THREE.Vector3();
        s.target = new THREE.Vector3(); s.pos = new THREE.Vector3(); s.dist = 0;
        s.R = R0; s.clk = 0; s.hnd = null; s.hitT = 0; s.released = false; s.tick = 0;
        disposables.push(s.shMat, s.shellMat, s.mRingA, s.mRingB, s.mHand, s.shockMat, s.boltMat, s.motes.material, s.boltGlow.material, s.core.material);
        env.scene.add(s.root);
        return s;
      }
      var slots = [];
      for (var sl = 0; sl < NSLOT; sl++) slots.push(makeSlot(sl));

      function hideMotes(s) {
        _o.position.set(0, -1e5, 0); _o.scale.setScalar(0); _o.rotation.set(0, 0, 0); _o.updateMatrix();
        for (var i = 0; i < NM; i++) s.motes.setMatrixAt(i, _o.matrix);
        s.motes.instanceMatrix.needsUpdate = true;
      }
      slots.forEach(hideMotes);

      function release(s) {
        s.state = 0; s.root.visible = false; s.bubble.visible = false; s.bolt.visible = false;
        if (s.hnd) { s.hnd.strength = 0; s.hnd.life = 0; s.hnd = null; }
        var L = env.lights[s.idx]; if (L) L.intensity = 0;
        for (var i = 0; i < NM; i++) s.moteAge[i] = -1;
        hideMotes(s);
      }

      function layout(s) {
        var R = s.R, c = s.center, n = s.normal, p = s.point;
        _t1.crossVectors(n, Math.abs(n.y) < 0.9 ? _up : _x).normalize();
        _t2.crossVectors(n, _t1);
        for (var i = 0; i < N; i++) {
          var sd = seeds[i], i3 = i * 3, fx, fy, fz, sx, sy, sz, sc;
          if (sd > 0.8) {
            var ang = rnd() * TAU, rad = R * (0.15 + 0.95 * rnd()), up = 40 + rnd() * 170;
            fx = p.x + (_t1.x * Math.cos(ang) + _t2.x * Math.sin(ang)) * rad + n.x * up;
            fy = p.y + (_t1.y * Math.cos(ang) + _t2.y * Math.sin(ang)) * rad + n.y * up;
            fz = p.z + (_t1.z * Math.cos(ang) + _t2.z * Math.sin(ang)) * rad + n.z * up;
            sx = p.x; sy = p.y; sz = p.z; sc = 28 + rnd() * 22;
          } else {
            var zz = rnd() * 2 - 1, aa = rnd() * TAU, rr = Math.sqrt(1 - zz * zz), r = R * (0.55 + 0.45 * rnd());
            fx = c.x + Math.cos(aa) * rr * r; fy = c.y + zz * r; fz = c.z + Math.sin(aa) * rr * r;
            sx = c.x; sy = c.y; sz = c.z; sc = 10 + rnd() * 20;
          }
          s.S[i3] = sx; s.S[i3 + 1] = sy; s.S[i3 + 2] = sz;
          s.F[i3] = fx; s.F[i3 + 1] = fy; s.F[i3 + 2] = fz;
          var dx = fx - c.x, dy = fy - c.y, dz = fz - c.z, dl = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
          s.D[i3] = dx / dl; s.D[i3 + 1] = dy / dl; s.D[i3 + 2] = dz / dl;
          s.RD[i] = 1500 + rnd() * 1700;
          var ax = rnd() - .5, ay = rnd() - .5, az = rnd() - .5, al = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
          s.AX[i3] = ax / al; s.AX[i3 + 1] = ay / al; s.AX[i3 + 2] = az / al;
          s.A0[i] = rnd() * TAU; s.SP[i] = (rnd() - .5) * 3; s.SC[i] = sc;
        }
      }

      function startBubble(s, point, normal) {
        s.state = 2; s.t = 0; s.released = false; s.hitT = 0.3; s.clk = 0;
        s.point.copy(point); s.normal.copy(normal).normalize();
        s.center.copy(point).addScaledVector(s.normal, 230);
        s.R = R0;
        s.bolt.visible = false; s.bubble.visible = true; s.shock.visible = false;
        for (var k = 0; k < 3; k++) { s.rings[k].userData.g.position.copy(s.center); s.rings[k].userData.g.scale.setScalar(1); }
        s.core.position.copy(s.center);
        layout(s);
        s.hnd = env.distort(s.center, s.R * 1.1, 0.1, 5) || null;
        env.shake(0.3, 0.35); env.flash([0.3, 0.7, 1.0], 0.12, 0.08);
      }

      function updateBubble(s, dt) {
        var t = s.t, R = s.R, i, i3;
        var fadeK = t > T_REL ? clamp((t - T_REL) / (T_END - T_REL), 0, 1) : 0;
        var alpha = 1 - fadeK * fadeK;
        var rel = t >= T_HOLD, v = rel ? (t - T_HOLD) / (T_REL - T_HOLD) : 0;
        // time-scale ramp for ticking clock
        var rate;
        if (t < 0.3) rate = 12;
        else if (t < 1.6) { var rr = 1 - (t - 0.3) / 1.3; rate = 12 * rr * rr; }
        else if (!rel) rate = 0;
        else rate = v < 0.15 ? -28 : 40;
        s.clk += rate * dt;
        var step = Math.floor(s.clk);
        s.tick = (step & 1) ? 1 : 0;
        // shard time
        var ts;
        if (t < T_EXP) ts = Math.floor(t * 14) / 14;
        else if (!rel) ts = T_EXP + Math.floor((t - T_EXP) * 8) / 8 * 0.04;
        else ts = T_EXP + 0.08 + (t - T_HOLD) * 1.6;
        var uq = Math.floor(clamp(t / T_EXP, 0, 1) * 12) / 12;
        var hs = Math.floor(t * 14);
        var scaleFade = 1 - fadeK * fadeK * 0.8;
        for (i = 0; i < N; i++) {
          i3 = i * 3;
          var px, py, pz;
          if (t < T_EXP) {
            var k = clamp((uq - seeds[i] * 0.25) / 0.75, 0, 1), e = eo(k);
            px = s.S[i3] + (s.F[i3] - s.S[i3]) * e; py = s.S[i3 + 1] + (s.F[i3 + 1] - s.S[i3 + 1]) * e; pz = s.S[i3 + 2] + (s.F[i3 + 2] - s.S[i3 + 2]) * e;
          } else if (!rel) {
            var am = 2.5 + (t - T_EXP) * 0.6;
            px = s.F[i3] + (hash(i, hs) - .5) * am; py = s.F[i3 + 1] + (hash(i + 7.1, hs) - .5) * am; pz = s.F[i3 + 2] + (hash(i + 3.3, hs) - .5) * am;
          } else {
            var d;
            if (v < 0.15) d = -Math.sin(v / 0.15 * PI) * 0.06;
            else { var w = Math.min((v - 0.15) / 0.85, 1); d = w * w * w; if (v > 1) d += (v - 1) * 2.5; }
            d *= s.RD[i];
            px = s.F[i3] + s.D[i3] * d; py = s.F[i3 + 1] + s.D[i3 + 1] * d; pz = s.F[i3 + 2] + s.D[i3 + 2] * d;
          }
          var sc = s.SC[i] * scaleFade * (t < T_EXP ? eo(clamp(uq * 2 - seeds[i] * 0.5, 0, 1)) : 1);
          _o.position.set(px, py, pz);
          _n.set(s.AX[i3], s.AX[i3 + 1], s.AX[i3 + 2]);
          _o.quaternion.setFromAxisAngle(_n, s.A0[i] + s.SP[i] * ts);
          _o.scale.setScalar(sc);
          _o.updateMatrix();
          s.shards[i % NV].setMatrixAt((i / NV) | 0, _o.matrix);
        }
        for (i = 0; i < NV; i++) s.shards[i].instanceMatrix.needsUpdate = true;
        s.shMat.uniforms.uAlpha.value = alpha; s.shMat.uniforms.uTick.value = s.tick;
        // shell
        var ex = eo(uq);
        var rs = t < T_EXP ? ex : 1 + (rel ? eo(v) * 0.5 : 0);
        s.shell.position.copy(s.center); s.shell.scale.setScalar(R * (0.02 + rs));
        s.shellMat.uniforms.uAlpha.value = alpha * (rel ? Math.max(0.2, 1 - v * 0.6) : 1);
        s.shellMat.uniforms.uTick.value = step;
        // rings
        var ra = alpha * clamp(t / 0.3, 0, 1);
        s.mRingA.opacity = ra; s.mRingB.opacity = ra; s.mHand.opacity = ra;
        for (i = 0; i < 3; i++) {
          var g = s.rings[i].userData.g, rs2 = R * ringR[i] * (t < T_EXP ? 0.1 + 0.9 * ex : 1) * (rel ? 1 + eo(v) * 0.35 : 1);
          g.scale.set(rs2, rs2, rs2);
          s.rings[i].rotation.z = (i % 2 ? 1 : -1) * Math.floor(s.clk * (1 + i * 0.5)) * 0.1047;
          s.hands[i].rotation.z = -Math.floor(s.clk * 0.5 * (i + 1)) * 0.5236;
        }
        // core glow
        s.core.scale.setScalar(R * (rel ? 1.2 * (1 - v) + 0.2 : 0.45) * alpha);
        s.core.material.opacity = 0.5 * alpha;
        // shockwave
        if (rel && v < 1) {
          s.shock.visible = true;
          s.shock.position.copy(s.point).addScaledVector(s.normal, 8);
          _q.setFromUnitVectors(_z, s.normal); s.shock.quaternion.copy(_q);
          var ss = R * (0.4 + 4.5 * eo(v)); s.shock.scale.set(ss, ss, ss);
          s.shockMat.opacity = (1 - v) * alpha;
        } else s.shock.visible = false;
        // distortion
        var h = s.hnd;
        if (h) {
          var st, rad;
          if (t < T_EXP) { st = 0.5 * ex; rad = R * 1.15 * (0.1 + 0.9 * ex); }
          else if (!rel) { st = 0.38 + 0.08 * hash(hs, 1); rad = R * 1.15; }
          else { st = v < 0.15 ? 0.15 : 0.6 * (1 - Math.min(v, 1) * 0.5); rad = R * (1.15 + 1.6 * eo(v)); }
          st *= alpha; h.strength = st; h.radius = rad; h.life = Math.max(h.life, 0.3);
        }
        // light
        var L = env.lights[s.idx];
        if (L) {
          var li = t < T_EXP ? ex : (!rel ? 0.55 + 0.15 * hash(hs, 2) : (v < 1 ? 2.2 * (1 - v) + 0.5 : 0.5)) ;
          L.position.copy(s.center).addScaledVector(s.normal, 200);
          L.color.setRGB(0.4, 0.8, 1.0); L.distance = 5000; L.decay = 2;
          L.intensity = 4e6 * li * alpha;
        }
        // gameplay
        if (!rel) {
          s.hitT -= dt;
          if (s.hitT <= 0 && t > T_EXP) { s.hitT = 0.25; env.hitTargets(s.center, R * 1.3, 0.2, null); }
        } else if (!s.released) {
          s.released = true;
          env.shake(0.6, 0.5); env.flash([0.3, 0.7, 1.0], 0.2, 0.1);
          env.hitTargets(s.center, R * 1.6, 1, null);
        }
      }

      function updateMotes(s, dt) {
        var any = false;
        for (var i = 0; i < NM; i++) {
          var a = s.moteAge[i];
          if (a < 0) continue;
          a += dt; any = true;
          if (a > 1.8) { s.moteAge[i] = -1; _o.position.set(0, -1e5, 0); _o.scale.setScalar(0); _o.updateMatrix(); s.motes.setMatrixAt(i, _o.matrix); continue; }
          s.moteAge[i] = a;
          var sc = s.moteS[i] * (1 - Math.floor(a / 1.8 * 8) / 8);
          _o.position.set(s.moteP[i * 3], s.moteP[i * 3 + 1], s.moteP[i * 3 + 2]);
          _o.rotation.set(s.moteA[i * 3], s.moteA[i * 3 + 1], s.moteA[i * 3 + 2]);
          _o.scale.setScalar(sc); _o.updateMatrix();
          s.motes.setMatrixAt(i, _o.matrix);
        }
        s.motes.instanceMatrix.needsUpdate = true;
      }

      function updateBolt(s, dt) {
        var step = dt * 6000;
        s.dist -= step;
        var done = s.dist <= 0;
        if (done) s.pos.copy(s.target); else s.pos.addScaledVector(s.dir, step);
        s.bolt.position.copy(s.pos);
        var tk = Math.floor(s.t * 24);
        for (var i = 0; i < 2; i++) {
          var sc = 30 + 22 * ((tk + i * 2) % 4) + i * 14;
          s.boltRing[i].scale.set(sc, sc, sc);
          s.boltRing[i].position.z = -i * 40;
        }
        s.boltGlow.material.opacity = 0.7 + 0.3 * (tk & 1);
        // motes
        s.moteAcc += dt;
        while (s.moteAcc >= 0.018) {
          s.moteAcc -= 0.018;
          var m = s.moteNext; s.moteNext = (m + 1) % NM;
          s.moteAge[m] = 0;
          s.moteP[m * 3] = s.pos.x + (rnd() - .5) * 70; s.moteP[m * 3 + 1] = s.pos.y + (rnd() - .5) * 70; s.moteP[m * 3 + 2] = s.pos.z + (rnd() - .5) * 70;
          s.moteA[m * 3] = rnd() * TAU; s.moteA[m * 3 + 1] = rnd() * TAU; s.moteA[m * 3 + 2] = rnd() * TAU;
          s.moteS[m] = 7 + rnd() * 10;
        }
        var L = env.lights[s.idx];
        if (L) { L.position.copy(s.pos); L.color.setRGB(0.4, 0.8, 1.0); L.distance = 3000; L.decay = 2; L.intensity = 1.5e6; }
        if (done) startBubble(s, s.target, s.hitN);
      }

      var cooldown = 0;
      var spell = {
        held: held,
        cast: function (origin, dir) {
          if (cooldown > 0) return;
          var s = null, i;
          for (i = 0; i < NSLOT; i++) if (slots[i].state === 0) { s = slots[i]; break; }
          if (!s) return;
          cooldown = 0.6;
          var hit = env.raycast(origin, dir, 4000);
          if (!s.hitN) s.hitN = new THREE.Vector3();
          if (hit) { s.target.copy(hit.point); s.hitN.copy(hit.normal); }
          else { s.target.copy(origin).addScaledVector(dir, 2500); s.hitN.copy(dir).negate(); }
          s.dir.copy(dir).normalize();
          s.pos.copy(origin).addScaledVector(s.dir, 60);
          s.dist = s.target.distanceTo(s.pos);
          s.state = 1; s.t = 0; s.moteAcc = 0;
          s.root.visible = true; s.bolt.visible = true; s.bubble.visible = false;
          s.bolt.position.copy(s.pos);
          _q.setFromUnitVectors(_z, s.dir); s.bolt.quaternion.copy(_q);
          for (i = 0; i < NM; i++) s.moteAge[i] = -1;
          hideMotes(s);
        },
        update: function (dt, t) {
          // held (cheap)
          var tk = Math.floor(t * 8);
          hIco.rotation.y = tk * 0.35; hIco.rotation.x = tk * 0.2;
          hRing.rotation.z = -Math.floor(t * 4) * 0.1047;
          hHand.rotation.z = -Math.floor(t * 2) * 0.5236;
          hGlow.material.opacity = 0.7 + 0.3 * Math.sin(t * 3);
          var sp = 1 + 0.05 * (tk & 1); hSph.scale.set(sp, sp, sp);
          if (cooldown > 0) cooldown -= dt;
          for (var i = 0; i < NSLOT; i++) {
            var s = slots[i];
            if (s.state === 0) continue;
            s.t += dt;
            if (s.state === 1) updateBolt(s, dt);
            if (s.state === 2) {
              updateBubble(s, dt);
              if (s.t >= T_END) { release(s); continue; }
            }
            updateMotes(s, dt);
          }
        },
        dispose: function () {
          slots.forEach(function (s) { env.scene.remove(s.root); if (s.hnd) { s.hnd.strength = 0; } var L = env.lights[s.idx]; if (L) L.intensity = 0; });
          disposables.forEach(function (d) { if (d && d.dispose) d.dispose(); });
        }
      };
      return spell;
    }
  });
})();
