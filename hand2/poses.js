/* Hand2Poses: per-knife grips (tuned visually in hand2/view.html) + procedural finger animation. */
(function () {
  var BASE = {
    wrist: { pos: [-0.0227, -0.1318, 0.4677], rot: [-1.5708, 1.1903, 0.4229] },
    bend: [0, 0, 0],
    thumb: { base: [0, -0.5, -1.15], curl: [0, 0] },
    index: { spread: 0.04, curl: [0.85, 1.45, 0.85] },
    middle: { spread: 0, curl: [0.95, 1.5, 0.9] },
    ring: { spread: 0, curl: [1.0, 1.5, 0.95] },
    pinky: { spread: -0.05, curl: [1.15, 1.45, 0.9] }
  };
  /* handle centre shift along +Z (longer handles) and small per-knife tweaks */
  var KN = {
    bayonet: { dz: 0 }, karambit: { dz: 0.01, curl: 0.05 }, butterfly: { dz: -0.01 }, huntsman: { dz: 0 },
    flip: { dz: -0.01 }, gut: { dz: 0.03 }, m9: { dz: 0.03 }, falchion: { dz: 0.03 }, axe: { dz: 0.04, curl: 0.06 }, energy: { dz: 0.03 }
  };
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function forKnife(id) {
    var p = clone(BASE), k = KN[id] || KN.bayonet;
    p.wrist.pos[2] += k.dz || 0;
    if (k.curl) ['index', 'middle', 'ring', 'pinky'].forEach(function (f) { p[f].curl[1] += k.curl; });
    return p;
  }
  /* live pose = base + breathing + grip squeeze; reuses one scratch object per rig (no per-frame garbage) */
  function animate(rig, base, t, st) {
    if (!rig || !base) return;
    var w = rig.__w || (rig.__w = clone(base));
    st = st || {};
    var squeeze = 0, act = st.action, k = st.k || 0, pk = Math.sin(Math.min(1, k) * Math.PI);
    if (act === 'slash' || act === 'stab') squeeze = 0.12 * pk;
    var fs = ['index', 'middle', 'ring', 'pinky'];
    for (var i = 0; i < 4; i++) {
      var f = fs[i], b = base[f], o = w[f], ph = t * 1.3 + i * 0.9;
      o.spread = b.spread;
      for (var j = 0; j < 3; j++) o.curl[j] = b.curl[j] + Math.sin(ph + j * 0.6) * 0.015 + squeeze * (j === 0 ? 0.6 : 1);
    }
    w.thumb.base[0] = base.thumb.base[0] + Math.sin(t * 0.9) * 0.02 + squeeze * 0.3;
    w.thumb.base[1] = base.thumb.base[1]; w.thumb.base[2] = base.thumb.base[2];
    w.thumb.curl[0] = base.thumb.curl[0] + squeeze * 0.5; w.thumb.curl[1] = base.thumb.curl[1] + squeeze * 0.4;
    w.wrist.pos[0] = base.wrist.pos[0]; w.wrist.pos[1] = base.wrist.pos[1]; w.wrist.pos[2] = base.wrist.pos[2];
    w.wrist.rot[0] = base.wrist.rot[0]; w.wrist.rot[1] = base.wrist.rot[1]; w.wrist.rot[2] = base.wrist.rot[2];
    w.bend[0] = base.bend[0] + Math.sin(t * 1.1) * 0.01; w.bend[1] = base.bend[1]; w.bend[2] = base.bend[2];
    rig.applyPose(w);
  }
  window.Hand2Poses = { forKnife: forKnife, animate: animate, BASE: BASE };
})();
