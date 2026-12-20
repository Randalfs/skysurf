/* Icons for the control buttons (styles in buttons.css). */
(function () {
  function svg(p) { return 'url("data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>') + '")'; }
  var I = {
    sound: svg('<path d="M11 5 6 9H3v6h3l5 4z" fill="#000"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>'),
    mute: svg('<path d="M11 5 6 9H3v6h3l5 4z" fill="#000"/><path d="m16 9 6 6"/><path d="m22 9-6 6"/>'),
    fs: svg('<path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/>'),
    fsx: svg('<path d="M9 4v5H4"/><path d="M15 4v5h5"/><path d="M9 20v-5H4"/><path d="M15 20v-5h5"/>'),
    phone: svg('<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18h2"/>'),
    pc: svg('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8"/><path d="M12 16v4"/>'),
    pause: svg('<path d="M8 5v14"/><path d="M16 5v14"/>'),
    restart: svg('<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>'),
    respawn: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2v4"/><path d="M12 18v4"/><path d="M2 12h4"/><path d="M18 12h4"/>'),
    minus: svg('<path d="M5 12h14"/>'),
    plus: svg('<path d="M5 12h14"/><path d="M12 5v14"/>')
  };
  function ico(name) { return '<i class="bc-ico" style="--i:' + I[name].replace(/"/g, '&quot;') + '"></i>'; }
  function setIco(el, name) { if (el._bc === name && el.querySelector('.bc-ico')) return; el._bc = name; var t = el.firstChild && el.firstChild.nodeType === 3 ? el.firstChild.nodeValue : ''; el.innerHTML = '<span style="display:none">' + t + '</span>' + ico(name); }

  function mute() { var b = document.getElementById('muteBtn'); if (b) setIco(b, b.classList.contains('off') ? 'mute' : 'sound'); }
  function fs() { var b = document.getElementById('fsBtn'); if (b) setIco(b, (document.fullscreenElement || document.webkitFullscreenElement) ? 'fsx' : 'fs'); }
  function sw() {
    var b = document.getElementById('inpSw'); if (!b || b._bcDone) return; b._bcDone = true;
    var touch = /PHONE CONTROLS/.test(b.textContent);
    b.innerHTML = '<span class="seg' + (touch ? ' on' : '') + '" data-m="touch">' + ico('phone') + 'Phone</span><span class="seg' + (touch ? '' : ' on') + '" data-m="pc">' + ico('pc') + 'PC</span>';
    b.addEventListener('click', function (e) { var s = e.target.closest('.seg'); if (s && s.classList.contains('on')) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    b.title = 'Switch between phone and PC controls';
  }
  function tc() {
    var t = document.getElementById('tc'); if (!t || t._bcDone) return; t._bcDone = true;
    var map = { pause: ['pause', ''], rest: ['restart', 'RESTART'], resp: ['respawn', 'RESPAWN'], sdn: ['minus', ''], sup: ['plus', ''] };
    Object.keys(map).forEach(function (k) { var el = t.querySelector('.' + k); if (el) el.innerHTML = ico(map[k][0]) + (map[k][1] ? '<span class="lbl">' + map[k][1] + '</span>' : ''); });
    if (t.querySelector('.sdn') && !t.querySelector('.sens-cap')) { var c = document.createElement('div'); c.className = 'sens-cap'; c.textContent = 'STEERING'; t.appendChild(c); }
  }

  /* iPhone Safari cannot go fullscreen: the fullscreen button explains Add to Home Screen instead */
  var IOS = /iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 && !document.documentElement.requestFullscreen);
  var STANDALONE = (navigator.standalone === true) || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  function a2hs() {
    if (document.getElementById('a2hs')) return;
    var d = document.createElement('div'); d.id = 'a2hs';
    d.innerHTML = '<div class="a2-card"><b>Play fullscreen</b><p>iPhone Safari can’t go fullscreen. Add Skysurf to your Home Screen and open it from there: no browser bars.</p>' +
      '<ol><li>Tap <span class="a2-share"></span> <b>Share</b> in Safari’s toolbar</li><li>Choose <b>Add to Home Screen</b></li><li>Open <b>Skysurf</b> from your Home Screen</li></ol><button type="button">Got it</button></div>';
    d.addEventListener('click', function (e) { e.stopPropagation(); if (e.target.tagName === 'BUTTON' || e.target === d) d.remove(); });
    document.body.appendChild(d);
  }
  function fsGuard() {
    var b = document.getElementById('fsBtn'); if (!b || b._a2) return; b._a2 = true;
    if (STANDALONE) { b.style.setProperty('display', 'none', 'important'); return; }
    if (IOS) { b.style.setProperty('display', 'flex', 'important'); b.addEventListener('click', function (e) { e.stopImmediatePropagation(); e.preventDefault(); if (window.Install) Install.show(); else a2hs(); }, true); }
  }
  function all() { mute(); fs(); fsGuard(); sw(); tc(); }
  function start() {
    all();
    var m = document.getElementById('muteBtn'); if (m) new MutationObserver(mute).observe(m, { attributes: true, attributeFilter: ['class'], childList: true });
    var f = document.getElementById('fsBtn'); if (f) new MutationObserver(fs).observe(f, { childList: true });
    document.addEventListener('fullscreenchange', fs); document.addEventListener('webkitfullscreenchange', fs);
    var n = 0, iv = setInterval(function () { all(); if (++n > 40) clearInterval(iv); }, 250);
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', start); else start();
})();
