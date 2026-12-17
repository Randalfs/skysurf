(function () {
  'use strict';
  var T = (typeof THREE !== 'undefined') ? THREE : null;

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function setProp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
  function setCol(o, hex) { try { if (o && o.color && o.color.setHex) o.color.setHex(hex); } catch (e) {} }
  function canvas(w, h) {
    try {
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var g = c.getContext('2d'); return g ? { c: c, g: g } : null;
    } catch (e) { return null; }
  }
  function hex(n) { var s = n.toString(16); while (s.length < 6) s = '0' + s; return '#' + s; }
  function tex(ctx, o, nearest) {
    if (!o) return;
    call(ctx, 'setRampTexture', o.c);
    if (nearest) {
      try {
        var m = ctx.rampMat && ctx.rampMat.map;
        if (m && T) { m.magFilter = T.NearestFilter; m.minFilter = T.NearestFilter; m.generateMipmaps = false; m.needsUpdate = true; }
      } catch (e) {}
    }
  }
  function noise(g, w, h, amt, rnd) {
    for (var i = 0; i < w * h / 6; i++) {
      var v = Math.floor(rnd() * 255);
      g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + amt + ')';
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
  }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function mat(color, extra) {
    var o = { color: color }; for (var k in (extra || {})) o[k] = extra[k];
    return new T.MeshBasicMaterial(o);
  }
  function eachPath(ctx, step, fn, minSide) {
    var p = ctx.path; if (!p || !p.length) return;
    var r = ctx.rnd || Math.random;
    var side = 1;
    for (var i = 2; i < p.length; i += step) {
      var n = p[i]; if (!n || !n.p || !n.r) continue;
      side = -side;
      var off = (minSide || 1700) + r() * 1800;
      var x = n.p[0] + n.r[0] * off * side, y = n.p[1] + n.r[1] * off * side + (r() - 0.3) * 900, z = n.p[2] + n.r[2] * off * side;
      fn(x, y, z, i, r, side);
    }
  }
  function add(ctx, o) { call(ctx, 'add', o); }
  function hideScenery(ctx, v) { if (ctx.islands) ctx.islands.visible = v; }
  function sceneryColors(ctx, c) {
    var s = ctx.scenery || {};
    for (var k in c) setCol(s[k], c[k]);
  }

  function boxClouds(ctx) {
    call(ctx, 'replaceClouds', function (THREE_, rnd) {
      var g = new THREE_.Group();
      var m = new THREE_.MeshBasicMaterial({ color: 0xffffff });
      var n = 3 + Math.floor(rnd() * 4);
      for (var i = 0; i < n; i++) {
        var b = new THREE_.Mesh(new THREE_.BoxGeometry(300 + rnd() * 500, 120, 300 + rnd() * 400), m);
        b.position.set((rnd() - 0.5) * 900, (rnd() - 0.5) * 80, (rnd() - 0.5) * 700);
        g.add(b);
      }
      return g;
    });
  }

  var list = [];

  // 1 default
  list.push({ id: 'skysurf', name: 'Skysurf (default)', apply: function () {} });

  // 2 Fortnite-like
  list.push({
    id: 'fortnite', name: 'Fortnite-like',
    apply: function (ctx) {
      call(ctx, 'setSky', [0.12, 0.45, 0.95], [0.45, 0.78, 1.0], [0.85, 0.95, 1.0], 1.2);
      call(ctx, 'setLights', { hemi: 1.0, sun: 1.1, sunColor: 0xfff2c8, hemiSky: 0xbfe6ff, hemiGround: 0xffc2f0 });
      call(ctx, 'recolorRamps', [0x7a3cff, 0x2ec4ff, 0xff4fd8, 0xffd23c, 0x52e65a], 0.85, 1.2);
      call(ctx, 'rimColor', 0xffe14a);
      call(ctx, 'streakColor', 0xffffff);
      call(ctx, 'setCss', 'saturate(1.35) contrast(1.05)');
      call(ctx, 'setHud', { font: '"Arial Black", Impact, sans-serif', accent: '#ffe14a', accent2: '#ff4fd8', text: '#ffffff' });
      setProp(ctx.rampMat, 'roughness', 0.45);
      var t = canvas(128, 256);
      if (t) {
        t.g.fillStyle = '#ffffff'; t.g.fillRect(0, 0, 128, 256);
        t.g.fillStyle = 'rgba(255,255,255,0.0)';
        var gr = t.g.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, 'rgba(0,0,0,0.12)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.1)'); gr.addColorStop(1, 'rgba(0,0,0,0.12)');
        t.g.fillStyle = gr; t.g.fillRect(0, 0, 128, 256);
        t.g.strokeStyle = 'rgba(255,255,255,0.55)'; t.g.lineWidth = 4;
        t.g.strokeRect(6, 6, 116, 244);
        tex(ctx, t);
      }
      sceneryColors(ctx, { grass: 0x4be05a, rock: 0xb08cff, tree: 0x2fd46a, trunk: 0xc47a3a, cloud: 0xffffff });
      setCol(ctx.outlineMat, 0x2a1060);
    }
  });

  // 3 Valorant-like
  list.push({
    id: 'valorant', name: 'Valorant-like',
    apply: function (ctx) {
      call(ctx, 'setSky', [0.88, 0.94, 0.96], [0.82, 0.92, 0.93], [0.95, 0.97, 0.97], 0.3);
      call(ctx, 'setLights', { hemi: 1.15, sun: 0.7, sunColor: 0xffffff, hemiSky: 0xffffff, hemiGround: 0xcfe9ea });
      call(ctx, 'recolorRamps', [0xf4f7f7, 0x2fd2c4, 0xff4655, 0xe3eef0], 0.9, 1.05);
      call(ctx, 'rimColor', 0xff4655);
      call(ctx, 'streakColor', 0xff4655);
      call(ctx, 'setTone', 1.0, 'neutral');
      call(ctx, 'setHud', { font: '"Bahnschrift", "Arial Narrow", Impact, sans-serif', accent: '#ff4655', accent2: '#2fd2c4', text: '#0f1923' });
      setProp(ctx.rampMat, 'roughness', 0.9); setProp(ctx.rampMat, 'metalness', 0);
      var t = canvas(128, 256);
      if (t) {
        t.g.fillStyle = '#ffffff'; t.g.fillRect(0, 0, 128, 256);
        t.g.fillStyle = 'rgba(15,25,35,0.10)';
        for (var i = 0; i < 8; i++) t.g.fillRect(0, i * 32, 128, 3);
        t.g.fillStyle = 'rgba(15,25,35,0.85)'; t.g.fillRect(0, 0, 4, 256); t.g.fillRect(124, 0, 4, 256);
        t.g.fillStyle = 'rgba(255,70,85,0.9)'; t.g.fillRect(60, 0, 8, 20);
        tex(ctx, t);
      }
      sceneryColors(ctx, { grass: 0x9fe0d6, rock: 0xdfe8ea, tree: 0x5fc9b8, trunk: 0x8a9aa0, cloud: 0xffffff });
      setCol(ctx.outlineMat, 0x0f1923);
    }
  });

  // 4 Rust-like
  list.push({
    id: 'rust', name: 'Rust-like',
    apply: function (ctx) {
      call(ctx, 'setSky', [0.42, 0.33, 0.26], [0.72, 0.52, 0.34], [0.62, 0.45, 0.3], 1.4);
      setProp(ctx.fog, 'near', 1500); setProp(ctx.fog, 'far', 14000);
      call(ctx, 'setLights', { hemi: 0.55, sun: 0.9, sunColor: 0xffb070, hemiSky: 0xc89a6a, hemiGround: 0x4a3828 });
      call(ctx, 'recolorRamps', [0xb86a3a, 0x8a4a2a, 0x9c6a48, 0x6e4a32], 0.8, 1.0);
      call(ctx, 'rimColor', 0xe8a040);
      call(ctx, 'streakColor', 0xd9b080);
      call(ctx, 'setCss', 'sepia(0.35) contrast(1.12) saturate(0.8)');
      call(ctx, 'setHud', { font: '"Courier New", monospace', accent: '#d98a3a', accent2: '#8a4a2a', text: '#f0dcc0' });
      setProp(ctx.rampMat, 'roughness', 0.95); setProp(ctx.rampMat, 'metalness', 0.5);
      var r = prng(1234), t = canvas(128, 256);
      if (t) {
        var g = t.g;
        g.fillStyle = '#b0714a'; g.fillRect(0, 0, 128, 256);
        noise(g, 128, 256, 0.18, r);
        for (var i = 0; i < 40; i++) {
          var x = r() * 128, y = r() * 256;
          var gr = g.createLinearGradient(x, y, x, y + 60 + r() * 100);
          gr.addColorStop(0, 'rgba(70,30,10,0.5)'); gr.addColorStop(1, 'rgba(70,30,10,0)');
          g.fillStyle = gr; g.fillRect(x, y, 2 + r() * 5, 60 + r() * 100);
        }
        for (i = 0; i < 25; i++) {
          g.fillStyle = 'rgba(' + (120 + r() * 60 | 0) + ',50,20,0.35)';
          g.beginPath(); g.arc(r() * 128, r() * 256, 4 + r() * 14, 0, 6.28); g.fill();
        }
        g.strokeStyle = 'rgba(40,20,10,0.7)'; g.lineWidth = 2;
        g.strokeRect(2, 2, 124, 252); g.beginPath(); g.moveTo(0, 128); g.lineTo(128, 128); g.stroke();
        g.fillStyle = 'rgba(30,15,8,0.8)';
        for (i = 0; i < 8; i++) { g.beginPath(); g.arc(8 + i * 16, 10, 2, 0, 6.28); g.fill(); g.beginPath(); g.arc(8 + i * 16, 138, 2, 0, 6.28); g.fill(); }
        tex(ctx, t);
      }
      sceneryColors(ctx, { grass: 0x6b6a4a, rock: 0x5a4a3c, tree: 0x4a4a3a, trunk: 0x3a2e24, cloud: 0xa88a6a });
      setCol(ctx.outlineMat, 0x1a120c);
      if (T && ctx.path) {
        var cols = [0x9c3a22, 0x2a5a7a, 0x8a7a2a, 0x555a50], mats = [], j;
        for (j = 0; j < cols.length; j++) mats.push(new T.MeshStandardMaterial({ color: cols[j], roughness: 0.95, metalness: 0.4 }));
        var bar = new T.MeshStandardMaterial({ color: 0x4a2a1a, roughness: 0.9, metalness: 0.5 });
        eachPath(ctx, 6, function (x, y, z, i, rr) {
          var m, k = rr();
          if (k < 0.45) m = new T.Mesh(new T.BoxGeometry(900, 380, 360), mats[i % 4]);
          else if (k < 0.8) m = new T.Mesh(new T.CylinderGeometry(160, 160, 300, 12), bar);
          else m = new T.Mesh(new T.BoxGeometry(260, 260, 260), mats[3]);
          m.position.set(x, y, z); m.rotation.set(rr() * 0.5, rr() * 6.28, rr() * 0.5);
          add(ctx, m);
        });
      }
    }
  });

  // 5 Rocket League-like
  list.push({
    id: 'rocketleague', name: 'Rocket League-like',
    apply: function (ctx) {
      call(ctx, 'setSky', [0.02, 0.02, 0.1], [0.1, 0.07, 0.3], [0.18, 0.12, 0.45], 0.2);
      call(ctx, 'setLights', { hemi: 0.5, sun: 0.5, sunColor: 0x9ab8ff, hemiSky: 0x4a50ff, hemiGround: 0xff7a1a });
      call(ctx, 'recolorRamps', [0x1e90ff, 0xff7a1a], 0.8, 1.2);
      call(ctx, 'rimColor', null);
      call(ctx, 'streakColor', 0x66ccff);
      call(ctx, 'setTone', 1.15, 'aces');
      call(ctx, 'setHud', { font: '"Impact", "Arial Black", sans-serif', accent: '#1e90ff', accent2: '#ff7a1a', text: '#ffffff' });
      setProp(ctx.rampMat, 'roughness', 0.35); setProp(ctx.rampMat, 'metalness', 0.3);
      setCol(ctx.rampMat, 0xffffff);
      setCol({ color: ctx.rampMat && ctx.rampMat.emissive }, 0);
      try { if (ctx.rampMat && ctx.rampMat.emissive) ctx.rampMat.emissive.setHex(0x1030a0); } catch (e) {}
      setProp(ctx.rampMat, 'emissiveIntensity', 0.5);
      var t = canvas(128, 256);
      if (t) {
        var g = t.g;
        g.fillStyle = '#d8e0ff'; g.fillRect(0, 0, 128, 256);
        g.strokeStyle = 'rgba(20,30,90,0.6)'; g.lineWidth = 2;
        for (var row = 0; row < 8; row++) for (var col = 0; col < 5; col++) {
          var cx = col * 28 + (row % 2) * 14, cy = row * 32 + 16;
          g.beginPath();
          for (var a = 0; a < 6; a++) { var an = a * Math.PI / 3 + Math.PI / 6; g.lineTo(cx + Math.cos(an) * 15, cy + Math.sin(an) * 15); }
          g.closePath(); g.stroke();
        }
        g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(0, 0, 128, 6); g.fillRect(0, 124, 128, 6);
        tex(ctx, t);
      }
      sceneryColors(ctx, { grass: 0x2a2a70, rock: 0x20204a, tree: 0x3a3aa0, trunk: 0x202050, cloud: 0x4a4aa0 });
      setCol(ctx.outlineMat, 0x050520);
      if (T && ctx.path) {
        var bl = mat(0x2aa0ff, { transparent: true, opacity: 0.85 }), or = mat(0xff8a2a, { transparent: true, opacity: 0.85 });
        var beam = mat(0xaaccff, { transparent: true, opacity: 0.18, depthWrite: false });
        var discG = new T.CylinderGeometry(260, 260, 30, 24), ballG = new T.SphereGeometry(300, 20, 14);
        var archG = new T.TorusGeometry(400, 40, 8, 20, Math.PI), beamG = new T.CylinderGeometry(60, 220, 4000, 12, 1, true);
        eachPath(ctx, 6, function (x, y, z, i, rr, side) {
          var m, k = rr(), tm = side > 0 ? bl : or;
          if (k < 0.3) m = new T.Mesh(discG, tm);
          else if (k < 0.55) m = new T.Mesh(ballG, tm);
          else if (k < 0.8) m = new T.Mesh(archG, tm);
          else { m = new T.Mesh(beamG, beam); y += 1500; }
          m.position.set(x, y, z);
          add(ctx, m);
        });
      }
    }
  });

  // 6 CS:GO surf-like
  list.push({
    id: 'csgo', name: 'CS:GO surf-like',
    apply: function (ctx) {
      call(ctx, 'setSky', [0.45, 0.6, 0.78], [0.82, 0.74, 0.62], [0.9, 0.8, 0.65], 1.0);
      setProp(ctx.fog, 'near', 4000); setProp(ctx.fog, 'far', 22000);
      call(ctx, 'setLights', { hemi: 0.85, sun: 0.9, sunColor: 0xffe6c0, hemiSky: 0xbcc8d8, hemiGround: 0x9a8e80 });
      call(ctx, 'recolorRamps', [0xd8d6d0, 0xc6c9cc, 0xe2dfd6], 0.92, 1.05);
      call(ctx, 'rimColor', 0xe8e0c8);
      call(ctx, 'streakColor', 0xffffff);
      call(ctx, 'setCss', 'saturate(0.7) contrast(1.05)');
      call(ctx, 'setHud', { font: '"Verdana", "Tahoma", sans-serif', accent: '#e8d070', accent2: '#8ab0d0', text: '#e8e8e8' });
      setProp(ctx.rampMat, 'roughness', 1); setProp(ctx.rampMat, 'metalness', 0);
      var r = prng(77), t = canvas(128, 256);
      if (t) {
        var g = t.g;
        g.fillStyle = '#e4e2dc'; g.fillRect(0, 0, 128, 256);
        noise(g, 128, 256, 0.08, r);
        g.strokeStyle = 'rgba(90,90,90,0.35)'; g.lineWidth = 1;
        for (var i = 0; i <= 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); }
        for (i = 0; i <= 256; i += 32) { g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); }
        tex(ctx, t);
      }
      sceneryColors(ctx, { grass: 0x8a9a6a, rock: 0x9a9488, tree: 0x6a7a5a, trunk: 0x6a5a48, cloud: 0xf0e8dc });
      setCol(ctx.outlineMat, 0x303030);
      if (T && ctx.path) {
        var wood = new T.MeshStandardMaterial({ color: 0x9a7a4a, roughness: 1 });
        var box = new T.BoxGeometry(280, 280, 280);
        eachPath(ctx, 14, function (x, y, z, i, rr) {
          var m = new T.Mesh(box, wood); m.position.set(x, y, z); m.rotation.y = rr() * 3; add(ctx, m);
        });
      }
    }
  });

  // 7 Minecraft-like
  list.push({
    id: 'minecraft', name: 'Minecraft-like',
    apply: function (ctx) {
      call(ctx, 'setSky', [0.45, 0.65, 1.0], [0.62, 0.78, 1.0], [0.78, 0.88, 1.0], 0.8);
      call(ctx, 'setLights', { hemi: 0.95, sun: 0.9, sunColor: 0xffffff, hemiSky: 0xcfe4ff, hemiGround: 0x8a7a60 });
      call(ctx, 'recolorRamps', [0xffffff], 1, 1);
      call(ctx, 'rimColor', 0xffffff);
      call(ctx, 'streakColor', 0xffffff);
      call(ctx, 'setPixelation', 5);
      call(ctx, 'setTone', 1.0, 'none');
      call(ctx, 'setHud', { font: '"Courier New", monospace', accent: '#5bd45b', accent2: '#c8a050', text: '#ffffff' });
      setProp(ctx.rampMat, 'roughness', 1); setProp(ctx.rampMat, 'metalness', 0);
      var r = prng(5), t = canvas(16, 32);
      if (t) {
        var g = t.g, pal = ['#7d7d7d', '#8a8a8a', '#6e6e6e', '#939393'], gp = ['#5da843', '#4f9a38', '#6bb84e'];
        for (var y = 0; y < 32; y++) for (var x = 0; x < 16; x++) {
          var c;
          if (y < 4) c = gp[Math.floor(r() * 3)];
          else if (y >= 14 && y < 18) c = (x % 8 === 0 || y === 14 || y === 17) ? '#6a4a28' : '#a07a44';
          else if (y >= 26) c = ['#b8e4f4', '#9ad2ea', '#d4f0fa'][Math.floor(r() * 3)];
          else c = pal[Math.floor(r() * 4)];
          g.fillStyle = c; g.fillRect(x, y, 1, 1);
        }
        tex(ctx, t, true);
      }
      sceneryColors(ctx, { grass: 0x5da843, rock: 0x7d7d7d, tree: 0x3a8a2a, trunk: 0x6a4a28, cloud: 0xffffff });
      setCol(ctx.outlineMat, 0x1a1a1a);
      boxClouds(ctx);
      call(ctx, 'replaceIslands', function (THREE_, rnd, size) {
        var g = new THREE_.Group();
        var gm = new THREE_.MeshLambertMaterial({ color: 0x5da843 }), dm = new THREE_.MeshLambertMaterial({ color: 0x7a5a38 });
        var sm = new THREE_.MeshLambertMaterial({ color: 0x7d7d7d }), lm = new THREE_.MeshLambertMaterial({ color: 0x2f7a22 }), wm = new THREE_.MeshLambertMaterial({ color: 0x6a4a28 });
        var s = size * 1.4, h = s * 0.12;
        var top = new THREE_.Mesh(new THREE_.BoxGeometry(s, h, s), gm); top.position.y = -h / 2; g.add(top);
        var d = new THREE_.Mesh(new THREE_.BoxGeometry(s, h * 2, s), dm); d.position.y = -h * 2; g.add(d);
        var st = new THREE_.Mesh(new THREE_.BoxGeometry(s * 0.6, h * 3, s * 0.6), sm); st.position.y = -h * 4.5; g.add(st);
        var n = 1 + Math.floor(rnd() * 3);
        for (var i = 0; i < n; i++) {
          var tx = (rnd() - 0.5) * s * 0.6, tz = (rnd() - 0.5) * s * 0.6, u = s * 0.05;
          var tr = new THREE_.Mesh(new THREE_.BoxGeometry(u, u * 6, u), wm); tr.position.set(tx, u * 3, tz); g.add(tr);
          var lf = new THREE_.Mesh(new THREE_.BoxGeometry(u * 4, u * 3, u * 4), lm); lf.position.set(tx, u * 7, tz); g.add(lf);
        }
        return g;
      });
    }
  });

  // 8 Synthwave / Tron
  list.push({
    id: 'synthwave', name: 'Synthwave/Tron',
    apply: function (ctx) {
      call(ctx, 'setSky', [0.02, 0.0, 0.08], [0.55, 0.05, 0.5], [0.0, 0.7, 0.85], 2.0);
      call(ctx, 'setLights', { hemi: 0.45, sun: 0.4, sunColor: 0xff40c0, hemiSky: 0xff40d0, hemiGround: 0x20e0ff });
      call(ctx, 'recolorRamps', [0x00f0ff, 0xff2fd0], 0.8, 1.3);
      call(ctx, 'rimColor', 0xffffff);
      call(ctx, 'streakColor', 0x00f0ff);
      call(ctx, 'setTone', 1.25, 'aces');
      call(ctx, 'setCss', 'saturate(1.3) contrast(1.1)');
      call(ctx, 'setHud', { font: '"Orbitron", "Courier New", monospace', accent: '#00f0ff', accent2: '#ff2fd0', text: '#e8f8ff' });
      setProp(ctx.rampMat, 'roughness', 0.4); setProp(ctx.rampMat, 'metalness', 0.2);
      try { if (ctx.rampMat && ctx.rampMat.emissive) ctx.rampMat.emissive.setHex(0x300850); } catch (e) {}
      setProp(ctx.rampMat, 'emissiveIntensity', 0.8);
      var t = canvas(128, 256);
      if (t) {
        var g = t.g;
        g.fillStyle = '#18082e'; g.fillRect(0, 0, 128, 256);
        g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.shadowColor = '#ffffff'; g.shadowBlur = 6;
        for (var i = 0; i <= 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); }
        for (i = 0; i <= 256; i += 32) { g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); }
        tex(ctx, t);
      }
      sceneryColors(ctx, { grass: 0x301060, rock: 0x201040, tree: 0xff2fd0, trunk: 0x00f0ff, cloud: 0xb040e0 });
      setCol(ctx.outlineMat, 0x00f0ff);
      hideScenery(ctx, true);
      if (T && ctx.path) {
        var wmA = mat(0x00f0ff, { wireframe: true }), wmB = mat(0xff2fd0, { wireframe: true });
        var pg = new T.ConeGeometry(300, 450, 4);
        eachPath(ctx, 5, function (x, y, z, i, rr, side) {
          var m = new T.Mesh(pg, side > 0 ? wmA : wmB);
          m.position.set(x, y, z); m.rotation.y = rr() * 3; m.scale.setScalar(0.8 + rr() * 1.6);
          add(ctx, m);
        });
        var sunMat = mat(0xff5ad0, { fog: false, side: T.DoubleSide });
        var sun = new T.Mesh(new T.CircleGeometry(9000, 48), sunMat);
        var p0 = ctx.path[Math.min(ctx.path.length - 1, 10)];
        if (p0 && p0.p && p0.f) {
          sun.position.set(p0.p[0] + p0.f[0] * 60000, p0.p[1] + 14000, p0.p[2] + p0.f[2] * 60000);
          sun.lookAt(p0.p[0], p0.p[1] + 14000, p0.p[2]);
          add(ctx, sun);
        }
      }
    }
  });

  window.Themes = { list: list };
})();
