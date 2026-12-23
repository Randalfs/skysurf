/* Big files that are not needed at the start: the model packs of the worlds (19 MB) and the older hands (5 MB).
   index.html lists them as <script type="later" src="...">, which a browser leaves alone. start(), right after that list, fetches the packs of the world that is shown.
   The others are fetched while somebody looks at the menu, or at once when somebody picks their world: need(world) says when they are there.
   WORLDS says which world uses which packs (a new world that uses packs needs its line here). If a line is missing something, the console says so and the world is built a second time with it. */
window.Packs = (function () {
  var WORLDS = {
    andes: ['kenney_nature', 'ph_plants'], arcane: ['arcane'], chrono: ['chrono', 'chrono2'], coast: ['coast', 'coast_l2'], csgo: ['surf'], fortnite: ['kenney_nature', 'isles', 'town'], galaxy: ['gx1', 'gx5'],
    glowcave: ['glowcave'], hollow: ['hollow', 'hollow_l2'], metro: ['metro', 'metro_l2'], minecraft: ['voxel'], mushroommoon: ['moon'], overgrowth: ['abyss2'], pantry: ['pantry', 'food'], rocketleague: ['arena_kenney', 'arena2'],
    rust: ['rust2'], skyhold: ['skyhold', 'skyhold_l2'], skysurf: ['kenney_nature'], solar: ['solar2'], starrynight: ['starrynight'], synthwave: ['kenney_nature', 'synth', 'neon'], thunder: ['thunder2'], valorant: ['vtac2'],
    winterpipe: ['winterpipe'], woodland: ['woodland']
  };
  var files = null, here = {}, coming = {}, failed = {}, stored = {}, asked = {};
  function list() {
    if (files) return files; var L = {}; document.querySelectorAll('script[type="later"]').forEach(function (s) { var src = s.getAttribute('src'); L[s.dataset.key || src.replace(/\?.*$/, '').replace(/^.*\/(pack_)?/, '').replace(/\.js$/, '')] = { src: src, hands: s.dataset.for === 'hands' }; });
    if (document.readyState !== 'loading') files = L; return L;
  }
  function saved(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function handFiles() { return Object.keys(list()).filter(function (k) { return list()[k].hands; }); }
  /* whoever asks for a pack that has not come yet gets nothing, like before when a file was missing, but it is written down */
  window.NaturePacks = new Proxy(window.NaturePacks || {}, { get: function (t, k) { if (typeof k === 'string' && !(k in t) && !here[k] && !failed[k] && list()[k]) asked[k] = 1; return t[k]; } });

  function start() { /* while the page is still being read: these come before everything that follows */
    files = list(); var now = (WORLDS[saved('skysurf_theme') || 'skysurf'] || []).filter(function (k) { return files[k]; }); if (/^(h4|classic)$/.test(saved('skysurf_handModel'))) now = now.concat(handFiles());
    now.forEach(function (k) { here[k] = 1; }); if (now.length) document.write(now.map(function (k) { return '<script src="' + files[k].src + '"><\/script>'; }).join(''));
  }
  function get(k) { /* fetches the file and runs it. When it cannot be had, the world does without */
    return coming[k] || (coming[k] = new Promise(function (ok) {
      var s = document.createElement('script'); s.async = false; s.src = list()[k].src; s.onload = function () { here[k] = 1; done(); }; s.onerror = function () { failed[k] = 1; done(); }; document.head.appendChild(s);
      function done() { delete coming[k]; s.remove(); ok(); }
    }));
  }
  function all(names) { var L = names.filter(function (k) { return !here[k] && list()[k]; }); return L.length ? Promise.all(L.map(get)) : null; }
  /* only into the browser's own store. Running a pack costs memory, so that waits until somebody wants the world */
  function store(k, low) { if (here[k] || stored[k] || !list()[k]) return null; stored[k] = 1; return fetch(list()[k].src, low ? { priority: 'low' } : {}).then(function (r) { return r.blob(); }).catch(function () { delete stored[k]; }); }
  function rest(free) { /* the packs of all other worlds, one after the other, whenever free() says that nobody rides */
    var c = navigator.connection || {}, todo = []; if (c.saveData || /2g/.test(c.effectiveType || '')) return;
    Object.keys(WORLDS).forEach(function (w) { WORLDS[w].forEach(function (k) { if (todo.indexOf(k) < 0) todo.push(k); }); });
    (function next() { if (!todo.length) return; if (!free()) { setTimeout(next, 1500); return; } Promise.resolve(store(todo.shift(), true)).then(function () { setTimeout(next, 50); }); })();
  }
  return {
    start: start, rest: rest,
    need: function (world) { return all(WORLDS[world] || []); }, /* null: everything is there already */
    soon: function (world) { (WORLDS[world] || []).forEach(function (k) { store(k); }); },
    hands: function () { return all(handFiles()); },
    lacking: function (world) { var L = Object.keys(asked).filter(function (k) { return !here[k]; }); asked = {}; if (!L.length) return null; console.warn('packs.js: add ' + L.join(', ') + ' to the world "' + world + '"'); return all(L); }
  };
})();
