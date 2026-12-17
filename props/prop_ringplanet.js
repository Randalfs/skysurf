(function(){ var K=SkyPropKit;
  SkyProps.push({ id:'ringplanet', cat:'sky', size:1200, build:function(T, r){
    var R = 340;
    var group = new T.Group();

    /* faceted planet: stacked latitude bands in violet / rose / peach */
    var bands = [K.PAL.violet, K.PAL.rose, K.PAL.peach, K.PAL.rose, K.PAL.violet];
    var step = Math.PI / bands.length, planetParts = [];
    for (var i = 0; i < bands.length; i++) {
      var c = bands[i], j = 0.94 + r() * 0.1;
      planetParts.push(K.part(new T.SphereGeometry(R, 10, 2, 0, Math.PI * 2, i * step, step),
        [c[0] * j, c[1] * j, c[2] * j], { jitter: 0.06 }));
    }
    group.add(K.mesh(planetParts, r));

    /* soft rim glow: enlarged back-face shell, additive, depth-tested against the planet */
    var halo = new T.Mesh(new T.SphereGeometry(R * 1.12, 10, 6), new T.MeshBasicMaterial({
      color: new T.Color(1, .72, .6), side: T.BackSide, transparent: true, opacity: .45,
      depthWrite: false, blending: T.AdditiveBlending }));
    group.add(halo);

    /* double tilted ring of rocky / ice shards */
    var tilt = new T.Group(); tilt.rotation.set(.38, 0, -.32);
    var spin = new T.Group(); tilt.add(spin); group.add(tilt);
    var rings = [ { n: 30, base: 540, col: K.PAL.gold }, { n: 22, base: 650, col: K.PAL.cream } ];
    var shards = [];
    rings.forEach(function (ring) {
      for (var k = 0; k < ring.n; k++) {
        var a = k / ring.n * Math.PI * 2 + r() * .15;
        var rad = ring.base + (r() - .5) * 28;
        shards.push(K.part(K.octa(1), ring.col, {
          pos: [Math.cos(a) * rad, (r() - .5) * 10, Math.sin(a) * rad],
          rot: [r() * .6, a, r() * .6],
          scale: [5 + r() * 5, 12 + r() * 12, 5 + r() * 5],
          jitter: .1 }));
      }
    });
    spin.add(K.mesh(shards, r));

    /* two small moons on slow inclined orbits */
    var moons = [
      { o: 430, speed: .25, phase: r() * 6.28, col: K.PAL.rose, s: 22 + r() * 6 },
      { o: 470, speed: -.18, phase: r() * 6.28, col: K.PAL.teal, s: 16 + r() * 6 }
    ].map(function (m) {
      var mesh = K.mesh([K.part(K.ico(1, 0), m.col, { scale: m.s, jitter: .08 })], r);
      mesh.userData.orbit = m;
      group.add(mesh);
      return mesh;
    });

    group.userData.update = function (t) {
      spin.rotation.y = t * .04;
      for (var q = 0; q < moons.length; q++) {
        var m = moons[q], o = m.userData.orbit, th = o.phase + t * o.speed;
        m.position.set(Math.cos(th) * o.o, Math.sin(th) * o.o * .25, Math.sin(th) * o.o);
        m.rotation.y = t * .6;
      }
    };

    return group;
  } });
})();
