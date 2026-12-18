/* hand2/rig.js - procedural skinned right hand + forearm rig (Three.js r160 UMD, global THREE).
 * Exposes window.Hand2Rig = { create, POSE_OPEN, POSE_HAMMER }.  See CONTRACT.md.
 *
 * LOCAL AXIS CONVENTION (rest pose, "hand frame", wrist joint = origin):
 *   +Y = along the hand toward the fingers (every bone's +Y points to its child)
 *   +X = toward the thumb (radial side; pinky/ulnar side is -X)
 *   +Z = palm normal (palmar side +Z, dorsal / back of hand -Z)
 *   Forearm extends toward -Y (elbow at y = -FOREARM_LEN). Finger flexion = +rotation about X
 *   (Y -> Z, toward the palm). Ulnar deviation = +rotation about Z is toward -X.
 * rig.root sits at the wrist joint; knife space = root's parent space.
 */
(function () {
  'use strict';
  var T = window.THREE, TAU = Math.PI * 2, PI = Math.PI;
  var FOREARM_LEN = 1.7;

  // ------------------------------------------------------------------ math helpers
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ss(a, b, x) { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function gs(x, m, s) { var d = (x - m) / s; return Math.exp(-d * d); }
  function sg(x) { return x < 0 ? -1 : 1; }
  function pw(a, e) { return Math.pow(Math.abs(a), e); }

  // monotone-ish cubic Hermite table: keys [[y, v0, v1, ...], ...] -> fn(y, out)
  function makeTab(keys) {
    var n = keys.length, m = keys[0].length - 1, tan = [], i, k;
    for (i = 0; i < n; i++) {
      tan.push([]);
      for (k = 1; k <= m; k++) {
        var dl = i > 0 ? (keys[i][k] - keys[i - 1][k]) / (keys[i][0] - keys[i - 1][0]) : 0;
        var dr = i < n - 1 ? (keys[i + 1][k] - keys[i][k]) / (keys[i + 1][0] - keys[i][0]) : 0;
        var t = i === 0 ? dr : i === n - 1 ? dl : (dl * dr <= 0 ? 0 : 2 * dl * dr / (dl + dr));
        tan[i].push(t);
      }
    }
    return function (y, out) {
      var j = 0;
      while (j < n - 2 && y > keys[j + 1][0]) j++;
      var h = keys[j + 1][0] - keys[j][0], t = cl((y - keys[j][0]) / h, 0, 1);
      var t2 = t * t, t3 = t2 * t;
      var h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
      for (var k = 0; k < m; k++)
        out[k] = h00 * keys[j][k + 1] + h10 * h * tan[j][k] + h01 * keys[j + 1][k + 1] + h11 * h * tan[j + 1][k];
      return out;
    };
  }

  // ------------------------------------------------------------------ anatomy (hand frame)
  //            Wr     Wl     D(dorsal)  P(palmar)
  var tabBody = makeTab([
    [-1.75, .131, .128, .110, .112], [-1.42, .128, .125, .106, .108], [-1.10, .124, .120, .098, .100], [-0.80, .118, .113, .088, .092],
    [-0.55, .110, .105, .076, .082], [-0.30, .101, .098, .060, .068], [-0.12, .096, .094, .048, .056],
    [0.00, .097, .095, .043, .050], [0.06, .125, .113, .037, .052], [0.12, .154, .124, .035, .047],
    [0.20, .178, .146, .033, .040], [0.28, .164, .157, .031, .036], [0.34, .151, .143, .030, .034],
    [0.50, .151, .143, .030, .034]]);

  var FING = {
    index:  { x: 0.125,  y: 0.335, l: [0.125, 0.072, 0.054], rw: 0.034, rd: 0.0275, rp: 0.031, taper: 0.20, tipx: 0.011, sgn: -1 },
    middle: { x: 0.043,  y: 0.347, l: [0.135, 0.080, 0.058], rw: 0.035, rd: 0.0280, rp: 0.032, taper: 0.20, tipx: 0.011, sgn: 1 },
    ring:   { x: -0.040, y: 0.332, l: [0.125, 0.077, 0.056], rw: 0.033, rd: 0.0270, rp: 0.031, taper: 0.20, tipx: 0.011, sgn: 1 },
    pinky:  { x: -0.128, y: 0.300, l: [0.095, 0.056, 0.050], rw: 0.029, rd: 0.0240, rp: 0.027, taper: 0.20, tipx: 0.010, sgn: 1 }
  };
  var FN = ['index', 'middle', 'ring', 'pinky'];
  var META_Y = 0.02;                       // metacarpal base height
  var THUMB = { l: [0.115, 0.082, 0.070], rw: 0.044, rd: 0.034, rp: 0.039, taper: 0.30, tipx: 0.012,
    pos: [0.07, 0.03, 0.005], rz: -0.68, ry: -0.40 };

  function ymcpAt(x) {
    var a = FING.index, b = FING.middle, c = FING.ring, d = FING.pinky;
    if (x >= a.x) return a.y;
    if (x >= b.x) return b.y + (a.y - b.y) * (x - b.x) / (a.x - b.x);
    if (x >= c.x) return c.y + (b.y - c.y) * (x - c.x) / (b.x - c.x);
    if (x >= d.x) return d.y + (c.y - d.y) * (x - d.x) / (c.x - d.x);
    return d.y;
  }
  function yend(x) {
    var dd = 1e9;
    for (var i = 0; i < 4; i++) dd = Math.min(dd, Math.abs(x - FING[FN[i]].x));
    return ymcpAt(x) + 0.012 + 0.012 * ss(0.008, 0.042, dd);
  }

  // ------------------------------------------------------------------ geometry builder
  function GB() { this.p = []; this.uv = []; this.c = []; this.si = []; this.sw = []; this.idx = []; this.canon = []; this.n = 0; }
  GB.prototype.vert = function (x, y, z, u, v, r, g, b, wl, canon) {
    this.p.push(x, y, z); this.uv.push(u, v); this.c.push(r, g, b);
    // wl: flat [bone, w, bone, w, ...] ; keep top 4
    var pairs = [], i;
    for (i = 0; i < wl.length; i += 2) if (wl[i + 1] > 1e-4) pairs.push([wl[i], wl[i + 1]]);
    pairs.sort(function (a, b) { return b[1] - a[1]; });
    pairs.length = Math.min(4, pairs.length);
    var s = 0; for (i = 0; i < pairs.length; i++) s += pairs[i][1];
    for (i = 0; i < 4; i++) {
      if (i < pairs.length) { this.si.push(pairs[i][0]); this.sw.push(pairs[i][1] / s); } else { this.si.push(0); this.sw.push(0); }
    }
    this.canon.push(canon === undefined ? this.n : canon);
    return this.n++;
  };
  GB.prototype.tri = function (a, b, c) { this.idx.push(a, b, c); };
  // stitch rows of (N+1) verts starting at base
  GB.prototype.stitch = function (base, rows, N) {
    for (var j = 0; j < rows - 1; j++) for (var k = 0; k < N; k++) {
      var a = base + j * (N + 1) + k, b = a + 1, c = a + N + 2, d = a + N + 1;
      this.tri(a, b, c); this.tri(a, c, d);
    }
  };
  GB.prototype.finish = function () {
    var n = this.n, P = this.p, I = this.idx, acc = new Float64Array(n * 3), i;
    for (i = 0; i < I.length; i += 3) {
      var a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
      var ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
      var vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (var k = 0; k < 3; k++) {
        var q = this.canon[I[i + k]] * 3;
        acc[q] += nx; acc[q + 1] += ny; acc[q + 2] += nz;
      }
    }
    var nor = new Float32Array(n * 3);
    for (i = 0; i < n; i++) {
      var q = this.canon[i] * 3, l = Math.sqrt(acc[q] * acc[q] + acc[q + 1] * acc[q + 1] + acc[q + 2] * acc[q + 2]) || 1;
      nor[i * 3] = acc[q] / l; nor[i * 3 + 1] = acc[q + 1] / l; nor[i * 3 + 2] = acc[q + 2] / l;
    }
    this.nor = nor;
  };
  GB.prototype.toGeometry = function (skinned) {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new T.BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new T.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(this.c), 3));
    if (skinned) {
      g.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(this.si), 4));
      g.setAttribute('skinWeight', new T.BufferAttribute(new Float32Array(this.sw), 4));
    }
    g.setIndex(new T.BufferAttribute(this.n > 65000 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  };

  // ------------------------------------------------------------------ body (forearm + wrist + palm) vertex
  var tv = [0, 0, 0, 0], YA = 0.22, YB = 0.40, RIM = 0.026;
  function creaseAt(x, y) {
    var c = 0;
    c += gs(y - (0.280 + 0.014 * x / 0.15), 0, 0.0055) * ss(-0.15, -0.11, x) * (1 - ss(0.08, 0.125, x));
    c += gs(y - (0.226 + 0.03 * x / 0.15), 0, 0.0055) * ss(-0.10, -0.06, x) * (1 - ss(0.10, 0.14, x)) * 0.8;
    var ex = (x - 0.10) / 0.078, ey = (y - 0.115) / 0.10, dd = Math.sqrt(ex * ex + ey * ey);
    c += gs(dd, 1.0, 0.07) * (1 - ss(0.08, 0.13, x)) * ss(0.0, 0.05, y) * 0.9;
    c += gs(y, -0.012, 0.005) * 0.7 + gs(y, -0.037, 0.005) * 0.5;
    return c > 1 ? 1 : c;
  }
  function bodyVert(yn, phi, o) {
    tabBody(yn > 0.34 ? 0.34 : yn, tv);
    var s = Math.sin(phi), c = Math.cos(phi), EB = 0.82;
    var xs = sg(s) * pw(s, EB), zs = sg(c) * pw(c, EB);
    var Wr = tv[0] + 0.008 * gs(yn, -0.62, 0.2), Wl = tv[1], D = tv[2], P = tv[3];
    var x = xs * (xs >= 0 ? Wr : Wl);
    var ye = yend(x);
    var y = yn <= YA ? yn : YA + (yn - YA) / (YB - YA) * (ye - YA);
    var d = ye - y, ff = d >= RIM ? 1 : Math.sqrt(Math.max(0, 1 - (1 - d / RIM) * (1 - d / RIM)));
    var red = 0, z, i;
    if (zs >= 0) {
      var cr = creaseAt(x, y);
      P += 0.021 * Math.exp(-(Math.pow((x - 0.095) / 0.058, 2) + Math.pow((y - 0.095) / 0.068, 2)));
      P += 0.011 * Math.exp(-(Math.pow((x + 0.09) / 0.036, 2) + Math.pow((y - 0.115) / 0.085, 2)));
      P -= 0.006 * Math.exp(-(Math.pow(x / 0.07, 2) + Math.pow((y - 0.20) / 0.05, 2)));
      P += 0.010 * gs(yn, -0.75, 0.22) + 0.003 * (gs(x, 0, 0.012) + 0.7 * gs(x, 0.03, 0.01) + 0.7 * gs(x, -0.03, 0.01)) * ss(-0.22, -0.1, y) * (1 - ss(-0.01, 0.03, y));
      P -= 0.0032 * cr;
      red = 0.55 * cr;
      z = zs * P;
    } else {
      D += 0.008 * gs(yn, -0.8, 0.25);
      var ridge = 0, kn = 0;
      for (i = 0; i < 4; i++) {
        var F = FING[FN[i]];
        ridge += gs(x, F.x, 0.014);
        kn += Math.exp(-(Math.pow((x - F.x) / 0.022, 2) + Math.pow((y - (F.y - 0.006)) / 0.024, 2)));
      }
      D += 0.0045 * ridge * ss(0.04, 0.2, y) + 0.0095 * kn;
      var st = Math.exp(-(Math.pow((x + 0.085) / 0.015, 2) + Math.pow((y + 0.012) / 0.018, 2)));
      var rs = Math.exp(-(Math.pow((x - 0.09) / 0.016, 2) + Math.pow((y + 0.028) / 0.02, 2)));
      D += 0.012 * st + 0.006 * rs;
      red = 0.95 * Math.min(1, kn) + 0.25 * st;
      z = zs * D;
    }
    o.x = x; o.y = y; o.z = z * ff; o.red = red; o.zs = zs; o.ff = ff; o.ye = ye;
    return o;
  }

  // ------------------------------------------------------------------ finger section
  function fsect(F, y, o) {
    var l = F.l, J1 = l[0], J2 = l[0] + l[1], TIP = l[0] + l[1] + l[2] + F.tipx;
    var tp = 1 - F.taper * cl(y / (J2 + l[2]), 0, 1);
    var gP = gs(y, J1, 0.017), gD = gs(y, J2, 0.013), gM = gs(y, 0, 0.02);
    o.rw = F.rw * tp * (1 + 0.085 * gP + 0.05 * gD + 0.04 * gM - 0.045 * gs(y, J1 * 0.5, J1 * 0.22) - 0.035 * gs(y, J1 + l[1] * 0.5, l[1] * 0.25));
    o.rd = F.rd * tp + 0.0065 * gP + 0.0035 * gD + 0.003 * gM;
    var pad = 0.0035 * gs(y, J1 * 0.55, J1 * 0.28) + 0.0035 * gs(y, J1 + l[1] * 0.5, l[1] * 0.3) + 0.0065 * gs(y, J2 + l[2] * 0.5, l[2] * 0.42);
    var cr = 0.0038 * gs(y, J1, 0.0042) + 0.003 * gs(y, J2, 0.0042) + 0.0028 * gs(y, 0.02, 0.005);
    o.rp = F.rp * tp + pad - cr;
    o.gP = gP; o.gD = gD; o.gM = gM; o.cr = cr * 260;
    var T0 = TIP - 0.034; o.sc = 1;
    if (y > T0) o.sc = Math.sqrt(Math.max(0, 1 - Math.pow((y - T0) / (TIP - T0), 2.2)));
    if (y < 0.035) o.sc *= 0.55 + 0.45 * ss(-0.075, 0.035, y);
    o.TIP = TIP; o.J1 = J1; o.J2 = J2; o.e = 0.77;
    return o;
  }
  var fs = {};
  function fingerVert(F, y, phi, o) {
    fsect(F, y, fs);
    var s = Math.sin(phi), c = Math.cos(phi), e = fs.e;
    var xs = sg(s) * pw(s, e), zs = sg(c) * pw(c, e);
    o.x = xs * fs.rw * fs.sc; o.z = (zs >= 0 ? zs * fs.rp : zs * fs.rd) * fs.sc; o.zs = zs; o.y = y;
    var dors = ss(-0.3, 0.4, -zs);
    o.red = cl((0.75 * (0.9 * fs.gP + 0.6 * fs.gD + 0.4 * fs.gM)) * dors + 0.5 * fs.cr * (1 - dors) + 0.55 * ss(fs.TIP - 0.05, fs.TIP, y), 0, 1);
    o.dors = dors;
    return o;
  }
  function fingerRows(F, step, tipN) {
    var l = F.l, TIP = l[0] + l[1] + l[2] + F.tipx, T0 = TIP - 0.034, rows = [-0.075, -0.05, -0.03, -0.012], y;
    for (y = 0; y < T0 - 0.004; y += step) rows.push(y);
    var qs = [0, .25, .45, .6, .73, .84, .92, .97, .993];
    var take = tipN >= 9 ? qs : [0, .45, .73, .92, .985].slice(0, Math.max(3, tipN));
    for (var i = 0; i < take.length; i++) rows.push(T0 + take[i] * (TIP - T0));
    return rows;
  }

  // ------------------------------------------------------------------ the rig
  var DET = {
    high: { bN: 84, fN: 28, nF: 30, nH: 40, nT: 22, fStep: 0.0092, tipN: 9, sN: 40, sRows: 18, nu: 9, nv: 9 },
    med:  { bN: 48, fN: 20, nF: 16, nH: 26, nT: 14, fStep: 0.0135, tipN: 5, sN: 32, sRows: 12, nu: 7, nv: 7 },
    low:  { bN: 28, fN: 12, nF: 8,  nH: 12, nT: 7,  fStep: 0.026,  tipN: 3, sN: 20, sRows: 8,  nu: 5, nv: 5 }
  };

  var BONE_NAMES = ['forearm', 'wrist', 'thumb0', 'thumb1', 'thumb2'];
  FN.forEach(function (n) { for (var i = 0; i < 4; i++) BONE_NAMES.push(n + i); });
  var BI = {}; BONE_NAMES.forEach(function (n, i) { BI[n] = i; });

  function create(opts) {
    opts = opts || {};
    var det = DET[opts.detail] || DET.high, withSleeve = opts.sleeve !== false;
    var root = new T.Group(); root.name = 'hand2_root';

    // ---------- skeleton
    var bones = {}, list = [];
    function mk(name, x, y, z, parent) {
      var b = new T.Bone(); b.name = 'h2_' + name; b.position.set(x, y, z); parent.add(b); bones[name] = b; list.push(b); return b;
    }
    mk('forearm', 0, -FOREARM_LEN, 0, root);
    mk('wrist', 0, FOREARM_LEN, 0, bones.forearm);
    var tq = new T.Quaternion().setFromEuler(new T.Euler(0, THUMB.ry, THUMB.rz, 'ZYX'));  // rest rotation (Rz * Ry)
    mk('thumb0', THUMB.pos[0], THUMB.pos[1], THUMB.pos[2], bones.wrist); bones.thumb0.quaternion.copy(tq);
    mk('thumb1', 0, THUMB.l[0], 0, bones.thumb0); mk('thumb2', 0, THUMB.l[1], 0, bones.thumb1);
    FN.forEach(function (n) {
      var F = FING[n];
      mk(n + '0', F.x, META_Y, 0, bones.wrist); mk(n + '1', 0, F.y - META_Y, 0, bones[n + '0']);
      mk(n + '2', 0, F.l[0], 0, bones[n + '1']); mk(n + '3', 0, F.l[1], 0, bones[n + '2']);
    });
    var bl = BONE_NAMES.map(function (n) { return bones[n]; });
    root.updateMatrixWorld(true);

    // ---------- skin geometry
    var gb = new GB(), parts = {}, o = {}, i, j, k;   // parts: vertex ranges per component (userData.parts)
    var bN = det.bN, N1 = bN + 1;

    // body rows
    var rows = [], t;
    for (i = 0; i < det.nF; i++) { t = i / det.nF; rows.push(-0.12 - (FOREARM_LEN - 0.12) * Math.pow(1 - t, 1.5)); }
    for (i = 0; i < det.nH; i++) rows.push(-0.12 + (YA + 0.12) * i / det.nH);
    for (i = 0; i <= det.nT; i++) { t = i / det.nT; rows.push(YA + (YB - YA) * (1 - Math.pow(1 - t, 1.8))); }
    var bBase = gb.n, wl = [];
    function bodyWeights(x, y, yn) {
      wl.length = 0;
      var wF = 1 - ss(-0.10, -0.012, y), rest = 1 - wF;
      if (wF > 0) wl.push(BI.forearm, wF);
      if (rest <= 0) return wl;
      var ym = ymcpAt(x), pr = ss(ym - 0.045, ym + 0.025, y), mc = 0.8 * ss(0.06, 0.22, y) * (1 - pr);
      var th = 0.55 * ss(0.045, 0.11, x) * ss(-0.01, 0.05, y) * (1 - ss(0.17, 0.26, y)) * (1 - pr);
      var wr = Math.max(0, 1 - mc - pr - th);
      var gsum = 0, gws = [], f;
      for (f = 0; f < 4; f++) { var g = Math.exp(-Math.pow((x - FING[FN[f]].x) / 0.05, 2)) + 1e-4; gws.push(g); gsum += g; }
      wl.push(BI.wrist, rest * wr);
      if (th > 0) wl.push(BI.thumb0, rest * th);
      for (f = 0; f < 4; f++) {
        var gw = gws[f] / gsum;
        if (mc > 0) wl.push(BI[FN[f] + '0'], rest * mc * gw);
        if (pr > 0) wl.push(BI[FN[f] + '1'], rest * pr * gw);
      }
      return wl;
    }
    for (j = 0; j < rows.length; j++) {
      for (k = 0; k <= bN; k++) {
        var phi = TAU * k / bN;
        bodyVert(rows[j], phi, o);
        var tw = bodyWeights(o.x, o.y, rows[j]);
        var dors = ss(-0.35, 0.35, -o.zs), glove = 1 - ss(-0.13, -0.05, o.y);
        var cn = undefined;
        if (k === bN) cn = bBase + j * N1;
        else if (j === rows.length - 1 && k > 0) cn = bBase + j * N1 + ((bN / 2 - k + bN) % bN);
        if (cn !== undefined && cn > bBase + j * N1 + k) cn = undefined;  // canonical must be earlier index
        gb.vert(o.x, o.y, o.z, k / bN, 4 * o.y, o.red, dors, glove, tw, cn);
      }
    }
    gb.stitch(bBase, rows.length, bN);
    // elbow-end cap
    var capC = gb.vert(0, rows[0], 0, 0.5, 4 * rows[0], 0, 0.5, 0, [BI.forearm, 1]);
    for (k = 0; k < bN; k++) gb.tri(capC, bBase + k + 1, bBase + k);
    parts.body = [bBase, gb.n];

    // fingers & thumb
    function wFinger(f, y, J1, J2, h) {
      var l = [];
      var a = ss(-0.03, 0.03, y), b = ss(J1 - h, J1 + h, y), c = ss(J2 - h * 0.75, J2 + h * 0.75, y);
      var n = FN[f];
      l.push(BI[n + '0'], 1 - a);
      l.push(BI[n + '1'], a * (1 - b));
      l.push(BI[n + '2'], a * b * (1 - c));
      l.push(BI[n + '3'], a * b * c);
      return l;
    }
    var fN = det.fN, fN1 = fN + 1;
    function buildFinger(F, name, xf, yf, isThumb, f) {
      var fr = fingerRows(F, det.fStep, det.tipN), base = gb.n, fv = {};
      for (j = 0; j < fr.length; j++) {
        for (k = 0; k <= fN; k++) {
          fingerVert(F, fr[j], TAU * k / fN, fv);
          var w;
          if (isThumb) {
            var J1 = F.l[0], J2 = F.l[0] + F.l[1], a = ss(J1 - 0.02, J1 + 0.02, fr[j]), c = ss(J2 - 0.015, J2 + 0.015, fr[j]);
            var wr = 0.5 * (1 - ss(-0.03, 0.05, fr[j]));
            w = [BI.wrist, wr, BI.thumb0, (1 - wr) * (1 - a), BI.thumb1, (1 - wr) * a * (1 - c), BI.thumb2, (1 - wr) * a * c];
          } else w = wFinger(f, fr[j], F.l[0], F.l[0] + F.l[1], 0.022);
          var px = fv.x + xf, py = fv.y + yf, pz = fv.z;
          if (isThumb) { var v3 = new T.Vector3(fv.x, fv.y, fv.z).applyMatrix4(bones.thumb0.matrix); px = v3.x; py = v3.y; pz = v3.z; }
          gb.vert(px, py, pz, k / fN, 4 * (isThumb ? py : py), fv.red, fv.dors, 1, w, k === fN ? base + j * fN1 : undefined);
        }
      }
      gb.stitch(base, fr.length, fN);
      // tip pole
      var last = fr.length - 1, ty = F.l[0] + F.l[1] + F.l[2] + F.tipx;
      var pv = new T.Vector3(0, ty, 0.001); var px2 = xf, py2 = yf + ty, pz2 = 0.001;
      if (isThumb) { pv.applyMatrix4(bones.thumb0.matrix); px2 = pv.x; py2 = pv.y; pz2 = pv.z; }
      var wpole = isThumb ? [BI.thumb2, 1] : [BI[FN[f] + '3'], 1];
      var pole = gb.vert(px2, py2, pz2, 0.5, 4 * py2, 0.85, 0.5, 1, wpole);
      for (k = 0; k < fN; k++) gb.tri(base + last * fN1 + k, base + last * fN1 + k + 1, pole);
      parts[name] = [base, gb.n];
    }
    for (i = 0; i < 4; i++) buildFinger(FING[FN[i]], FN[i], FING[FN[i]].x, FING[FN[i]].y, false, i);
    buildFinger(THUMB, 'thumb', 0, 0, true, 0);
    gb.finish();
    var geom = gb.toGeometry(true);

    var defSkin = new T.MeshStandardMaterial({ color: 0xd9a58a, roughness: 0.65 });
    var defNail = new T.MeshStandardMaterial({ color: 0xe8b8a8, roughness: 0.3 });
    var defSleeve = new T.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.9 });
    var mats = opts.materials || {};
    var mesh = new T.SkinnedMesh(geom, mats.skin || defSkin);
    mesh.name = 'hand2_skin'; mesh.userData.parts = parts; mesh.frustumCulled = false;
    root.add(mesh);
    var skeleton = new T.Skeleton(bl);
    mesh.bind(skeleton, new T.Matrix4());

    // ---------- nails
    var nails = [];
    var ntab = ['thumb', 'index', 'middle', 'ring', 'pinky'];
    ntab.forEach(function (nm) {
      var F = nm === 'thumb' ? THUMB : FING[nm], dist = nm === 'thumb' ? bones.thumb2 : bones[nm + '3'];
      var nb = new GB(), J2 = F.l[0] + F.l[1], y0 = J2 + 0.016, y1 = J2 + F.l[2] + 0.004, nu = det.nu, nv = det.nv;
      var span = 0.78, b0 = nb.n, v0 = {}, i2, j2, nrm = [], inner = [];
      for (j2 = 0; j2 <= nv; j2++) {
        var v = j2 / nv, y = y0 + (y1 - y0) * v;
        for (i2 = 0; i2 <= nu; i2++) {
          var phi = PI + (i2 / nu - 0.5) * 2 * span;
          fingerVert(F, y, phi, v0);
          var rw = fs.rw * fs.sc, rd = fs.rd * fs.sc, rp = fs.rp * fs.sc;
          var nx = v0.x / (rw * rw + 1e-9), nz = (v0.z < 0 ? v0.z / (rd * rd + 1e-9) : v0.z / (rp * rp + 1e-9)), nl = Math.sqrt(nx * nx + nz * nz) || 1;
          nx /= nl; nz /= nl;
          var lift = 0.0013 + 0.0032 * gs(v, 0.0, 0.07) - 0.0006 * ss(0.8, 1, v) + 0.0004 * Math.sin(PI * (i2 / nu));   // cuticle lip at v=0, free edge settles
          nb.vert(v0.x + nx * lift, v0.y - J2, v0.z + nz * lift, i2 / nu, 4 * v * (y1 - y0), 0, 1, 0, [0, 1], undefined);
          nrm.push(nx, nz);
        }
      }
      nb.stitch(b0, nv + 1, nu);
      // edge skirt (thickness): copies of border verts pushed inward
      var wallIdx = {};
      function wall(a, b) {  // a,b original verts (outer); build quad to inner copies
        var ids = [a, b].map(function (q) {
          if (wallIdx[q] === undefined) {
            var ri = q - b0, jj = Math.floor(ri / (nu + 1)), ii = ri % (nu + 1), nx = nrm[ri * 2], nz = nrm[ri * 2 + 1];
            wallIdx[q] = nb.vert(nb.p[q * 3] - nx * 0.0022, nb.p[q * 3 + 1], nb.p[q * 3 + 2] - nz * 0.0022, ii / nu, 0, 0, 1, 0, [0, 1]);
          }
          return wallIdx[q];
        });
        nb.tri(a, ids[1], ids[0]); nb.tri(a, b, ids[1]);
      }
      for (j2 = 0; j2 < nv; j2++) {
        wall(b0 + (j2 + 1) * (nu + 1), b0 + j2 * (nu + 1));              // i=0 side
        wall(b0 + j2 * (nu + 1) + nu, b0 + (j2 + 1) * (nu + 1) + nu);   // i=nu side
      }
      for (i2 = 0; i2 < nu; i2++) wall(b0 + nv * (nu + 1) + i2 + 1, b0 + nv * (nu + 1) + i2);   // free edge
      nb.finish();   // verts are already in the distal-bone local frame (finger axis = x 0, joint DIP = y 0)
      var ng = nb.toGeometry(false);
      var nmesh = new T.Mesh(ng, mats.nail || defNail);
      nmesh.name = 'hand2_nail_' + nm; nmesh.frustumCulled = false;
      nmesh.userData.finger = nm;
      dist.add(nmesh);
      nails.push(nmesh);
    });

    // ---------- sleeve (parented to the forearm bone, local y = hand y + FOREARM_LEN)
    var sleeve = null;
    if (withSleeve) {
      var sb = new GB(), sN = det.sN, srows = [], sv = [0, 0, 0, 0];
      var cuffY = -0.072;
      for (i = 0; i < det.sRows; i++) { t = i / (det.sRows - 1); srows.push([-(FOREARM_LEN + 0.03) + (cuffY - 0.032 + FOREARM_LEN + 0.03) * t, 0.016, 0]); }
      srows.push([cuffY - 0.020, 0.0165, 0.0], [cuffY - 0.009, 0.0178, 0], [cuffY - 0.0035, 0.0125, 0], [cuffY, 0.0045, 0], [cuffY + 0.0008, -0.004, 0]);
      var sBase = 0;
      for (j = 0; j < srows.length; j++) {
        var yy = srows[j][0];
        tabBody(yy, sv);
        for (k = 0; k <= sN; k++) {
          var ph = TAU * k / sN, s2 = Math.sin(ph), c2 = Math.cos(ph);
          var xs2 = sg(s2) * pw(s2, 0.85), zs2 = sg(c2) * pw(c2, 0.85);
          var wr2 = (sv[0] + 0.008 * gs(yy, -0.62, 0.2)) , wl2 = sv[1], dd2 = sv[2] + 0.008 * gs(yy, -0.8, 0.25), pp2 = sv[3] + 0.010 * gs(yy, -0.75, 0.22);
          var off = srows[j][1] + 0.003 * Math.sin(yy * 38 + ph * 3) * ss(-0.5, -0.1, yy) * 0.6;
          var x2 = xs2 * (xs2 >= 0 ? wr2 : wl2), z2 = zs2 >= 0 ? zs2 * pp2 : zs2 * dd2;
          var ex = x2 / (xs2 >= 0 ? wr2 : wl2 + 1e-9), ez = z2 / (zs2 >= 0 ? pp2 : dd2);
          var el = Math.sqrt(ex * ex + ez * ez) || 1;
          sb.vert(x2 + ex / el * off, yy + FOREARM_LEN, z2 + ez / el * off, k / sN, 4 * yy, 0, 0.5, 0, [0, 1], k === sN ? sBase + j * (sN + 1) : undefined);
        }
      }
      sb.stitch(0, srows.length, sN);
      sb.finish();
      sleeve = new T.Mesh(sb.toGeometry(false), mats.sleeve || defSleeve);
      sleeve.name = 'hand2_sleeve'; sleeve.frustumCulled = false;
      bones.forearm.add(sleeve);
    }

    // ---------- pose application
    var AXQ = new T.Quaternion(), qa = new T.Quaternion(), qb = new T.Quaternion(), qc = new T.Quaternion();
    function rx(q, a) { var h = a * 0.5; return q.set(Math.sin(h), 0, 0, Math.cos(h)); }
    function ry(q, a) { var h = a * 0.5; return q.set(0, Math.sin(h), 0, Math.cos(h)); }
    function rz(q, a) { var h = a * 0.5; return q.set(0, 0, Math.sin(h), Math.cos(h)); }
    var META_K = { index: 0.04, middle: 0.07, ring: 0.14, pinky: 0.24 };
    var fkeys = FN.map(function (n) { return [n, bones[n + '0'], bones[n + '1'], bones[n + '2'], bones[n + '3'], FING[n].sgn]; });
    var Z3 = [0, 0, 0];
    function applyPose(p) {
      var w = p.wrist || {}, wp = w.pos || Z3, wr = w.rot || Z3, bd = p.bend || Z3;
      root.position.set(wp[0], wp[1], wp[2]); root.rotation.set(wr[0], wr[1], wr[2], 'XYZ');
      ry(bones.forearm.quaternion, bd[2] || 0);
      rz(qa, bd[1] || 0); rx(qb, bd[0] || 0); bones.wrist.quaternion.multiplyQuaternions(qa, qb);
      var th = p.thumb || {}, tb = th.base || Z3, tc = th.curl || Z3;
      rz(qa, -(tb[1] || 0)); qa.multiply(tq); rx(qb, tb[0] || 0); qa.multiply(qb); ry(qb, tb[2] || 0); bones.thumb0.quaternion.copy(qa).multiply(qb);
      rx(bones.thumb1.quaternion, tc[0] || 0); rx(bones.thumb2.quaternion, tc[1] || 0);
      for (var f = 0; f < 4; f++) {
        var fk = fkeys[f], fp = p[fk[0]] || {}, c = fp.curl || Z3, sp = fp.spread || 0;
        rx(fk[1].quaternion, (c[0] || 0) * META_K[fk[0]]);
        rz(qa, fk[5] * sp); rx(qb, c[0] || 0); fk[2].quaternion.multiplyQuaternions(qa, qb);
        rx(fk[3].quaternion, c[1] || 0); rx(fk[4].quaternion, c[2] || 0);
      }
      root.updateMatrixWorld(true);
    }

    // ---------- fingertips (pad point, in knife space = root parent space)
    var tipLocal = {};
    ntab.forEach(function (nm) {
      var F = nm === 'thumb' ? THUMB : FING[nm], y = F.l[0] + F.l[1] + F.l[2] - 0.004, s = {};
      fsect(F, y, s); tipLocal[nm] = new T.Vector3(0, y - (F.l[0] + F.l[1]), s.rp * s.sc * 0.85);
    });
    var tips = { thumb: new T.Vector3(), index: new T.Vector3(), middle: new T.Vector3(), ring: new T.Vector3(), pinky: new T.Vector3() };
    var pinv = new T.Matrix4();
    function fingertips() {
      root.updateMatrixWorld(true);
      var hasP = !!root.parent;
      if (hasP) pinv.copy(root.parent.matrixWorld).invert();
      for (var n in tips) {
        var d = n === 'thumb' ? bones.thumb2 : bones[n + '3'];
        tips[n].copy(tipLocal[n]).applyMatrix4(d.matrixWorld);
        if (hasP) tips[n].applyMatrix4(pinv);
      }
      return tips;
    }

    function setMaterials(m) {
      if (m.skin) mesh.material = m.skin;
      if (m.nail) nails.forEach(function (n) { n.material = m.nail; });
      if (m.sleeve && sleeve) sleeve.material = m.sleeve;
    }
    function dispose() {
      geom.dispose(); nails.forEach(function (n) { n.geometry.dispose(); }); if (sleeve) sleeve.geometry.dispose();
      skeleton.dispose && skeleton.dispose();
      defSkin.dispose(); defNail.dispose(); defSleeve.dispose();
      if (root.parent) root.parent.remove(root);
    }
    applyPose(POSE_OPEN);
    return { root: root, mesh: mesh, nails: nails, sleeve: sleeve, bones: bones, skeleton: skeleton, applyPose: applyPose,
      fingertips: fingertips, setMaterials: setMaterials, dispose: dispose, forearmLen: FOREARM_LEN };
  }

  var POSE_OPEN = {
    wrist: { pos: [0, 0, 0], rot: [0, 0, 0] }, bend: [0, 0, 0],
    thumb: { base: [0, 0, 0], curl: [0, 0] },
    index: { spread: 0.08, curl: [0, 0, 0] }, middle: { spread: 0, curl: [0, 0, 0] },
    ring: { spread: 0.06, curl: [0, 0, 0] }, pinky: { spread: 0.14, curl: [0, 0, 0] }
  };
  var POSE_HAMMER = {
    wrist: { pos: [0.1517,0.042,0.399], rot: [-1.0544,0.0574,0.4993] }, bend: [-0.4945,0.65,-1.0949],
    thumb: { base: [0.2984,-0.4615,-1.8569], curl: [0.1175,-0.1] },
    index: { spread: -0.2, curl: [0.19,1.5476,1.45] },
    middle: { spread: 0.2958, curl: [0.059,1.3748,1.1406] },
    ring: { spread: 0.3, curl: [0.8064,1.8998,0.775] },
    pinky: { spread: 0.3, curl: [1.8,1.3757,-0.02] }
  };

  window.Hand2Rig = { create: create, POSE_OPEN: POSE_OPEN, POSE_HAMMER: POSE_HAMMER, FOREARM_LEN: FOREARM_LEN };
})();
