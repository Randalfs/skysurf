/* SKATE CITY - the concrete river channel. Shapes a dry channel (flat floor, sloped walls, banks) around whatever track is loaded.
   window.SkateRiver.build(ctx, textures) -> river
   river.at(x, z) = { h: ground height, D: distance from the track (seen from above), s: distance along it, side, i: path index }
   river.spot(i, side, D) = { x, y, z, ry, ok }: a place beside path point i, D units out; ok = false when another part of the track is closer
   river.D0 = foot of the wall, river.D1 = top of the wall. Buildings go beyond D1. */
(function () {
  'use strict';
  var D0 = 2750, STEP = 170;
  /* the low city that fills the far plain: blocks, roofs, trees, streets. Used here for the far ground and by the sky below the horizon, so the two meet without a line */
  var CITY = 'vec3 city(vec2 p,float q){vec2 a=mat2(.94,.34,-.34,.94)*p,B=floor(a/vec2(1500.,950.)),L=floor(a/vec2(210.,170.));float f=exp(-q/22000.),w=exp(-q/70000.),b=mix(.5,h2(B),w),s=h2(L),z=h2(L+7.3),t=smoothstep(.44,.64,n2(a*.0007)*.6+n2(a*.0031)*.4),r=smoothstep(60.+q*.0014,18.,min(abs(fract(a.x/1500.)-.5)*1500.,abs(fract(a.y/950.)-.5)*950.));vec3 g=mix(vec3(.118,.108,.098),vec3(.205,.192,.176),b*.4+mix(.5,s,f)*.6);g=mix(g,vec3(.165,.108,.082),step(.84,z)*.55*f);g=mix(g,vec3(.046,.056,.036),mix(.4,t,w)*(.30+.5*mix(.5,step(.45,z),f)));return mix(g,vec3(.095,.095,.10),r*mix(.25*w,1.,f));}float hzf(float q){return .94*smoothstep(6000.,56000.,q);}vec3 hzc(vec3 h,float y){return h*mix(vec3(.56,.58,.61),vec3(1.),smoothstep(-.42,-.015,y));}';
  function build(ctx, tex) {
    var T = window.THREE, P = ctx.path, n = P.length, EXT0 = 70, EXT1 = 110, i, j, k;
    var F = Math.max(980, (ctx.map && ctx.map.killDepth || 700) + 260), TOP = 640, SL = .60, D1 = D0 + (F + TOP - 250) / SL, A = 250;
    /* centre line, longer at both ends so the channel never just stops */
    var N = n + EXT0 + EXT1, X = new Float64Array(N), Y = new Float64Array(N), Z = new Float64Array(N), RX = new Float64Array(N), RZ = new Float64Array(N);
    var f0 = P[0].f, f1 = P[n - 1].f, h0 = Math.hypot(f0[0], f0[2]) || 1, h1 = Math.hypot(f1[0], f1[2]) || 1;
    for (i = 0; i < N; i++) {
      j = i - EXT0; var q = P[Math.max(0, Math.min(n - 1, j))], a = j < 0 ? j : j > n - 1 ? j - n + 1 : 0, fx = a < 0 ? f0[0] / h0 : f1[0] / h1, fz = a < 0 ? f0[2] / h0 : f1[2] / h1;
      X[i] = q.p[0] + (a ? fx * a * STEP : 0); Z[i] = q.p[2] + (a ? fz * a * STEP : 0); Y[i] = q.p[1] - (a ? a * STEP * .15 : 0); RX[i] = q.r[0]; RZ[i] = q.r[2];
    }
    /* never higher than the lowest ramp nearby (some maps drop their ramps below the line) */
    var ramp = null; ctx.scene.traverse(function (o) { if (!ramp && o.isMesh && o.material === ctx.rampMat) ramp = o; });
    var low = Float64Array.from(Y), rp = ramp && ramp.geometry.attributes.position.array, quads = rp ? rp.length / 18 : 0, qi = new Int32Array(quads), last = 0;
    for (k = 0; k < quads; k++) {
      var o = k * 18, cx = (rp[o] + rp[o + 6]) / 2, cy = Math.min(rp[o + 1], rp[o + 4], rp[o + 7], rp[o + 16]), cz = (rp[o + 2] + rp[o + 8]) / 2, bd = 1e18, bi = last;
      for (j = 0; j < n; j++) { var dx = X[j + EXT0] - cx, dy = (Y[j + EXT0] - cy) * .5, dz = Z[j + EXT0] - cz, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; bi = j; } }
      last = bi; qi[k] = bi; if (cy < low[bi + EXT0]) low[bi + EXT0] = cy;
    }
    var sm = new Float64Array(N); for (i = 0; i < N; i++) { var m = 1e18; for (j = -4; j <= 5; j++) { var t = i + j; if (t >= 0 && t < N && low[t] < m) m = low[t]; } sm[i] = m; }
    for (var pass = 0; pass < 2; pass++) { var c = Float64Array.from(sm); for (i = 0; i < N; i++) { var s = 0, w = 0; for (j = -7; j <= 7; j++) { t = i + j; if (t < 0 || t >= N) continue; var g = 8 - Math.abs(j); s += c[t] * g; w += g; } sm[i] = Math.min(s / w, low[i] + 60); } }
    function prof(D) { return D < D0 ? -F + A * (D / D0) * (D / D0) : D < D1 ? -F + A + (D - D0) * SL : TOP + (D - D1) * .012; }
    /* coarse copy for speed: every second point */
    var M = N >> 1, sx = new Float64Array(M), sz = new Float64Array(M), sy = new Float64Array(M), dd = new Float64Array(M); for (i = 0; i < M; i++) { sx[i] = X[i * 2]; sz[i] = Z[i * 2]; sy[i] = sm[i * 2]; }
    var FAR = 26000 * 26000, WIN = 26, RISE = 2.6, TX = new Float64Array(N), TZ = new Float64Array(N);
    for (i = 0; i < N; i++) { var rl = Math.hypot(RX[i], RZ[i]) || 1, qa = Math.max(0, i - 1), qb = Math.min(N - 1, i + 1); TX[i] = -RZ[i] / rl; TZ[i] = RX[i] / rl; if (TX[i] * (X[qb] - X[qa]) + TZ[i] * (Z[qb] - Z[qa]) < 0) { TX[i] = -TX[i]; TZ[i] = -TZ[i]; } }
    /* nearest point on the line around coarse sample j. bi = where along the line; measured on lines square to the track, so marks across the wall stay straight in bends */
    function line(x, z, j, w) {
      var bd = 1e18, bx = 0, bz = 0, bi = 0, a = Math.max(0, (j - w) * 2), b = Math.min(N - 2, (j + w) * 2 - 1), q, g = 1e9, k;
      for (q = a; q <= b; q++) { var ex = X[q + 1] - X[q], ez = Z[q + 1] - Z[q], tt = ((x - X[q]) * ex + (z - Z[q]) * ez) / (ex * ex + ez * ez || 1); tt = tt < 0 ? 0 : tt > 1 ? 1 : tt; var ux = X[q] + ex * tt, uz = Z[q] + ez * tt, e = (x - ux) * (x - ux) + (z - uz) * (z - uz); if (e < bd) { bd = e; bx = ux; bz = uz; bi = q + tt; } }
      var ii = Math.max(0, Math.min(N - 1, Math.round(bi))), side = (x - bx) * RX[ii] + (z - bz) * RZ[ii] < 0 ? -1 : 1, c = bi; k = Math.floor(bi);
      for (q = Math.max(0, k - 2); q <= Math.min(N - 2, k + 2); q++) { var fa = (x - X[q]) * TX[q] + (z - Z[q]) * TZ[q], fb = (x - X[q + 1]) * TX[q + 1] + (z - Z[q + 1]) * TZ[q + 1]; if (fa >= 0 && fb <= 0) { var t = q + fa / (fa - fb || 1); if (Math.abs(t - bi) < g) { g = Math.abs(t - bi); c = t; } } }
      return { j: j, D: Math.sqrt(bd), s: (c - EXT0) * STEP, side: side, px: bx, pz: bz, i: Math.max(0, Math.min(n - 1, ii - EXT0)) };
    }
    /* all stretches of track near x, z, each with the height its channel would give the ground here. Beyond the halfway line to a closer stretch the ground of the further one climbs as a retaining wall (up = how far into that wall), so the lowest of them is one surface without steps */
    function all(x, z) {
      var near = 1e18, nj = 0, L = [], j; for (j = 0; j < M; j++) { var dx = x - sx[j], dz = z - sz[j]; dd[j] = dx * dx + dz * dz; if (dd[j] < near) { near = dd[j]; nj = j; } }
      var lim = Math.max(D1, Math.sqrt(near)) + 2600, dn = 1e18; lim *= lim;
      for (j = 0; j < M; j++) {
        var v = dd[j]; if (j !== nj && (v > FAR || v > lim)) continue; if (j > 0 && dd[j - 1] < v || j < M - 1 && dd[j + 1] <= v) continue;
        var b = line(x, z, j, 1), ws = 0, ys = 0, mn = Math.max(v, 1); for (var u = Math.max(0, j - WIN); u <= Math.min(M - 1, j + WIN); u++) { var r = (mn + 40000) / (dd[u] + 40000); r *= r; r *= r; ws += r; ys += r * sy[u]; }
        b.y = ys / ws + prof(b.D); if (b.D < dn) dn = b.D; L.push(b);
      }
      var m = Math.max(D1, dn); for (j = 0; j < L.length; j++) { b = L[j]; b.up = Math.max(0, b.D - m); b.h = b.y + b.up * RISE; } return L;
    }
    function at(x, z) { var L = all(x, z), b = L[0]; for (var j = 1; j < L.length; j++) if (L[j].h < b.h) b = L[j]; b.L = L; return b; }
    function spot(i, side, D) {
      i = Math.max(-EXT0, Math.min(n - 1 + EXT1, i)); var q = Math.floor(i) + EXT0, t = i + EXT0 - q, q1 = Math.min(N - 1, q + 1), rx = RX[q] + (RX[q1] - RX[q]) * t, rz = RZ[q] + (RZ[q1] - RZ[q]) * t, l = Math.hypot(rx, rz) || 1; rx /= l; rz /= l;
      var x = X[q] + (X[q1] - X[q]) * t + rx * side * D, z = Z[q] + (Z[q1] - Z[q]) * t + rz * side * D, a = at(x, z); return { x: x, y: a.h, z: z, ry: Math.atan2(-rx * side, -rz * side), ok: Math.abs(a.D - D) < 40 && a.side === side && !a.up, D: a.D, s: a.s, side: side, i: i };
    }
    /* ---- the ground mesh: fine squares near the channel, coarse ones far away; corners slide onto the wall's foot and top so those edges are straight */
    var C = 1920, L = 8, U = C / L, OUT = 27000, x0 = 1e18, x1 = -1e18, z0 = 1e18, z1 = -1e18; for (i = 0; i < N; i++) { x0 = Math.min(x0, X[i]); x1 = Math.max(x1, X[i]); z0 = Math.min(z0, Z[i]); z1 = Math.max(z1, Z[i]); }
    var bx0 = Math.floor((x0 - OUT) / C), bx1 = Math.ceil((x1 + OUT) / C), bz0 = Math.floor((z0 - OUT) / C), bz1 = Math.ceil((z1 + OUT) / C), bw = bx1 - bx0, lev = new Uint8Array(bw * (bz1 - bz0));
    for (var bz = bz0; bz < bz1; bz++) for (var bx = bx0; bx < bx1; bx++) { var mx = (bx + .5) * C, mz = (bz + .5) * C, nd = 1e18; for (j = 0; j < M; j += 2) { dx = mx - sx[j]; dz = mz - sz[j]; d = dx * dx + dz * dz; if (d < nd) nd = d; } nd = Math.sqrt(nd); lev[(bz - bz0) * bw + bx - bx0] = nd > OUT ? 0 : nd < D1 + 420 + C * .72 ? L : nd < 10500 ? 2 : 1; }
    for (bz = bz0; bz < bz1; bz++) for (bx = bx0; bx < bx1; bx++) { k = (bz - bz0) * bw + bx - bx0; if (lev[k] !== 1 && lev[k] !== 2) continue; mx = (bx + .5) * C; mz = (bz + .5) * C; if (Math.sqrt(sx.reduce(function (m, v, j) { return Math.min(m, (mx - v) * (mx - v) + (mz - sz[j]) * (mz - sz[j])); }, 1e18)) > 15000) continue; var hl = 1e9, hh = -1e9, wall = 0; for (j = 0; j < 9; j++) { a = at(mx + (j % 3 - 1) * C / 2, mz + (Math.floor(j / 3) - 1) * C / 2); hl = Math.min(hl, a.h); hh = Math.max(hh, a.h); if (a.up) wall = 1; } if (wall || hh - hl > 900) lev[k] = L; }
    var lv = function (a, b) { return a < bx0 || a >= bx1 || b < bz0 || b >= bz1 ? 0 : lev[(b - bz0) * bw + a - bx0]; }, V = new Map(), KEY = 200003;
    /* the two edges of a retaining wall near x, z: 3 = its foot (halfway line between two stretches), 4 = its top (where the ground of the upper stretch begins) */
    function crease(x, z, A) {
      var B = null, C = null, best = null, R = U * .52, e = 24; A.L.forEach(function (b) { if (b === A) return; if (!B || b.h < B.h) B = b; if (!C || b.D < C.D) C = b; });
      var pair = function (px, pz, b, f) { var L = all(px, pz), m = function (j) { var r = null; L.forEach(function (q) { if (!r || Math.abs(q.j - j) < Math.abs(r.j - j)) r = q; }); return r && Math.abs(r.j - j) < 12 ? r : null; }, p = m(A.j), q = m(b.j); return p && q && p !== q ? f(p, q) : null; };
      [[C, function (p, q) { return p.D - q.D; }, 3, A.D > D1 - U && C.y - A.y > 60, 2], [B, function (p, q) { return q.h - p.h; }, 4, true, 8]].forEach(function (t) {
        var f = t[1], v = f(A, t[0]), cx = x, cz = z; if (!t[3] || Math.abs(v) > t[4] * R) return;
        for (var k = 0; k < 2; k++) { if (k) v = pair(cx, cz, t[0], f); var gx = pair(cx + e, cz, t[0], f), gz = pair(cx, cz + e, t[0], f); if (gx == null || gz == null || v == null) return; gx = (gx - v) / e; gz = (gz - v) / e; var g2 = gx * gx + gz * gz; if (g2 < 1e-4) return; cx -= v * gx / g2; cz -= v * gz / g2; }
        var d = Math.hypot(cx - x, cz - z); if (d < R && (!best || d < best[3])) best = [cx, cz, t[2], d];
      });
      return best;
    }
    function vert(ix, iz, fine) {
      var key = (ix + 60000) * KEY + iz + 60000, v = V.get(key); if (v) return v; var x = ix * U, z = iz * U, a = at(x, z), cr = 0;
      if (fine) { var tgt = Math.abs(a.D - D0) < U * .5 ? D0 : Math.abs(a.D - D1) < U * .5 ? D1 : 0; if (tgt && a.D > 1) { var nx = a.px + (x - a.px) / a.D * tgt, nz = a.pz + (z - a.pz) / a.D * tgt, b = at(nx, nz); if (Math.abs(b.D - tgt) < 6) { x = nx; z = nz; b.D = tgt; a = b; cr = tgt; } } if (!cr && a.L.length > 1) { var p = crease(x, z, a); if (p) { x = p[0]; z = p[1]; a = at(x, z); cr = p[2]; } } }
      v = { x: x, y: a.h, z: z, D: a.D, s: a.s, side: a.side, up: a.up, c: cr, n: [null, null, null, null] }; V.set(key, v); return v;
    }
    var tris = [];
    function tri(a, b, c) { var ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (ny < 0) { var t = b; b = c; c = t; nx = -nx; ny = -ny; nz = -nz; } var A3 = [a, b, c], R3 = A3, w = 0, one = Math.abs(a.s - b.s) < 1500 && Math.abs(a.s - c.s) < 1500 && (a.side === b.side && a.side === c.side || Math.max(a.D, b.D, c.D) < 700);
      if (!one || a.c > 2 || b.c > 2 || c.c > 2 || a.up || b.up || c.up) { var q = at((a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3); w = q.up > 0 ? 1 : 0; R3 = A3.map(function (v) { return line(v.x, v.z, q.j, 7); }); if (R3.some(function (r) { return Math.abs(r.s - q.s) > 1500 || r.side !== q.side && r.D > 700; })) R3.forEach(function (r) { r.s = q.s; r.side = q.side; }); }
      var D = (R3[0].D + R3[1].D + R3[2].D) / 3, k = w ? 3 : D < D0 ? 0 : D < D1 ? 1 : 2; A3.forEach(function (v) { var m = v.n[k] || (v.n[k] = [0, 0, 0]); m[0] += nx; m[1] += ny; m[2] += nz; }); tris.push(a, b, c, k, R3); }
    for (bz = bz0; bz < bz1; bz++) for (bx = bx0; bx < bx1; bx++) {
      var nn = lv(bx, bz); if (!nn) continue; var st = L / nn, ix0 = bx * L, iz0 = bz * L, G = []; for (j = 0; j <= nn; j++) for (i = 0; i <= nn; i++) G.push(vert(ix0 + i * st, iz0 + j * st, nn === L));
      /* where a finer square meets a coarser one, put the in-between corners on the straight line, so no gaps show */
      [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(function (e) { var m = lv(bx + e[0], bz + e[1]); if (!m || m >= nn) return; var r = nn / m; for (var k = 0; k <= nn; k++) { if (k % r === 0) continue; var a = Math.floor(k / r) * r, b = a + r, id = function (k) { return e[0] ? k * (nn + 1) + (e[0] > 0 ? nn : 0) : (e[1] > 0 ? nn : 0) * (nn + 1) + k; }, t = (k - a) / r; G[id(k)].y = G[id(a)].y + (G[id(b)].y - G[id(a)].y) * t; } });
      for (j = 0; j < nn; j++) for (i = 0; i < nn; i++) { var v0 = G[j * (nn + 1) + i], v1 = G[j * (nn + 1) + i + 1], v2 = G[(j + 1) * (nn + 1) + i + 1], v3 = G[(j + 1) * (nn + 1) + i], da = v0.c && v0.c === v2.c ? 1 : v1.c && v1.c === v3.c ? 0 : Math.abs(v0.y - v2.y) < Math.abs(v1.y - v3.y) ? 1 : 0; if (da) { tri(v0, v1, v2); tri(v0, v2, v3); } else { tri(v0, v1, v3); tri(v1, v2, v3); } }
    }
    var nt = tris.length / 5, FADE = 15000, isFar = function (k) { return Math.min(tris[k * 5].D, tris[k * 5 + 1].D, tris[k * 5 + 2].D) > FADE; };
    function part(far) { var cnt = 0; for (k = 0; k < nt; k++) if (isFar(k) === far) cnt++; var pos = new Float32Array(cnt * 9), nor = new Float32Array(cnt * 9), riv = new Float32Array(cnt * 9), w3 = 0;
    for (k = 0; k < nt; k++) { if (isFar(k) !== far) continue; var A3 = [tris[k * 5], tris[k * 5 + 1], tris[k * 5 + 2]], cl = tris[k * 5 + 3], R3 = tris[k * 5 + 4]; for (j = 0; j < 3; j++) { v0 = A3[j]; m = v0.n[cl]; var ln = Math.hypot(m[0], m[1], m[2]) || 1; pos[w3] = v0.x; pos[w3 + 1] = v0.y; pos[w3 + 2] = v0.z; nor[w3] = m[0] / ln; nor[w3 + 1] = m[1] / ln; nor[w3 + 2] = m[2] / ln; riv[w3] = R3[j].D * R3[j].side; riv[w3 + 1] = R3[j].s; riv[w3 + 2] = cl === 3 ? 0 : 1; w3 += 3; } }
    var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('aRiv', new T.BufferAttribute(riv, 3)); geo.computeBoundingSphere(); return geo; }
    var U_ = { tW: { value: tex.wall }, tF: { value: tex.floor }, tG: { value: tex.dirt }, tA: { value: tex.asphalt }, uHz: { value: tex.haze || new T.Vector3(.4, .43, .47) }, uD: { value: new T.Vector2(D0, D1) } };
    var HEAD = '#include <common>\nvarying vec3 vRiv;varying vec3 vWp;uniform sampler2D tW,tF,tG,tA;uniform vec2 uD;uniform vec3 uHz;float wet=0.,fdst=0.;\n' +
        'float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n' +
        'float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}\n' +
        'float fb(vec2 p){return n2(p)*.55+n2(p*2.13+3.1)*.28+n2(p*4.37+7.7)*.17;}\n' + CITY + '\n' +
        /* a photo laid at two sizes at once, so the repeat does not show; far away only the large one stays */
        'vec3 ph(sampler2D t,vec2 u,vec3 m){vec3 a=mix(texture2D(t,u).rgb,m,fdst),b=texture2D(t,u.yx*.231+.37).rgb;return a*mix(vec3(1.),b/m,.65);}\n' +
        'float jn(float x,float p,float w){float f=abs(fract(x/p-.5)-.5)*p,e=fwidth(x);return (1.-smoothstep(w,w+e*1.3,f))*clamp(w*2.6/e,0.,1.);}\n';
    var VERT = function (sh) { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRiv;varying vec3 vRiv;varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRiv=aRiv;vWp=(modelMatrix*vec4(transformed,1.)).xyz;'); };
    function material(far) { var mat = new T.MeshStandardMaterial({ roughness: .94, metalness: 0, envMapIntensity: .35, transparent: far, fog: false }); mat.customProgramCacheKey = function () { return 'skate river' + (far ? ' far' : ''); }; mat.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, U_);
      VERT(sh);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', HEAD)
        .replace('#include <map_fragment>',
          'fdst=smoothstep(2500.,9000.,length(vViewPosition))*.85;float D=abs(vRiv.x),S=vRiv.y,sd=sign(vRiv.x),ok=vRiv.z;float isW=step(uD.x,D)*step(D,uD.y),isB=step(uD.y,D);vec3 c;vec2 pX=dFdx(vWp.xz),pY=dFdy(vWp.xz);float sX=dFdx(S),sY=dFdy(S),dt=pX.x*pY.y-pX.y*pY.x,kS=1.;if(abs(dt)>1e-9)kS=exp2(floor(log2(clamp(abs(dt)/max(length(vec2(sX*pY.y-sY*pX.y,sY*pX.x-sX*pY.x)),1e-9),.5,8.))+.5));' +
          'if(ok<.5){float y=vWp.y;c=ph(tW,vec2(S,y)/620.,vec3(.27,.265,.215));c=mix(c,vec3(dot(c,vec3(.33))),.7)*vec3(1.02,1.0,.96);float st=smoothstep(.46,.82,n2(vec2(S*.0125,y*.0005+sd))*.50+n2(vec2(S*.046,y*.0009))*.30+n2(vec2(S*.13,y*.0016))*.20);c*=(1.-.46*st)*(.78+.44*fb(vec2(S*.0011,y*.0017)));c*=1.-.40*jn(S,860.,4.)-.34*jn(y,410.,3.);}else ' +
          'if(isB>.5){float bd=D-uD.y;vec2 u=vWp.xz/430.;vec3 as=ph(tA,u,vec3(.098,.103,.095)),di=ph(tG,u*.8,vec3(.26,.235,.21))*vec3(1.02,.92,.78);float yard=smoothstep(.44,.56,fb(vWp.xz*.0011));vec3 yd=mix(as*1.7,di*.80,yard);di=mix(di,vec3(.27,.245,.205),.45);float rs=step(0.,sd),road=smoothstep(170.,190.,bd)*(1.-smoothstep(560.,580.,bd))*rs;yd=mix(as*1.7,di*.80,yard);c=mix(yd,as*1.35,road);float bal=(1.-rs)*ok*smoothstep(140.,175.,bd+18.*n2(vWp.xz*.02))*(1.-smoothstep(585.,625.,bd+18.*n2(vWp.xz*.02)));if(bal>.001){float gr=h2(floor(vWp.xz/3.5)),fw=fwidth(bd)/3.5;vec3 b=vec3(.235,.215,.195)*(.80+.40*mix(gr,.5,clamp(fw,0.,1.)))*(.82+.36*fb(vWp.xz*.006));float t1=abs(bd-275.),t2=abs(bd-460.),t=min(t1,t2),tw=fwidth(S)*kS/22.,tie=mix(step(abs(fract(S*kS/22.)-.5),.20),.40,clamp(tw*1.5,0.,1.));b=mix(b,vec3(.115,.085,.065),tie*step(t,51.));b=mix(b,vec3(.10,.07,.05),(1.-smoothstep(3.,16.,abs(t-28.)))*.6);float re=fwidth(t);b=mix(b,vec3(.42,.40,.38),(1.-smoothstep(1.6,1.6+re*1.2,abs(t-28.)))*clamp(3./max(re,.001),.0,1.));c=mix(c,b,bal);}' +
          'c=mix(c,vec3(.62,.58,.47),jn(bd-370.,100000.,5.)*step(.45,fract(S*kS/260.))*road*.7);c=mix(ph(tW,vec2(S,bd)/600.,vec3(.27,.265,.215))*1.25,c,smoothstep(120.,126.,bd));c*=.74+.52*fb(vWp.xz*.00042+3.);c=mix(c,city(vWp.xz,length(vViewPosition))/vec3(.72,.66,.62),smoothstep(9500.,14500.,D));}' +
          'else if(isW>.5){float v=(D-uD.x)*1.166;vec2 u=vec2(S,v)/620.;c=ph(tW,u,vec3(.27,.265,.215));c=mix(c,vec3(dot(c,vec3(.33))),.66)*vec3(1.15,1.13,1.10);float up=v/((uD.y-uD.x)*1.166);' +
          /* water stains running down, a darker tide line at the foot, casting joints */
          'float st=smoothstep(.48,.84,n2(vec2(S*.0125,v*.0006+sd))*.50+n2(vec2(S*.046,v*.0011))*.30+n2(vec2(S*.13,v*.002))*.20)*smoothstep(-.05,.75,up);c*=1.-.40*st;c*=1.-.30*smoothstep(.55,.8,fb(vec2(S*.0011,v*.0022)+9.));float tide=1.-smoothstep(90.,330.,v+90.*n2(vec2(S*.006,1.)));c*=mix(vec3(1.),vec3(.60,.60,.52),tide*.85);c*=1.-.34*jn(S,430.,2.6)-.26*jn(v,410.,2.2);c=mix(c,vec3(.44,.43,.40),smoothstep(.978,.982,up)*.5);}' +
          'else{vec2 u=vWp.xz/560.;c=ph(tF,u,vec3(.17,.142,.12));c=mix(c,vec3(dot(c,vec3(.33))),.55)*vec3(1.78,1.74,1.66);c*=.70+.60*fb(vec2(D*sd*.0021,S*.00031));c*=1.-.20*smoothstep(.55,.85,n2(vec2(D*sd*.017,S*.0011)));c*=1.-.28*jn(S,900.,2.8)*step(.5,ok)-.24*jn(D,690.,2.4);c*=1.-.25*smoothstep(uD.x-420.,uD.x,D);' +
          /* the low-flow trench in the middle with a thin film of water */
          'float e=D+26.*n2(vec2(S*.012,sd*3.))-13.;wet=1.-smoothstep(150.,160.,D);float damp=1.-smoothstep(170.,520.,e+120.*n2(vec2(S*.004,2.)));c*=mix(1.,.52,damp);c=mix(c,vec3(.155,.165,.085),(1.-smoothstep(160.,235.,e))*.75);c=mix(c,vec3(.018,.026,.026),wet);c*=1.-.6*(1.-smoothstep(3.,9.,abs(D-164.)));}' +
          'diffuseColor.rgb=c;' + (far ? 'diffuseColor.a*=1.-smoothstep(' + FADE + '.,25500.,D);' : ''))
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.06,wet);')
        /* own haze, the same rule as the plain in the sky, so near ground, far ground and plain are one surface */
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,hzc(uHz,normalize(vWp-cameraPosition).y),hzf(length(vViewPosition)));');
    }; return mat; }
    /* paint on the wall: keeps the picture's own colour but shares the concrete's grain, water stains and tide line, and flakes a little (third number of aRiv = 1; 0 = leave the picture as it is) */
    function shade(m) { m.onBeforeCompile = function (sh) { Object.assign(sh.uniforms, U_); VERT(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', HEAD).replace('#include <map_fragment>', '#include <map_fragment>\n{float D=abs(vRiv.x),S=vRiv.y,sd=sign(vRiv.x),v=(D-uD.x)*1.166,up=v/((uD.y-uD.x)*1.166);vec3 g=ph(tW,vec2(S,v)/620.,vec3(.27,.265,.215));float gl=dot(g,vec3(.33))/.25;float st=smoothstep(.48,.84,n2(vec2(S*.0125,v*.0006+sd))*.50+n2(vec2(S*.046,v*.0011))*.30+n2(vec2(S*.13,v*.002))*.20)*smoothstep(-.05,.75,up);float tide=1.-smoothstep(90.,330.,v+90.*n2(vec2(S*.006,1.)));diffuseColor.rgb*=mix(vec3(1.),mix(1.,gl,.75)*(1.-.34*st)*mix(vec3(1.),vec3(.62,.62,.54),tide*.8)*(1.-.3*jn(S,430.,2.6))*(1.-.22*jn(v,410.,2.2)),vRiv.z);diffuseColor.a*=mix(1.,.97*(1.-.55*smoothstep(.60,.80,fb(vec2(S*.016,v*.016)+5.))),vRiv.z);}'); }; }
    var ground = [false, true].map(function (far) { var m = new T.Mesh(part(far), material(far)); m.name = far ? 'river far' : 'river'; m.receiveShadow = !far; m.renderOrder = far ? -5 : 0; m.userData.noClear = 1; m.userData.noBatch = 1; m.frustumCulled = false; ctx.add(m); return m; }), mesh = ground[0];
    return { mesh: mesh, uniforms: U_, shade: shade, at: at, spot: spot, D0: D0, D1: D1, F: F, TOP: TOP, SL: SL, n: n, quads: quads, rp: rp, qi: qi, tris: nt };
  }
  window.SkateRiver = { build: build, CITY: CITY };
})();
