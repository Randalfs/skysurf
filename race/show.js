/* RaceShow: what a family race shows besides the riding itself.
     RaceShow.podium(true|false)   the prize giving: a stage of its own above the clouds, the best three, the trophy, everybody's place
     RaceShow.watch(true|false)    the slim bar for whoever watches: who it is, the next one, four cheers
   Cheers that arrive climb up the left and right edge by themselves, on a rider's screen as well; that needs no call.
   Reads Race (state, me, people, table, watching), calls Race.watch, cheer(kind, times), start, leave. */
(function () {
  'use strict';
  var X = window.THREE, html = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!X) return;
  function cl(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function soft(x) { x = cl(x, 0, 1); return x * x * (3 - 2 * x); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function el(tag, cls, inner) { var e = document.createElement(tag); if (cls) e.className = cls; if (inner) e.innerHTML = inner; return e; }
  function css(c) { return '#' + ('000000' + (c >>> 0).toString(16)).slice(-6); }

  /* ---------- words ---------- */
  var W = {
    sh_wins: ['¡Gana la copa!', 'Wins the cup!'], sh_youwon: ['¡Has ganado!', 'You won!'], sh_you: ['Has quedado {n}', 'You came {n}'], sh_late: ['¡Corres en la próxima!', 'You ride in the next one!'],
    sh_again: ['Otra copa', 'Another cup'], sh_wait: ['Esperando', 'Waiting'], sh_leave: ['Salir', 'Leave'], sh_table: ['Todos', 'Everyone'], sh_close: ['Cerrar', 'Close'], sh_me: ['Tú', 'You'],
    sh_prev: ['Anterior', 'Previous'], sh_next: ['Siguiente', 'Next'], sh_clap: ['Aplauso', 'Clap'], sh_fire: ['Fuego', 'Fire'], sh_heart: ['Corazón', 'Heart'], sh_wow: ['Hala', 'Wow']
  };
  if (window.Lang && Lang.add) Lang.add(W);
  function es() { var l = null; try { l = window.Lang && Lang.get ? Lang.get() : localStorage.getItem('skysurf_lang'); } catch (e) {} return l !== 'en'; }
  function t(k, n) { var s = W[k][es() ? 0 : 1]; if (window.Lang && Lang.add && window.T) { var got = T(k, { n: n }); if (got && got !== k) s = got; } return s.replace('{n}', n); }
  function nth(n) { if (es()) return n + '.º'; var d = n % 100; return n + (d > 10 && d < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); }
  var MONTHS = [['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']];
  function longDate(d) { return es() ? d.getDate() + ' de ' + MONTHS[0][d.getMonth()] + ' de ' + d.getFullYear() : d.getDate() + ' ' + MONTHS[1][d.getMonth()] + ' ' + d.getFullYear(); }
  function shortDate(d) { return ('0' + d.getDate()).slice(-2) + ' · ' + ('0' + (d.getMonth() + 1)).slice(-2) + ' · ' + d.getFullYear(); }

  /* ---------- who is who ---------- */
  var FALL = [0xff4d4d, 0x33b5ff, 0xffd23f, 0x3ddc84, 0xb06bff, 0xff8a2b, 0xff5fb8, 0x19d3c5, 0xf4f4f4, 0x8a5a3b, 0x2f5bff, 0xa6e22e];
  function color(i) { var L = window.RaceRules && RaceRules.COLORS || FALL; return typeof i === 'number' ? L[((i % L.length) + L.length) % L.length] : 0xffffff; }
  function race() { return window.Race && Race.state ? Race : null; }
  function state() { try { return race() && Race.state() || {}; } catch (e) { return {}; } }
  function self() { try { return race() && Race.me() || {}; } catch (e) { return {}; } }
  function person(id) {
    var n = (state().names || {})[id]; var p = []; try { p = Race.people() || []; } catch (e) {} if (n) return { id: id, name: n[0], color: color(n[1]), who: (p.filter(function (q) { return q.id === id; })[0] || {}).who };
    for (var i = 0; i < p.length; i++) if (p[i].id === id) return { id: id, name: p[i].name, color: color(p[i].color), who: p[i].who }; return { id: id, name: '', color: 0xffffff };
  }

  /* ---------- pictures for the buttons ---------- */
  function hand(x) { return '<g transform="' + x + '"><path d="M-9 4v-15a3.1 3.1 0 0 1 6.2 0v-4.6a3.1 3.1 0 0 1 6.2 0v3a3.1 3.1 0 0 1 6.2 0v5.2a2.9 2.9 0 0 1 5.8 0V7c0 8.4-5 13.4-12.4 13.4-5.6 0-8.8-2.4-11.4-7L-13.700 6.200c-1.500-2.800 2-5 4.700-2.200z" fill="#ffc64a" stroke="#7a3d00" stroke-width="2.200" stroke-linejoin="round"/><path d="M-2.800-10.500V-2M3.400-12V-2M9.600-7V-1" stroke="#7a3d00" stroke-width="1.700" stroke-linecap="round" fill="none"/></g>'; }
  var ICON = {
    clap: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M9 11l3.500 3.500M18 4.500l1.200 4.700M4.500 20l4.700 1" stroke="#fff" stroke-width="3" stroke-linecap="round"/><g class="h1">' + hand('translate(20 27) rotate(-30) scale(.88)') + '</g><g class="h2">' + hand('translate(29.500 28.500) rotate(-10) scale(.88)') + '</g></svg>',
    fire: '<svg viewBox="0 0 48 48" aria-hidden="true"><path class="f1" d="M25.500 3c1.700 7.500 13.500 13.200 13.500 25.500C39 38 32.500 45 24 45S9 38.200 9 29.200c0-6.700 3.700-10.600 6.200-15.200 1.300 2.800 2.300 4.600 4.200 6C20 13.500 21.500 8 25.500 3z" fill="#ff5a1f"/><path class="f2" d="M25 19.500c.8 5 7.500 8 7.500 15 0 5.200-3.700 8.500-8.500 8.500s-8.300-3.400-8.300-8.200c0-3.800 2-5.800 3.500-8.500.9 1.700 1.600 2.700 2.800 3.400.2-4 1-7.200 3-10.200z" fill="#ffd23f"/></svg>',
    heart: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 42.500C14 34.500 4.500 27.300 4.500 17.300 4.500 10.800 9.400 6 15.300 6c3.600 0 6.800 1.800 8.700 4.700C25.900 7.800 29.100 6 32.700 6c5.900 0 10.800 4.800 10.800 11.300 0 10-9.500 17.200-19.500 25.200z" fill="#ff3d6e"/><path d="M11 17.500c0-3 1.900-5.200 4.500-5.500" stroke="#fff" stroke-width="3.200" stroke-linecap="round" fill="none" opacity=".85"/></svg>',
    wow: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" fill="#ffd23f"/><path d="M11.500 12.800c1.500-2 3.600-3 6-3M36.500 12.800c-1.500-2-3.600-3-6-3" stroke="#7a3d00" stroke-width="2.600" stroke-linecap="round" fill="none"/><ellipse cx="16.500" cy="19.500" rx="4.300" ry="5" fill="#fff"/><ellipse cx="31.500" cy="19.500" rx="4.300" ry="5" fill="#fff"/><circle cx="16.500" cy="20" r="2.500" fill="#3a1c00"/><circle cx="31.500" cy="20" r="2.500" fill="#3a1c00"/><ellipse cx="24" cy="34" rx="5.200" ry="6.400" fill="#7a2300"/><path d="M20.300 37.300a5.200 4.200 0 0 1 7.400 0A5.200 6.400 0 0 1 24 40.400a5.200 6.400 0 0 1-3.700-3.100z" fill="#ff6b5e"/></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.500 4.500L8 12l7.500 7.500" fill="none" stroke="currentColor" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.500 4.500L16 12l-7.500 7.500" fill="none" stroke="currentColor" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    eye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1.500 12S5.200 5 12 5s10.500 7 10.500 7-3.700 7-10.500 7S1.500 12 1.500 12z" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.400" fill="currentColor"/></svg>',
    crown: '<svg viewBox="0 0 48 34" aria-hidden="true"><path d="M4 8.500l10 8L24 3l10 13.500 10-8L40.500 28h-33z" fill="#ffd23f" stroke="#b87400" stroke-width="1.600" stroke-linejoin="round"/><path d="M8.300 31.500h31.400" stroke="#ffd23f" stroke-width="3.600" stroke-linecap="round"/><circle cx="24" cy="20.500" r="2.800" fill="#ff3d6e"/><circle cx="14.500" cy="22" r="2" fill="#33b5ff"/><circle cx="33.500" cy="22" r="2" fill="#33b5ff"/></svg>',
    list: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.500 5.500H21M9.500 12H21M9.500 18.500H21" stroke="currentColor" stroke-width="2.700" stroke-linecap="round"/><circle cx="4" cy="5.500" r="2" fill="currentColor"/><circle cx="4" cy="12" r="2" fill="currentColor"/><circle cx="4" cy="18.500" r="2" fill="currentColor"/></svg>',
    door: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3.500H5.500v17H13M10 12h11M17 7.500l4.500 4.500-4.500 4.500" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cross: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.500 5.500l13 13M18.500 5.500l-13 13" stroke="currentColor" stroke-width="3.200" stroke-linecap="round"/></svg>',
    again: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.800v16.400L20.500 12z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>'
  };
  var KINDS = ['clap', 'fire', 'heart', 'wow'];

  /* ---------- sound: made here, played through the game's own loudspeaker with the game's own volume and mute ---------- */
  var AC = null, out = null;
  if (window.SkySfx && SkySfx.attach) { var attach0 = SkySfx.attach; SkySfx.attach = function (c) { if (c && !AC) AC = c; return attach0.apply(this, arguments); }; }
  function loud() { var v = { master: .8, sfx: .8 }; try { if (localStorage.getItem('skysurf_mute') === '1') return 0; var o = JSON.parse(localStorage.getItem('skysurf_vol') || '{}'); if (o.master != null) v.master = +o.master; if (o.sfx != null) v.sfx = +o.sfx; } catch (e) {} return v.master * v.sfx; }
  function bus() {
    if (!loud()) return null; try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { return null; }
    if (!out) { out = AC.createGain(); out.connect(AC.destination); } out.gain.value = loud(); return out;
  }
  function brass(f, at, len, v) { /* one horn: two slightly different saws behind a filter that opens */
    var o = out, g = AC.createGain(), q = AC.createBiquadFilter(), t0 = AC.currentTime + at; q.type = 'lowpass'; q.Q.value = 1.200; q.frequency.setValueAtTime(f * 1.500, t0); q.frequency.linearRampToValueAtTime(f * 5.500, t0 + .07); q.frequency.setTargetAtTime(f * 3, t0 + .1, .25);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + .03); g.gain.setTargetAtTime(v * .7, t0 + .06, .12); g.gain.setTargetAtTime(0, t0 + len, .11); q.connect(g); g.connect(o);
    [-5, 5].forEach(function (d, i) { var s = AC.createOscillator(); s.type = 'sawtooth'; s.frequency.value = f; s.detune.value = d; s.connect(q); s.start(t0); s.stop(t0 + len + .8); if (i) s.onended = function () { q.disconnect(); g.disconnect(); }; });
  }
  function hiss(at, len, f, v, kind) { /* cymbal, clap, whoosh */
    var n = AC.sampleRate * len | 0, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0), i; for (i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.600);
    var s = AC.createBufferSource(), q = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; q.type = kind || 'highpass'; q.frequency.value = f; g.gain.value = v; s.connect(q); q.connect(g); g.connect(out); s.start(AC.currentTime + at); s.onended = function () { s.disconnect(); q.disconnect(); g.disconnect(); };
  }
  function pling(f, at, len, v) { var s = AC.createOscillator(), g = AC.createGain(), t0 = AC.currentTime + at; s.type = 'triangle'; s.frequency.value = f; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + .01); g.gain.exponentialRampToValueAtTime(.0008, t0 + len); s.connect(g); g.connect(out); s.start(t0); s.stop(t0 + len + .05); s.onended = function () { s.disconnect(); g.disconnect(); }; }
  function thump(at, v) { var s = AC.createOscillator(), g = AC.createGain(), t0 = AC.currentTime + at; s.frequency.setValueAtTime(150, t0); s.frequency.exponentialRampToValueAtTime(42, t0 + .2); g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + .4); s.connect(g); g.connect(out); s.start(t0); s.stop(t0 + .45); s.onended = function () { s.disconnect(); g.disconnect(); }; }
  var SOUND = {
    third: function () { [392, 493.900].forEach(function (f) { brass(f, 0, .32, .06); }); },
    second: function () { [440, 554.400].forEach(function (f) { brass(f, 0, .32, .07); }); },
    fall: function () { hiss(0, .6, 900, .09, 'bandpass'); },
    win: function () { /* ta ta ta taaa: G G G C, with the whole chord at the end */
      thump(0, .5); hiss(0, 1.700, 6000, .12); [[392, .02, .1], [392, .17, .1], [392, .32, .1]].forEach(function (n) { brass(n[0], n[1], n[2], .1); brass(n[0] / 2, n[1], n[2], .07); });
      [[261.600, .08], [329.600, .07], [392, .07], [523.300, .1]].forEach(function (n) { brass(n[0], .49, .55, n[1]); }); [[293.700, .07], [349.200, .06], [587.300, .09]].forEach(function (n) { brass(n[0], 1.150, .2, n[1]); });
      [[130.800, .1], [261.600, .07], [329.600, .07], [392, .07], [659.300, .1]].forEach(function (n) { brass(n[0], 1.460, 1.500, n[1]); }); thump(.49, .35); thump(1.460, .5); hiss(1.460, 2, 5500, .12); [1046.500, 1318.500, 1568, 2093].forEach(function (f, i) { pling(f, 1.600 + i * .09, 1.100, .035); });
    },
    clap: function () { hiss(0, .07, 1500, .1, 'bandpass'); hiss(.11, .07, 1700, .08, 'bandpass'); }, fire: function () { hiss(0, .28, 700, .09, 'bandpass'); }, heart: function () { pling(660, 0, .22, .05); pling(880, .1, .3, .05); }, wow: function () { pling(523, 0, .14, .05); pling(784, .09, .3, .05); },
    tap: function () { pling(620, 0, .09, .05); }
  };
  function sound(n) { try { if (bus()) SOUND[n](); } catch (e) {} }

  /* ====================================================================
     THE STAGE. It lives in the game's scene on a layer of its own: while the camera looks at that layer only, the track, the world and
     its lights are simply not drawn. Nothing of the world is changed, so closing is one line.
     ==================================================================== */
  var LAYER = 7, stage = null;
  var SUN = new X.Vector3(.16, .085, -1).normalize();
  var SKY = 'varying vec2 vUv; uniform vec4 win; uniform float soft; uniform vec3 sun;\n' +
    'float h(vec2 p){p=fract(p*vec2(123.340,456.210));p+=dot(p,p+45.320);return fract(p.x*p.y);}\n' +
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}\n' +
    'float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}\n' +
    'float bil(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){float q=n(p);s+=a*(1.-abs(2.*q-1.));p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.48;}return s;}\n' +
    'void main(){float az=win.x+vUv.x*win.y,elv=win.z+vUv.y*win.w;vec3 d=vec3(sin(az)*cos(elv),sin(elv),-cos(az)*cos(elv));float y=d.y,s=max(dot(d,sun),0.);\n' +
    ' vec3 c=mix(vec3(.98,.40,.15),vec3(.66,.20,.27),smoothstep(0.,.15,y));c=mix(c,vec3(.17,.095,.33),smoothstep(.09,.36,y));c=mix(c,vec3(.03,.04,.17),smoothstep(.30,.95,y));\n' +
    ' c+=vec3(1.,.55,.20)*pow(s,14.)*.42+vec3(1.,.70,.36)*pow(s,160.)*1.1;\n' +
    ' if(y>0.){vec2 p=d.xz/(y+.13);float w=fb(p*vec2(.55,1.5)+4.);w=smoothstep(.50,.78,w)*smoothstep(.015,.09,y)*(1.-smoothstep(.45,.8,y));c=mix(c,mix(vec3(.50,.20,.34),vec3(1.55,.72,.36),pow(s,3.)),w*.62);}\n' +
    ' float disc=smoothstep(.99935,.99965,s);c+=vec3(9.,6.,3.2)*disc*soft;\n' +
    ' float hor=.012+.010*fb(vec2(az*9.,2.));if(y<hor){float k=1./max(.035,-y+.05);vec2 p=vec2(d.x,d.z)*k*.95;float a=bil(p*.8+11.),b=bil(p*.8+11.+normalize(sun.xz)*.16);float lit=clamp((a-b)*3.4+.42,0.,1.);float deep=smoothstep(.30,.72,a);\n' +
    '  vec3 q=mix(vec3(.16,.10,.27),vec3(.52,.25,.38),deep);q=mix(q,vec3(1.30,.66,.38),lit*deep*(.45+.55*pow(s,1.5)));q+=vec3(1.,.5,.2)*pow(s,14.)*.55*lit;float far=smoothstep(-.20,hor,y);q=mix(q,vec3(1.,.50,.27),far*.72);c=mix(q,c,smoothstep(hor-.012,hor,y));}\n' +
    ' gl_FragColor=vec4(c,1.);}';
  var SKYENV = SKY.replace(' gl_FragColor=vec4(c,1.);', ' vec3 k=normalize(vec3(-.55,.62,.75));c+=vec3(5.2,4.5,3.7)*smoothstep(.90,.95,dot(d,k));c+=vec3(1.7,1.9,2.6)*smoothstep(.93,.96,dot(d,normalize(vec3(.9,.25,.5))));if(d.z>0.)c=mix(c,vec3(.10,.08,.15)+c*.25,smoothstep(0.,.5,d.z)*step(dot(d,k),.9));gl_FragColor=vec4(c,1.);');

  function Stage(riders, date) {
    var ctx = window.__ctx, R = ctx.renderer, junk = [], G = new X.Group(), S = this; G.name = 'podium';
    function keep(o) { junk.push(o); return o; }
    function bake(fs, w, h, win, sunOn) {
      var rt = new X.WebGLRenderTarget(w, h, { type: X.HalfFloatType, depthBuffer: false, minFilter: X.LinearFilter, magFilter: X.LinearFilter }), m = new X.ShaderMaterial({ vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: fs, uniforms: { win: { value: new X.Vector4().fromArray(win) }, soft: { value: sunOn }, sun: { value: SUN } }, depthTest: false, depthWrite: false });
      var q = new X.Mesh(new X.PlaneGeometry(2, 2), m), sc = new X.Scene(), was = R.getRenderTarget(), ac = R.autoClear; sc.add(q); q.frustumCulled = false; R.setRenderTarget(rt); R.autoClear = true; R.render(sc, new X.OrthographicCamera(-1, 1, 1, -1, 0, 1)); R.setRenderTarget(was); R.autoClear = ac; q.geometry.dispose(); m.dispose(); return rt;
    }
    /* sky: painted once into a picture, 180 degrees wide where the camera looks */
    var A0 = -1.500, AW = 3, E0 = -.7, EW = 1.500, rt = keep(bake(SKY, 2560, 1280, [A0, AW, E0, EW], 1)), dome;
    (function () {
      var g = keep(new X.PlaneGeometry(1, 1, 48, 24)), p = g.attributes.position, u = g.attributes.uv; for (var i = 0; i < p.count; i++) { var a = A0 + u.getX(i) * AW, e = E0 + u.getY(i) * EW; p.setXYZ(i, Math.sin(a) * Math.cos(e) * 9000, Math.sin(e) * 9000, -Math.cos(a) * Math.cos(e) * 9000); }
      dome = new X.Mesh(g, keep(new X.MeshBasicMaterial({ map: rt.texture, side: X.DoubleSide, depthWrite: false, depthTest: false, fog: false }))); dome.frustumCulled = false; dome.renderOrder = -10; G.add(dome);
    })();
    var small = bake(SKYENV, 512, 256, [-Math.PI, Math.PI * 2, -Math.PI / 2, Math.PI], 0), pm = new X.PMREMGenerator(R); small.texture.mapping = X.EquirectangularReflectionMapping;
    var ert = keep(pm.fromEquirectangular(small.texture)), env = ert.texture; small.dispose(); pm.dispose();

    function mat(o) { o.envMap = env; o.fog = false; return keep(new X.MeshStandardMaterial(o)); }
    function canvas(w, h, draw) { var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); var tx = keep(new X.CanvasTexture(c)); tx.colorSpace = X.SRGBColorSpace; tx.anisotropy = 8; return tx; }
    function mesh(g, m, x, y, z, cast) { var o = new X.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = !!cast; o.receiveShadow = true; G.add(o); return o; }
    /* concrete: fine grain and soft stains */
    var grain = canvas(512, 512, function (c, w, h) {
      c.fillStyle = '#cfc8c2'; c.fillRect(0, 0, w, h); var i, r = 7, rnd = function () { return (r = r * 16807 % 2147483647) / 2147483647; };
      for (i = 0; i < 70; i++) { var x = rnd() * w, y = rnd() * h, q = 40 + rnd() * 110, l = rnd() > .5; for (var a = -1; a < 2; a++) for (var b = -1; b < 2; b++) { var g = c.createRadialGradient(x + a * w, y + b * h, 0, x + a * w, y + b * h, q); g.addColorStop(0, l ? 'rgba(255,250,240,.10)' : 'rgba(110,96,100,.09)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); } }
      var d = c.getImageData(0, 0, w, h); for (i = 0; i < d.data.length; i += 4) { var v = (rnd() - .5) * 15; d.data[i] += v; d.data[i + 1] += v; d.data[i + 2] += v; } c.putImageData(d, 0, 0);
      for (i = 0; i < 240; i++) { c.fillStyle = 'rgba(70,60,66,' + (.12 + rnd() * .2) + ')'; c.beginPath(); c.arc(rnd() * w, rnd() * h, .5 + rnd() * 1.300, 0, 7); c.fill(); }
    }); grain.wrapS = grain.wrapT = X.RepeatWrapping;
    var gold = mat({ color: 0xffb53a, metalness: 1, roughness: .2, envMapIntensity: 1.250 }), brush = mat({ color: 0xf0a63a, metalness: 1, roughness: .34, envMapIntensity: 1.100 });
    var stone = mat({ map: grain, color: 0xffffff, roughness: .72, envMapIntensity: .5 }), floor = mat({ map: grain, color: 0xb0a0b2, roughness: .46, envMapIntensity: .8 }), dark = mat({ color: 0x241c33, roughness: .62, envMapIntensity: .8 });
    function lathe(pts, seg, m, a, b) { var g = keep(new X.LatheGeometry(pts.map(function (p) { return new X.Vector2(p[0], p[1]); }), seg, a || 0, b || Math.PI * 2)); return mesh(g, m); }
    function planar(g, k) { var p = g.attributes.position, u = g.attributes.uv, q = g.attributes.normal; for (var i = 0; i < p.count; i++) { if (Math.abs(q.getY(i)) > .6) u.setXY(i, p.getX(i) / k, p.getZ(i) / k); else u.setXY(i, (p.getX(i) + p.getZ(i)) / k, p.getY(i) / k); } return g; }

    /* the round stage: floor, two gold rings let into it, a gold edge, and the body that floats above the clouds */
    planar(lathe([[0, 0], [262, 0], [266, -1.200], [268, -4]], 96, floor).geometry, 190);
    [[196, 199.500], [236, 237.500]].forEach(function (r) { var o = mesh(keep(new X.RingGeometry(r[0], r[1], 96)), brush, 0, .25, 0); o.rotation.x = -Math.PI / 2; });
    lathe([[268, -4], [270.500, -5], [270.500, -10], [268, -11]], 96, gold); lathe([[268, -11], [262, -26], [214, -52], [120, -84], [30, -100], [0, -102]], 96, dark);
    /* behind the podium a low piece of skate bowl, with a coping of gold */
    var bowl = [], i; for (i = 0; i <= 12; i++) { var a = i / 12 * 1.350; bowl.push([204 + Math.sin(a) * 52, (1 - Math.cos(a)) * 52 + .3]); } bowl.push([262, 40.900], [265, 39], [266, 0]);
    var arc = 2.300, from = Math.PI - arc / 2; planar(lathe(bowl, 64, stone, from, arc).geometry, 150); stone.side = X.DoubleSide;
    [from, from + arc].forEach(function (a) { var sh = new X.Shape(); bowl.forEach(function (p, i) { sh[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); var o = mesh(planar(keep(new X.ShapeGeometry(sh)), 150), stone); o.rotation.y = a - Math.PI / 2; });
    var cop = mesh(keep(new X.TorusGeometry(254.800, 2.500, 10, 72, arc)), gold, 0, 41, 0, 1); cop.rotation.set(Math.PI / 2, 0, 0); cop.rotation.z = -Math.PI / 2 - arc / 2; [0, arc].forEach(function (a) { mesh(keep(new X.SphereGeometry(2.500, 12, 8)), gold, Math.cos(-Math.PI / 2 - arc / 2 + a) * 254.800, 41, Math.sin(-Math.PI / 2 - arc / 2 + a) * 254.800); });

    /* the three blocks */
    var H = [64, 42, 28], PX = [0, -89, 89], WD = 86, DP = 78, SLAB = 6;
    function rounded(w, d, r) { var s = new X.Shape(), a = w / 2, b = d / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return s; }
    function block(w, d, h, r, bev) { var g = keep(new X.ExtrudeGeometry(rounded(w - bev * 2, d - bev * 2, r), { depth: h - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 8 })); g.rotateX(-Math.PI / 2); g.translate(0, bev, 0); return g; }
    function front(k, col) { /* the coloured face with its number */
      var h = H[k] - SLAB - 6, ph = Math.round(1024 * h / (WD - 10)), c0 = new X.Color(col), l = .2126 * c0.r + .7152 * c0.g + .0722 * c0.b;
      return canvas(1024, ph, function (c, w, h) {
        var hi = new X.Color(col).lerp(new X.Color(0xffffff), .16), lo = new X.Color(col).multiplyScalar(.5), g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#' + hi.getHexString()); g.addColorStop(1, '#' + lo.getHexString()); c.fillStyle = g; c.fillRect(0, 0, w, h);
        c.save(); c.globalAlpha = .10; c.fillStyle = '#fff'; for (var i = -1; i < 7; i++) { c.beginPath(); c.moveTo(i * 190, h); c.lineTo(i * 190 + 80, h); c.lineTo(i * 190 + 80 + h * .5, 0); c.lineTo(i * 190 + h * .5, 0); c.fill(); } c.restore();
        var size = k ? h * .86 : h * .62, y = k ? h * .53 : h * .36; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 ' + size * .9 + 'px system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif'; c.lineJoin = 'round'; c.lineWidth = size * .07; c.strokeStyle = 'rgba(20,10,30,.5)'; c.strokeText(k + 1, w / 2 - size * .03, y + size * .02); c.fillStyle = '#fff'; c.fillText(k + 1, w / 2 - size * .03, y);
        if (!k) { c.font = '800 74px system-ui,"Helvetica Neue",Arial,sans-serif'; c.lineWidth = 9; c.strokeStyle = 'rgba(20,10,30,.55)'; c.strokeText(shortDate(date), w / 2, h * .82); c.fillStyle = l > .6 ? '#fff' : '#ffe9a8'; c.fillText(shortDate(date), w / 2, h * .82); }
      });
    }
    var n = Math.min(3, riders.length), tops = []; if (n < 3) { PX = [n === 2 ? 44 : 0, -45, 0]; }
    for (i = 0; i < n; i++) {
      var h = H[i], x = PX[i]; mesh(planar(block(WD, DP, h - SLAB, 5, 1.200), 120), stone, x, 0, 0, 1); mesh(block(WD + 5, DP + 5, SLAB, 6, 1.400), dark, x, h - SLAB, 0, 1); mesh(block(WD + 2.500, DP + 2.500, 1.700, 5, .5), gold, x, h - SLAB - 1.200, 0);
      var f = mesh(keep(new X.PlaneGeometry(WD - 10, h - SLAB - 6)), mat({ map: front(i, riders[i].color), roughness: .34, envMapIntensity: .7 }), x, (h - SLAB - 1) / 2, DP / 2 + .35); f.castShadow = false; tops.push(new X.Vector3(x, h, 0));
    }

    /* the trophy */
    var cup = S.cup = new X.Group(); (function () {
      function part(p, m, seg) { var g = keep(new X.LatheGeometry(p.map(function (q) { return new X.Vector2(q[0], q[1]); }), seg || 40)), o = new X.Mesh(g, m); o.castShadow = true; cup.add(o); return o; }
      part([[0, -9.500], [6.600, -9.500], [6.900, -9.200], [6.900, -8.700], [6.200, -8.400], [6.200, -4.300], [5.900, -4], [0, -4]], dark); part([[6.250, -8.400], [6.500, -8.200], [6.500, -4.600], [6.250, -4.400]], brush);
      var tx = canvas(1024, 96, function (c, w, h) { c.fillStyle = '#d99a2b'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a1400'; c.font = '800 58px system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (var i = 0; i < 3; i++) c.fillText(shortDate(date), w * i / 2, h * .54, 300); });
      var b = new X.Mesh(keep(new X.CylinderGeometry(6.560, 6.560, 3.200, 40, 1, true)), mat({ map: tx, metalness: .55, roughness: .3 })); b.position.y = -6.400; cup.add(b);
      part([[5.200, -4], [5, -3.300], [2.400, -2.300], [1.500, -.8], [1.350, 1.500], [1.900, 2.600], [2.500, 3.100], [1.900, 3.700], [1.600, 4.300], [2.600, 5], [5.200, 6.700], [7.600, 9.600], [8.900, 13.200], [9.500, 17.500], [10, 20.500], [10.700, 21.200], [10.800, 21.900], [10.300, 22.200], [9.500, 21.700], [8.700, 17.500], [7, 10.500], [3, 7], [0, 6.500]], gold, 48);
      [1, -1].forEach(function (d) { var k = new X.CatmullRomCurve3([[8.900, 18.600], [12.500, 19.400], [15, 17], [14.400, 13], [11.400, 10], [7.200, 8.900]].map(function (q) { return new X.Vector3(q[0] * d, q[1], 0); })), o = new X.Mesh(keep(new X.TubeGeometry(k, 28, .85, 8)), gold); o.castShadow = true; cup.add(o); });
      var s = new X.Shape(), i; for (i = 0; i < 10; i++) { var r = i % 2 ? 1.500 : 3.500, a = Math.PI / 2 + i * Math.PI / 5; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } var st = keep(new X.ExtrudeGeometry(s, { depth: .5, bevelEnabled: true, bevelThickness: .25, bevelSize: .25, bevelSegments: 2 })), o = new X.Mesh(st, mat({ color: 0xffffff, roughness: .25, metalness: .3 })); o.position.set(0, 14.200, 8.700); o.rotation.x = .16; cup.add(o);
    })(); cup.scale.setScalar(1.450); cup.visible = false; G.add(cup);

    /* light: a warm key from the front left, the low sun behind them for the edges, blue air from above */
    var key = new X.DirectionalLight(0xffdcae, 2.500); key.position.set(-190, 300, 290); key.target.position.set(0, 50, 0); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); var sc = key.shadow.camera; sc.left = -230; sc.right = 230; sc.top = 200; sc.bottom = -200; sc.near = 50; sc.far = 900; sc.updateProjectionMatrix(); key.shadow.bias = -.0006; key.shadow.normalBias = .8; key.shadow.radius = 3; G.add(key, key.target);
    var rim = new X.DirectionalLight(0xff8c3c, 4.200); rim.position.copy(SUN).multiplyScalar(500).add(new X.Vector3(90, 130, 0)); var rim2 = new X.DirectionalLight(0x86a8ff, 1.900); rim2.position.set(-330, 170, -210); G.add(rim, rim2, new X.HemisphereLight(0xa9b8ff, 0xa86a58, .8));

    /* confetti: every flake flies on the graphics card. First two bangs, then a rain that never ends */
    var N = 460, BANG = 200, cg = keep(new X.InstancedBufferGeometry()), base = new X.PlaneGeometry(3.600, 2.200, 1, 1); cg.setIndex(base.index); cg.setAttribute('position', base.attributes.position); cg.instanceCount = N;
    var aP = new Float32Array(N * 4), aV = new Float32Array(N * 4), aC = new Float32Array(N * 3), pal = [0xffd23f, 0xffffff, 0xffb01f, 0xff4d8d, 0x3fc7ff, 0x5be38a].concat(riders.slice(0, 3).map(function (r) { return r.color; }).concat(riders[0] ? [riders[0].color, riders[0].color] : [])), qc = new X.Color(), wx = PX[0];
    for (i = 0; i < N; i++) {
      var bang = i < BANG, sd = i % 2 ? 1 : -1; aP.set(bang ? [wx + sd * 150, 6, 40, Math.random()] : [(Math.random() * 2 - 1) * 330, 0, -170 + Math.random() * 400, Math.random()], i * 4);
      aV.set(bang ? [-sd * (90 + Math.random() * 260), 330 + Math.random() * 330, (Math.random() - .5) * 260, 1] : [(Math.random() - .5) * 26, 30 + Math.random() * 22, (Math.random() - .5) * 20, 0], i * 4); qc.set(pal[i % pal.length]); aC.set([qc.r, qc.g, qc.b], i * 3);
    }
    cg.setAttribute('aP', new X.InstancedBufferAttribute(aP, 4)); cg.setAttribute('aV', new X.InstancedBufferAttribute(aV, 4)); cg.setAttribute('aC', new X.InstancedBufferAttribute(aC, 3));
    var cm = keep(new X.ShaderMaterial({ side: X.DoubleSide, fog: false, uniforms: { t: { value: -1 } }, vertexShader:
      'attribute vec4 aP,aV;attribute vec3 aC;uniform float t;varying vec3 vC;void main(){float r=aP.w;vec3 p;float k=1.;\n' +
      ' if(aV.w>.5){float T=max(t,0.);float e=(1.-exp(-1.9*T))/1.9;p=aP.xyz+aV.xyz*e;p.y-=(34.+r*20.)*(T-e)*1.25;k=step(0.,t)*step(-60.,p.y);}\n' +
      ' else{float T=t-.5-r*7.;float L=250./aV.y;float q=mod(T,L);p=vec3(aP.x+aV.x*q,215.-aV.y*q,aP.z+aV.z*q);k=step(0.,T)*smoothstep(0.,.4,q);}\n' +
      ' float w=t*(2.2+r*3.)+r*40.;p.x+=sin(w*.7)*7.;p.z+=cos(w*.6)*5.;vec3 u=normalize(vec3(sin(r*91.),cos(r*57.),sin(r*23.)+.2));float a=w*1.7,c=cos(a),s=sin(a);\n' +
      ' vec3 v=position*k;v=v*c+cross(u,v)*s+u*dot(u,v)*(1.-c);vec3 n=vec3(0,0,1);n=n*c+cross(u,n)*s+u*dot(u,n)*(1.-c);vec3 g=normalize(vec3(-.4,.7,.6));float l=abs(dot(n,g));vC=aC*(.38+.75*l)+vec3(1.,.9,.7)*pow(l,24.)*.7;\n' +
      ' vec4 m=modelViewMatrix*vec4(p+v,1.);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);}' }));
    var conf = new X.Mesh(cg, cm); conf.frustumCulled = false; G.add(conf);

    /* ---------- the three skaters ---------- */
    var F = [[.82, .57], [.72, .69], [.93, .36]], who = riders.slice(0, 3).map(function (r, k) {
      var s = null; try { s = window.Skater && Skater.make({ color: r.color, key: r.id || r.name, who: r.who || undefined, solid: true, fog: false, knife: window.__knifeId || (window.KnifePack && KnifePack[0] || {}).id }); } catch (e) {} if (!s) return null;
      s.root.scale.setScalar(1.200); G.add(s.root); return { s: s, k: k, at: tops[k].clone(), f: new X.Vector3(F[k][0], 0, F[k][1]).normalize(), done: false };
    }).filter(Boolean);
    function dress(w) { /* once he has loaded: no knife (made with one of the game's, he comes without his own; that one is taken off here), our light, our layer */
      var s = w.s; if (w.done || !s.ready) return; w.done = true; if (s.knife) { s.knife.removeFromParent(); s.knife.material.dispose(); s.knife = null; } s.mesh.material.envMap = env; s.mesh.material.envMapIntensity = .55; s.mesh.castShadow = s.mesh.receiveShadow = true; s.root.traverse(mark); s.shadow.material.fog = false;
    }
    var qp = new X.Quaternion(), qd = new X.Quaternion(), vd = new X.Vector3(), vr = new X.Vector3(), UP = new X.Vector3(0, 1, 0), vt = new X.Vector3();
    function aim(s, bone, child, x, y, z, k) { /* points a bone in a direction, in his own space: +x is where his chest looks, +y up, -z where he rides */
      var b = s.bones[bone], c = s.bones[child], p = b.parent; if (k <= 0) return; qp.identity(); while (p && p !== s.mesh) { qp.premultiply(p.quaternion); p = p.parent; } vr.copy(c.position).normalize(); vd.set(x, y, z).normalize().applyQuaternion(qp.invert()); qd.setFromUnitVectors(vr, vd); b.quaternion.slerp(qd, k);
    }
    function pose(w, T, W) { /* T: seconds since his moment began, W: since the winner's */
      var s = w.s, a = soft((T - .15) / .55), q = Math.sin(T * 5), d; if (!s.ready) return; if (w.k) a *= 1 - soft(W / .6) * .72; /* then they look up at the winner and lower their arms */
      if (w.k === 0) { /* the trophy up high, the other fist too */
        a = soft((T - .95) / .5); d = Math.sin(T * 3.200) * .06; aim(s, 'armR', 'foreR', .42, .62 + d, .66, a); aim(s, 'foreR', 'handR', .30, 1, .02 - d, a); aim(s, 'armL', 'foreL', .30, .50 + d, -.85, a); aim(s, 'foreL', 'handL', .28, 1, -.20 + d, a);
      } else if (w.k === 1) { aim(s, 'armL', 'foreL', .35, .40, -.85, a); aim(s, 'foreL', 'handL', .30, 1, q * .42 - .05, a); aim(s, 'armR', 'foreR', .25, -.95, .42, a); aim(s, 'foreR', 'handR', .75, .10, -.35, a); } /* waves */
      else { d = Math.max(0, Math.sin(T * 4.200)); aim(s, 'armR', 'foreR', .55, -.10 + d * .35, .75, a); aim(s, 'foreR', 'handR', .35, 1, .1, a); aim(s, 'armL', 'foreL', .25, -.95, -.42, a); aim(s, 'foreL', 'handL', .75, .05, .35, a); } /* pumps his fist */
    }

    function mark(o) { o.layers.set(LAYER); var u = o.userData; u.noClear = u.noBatch = u.tcl = 1; } G.traverse(mark); /* the tools that tidy the scenery around the track must leave the stage alone */

    /* ---------- the film ---------- */
    var B = 2.700, tW = (n - 1) * B, LAND = .5, clock = 0, T3 = [], live = false, p0 = new X.Vector3(), l0 = new X.Vector3(), p1 = new X.Vector3(), l1 = new X.Vector3();
    var a0 = new X.Vector3(), v0 = new X.Vector3(), hulls = [], REST = 2.300;
    /* close to one of them: k = who, u = how far that shot has gone */
    function shot(k, u, p, l) {
      var c = tops[k] || tops[0], a; if (k === 2) { p.set(c.x + 62 - 40 * u, c.y + 38 + 4 * u, 206 - 8 * u); l.set(c.x, c.y + 36, 0); } else if (k === 1) { p.set(c.x - 66 + 40 * u, c.y + 34 + 6 * u, 208 - 8 * u); l.set(c.x, c.y + 36, 0); }
      else { a = -.25 + .12 * u; p.set(c.x + Math.sin(a) * 268, c.y + 14 + 3 * u, Math.cos(a) * 268); l.set(c.x, c.y + 46, 0); }
    }
    /* the resting picture: everybody and all steps, as large as the free part of the screen allows. The corners of all that must be seen are
       projected, then the camera goes nearer or further and the picture is moved until they fill that free part */
    tops.forEach(function (c, k) { var w = WD / 2 + 3, d = DP / 2 + 3; [-1, 1].forEach(function (i) { [-1, 1].forEach(function (j) { hulls.push(new X.Vector3(c.x + i * w, 0, j * d), new X.Vector3(c.x + i * w, c.y, j * d)); }); hulls.push(new X.Vector3(c.x + i * 30, c.y + 78, 0)); }); if (!k) hulls.push(new X.Vector3(c.x - 38, c.y + 130, 6), new X.Vector3(c.x + 4, c.y + 130, 6)); });
    var probe = new X.PerspectiveCamera(), fitD = 420, mid = new X.Vector3(n > 1 ? (tops[1].x + tops[n - 1 || 0].x + (n === 2 ? tops[0].x - tops[1].x : 0)) / 2 : 0, 70, 0), box = [0, 0, 0, 0];
    function bounds(cam, a, d, p) { p.set(mid.x + Math.sin(a) * d, mid.y + d * .13, Math.cos(a) * d); probe.fov = 34; probe.aspect = cam.aspect; probe.near = 4; probe.far = 20000; probe.updateProjectionMatrix(); probe.position.copy(p); probe.up.copy(UP); probe.lookAt(mid); probe.updateMatrixWorld(); box[0] = box[1] = 9; box[2] = box[3] = -9; hulls.forEach(function (h) { v0.copy(h).project(probe); box[0] = Math.min(box[0], v0.x); box[1] = Math.min(box[1], v0.y); box[2] = Math.max(box[2], v0.x); box[3] = Math.max(box[3], v0.y); }); }
    this.free = [-.1, -.6, .95, .95]; /* left, bottom, right, top of the free part, -1 .. 1 */
    this.box = box;
    this.at = function (cam) {
      var k, u, g, ox = cam.aspect > 2 ? .36 : .42, oy = 0, fov = 38; if (clock < tW) { k = n - 1 - Math.floor(clock / B); u = clock / B % 1; shot(k, u, p0, l0); g = soft((u - .68) / .32); if (g > 0) { shot(k - 1, 0, p1, l1); p0.lerp(p1, g); l0.lerp(l1, g); } }
      else {
        u = clock - tW; shot(0, u, p0, l0); g = soft((u - REST) / 2.200);
        if (g > 0) { var a = .13 + (calm ? 0 : Math.sin((u - REST) * .3) * .09), F = this.free, i; for (i = 0; i < 5; i++) { bounds(cam, a, fitD, p1); fitD *= Math.max((box[2] - box[0]) / (F[2] - F[0]), (box[3] - box[1]) / (F[3] - F[1])); } bounds(cam, a, fitD, p1);
          p0.lerp(p1, g); l0.lerp(mid, g); ox += ((F[0] + F[2]) / 2 - (box[0] + box[2]) / 2 - ox) * g; oy = ((F[1] + F[3]) / 2 - (box[1] + box[3]) / 2) * g; fov += (34 - fov) * g; }
        if (u > LAND && !calm) { var sh = Math.exp(-(u - LAND) * 7) * 2.600; p0.y += Math.sin(u * 70) * sh; l0.y += Math.sin(u * 63 + 1) * sh * .6; }
      }
      cam.position.copy(p0); cam.up.copy(UP); cam.lookAt(l0); cam.fov = fov; dome.position.copy(cam.position);
      var w = 1000 * cam.aspect; cam.setViewOffset(w, 1000, -ox * w / 2, oy * 500, w, 1000); /* the words stand on the left, so the picture is moved to the right */
    };
    this.step = function (dt, cam) {
      if (live) clock += dt; var T = clock - tW; cm.uniforms.t.value = live ? T - LAND : -1;
      who.forEach(function (w) {
        dress(w); var s = w.s, mine = clock - (n - 1 - w.k) * B; if (!s.ready) return; var air = 0; vt.copy(w.at);
        if (w.k === 0) { s.root.visible = T > .02; var f = cl(T / LAND, 0, 1); air = f < 1 ? 1 : 0; vt.y += (1 - f * f) * 190; if (T > 5.200 && !calm) { var j = (T - 5.200) % 3.800; if (j < .5) { vt.y += Math.sin(j / .5 * Math.PI) * 13; air = 1; } } }
        s.stand(vt, w.f, UP, air, clock); if (w.k && T > 0) s.gaze(tops[0].clone().setY(tops[0].y + 62), dt); else s.gaze(cam.position, dt); pose(w, mine, T);
        if (w.k === 0) { cup.visible = T > .02; s.root.updateMatrixWorld(true); cup.position.copy(s.bones.handR.localToWorld(vd.set(1.774, -2.544, 2.692))); /* the middle of his closed fist */ cup.rotation.set(0, Math.atan2(cam.position.x - cup.position.x, cam.position.z - cup.position.z) + Math.sin(T * .9) * .2, /* star and date always towards us */ -.05 + Math.sin(T * 3.200) * .04); }
      });
    };
    this.start = function () { live = true; }; this.skip = function () { if (clock < tW) clock = tW; }; this.ready = function () { return who.every(function (w) { dress(w); return w.done; }); };
    Object.defineProperty(this, 'time', { get: function () { return clock - tW; }, set: function (v) { clock = v + tW; } }); this.tW = tW; this.B = B; this.LAND = LAND; this.n = n; this.group = G; this.who = who; this.key = key;
    this.dispose = function () { G.removeFromParent(); who.forEach(function (w) { w.s.root.removeFromParent(); w.s.dispose(); }); key.shadow.map && key.shadow.dispose(); junk.forEach(function (o) { o.dispose(); }); junk.length = 0; };
  }

  /* ---------- opening and closing the stage ---------- */
  /* the world's own picture settings cannot be read back, so what a world sets is noted down here on its way to the game */
  var DEF = { paint: 0, paintScale: 1, paintOutline: 1, rays: .6, bloom: .4, bloomThreshold: .75, saturation: 1.1, contrast: 1.05, exposure: 1.15, tint: [1, 1, 1], lift: [0, 0, 0], vignette: .28, grain: .03, aberration: 0, scanlines: 0, speedBlur: .3, tm: 1 }, noted = Object.assign({}, DEF);
  (function (c) {
    if (!c || !c.setPost) return; var wrap = function (n, f) { var was = c[n]; if (was) c[n] = function (a, b) { f(a, b); return was.apply(this, arguments); }; };
    wrap('setPost', function (o) { if (o !== LOOK) Object.assign(noted, o); }); wrap('setTone', function (e, k) { noted.exposure = e; noted.tm = { aces: 1, neutral: 2, linear: 0, none: 0 }[k || 'aces']; }); wrap('setGodRays', function (k) { noted.rays = k; });
    wrap('setPaint', function (o) { o = o || {}; noted.paint = o.strength || 0; noted.paintScale = o.strokeScale == null ? 1 : o.strokeScale; noted.paintOutline = o.outline == null ? 1 : o.outline; }); wrap('reset', function () { noted = Object.assign({}, DEF); });
  })(window.__ctx);
  var LOOK = { paint: 0, rays: 0, bloom: .34, bloomThreshold: 1.150, saturation: 1.080, contrast: 1.060, exposure: .96, tint: [1, 1, 1], lift: [0, 0, 0], vignette: .3, grain: .018, aberration: 0, scanlines: 0, speedBlur: 0, tm: 1 };
  var pod = null;
  function openPodium() {
    var st = state(), me = self(), ids = (st.ranks || []).slice(), all = ids.map(person), ctx = window.__ctx; if (pod || !ctx || !ids.length) return; watch(false);
    var d = new Date(), P = pod = { ids: ids, all: all, me: me, date: d, born: performance.now(), said: {}, root: null, shown: false, ready: false, last: 0, was: { hook: window.__camHook || null, freeze: !!window.__freeze, film: !!window.__film, mask: ctx.camera.layers.mask, look: null, map: window.__mapNo, css: ctx.canvas.style.filter } };
    html.classList.add('rshow-pod'); buildUi(P);
    requestAnimationFrame(function () { requestAnimationFrame(function () { /* the curtain is on screen before the work begins */
      if (pod !== P) return; try { P.stage = new Stage(all, d); } catch (e) { console.warn('podium', e); }
      if (!P.stage) { P.root.classList.add('up', 'plain'); beat(P, 'win'); return; }
      fitAll(P); ctx.camera.layers.set(LAYER); window.__film = true; window.__freeze = true; window.__camHook = P.hook = function (cam, now, dt) { hook(P, cam, now, dt); };
      P.was.look = Object.assign({}, noted); ctx.setPost(LOOK);
      if (ctx.canvas.style.filter) ctx.canvas.style.filter = '';
      var add = function () { if (pod !== P) return; ctx.scene.add(P.stage.group); P.added = performance.now(); }, wait0 = performance.now();
      (function wait() { if (pod !== P) return; if (!P.stage.ready() && performance.now() - wait0 < 6000) { setTimeout(wait, 40); return; } ctx.camera.layers.set(LAYER); var c = null; try { c = window.__compile && __compile(P.stage.group); } catch (e) {} if (c && c.then) { var once = false, go = function () { if (!once) { once = true; add(); } }; c.then(go, go); setTimeout(go, 2500); } else add(); })();
    }); });
    P.tick = setInterval(function () { slow(P); }, 250);
  }
  function hook(P, cam, now, dt) {
    dt = cl(dt, 0, .05); var S = P.stage; if (cam.layers.mask !== (1 << LAYER)) cam.layers.set(LAYER);
    try { S.at(cam); S.step(P.ready ? dt : 0, cam); /* the camera first: they look at it */ } catch (e) { if (!P.bad) { P.bad = 1; console.warn('podium', e); } }
    if (!P.ready && P.added && performance.now() - P.added > 250) { P.ready = true; S.start(); P.root.classList.add('up'); }
    if (!P.ready) return; var T = S.time, c = T + S.tW;
    if (S.n > 2 && c > .25) beat(P, 'third'); if (S.n > 1 && c > (S.n - 2) * S.B + .25 && T < 0) beat(P, 'second'); if (T >= 0) beat(P, 'fall'); if (T >= S.LAND) beat(P, 'win'); if (T >= S.LAND + 2.300) beat(P, 'all');
  }
  function beat(P, b) {
    if (P.said[b]) return; P.said[b] = 1; var r = P.root, q = r.querySelector('.rp-card');
    if (b === 'third' || b === 'second') { var k = b === 'third' ? 2 : 1, p = P.all[k]; sound(b); q.innerHTML = medal(k) + '<b dir="auto">' + esc(p.name) + '</b>'; q.style.setProperty('--c', css(p.color)); q.classList.remove('on'); void q.offsetWidth; q.classList.add('on'); fit(q.querySelector('b'), .5); }
    else if (b === 'fall') { q.classList.remove('on'); sound('fall'); } else if (b === 'win') { q.classList.remove('on'); sound('win'); r.classList.add('won'); fitAll(P); if (!P.stage) beat(P, 'all'); } else r.classList.add('all');
  }
  function slow(P) { /* four times a second: who may start, is everything still as it was */
    var m = self(), host = !!m.host; if (P.host !== host) { P.host = host; P.root.classList.toggle('host', host); } P.root.classList.toggle('free', !host && nobody()); if (out) out.gain.value = loud();
    if (P.hook && window.__camHook !== P.hook) { P.was.hook = window.__camHook; window.__camHook = P.hook; } if (P.stage) window.__film = window.__freeze = true;
  }
  function closePodium() {
    var P = pod, ctx = window.__ctx; if (!P) return; pod = null; clearInterval(P.tick); html.classList.remove('rshow-pod'); removeEventListener('resize', P.fit); removeEventListener('skysurf:lang', P.lang); if (P.root) P.root.remove();
    if (P.hook) {
      if (window.__camHook === P.hook) window.__camHook = P.was.hook && window.RaceView && RaceView.running && RaceView.running() ? P.was.hook : null; window.__film = P.was.film && !!window.__camHook; window.__freeze = P.was.freeze; ctx.camera.clearViewOffset(); ctx.camera.layers.mask = P.was.mask;
      if (P.was.map === window.__mapNo) { if (P.was.look) ctx.setPost(P.was.look); if (P.was.css) ctx.canvas.style.filter = P.was.css; } P.stage.dispose(); ctx.renderer.shadowMap.needsUpdate = true;
    }
  }

  /* ---------- the words on the podium ---------- */
  function medal(k) { return '<i class="rp-medal m' + (k + 1) + '">' + (k + 1) + '</i>'; }
  function fit(e, min) { /* a long name gets smaller letters, never cut off */
    if (!e) return; e.style.fontSize = ''; var w = e.clientWidth, s = parseFloat(getComputedStyle(e).fontSize), z = s, i, n; for (i = 0; i < 4 && w && (n = e.scrollWidth) > w && z > s * (min || .3); i++) { z = Math.max(s * (min || .3), z * w / n * .97); e.style.fontSize = z + 'px'; }
  }
  function fitAll(P) {
    if (P.stage) { var q = P.root.querySelector('.rp-main').getBoundingClientRect(), z = P.root.querySelector('.rp-foot'), w = innerWidth, h = innerHeight; P.stage.free = [(q.right + 6) / w * 2 - 1, 1 - (z.offsetTop - 8) / h * 2, (z.offsetLeft + z.offsetWidth + 6) / w * 2 - 1, 1 - 2 * Math.max(12, h * .03) / h]; }
    fit(P.root.querySelector('.rp-name')); P.root.querySelectorAll('.rp-two b').forEach(function (b) { fit(b, .55); }); P.root.querySelectorAll('.rp-list b').forEach(function (b) { fit(b, .6); }); }
  function buildUi(P) {
    var r = P.root || el('div', 'race-ui'), first = P.all[0], mine = P.ids.indexOf(P.me.id), keepCls = P.root ? P.root.className : 'race-ui', open = P.root && P.root.classList.contains('list'); r.id = 'rsPod'; r.className = keepCls; r.style.setProperty('--c', css(first.color));
    var two = P.all.slice(1, 3).map(function (p, i) { return '<div style="--c:' + css(p.color) + '">' + medal(i + 1) + '<u></u><b dir="auto">' + esc(p.name) + '</b></div>'; }).join('');
    var own = mine === 0 ? t('sh_youwon') : mine > 0 ? t('sh_you', nth(mine + 1)) : t('sh_late');
    var cols = P.all.length > 16 ? 3 : P.all.length > 6 ? 2 : 1, rows = Math.ceil(P.all.length / cols);
    r.innerHTML = '<div class="rp-veil"><i></i></div><div class="rp-shade"></div><div class="rp-card"></div><div class="rp-main"><div class="rp-kick">' + ICON.crown + '<span>' + esc(t('sh_wins')) + '</span></div><div class="rp-name" dir="auto">' + esc(first.name) + '</div><div class="rp-date">' + esc(longDate(P.date)) + '</div>' + (two ? '<div class="rp-two">' + two + '</div>' : '') +
      '<div class="rp-own' + (mine === 0 ? ' first' : '') + '" style="--c:' + css(mine >= 0 ? P.all[mine].color : 0xffffff) + '"><u></u>' + esc(own) + '</div></div>' +
      '<div class="rp-foot"><button type="button" class="rp-again">' + ICON.again + '<span>' + esc(t('sh_again')) + '</span></button><div class="rp-wait"><span>' + esc(t('sh_wait')) + '</span><i></i><i></i><i></i></div><button type="button" class="rp-uk" aria-label="UK">' + (window.RaceUI && RaceUI.UK || '') + '</button><span class="rp-gap"></span>' + (P.all.length > 1 ? '<button type="button" class="rp-tab" aria-label="' + esc(t('sh_table')) + '">' + ICON.list + '<span>' + esc(t('sh_table')) + '</span></button>' : '') + '<button type="button" class="rp-exit" aria-label="' + esc(t('sh_leave')) + '">' + ICON.door + '<span>' + esc(t('sh_leave')) + '</span></button></div>' +
      '<div class="rp-list" style="--cols:' + cols + ';--rows:' + rows + '"><div class="rp-box"><ol>' + P.all.map(function (p, i) { return '<li class="' + (i === mine ? 'me' : '') + '" style="--c:' + css(p.color) + '">' + (i < 3 ? medal(i) : '<em>' + (i + 1) + '</em>') + '<u></u><b dir="auto">' + esc(p.name) + '</b>' + (i === mine ? '<s>' + esc(t('sh_me')) + '</s>' : '') + '</li>'; }).join('') + '</ol><button type="button" class="rp-x" aria-label="' + esc(t('sh_close')) + '">' + ICON.cross + '</button></div></div>';
    var on = function (s, f) { var b = r.querySelector(s); if (b) b.addEventListener('click', function (e) { e.stopPropagation(); f(b, e); }); };
    on('.rp-again', function (b) { if (b.disabled) return; b.disabled = true; sound('tap'); try { Race.start(); } catch (e) { console.warn(e); } setTimeout(function () { b.disabled = false; }, 2500); });
    on('.rp-uk', function () { sound('tap'); try { Race.claimHost(); } catch (e) { console.warn(e); } setTimeout(function () { if (pod) slow(pod); }, 60); }); /* the host has gone: the flag is free again, here too */
    on('.rp-tab', function () { sound('tap'); r.classList.add('list'); fitAll(P); }); on('.rp-list', function (b, e) { if (!e.target.closest('.rp-box') || e.target.closest('.rp-x')) r.classList.remove('list'); });
    on('.rp-exit', function () { podium(false); try { Race.leave(); } catch (e) { console.warn(e); } });
    if (!P.root) {
      P.root = r; r.addEventListener('pointerdown', function (e) { e.stopPropagation(); if (P.stage && P.ready && P.stage.time < 0 && !e.target.closest('button')) P.stage.skip(); }); ['touchstart', 'mousedown', 'click'].forEach(function (n) { r.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); });
      document.body.appendChild(r); P.fit = function () { fitAll(P); }; P.lang = function () { buildUi(P); }; addEventListener('resize', P.fit); addEventListener('skysurf:lang', P.lang);
    }
    P.host = !!P.me.host; r.classList.toggle('host', P.host); r.classList.toggle('free', !P.host && nobody()); fitAll(P);
  }
  function nobody() { try { var s = Race.state(); return !!s && !s.host; } catch (e) { return false; } }
  function podium(on) { if (on === false) closePodium(); else openPodium(); }

  /* ====================================================================
     WATCHING
     ==================================================================== */
  var bar = null;
  function buildBar() {
    var r = bar.root; r.innerHTML = '<div class="rw-who"><button type="button" class="rw-b rw-prev" aria-label="' + esc(t('sh_prev')) + '">' + ICON.prev + '</button><div class="rw-id"><span class="rw-eye">' + ICON.eye + '</span><b dir="auto"></b><em></em></div><button type="button" class="rw-b rw-next" aria-label="' + esc(t('sh_next')) + '">' + ICON.next + '</button></div><div class="rw-cheer">' +
      KINDS.map(function (k) { return '<button type="button" class="rw-c k-' + k + '" data-k="' + k + '" aria-label="' + esc(t('sh_' + k)) + '">' + ICON[k] + '</button>'; }).join('') + '</div>';
    r.querySelector('.rw-prev').addEventListener('click', function () { go(-1); }); r.querySelector('.rw-next').addEventListener('click', function () { go(1); });
    r.querySelectorAll('.rw-c').forEach(function (b) { b.addEventListener('pointerdown', function (e) { if (e.button) return; b._t = performance.now(); tapCheer(b); }); b.addEventListener('click', function () { if (performance.now() - (b._t || -1e9) > 700) tapCheer(b); }); }); /* click alone: keyboard */
    bar.sig = '';
  }
  function go(d) { sound('tap'); try { Race.watch(d); } catch (e) {} bar.dir = d; paint(); }
  function paint() {
    if (!bar) return; var id = null, tab = [], p, row, i, n = 0; try { id = Race.watching(); tab = Race.table() || []; } catch (e) {} for (i = 0; i < tab.length; i++) { if (tab[i].id === id) row = tab[i]; if (tab[i].alive !== false) n++; }
    p = person(id); var place = row ? nth(row.place) : '', s = [id, p.name, p.color, place, n > 1, es()].join('|'); if (s === bar.sig) return; var other = bar.id !== id; bar.sig = s; bar.id = id; var r = bar.root, b = r.querySelector('.rw-id b'); r.classList.toggle('one', n < 2); r.classList.toggle('none', !id);
    b.textContent = p.name; r.querySelector('.rw-id em').textContent = place; r.style.setProperty('--c', css(p.color)); fit(b, .62); if (other) { var q = r.querySelector('.rw-id'); q.classList.remove('l', 'r'); void q.offsetWidth; q.classList.add(bar.dir < 0 ? 'l' : 'r'); }
  }
  function watch(on) {
    if (on === false) { if (!bar) return; clearInterval(bar.tick); removeEventListener('skysurf:lang', bar.lang); removeEventListener('resize', bar.fit); bar.root.remove(); bar = null; html.classList.remove('rshow-watch'); return; }
    attach(); if (bar || pod) return; bar = { root: el('div', 'race-ui'), sig: '', id: null, dir: 1 }; bar.root.id = 'rsWatch'; ['pointerdown', 'touchstart', 'mousedown', 'click'].forEach(function (n) { bar.root.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); });
    document.body.appendChild(bar.root); html.classList.add('rshow-watch'); buildBar(); paint(); bar.tick = setInterval(paint, 200); bar.lang = function () { buildBar(); paint(); }; bar.fit = function () { bar.sig = ''; paint(); }; addEventListener('skysurf:lang', bar.lang); addEventListener('resize', bar.fit);
  }

  /* ---------- sending: at most one message every 1.5 seconds. Taps in between add up and go out together ---------- */
  var GAP = 1500, sent = -1e9, heap = {}, timer = 0, sends = 0;
  function tapCheer(b) {
    var k = b.dataset.k, now = performance.now(); b._n = now - (b._at || 0) < 1600 ? (b._n || 0) + 1 : 1; b._at = now; heap[k] = Math.min(99, (heap[k] || 0) + 1); sound(k); if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) {}
    b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); var f = el('span', 'rw-fly k-' + k, ICON[k] + (b._n > 1 ? '<b>×' + b._n + '</b>' : '')), old = b.querySelectorAll('.rw-fly'); if (old.length > 2) old[0].remove(); f.style.setProperty('--x', (Math.random() * 24 - 12).toFixed(0) + 'px'); f.addEventListener('animationend', function (e) { if (e.target === f) f.remove(); }); b.appendChild(f); flush();
  }
  function flush() {
    if (timer) return; var wait = sent + GAP - performance.now(); if (wait > 0) { timer = setTimeout(function () { timer = 0; flush(); }, wait + 5); return; }
    var best = null, k; for (k in heap) if (heap[k] && (!best || heap[k] > heap[best])) best = k; if (!best) return; var n = heap[best]; delete heap[best]; sent = performance.now(); sends++; try { Race.cheer(best, n); } catch (e) { console.warn(e); } for (k in heap) if (heap[k]) { flush(); return; } /* another kind waits for its turn */
  }

  /* ====================================================================
     CHEERS THAT ARRIVE: up along the edges, never in the middle, six at once at most
     ==================================================================== */
  var bound = null, edge = null, queue = [], live = [[], []], lastAt = [-1e9, -1e9], pump = 0, heard = -1e9, MAXLIFE = 2800, SPACE = 860;
  function attach() { if (!window.Race || !Race.on || bound === Race) return; if (bound && bound.off) try { bound.off('cheer', got); } catch (e) {} bound = Race; Race.on('cheer', got); }
  function got(m) { /* {from, kind, n: how many (1), to: whom it is for (you, or the one you watch)} */
    if (!m || !ICON[m.kind] || KINDS.indexOf(m.kind) < 0 || pod) return; var me = self().id, w = null; try { w = Race.watching(); } catch (e) {} if (m.from === me) return; if (m.to && m.to !== (bar ? w : me)) return;
    var n = cl(+m.n || 1, 1, 99) | 0, i; for (i = 0; i < queue.length; i++) if (queue[i].from === m.from && queue[i].kind === m.kind) { queue[i].n += n; return; }
    if (queue.length >= 5) for (i = 0; i < queue.length; i++) if (queue[i].kind === m.kind) { queue[i].n += n; if (queue[i].by.indexOf(m.from) < 0) queue[i].by.push(m.from); return; } /* many at once: one picture for several people */
    queue.push({ from: m.from, kind: m.kind, n: n, by: [m.from] }); if (queue.length > 8) queue.shift(); if (!pump) run();
  }
  function run() {
    pump = 0; var now = performance.now(), side; if (!queue.length) return;
    (bar ? [0] : [0, 1]).forEach(function () { side = bar || lastAt[0] <= lastAt[1] ? 0 : 1; /* who watches has his own cheers flying up on the right */ if (queue.length && live[side].length < 3 && now - lastAt[side] >= SPACE) { lastAt[side] = now; rise(queue.shift(), side); } });
    if (queue.length) pump = setTimeout(run, 110);
  }
  function rise(m, side) {
    if (!edge || !edge.isConnected) { edge = el('div', 'race-ui'); edge.id = 'rsCheer'; edge.setAttribute('aria-hidden', 'true'); document.body.appendChild(edge); }
    var p = person(m.from), e = el('div', 'rc-one ' + (side ? 'r' : 'l') + ' k-' + m.kind, '<span class="rc-i">' + ICON[m.kind] + (m.n > 1 ? '<b>×' + m.n + '</b>' : '') + '</span><span class="rc-n" dir="auto">' + esc(p.name || '') + (m.by.length > 1 ? '&nbsp;+' + (m.by.length - 1) : '') + '</span>'); e.style.setProperty('--c', css(p.color)); edge.appendChild(e); live[side].push(e); fit(e.querySelector('.rc-n'), .5);
    setTimeout(function () { e.remove(); live[side].splice(live[side].indexOf(e), 1); if (edge && !edge.childNodes.length) { edge.remove(); edge = null; } }, MAXLIFE); if (performance.now() - heard > 900) { heard = performance.now(); if (!bar) sound(m.kind); }
  }
  attach(); addEventListener('load', attach); document.addEventListener('DOMContentLoaded', attach);

  window.RaceShow = {
    podium: podium, watch: watch, attach: attach,
    state: function () { return { podium: !!pod, watch: !!bar, time: pod && pod.stage ? pod.stage.time : null, ready: !!(pod && pod.ready), cheers: live[0].length + live[1].length, waiting: queue.length, sent: sends }; },
    _pod: function () { return pod; }, icons: ICON
  };
})();
