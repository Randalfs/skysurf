/* SKY PARKOUR - custom map for SkySurf. Load BEFORE game.js:  <script src="maps/parkour.js"></script>
   Floating bunny-hop pads, a descending staircase, narrow beams, wall-surf (alternating steep ramps) rooms,
   a kicker launch to a far runway, a zig-zag pad room and a final drop to the finish. */
(function () {
  'use strict';
  const DS = 170;                 // path point spacing (game constant)
  const PAL = [0xffb703, 0x2ec4b6, 0xff4d6d, 0x8f7bff, 0xa7ff5f]; // amber, teal, rose, violet, lime
  const PADCOL = { start: 0x3ee6b0, rest: 0x3ee6b0, hop0: 0xffcf4a, hop1: 0x4adfff, stair: 0xff8a5c, beam: 0xff4d6d, run: 0x9b86ff, zig0: 0xa7ff5f, zig1: 0xffe14a, land: 0x3ee6b0 };

  // ---------------------------------------------------------------- layout (pure data, shared by makePath/build/test)
  const lay = { pads: [], ramps: [], cps: [], ycp: [], thcp: [], kick: null };
  let u = 0, y = 0;
  function pad(len, w, gap, dy, lat, col, o) {
    o = o || {};
    u += gap / DS; y += dy;
    const p = { u0: u, u1: u + len / DS, y, w, lat: lat || 0, col, th: o.th || 60, tag: o.tag || '' };
    if (o.snap) p.u1 = Math.ceil(p.u1);
    lay.pads.push(p); lay.ycp.push([p.u0, y], [p.u1, y]); u = p.u1; return p;
  }
  function cp(p, extra, sg) { lay.cps.push({ i: Math.floor(p.u0) + 1 + (extra || 0), s: sg != null ? sg : (lay.cps.length % 2 ? 1 : -1) }); }
  // surf room: pipe warm-up then alternating ramps. returns end index
  function surf(o) {
    const i0 = Math.round(u), P = o.P, Lr = o.L, ov = o.ov, n = o.n, ro = { w: o.w, ang: o.ang, g: 40 };
    const ramps = [];
    for (let k = 0; k < n; k++) {
      const s = k % 2 === 0 ? -1 : 1;
      const a = k === 0 ? i0 : (k === 1 ? i0 : i0 + P + (k - 1) * Lr);
      let b = (k === 0) ? i0 + P + ov : (k === 1 ? i0 + P + Lr + ov : a + Lr + ov);
      if (k === n - 1 && o.extra) b += o.extra;
      ramps.push({ k: k + o.k0, s, i0: a, i1: b, o: ro });
    }
    const iE = Math.max(...ramps.map(r => r.i1));
    const y0 = y, sl = o.slope * DS;
    if (o.kicker) { // path climbs on the last 3 indices -> surf up the ramp and launch
      const yk = y0 - sl * (iE - 3 - i0);
      lay.ycp.push([i0, y0], [iE - 3, yk], [iE, yk + 165]);
      y = yk + 165; lay.kick = { i0: iE - 3, i1: iE, yTop: y };
    } else { y = y0 - sl * (iE - i0); lay.ycp.push([i0, y0], [iE, y]); }
    for (const r of ramps) lay.ramps.push(r);
    if (o.turn) for (const t of o.turn) lay.thcp.push(t);
    u = iE; return { i0, iE };
  }

  // 1. start pad
  u = -1.5; pad(1615, 700, 0, 0, 0, PADCOL.start, { tag: 'start' });
  // 2. bunny-hop run: 14 pads, gaps 170..300, narrowing
  for (let k = 0; k < 14; k++) pad(230, 340 - 8 * k, 170 + 10 * k, -8, Math.round(70 * Math.sin(k * 1.3)), k % 2 ? PADCOL.hop1 : PADCOL.hop0, { tag: 'hop' });
  // 3. rest room + checkpoint 1
  const rest1 = pad(1360, 640, 200, -10, 0, PADCOL.rest, { tag: 'rest1' }); cp(rest1);
  // 4. descending staircase: 11 pads, 65 lower each, zig-zag +-100
  for (let k = 0; k < 11; k++) { const stp = pad(300, 400, k ? 140 : 150, -65, k % 2 ? 100 : -100, PADCOL.stair, { tag: 'stair' }); if (k === 5) cp(stp); }
  // 5. narrow beams
  for (let k = 0; k < 5; k++) pad(800, 110, k ? 230 : 200, -30, k % 2 ? 110 : -110, PADCOL.beam, { tag: 'beam', th: 60 });
  // 6. rest + checkpoint 2 (end snapped to an index so the surf room starts flush)
  const rest2 = pad(1360, 700, 230, -20, 0, PADCOL.rest, { tag: 'rest2', snap: true }); cp(rest2);
  // 7. wall-surf room A ending in a kicker
  const sA = surf({ P: 5, L: 9, ov: 4, n: 5, w: 900, ang: 55, slope: .17, k0: 0, kicker: true,
    turn: null });
  // heading change during the surf (straight again for the last 12 idx so the flight is straight)
  lay.thcp.push([sA.i0 + 8, 0], [sA.i0 + 24, .5], [sA.iE - 12, .5]);
  // 8. runway landing pad (below + far) + checkpoint 3
  const run = pad(3500, 1400, 380, -250, 0, PADCOL.run, { tag: 'runway' }); lay.thcp.push([run.u0, .5]); cp(run);
  // 9. zig-zag room: 11 pads alternating +-200
  for (let k = 0; k < 11; k++) { const zgp = pad(260, 300, k ? 260 : 220, -15, k % 2 ? 200 : -200, k % 2 ? PADCOL.zig1 : PADCOL.zig0, { tag: 'zig' }); if (k === 5) cp(zgp, 0, 1); } // k=5 sits at lat +200 (x 50..350): spawn must use +1 (+92) to land on the pad
  // 10. rest + checkpoint 4
  const rest3 = pad(1360, 700, 230, -20, 0, PADCOL.rest, { tag: 'rest3', snap: true }); cp(rest3);
  // 11. wall-surf room B (steeper)
  const sB = surf({ P: 4, L: 9, ov: 4, n: 4, w: 800, ang: 60, slope: .2, k0: 2 });
  lay.thcp.push([sB.i0 + 6, .5], [sB.i0 + 18, -.2], [sB.iE - 8, -.2]);
  // 12. landing pad + checkpoint 5
  const land = pad(2040, 1400, 250, -120, 0, PADCOL.land, { tag: 'landing', snap: true }); lay.thcp.push([land.u0, -.2]); cp(land);
  // 13. final drop funnel
  const iF = Math.round(u), FD = 14;
  lay.ramps.push({ k: 1, s: -1, i0: iF, i1: iF + FD, o: { w: 900, ang: 52, g: 60 } }, { k: 3, s: 1, i0: iF, i1: iF + FD, o: { w: 900, ang: 52, g: 60 } });
  const yEnd = y - .55 * DS * FD;
  lay.ycp.push([iF, y], [iF + FD, yEnd]); lay.thcp.push([iF - 2, -.2], [iF + 1, -.2]);
  const FIN0 = iF + FD, NN = FIN0 + 10;
  lay.ycp.push([NN, yEnd]); lay.thcp.push([NN, -.2]);
  lay.N = NN; lay.FINISH0 = FIN0;

  // piecewise helpers
  const lerpTab = (tab, x, smooth) => {
    if (!tab.length) return 0;
    if (x <= tab[0][0]) return tab[0][1];
    for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) {
      let t = (x - tab[i - 1][0]) / Math.max(1e-9, tab[i][0] - tab[i - 1][0]); if (smooth) t = t * t * (3 - 2 * t);
      return tab[i - 1][1] + (tab[i][1] - tab[i - 1][1]) * t;
    }
    return tab[tab.length - 1][1];
  };
  lay.thcp.sort((a, b) => a[0] - b[0]);
  lay.yAt = x => lerpTab(lay.ycp, x, false);
  lay.thAt = x => lerpTab([[0, 0]].concat(lay.thcp), x, true);

  function makePath(api) {
    const n = api.N, ds = api.DS, out = [];
    let x = 0, z = 0;
    for (let i = 0; i <= n; i++) {
      const th = lay.thAt(i), f = [Math.sin(th), 0, -Math.cos(th)], r = [Math.cos(th), 0, Math.sin(th)];
      out.push({ p: [x, lay.yAt(i), z], th, f, r });
      x += f[0] * ds; z += f[2] * ds;
    }
    return out;
  }

  function build(api) {
    const path = api.path, THREE = api.THREE, N = api.N;
    // point on the centreline at fractional index uu, lateral offset, absolute height
    const at = (uu, lat, yy) => {
      const i = Math.max(0, Math.min(N - 1, Math.floor(uu))), fr = uu - i, q = path[i], q2 = path[i + 1];
      const th = q.th + (q2.th - q.th) * fr, rx = Math.cos(th), rz = Math.sin(th);
      return [q.p[0] + q.f[0] * fr * DS + rx * lat, yy, q.p[2] + q.f[2] * fr * DS + rz * lat];
    };
    const sp = [], sc = [];
    const sideQuad = (a, b, c, d, col) => {
      for (const v of [a, b, c, a, c, d]) { sp.push(v[0], v[1], v[2]); sc.push(col.r, col.g, col.b); }
      api.addTri(a, b, c); api.addTri(a, c, d);
    };
    for (const p of lay.pads) {
      const hw = p.w / 2, th = p.th, yb = p.y - th;
      const a = at(p.u0, p.lat - hw, p.y), b = at(p.u0, p.lat + hw, p.y), c = at(p.u1, p.lat + hw, p.y), d = at(p.u1, p.lat - hw, p.y);
      sideQuad(a, b, c, d, new THREE.Color(p.col)); // top merged into the single pad geometry (same collision tris as api.platform)
      const a2 = [a[0], yb, a[2]], b2 = [b[0], yb, b[2]], c2 = [c[0], yb, c[2]], d2 = [d[0], yb, d[2]];
      const base = new THREE.Color(p.col), dark = base.clone().multiplyScalar(.45), darker = base.clone().multiplyScalar(.3);
      sideQuad(a, b, b2, a2, dark); sideQuad(b, c, c2, b2, dark); sideQuad(c, d, d2, c2, dark); sideQuad(d, a, a2, d2, dark);
      sideQuad(a2, b2, c2, d2, darker);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: .1, side: THREE.DoubleSide }));
    m.castShadow = m.receiveShadow = true; api.scene.add(m);
    for (const r of lay.ramps) api.addRamp(r.k, r.s, r.i0, r.i1, r.o);
    for (const c of lay.cps) api.checkpoints.push({ i: c.i, s: c.s });
  }

  (window.SkyMaps = window.SkyMaps || []).push({
    id: 'parkour', name: 'SKY PARKOUR', diff: 'Hard',
    N: lay.N, W: 480, G: 0, ang: 50, L: 9,       // W/ang/G also define where the (checkpoint/start) respawn drops you: just above the pad
    pal: PAL, hemi: .95, sun: 2.0, seed: 314,
    sky: { top: [.05, .1, .34], mid: [1, .56, .36], bot: [.28, .12, .36] },
    makePath, build,
    start: { i: 3, s: -1 },
    rings: [],
    sideAt: i => { let s = 0; for (const r of lay.ramps) if (i >= r.i0 && i < r.i1) s += r.s; return Math.max(-1, Math.min(1, s)); },
    _layout: lay
  });
})();
