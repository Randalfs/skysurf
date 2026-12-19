/* GRAND PRIX SKY - bright race-day theme. Built only from CC0 assets:
   Kenney Racing Kit 2.0 (track pieces, grandstands, flags, tents, barriers, race car), Kenney Car Kit 3.1 (tyre),
   Kenney Nature Kit (rock islands). Models live in nature/pack_grandprix.js, drawn through NatureKit.
   Scenery is placed only sideways of the course (lateral >= 2700 units) and never over the flight line. */
(function () {
  'use strict';
  var T = THREE, PK = 'grandprix';

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function setProp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }
  /* smooth deterministic wobble in [a,b] from world x/z */
  function hY(x, z, a, b) { var f = Math.sin(x * 0.00731 + z * 0.00413) * 43758.5453; f -= Math.floor(f); return a + (b - a) * f; }

  /* ramp surface: white and asphalt-black race checkers with red pit-lane stripes */
  function checkerTex() {
    var o = cv(256, 512); if (!o) return null; var g = o.g, x, y, n = 8, s = 256 / n;
    for (y = 0; y < 512 / s; y++) for (x = 0; x < n; x++) {
      g.fillStyle = (x + y) % 2 ? '#f4f4f0' : '#17171b';
      g.fillRect(x * s, y * s, s, s);
    }
    g.fillStyle = '#e10600'; g.fillRect(0, 0, 256, 10); g.fillRect(0, 502, 256, 10);
    return o.c;
  }

  function themeGrandPrix(ctx) {
    var disposables = [], nat = null, i;

    /* ---------- look: bright blue race-day sky, warm sun, white/red ramps */
    call(ctx, 'setSky', [0.22, 0.52, 0.94], [0.62, 0.84, 1.0], [0.92, 0.96, 1.0], 0.85);
    call(ctx, 'setEnv', 1.1);
    call(ctx, 'setLights', { hemi: 1.15, sun: 1.25, sunColor: 0xfff3dc, hemiSky: 0xbfe4ff, hemiGround: 0x5e7f45 });
    call(ctx, 'setTone', 1.0, 'neutral');
    call(ctx, 'recolorRamps', [0xffffff, 0xf0f0ea, 0xe10600], 0.95, 1.1);
    call(ctx, 'rimColor', 0xffd23f);
    call(ctx, 'streakColor', 0xffffff);
    call(ctx, 'setHud', { font: '"Trebuchet MS","Segoe UI","Helvetica Neue",sans-serif', accent: '#ffd23f', accent2: '#e10600', text: '#ffffff' });
    call(ctx, 'setPost', { bloom: 0.45, bloomThreshold: 0.86, saturation: 1.18, contrast: 1.06, exposure: 1.0, tint: [1.0, 0.99, 0.97], lift: [0, 0, 0], vignette: 0.2, grain: 0, aberration: 0, distortion: 0, speedBlur: 0.3, rays: 0.15 });
    call(ctx, 'setGodRays', 0.15, [1.0, 0.95, 0.8]);
    call(ctx, 'setPixelation', 1);
    setProp(ctx.fog, 'near', 3500); setProp(ctx.fog, 'far', 42000);

    var rm = ctx.rampMat, ck = checkerTex();
    if (ck && T.CanvasTexture) {
      var ckTex = new T.CanvasTexture(ck);
      disposables.push(ckTex);
      call(ctx, 'setRampMaps', { map: ckTex, normalScale: [0.3, 0.3] });
    }
    setProp(rm, 'roughness', 0.42); setProp(rm, 'metalness', 0.05); setProp(rm, 'envMapIntensity', 1.0);
    call(ctx, 'setRampFx', { macro: 0.15, wear: 0.12, detail: 0.3, scale: 1.0, wet: 0, dust: 0.1, clearcoat: 0.4, clearcoatRoughness: 0.2 });
    var sl = ctx.slabMat; if (sl) { setProp(sl, 'roughness', 0.5); setProp(sl, 'metalness', 0.1); }

    /* stock islands and cloud sprites are replaced by the race-track scenery below */
    if (ctx.islands) ctx.islands.visible = false;

    /* ---------- scenery through NatureKit (sideways only: lat >= 2700, spread 200 keeps >= 2500 from centre line) */
    if (!(window.NatureKit && window.NaturePacks && NaturePacks[PK] && ctx.path && ctx.path.length > 4)) return function () {
      for (i = 0; i < disposables.length; i++) { try { disposables[i].dispose(); } catch (e) {} }
      disposables.length = 0;
    };

    var AR = ctx.path, NK = window.NatureKit, LAT = [2700, 7200];
    var BLUE = { red: 0x2f7bff, grey: 0xf4f4f4, colormap: 0x222222 };

    /* build one item per model: height chosen from a world width so flat track tiles keep their proportions */
    function item(id, worldW, n, yFn, extra) {
      var g = NK.geometry(PK, id, extra && extra.palette, extra && extra.palKey); if (!g) return null;
      worldW *= 1.7; n = Math.round(n * 2); var hh = worldW * g.userData.h / Math.max(0.001, g.userData.w), o = {
        pack: PK, ids: [id], n: n, h: [hh * 0.96, hh * 1.04], lat: LAT, bias: 1.0, sway: 0, jitter: 0.04,
        spread: 200, y: yFn
      };
      if (extra) for (var key in extra) o[key] = extra[key];
      return o;
    }
    /* floating race-track pieces hover above and below the run, off to the sides */
    var hover = function (x, z, pt) { return pt.p[1] + hY(x, z, -500, 900); };
    /* island groups sit well below the run, so their scenery never crosses the flight line */
    var below = function (x, z, pt) { return pt.p[1] - 1100 + hY(x, z, -250, 250); };
    var deep = function (x, z, pt) { return pt.p[1] - 1700 + hY(x, z, -300, 200); };

    var items = [
      item('gp_road_straight', 900, 50, hover),
      item('gp_road_long', 1200, 30, hover),
      item('gp_road_curve', 900, 24, hover),
      item('gp_road_corner', 900, 20, hover),
      item('gp_road_ramp', 520, 16, hover),
      item('gp_island_pit', 1500, 22, below, { palette: BLUE, palKey: 'blue' }),
      item('gp_island_stand', 1500, 18, below),
      item('gp_island_rock', 900, 24, deep),
      item('gp_banner', 260, 14, below),
      item('gp_flag_green', 200, 16, below),
      item('gp_billboard', 700, 10, hover)
    ].filter(Boolean);

    nat = NK.scatter(ctx, { path: AR, seed: 5501, chunks: 4, far: 22000, items: items });
    call(ctx, 'addAnimated', function (t) { if (nat && ctx.camera) nat.update(ctx.camera, t); });

    return function () {
      try { if (nat) nat.dispose(); } catch (e) {}
      nat = null;
      for (i = 0; i < disposables.length; i++) { try { disposables[i].dispose(); } catch (e) {} }
      disposables.length = 0;
    };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'grandprix', name: 'Grand Prix Sky', apply: themeGrandPrix });
})();
