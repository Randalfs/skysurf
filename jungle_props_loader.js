/* Scatters JungleProps (props/jungle_*.js) around the course for the Apu Spirit Ruins (andes) jungle theme.
   Smooth loading: nothing is built up front. Props are queued (nearest to the player first) and built
   inside a ~3 ms per-frame budget, then grow + fade in over ~0.7 s, so switching to the theme never stalls. */
(function () {
  var pack = window.ThemePack || [], th = null, i;
  for (i = 0; i < pack.length; i++) if (pack[i].id === 'andes') th = pack[i];
  if (window.ANDES_CLEAN !== false) return; /* replaced by real nature models */
  if (!th || !window.JungleProps || !window.SkyPropKit || !window.JungleKit) return;
  var origApply = th.apply;
  var CFG = { /* count, lateral distance from course centre, height vs path (the andes floor sits at path - 1500), target size */
    ground: { n: 80, lat: [1500, 5600], dy: [-1500, -1500], tg: [500, 1300] },
    tree:   { n: 36, lat: [2000, 6800], dy: [-1500, -1500], tg: [2400, 4600] },
    hang:   { n: 26, lat: [1500, 4600], dy: [500, 1700],   tg: [500, 1200] },
    float:  { n: 22, lat: [1500, 5200], dy: [-300, 1500],  tg: [400, 1000] },
    far:    { n: 8,  lat: [8000, 13000], dy: [-1500, -1500], tg: [6000, 9000] }
  };
  var CATMAP = { island: 'ground', hero: 'tree', sky: 'float', far: 'far', ground: 'ground', tree: 'tree', hang: 'hang', float: 'float' };
  var BUDGET_MS = 3, FADE = 0.7;
  th.apply = function (ctx) {
    var disposeOrig = origApply.call(this, ctx);
    var T = THREE, rnd = ctx.rnd || Math.random, path = ctx.path || [], PL = path.length, made = [], updaters = [], by = {}, queue = [], growing = [], alive = true;
    var now = function () { return (window.performance && performance.now()) || Date.now(); };
    window.JungleProps.forEach(function (p) { var c = CATMAP[p.cat] || 'ground'; (by[c] = by[c] || []).push(p); });
    if (PL > 4) Object.keys(CFG).forEach(function (cat) {
      var list = by[cat]; if (!list || !list.length) return; var c = CFG[cat], bag = [];
      for (var k = 0; k < c.n; k++) {
        if (!bag.length) bag = list.slice().sort(function () { return rnd() - .5; });
        var def = bag.pop(), idx = Math.min(PL - 1, Math.floor((k + rnd() * .9) / c.n * PL)), pt = path[idx], side = rnd() < .5 ? -1 : 1;
        var lat = c.lat[0] + rnd() * (c.lat[1] - c.lat[0]);
        queue.push({ def: def, idx: idx, seed: Math.floor(rnd() * 1e9), tgt: c.tg[0] + rnd() * (c.tg[1] - c.tg[0]),
          x: pt.p[0] + pt.r[0] * lat * side, y: pt.p[1] + c.dy[0] + rnd() * (c.dy[1] - c.dy[0]), z: pt.p[2] + pt.r[2] * lat * side, ry: rnd() * Math.PI * 2 });
      }
    });
    queue.sort(function (a, b) { return a.idx - b.idx; }); /* course start first: that's where the player is when the theme loads */
    var cur = 0;
    function buildSome() {
      var t0 = now();
      while (cur < queue.length && now() - t0 < BUDGET_MS) {
        var q = queue[cur++], o;
        try { o = q.def.build(T, window.SkyPropKit.rng(q.seed)); } catch (e) { console.error('jungle prop ' + q.def.id, e); continue; }
        if (!q.def.__h) { /* measure the real height once per prop type: declared sizes are unreliable */
          var bx = new T.Box3().setFromObject(o), hh = bx.max.y - bx.min.y, ww = Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z);
          q.def.__h = Math.max(1, Math.max(hh, ww * .6));
        }
        q.sc = q.tgt / q.def.__h;
        o.position.set(q.x, q.y, q.z); o.rotation.y = q.ry; o.userData.target = q.sc; o.userData.jid = q.def.id; o.userData.born = -1; o.scale.multiplyScalar(q.sc * 0.001);
        ctx.add(o); made.push(o); growing.push(o);
        o.traverse(function (m) { if (m.userData && typeof m.userData.update === 'function') updaters.push(m); });
      }
    }
    ctx.addAnimated(function (t, dt) {
      if (!alive) return;
      window.JungleKit.uT.value = t;
      if (cur < queue.length) buildSome();
      for (var g = growing.length - 1; g >= 0; g--) {
        var o = growing[g]; if (o.userData.born < 0) o.userData.born = t;
        var k = Math.min(1, (t - o.userData.born) / FADE), e = 1 - Math.pow(1 - k, 3), s = o.userData.target * (0.001 + 0.999 * e);
        o.scale.set(s, s, s); if (k >= 1) growing.splice(g, 1);
      }
      for (var u = updaters.length - 1; u >= 0; u--) { var m = updaters[u]; try { m.userData.update.call(m, t, dt); } catch (e) { console.warn('jungle prop update dropped', e); updaters.splice(u, 1); } }
    });
    return function () {
      alive = false;
      try { if (typeof disposeOrig === 'function') disposeOrig(); } catch (e) {}
      made.forEach(function (o) { o.traverse(function (m) { if (m.geometry) m.geometry.dispose(); }); });
    };
  };
})();
