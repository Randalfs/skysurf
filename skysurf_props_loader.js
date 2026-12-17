/* Scatters SkyProps (props/*.js) around the course for the Skysurf theme. Wraps the existing 'skysurf' ThemePack entry. */
(function () {
  var pack = window.ThemePack || [], th = null, i;
  for (i = 0; i < pack.length; i++) if (pack[i].id === 'skysurf') th = pack[i];
  if (!th || !window.SkyProps || !window.SkyPropKit) return;
  var origApply = th.apply;
  var CFG = { /* count, lateral min/max from course centre, height above path, scale jitter, extra yaw jitter */
    island: { n: 7, lat: [2300, 5200], dy: [500, 2600], sc: [0.9, 1.5] },
    far:    { n: 5,  lat: [7000, 14000], dy: [-1800, 3500], sc: [1.4, 2.6] },
    sky:    { n: 5,  lat: [1800, 6500], dy: [900, 3800], sc: [0.9, 1.8] },
    hero:   { n: 3,  lat: [3500, 8000], dy: [300, 3000], sc: [1.0, 1.5] }
  };
  th.apply = function (ctx) {
    var disposeOrig = origApply.call(this, ctx);
    var T = THREE, rnd = ctx.rnd || Math.random, path = ctx.path || [], PL = path.length, made = [], updaters = [], bycat = {};
    window.SkyProps.forEach(function (p) { (bycat[p.cat] = bycat[p.cat] || []).push(p); });
    if (PL > 4) {
      Object.keys(CFG).forEach(function (cat) {
        var list = bycat[cat]; if (!list || !list.length) return; var c = CFG[cat];
        for (var k = 0; k < c.n; k++) {
          var def = list[(k + Math.floor(rnd() * list.length)) % list.length], o;
          try { o = def.build(T, window.SkyPropKit.rng(Math.floor(rnd() * 1e9))); } catch (e) { console.error('prop ' + def.id, e); continue; }
          var idx = Math.min(PL - 1, Math.floor((k + rnd() * .9) / c.n * PL)), pt = path[idx], side = rnd() < .5 ? -1 : 1;
          var lat = c.lat[0] + rnd() * (c.lat[1] - c.lat[0]), dy = c.dy[0] + rnd() * (c.dy[1] - c.dy[0]);
          o.position.set(pt.p[0] + pt.r[0] * lat * side, pt.p[1] + dy, pt.p[2] + pt.r[2] * lat * side);
          o.scale.multiplyScalar(c.sc[0] + rnd() * (c.sc[1] - c.sc[0]));
          o.rotation.y = Math.atan2(-pt.r[0] * side, -pt.r[2] * side) + (rnd() - .5) * 1.2; /* roughly face the course */
          ctx.add(o); made.push(o);
          o.traverse(function (m) { if (m.userData && typeof m.userData.update === 'function') updaters.push(m); });
        }
      });
      if (updaters.length) ctx.addAnimated(function (t, dt) { for (var u = 0; u < updaters.length; u++) updaters[u].userData.update(t, dt); });
    }
    return function () {
      try { if (typeof disposeOrig === 'function') disposeOrig(); } catch (e) {}
      made.forEach(function (o) { o.traverse(function (m) { if (m.geometry) m.geometry.dispose(); }); });
    };
  };
})();
