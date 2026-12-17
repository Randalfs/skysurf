/* Prop: layered mountain range, violet-to-rose with cream snow caps and a gold sun-side rim. */
(function(){ var K=SkyPropKit;
  function lerp(a,b,t){ return [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t]; }
  SkyProps.push({ id:'mountains', cat:'far', size:4500, build:function(T, r){
    var parts = [];
    var BASE_H = 180, BASE_R = 2700, SINK = 40;
    var HAZE = [.86, .72, .9];

    /* one peak: sun half (x>0) lit rose/gold, shadow half violet; snow cap on top */
    function peak(x, z, h, rad, sx, sz, fade, tint) {
      var sunC = lerp(lerp(K.PAL.rose, K.PAL.gold, .55), tint || HAZE, fade);
      var shdC = lerp(lerp(K.PAL.violet, K.PAL.rose, .18 + .2 * r()), tint || HAZE, fade);
      var snSun = lerp([1, .97, .9], tint || HAZE, fade * .6);
      var snShd = lerp([.9, .84, .95], tint || HAZE, fade * .6);
      var y = BASE_H - SINK + h / 2, top = y + h / 2;
      var hs = h * .3;
      var sc = [sx, 1, sz], pos = [x, y, z];
      var sunHalf = function(rad2, hh) { return new T.ConeGeometry(rad2, hh, 6, 1, true, 0, Math.PI); };
      var shdHalf = function(rad2, hh) { return new T.ConeGeometry(rad2, hh, 6, 1, true, Math.PI, Math.PI); };
      parts.push(K.part(sunHalf(rad, h), sunC, { pos: pos, scale: sc, jitter: .07 }));
      parts.push(K.part(shdHalf(rad, h), shdC, { pos: pos, scale: sc, jitter: .07 }));
      var snowPos = [x, top - hs / 2, z];
      parts.push(K.part(sunHalf(rad * .31, hs), snSun, { pos: snowPos, scale: sc, jitter: .04 }));
      parts.push(K.part(shdHalf(rad * .31, hs), snShd, { pos: snowPos, scale: sc, jitter: .04 }));
    }

    /* base slab the range stands on (top sits just under y=BASE_H) */
    parts.push(K.part(new T.CylinderGeometry(BASE_R, BASE_R * .96, BASE_H, 12, 1), K.PAL.deepViolet, { pos: [0, BASE_H / 2, 0], jitter: .05 }));

    /* back layer: fainter, hazed, smaller, reads as depth */
    var nb = 4;
    for (var b = 0; b < nb; b++) {
      var tb = nb > 1 ? b / (nb - 1) : .5;
      var hb = 1800 + 900 * r();
      peak(-1500 + tb * 3000 + (r() - .5) * 200, -900 - r() * 200, hb, hb * (.4 + .08 * r()), .95 + .2 * r(), .95 + .2 * r(), .45, HAZE);
    }

    /* front layer: 5-7 jagged peaks, tallest near the middle */
    var n = 5 + Math.floor(r() * 3);
    for (var i = 0; i < n; i++) {
      var t = n > 1 ? i / (n - 1) : .5;
      var x = -1900 + t * 3800 + (r() - .5) * 260;
      var z = (r() - .5) * 240;
      var c = 1 - Math.abs(t * 2 - 1);
      var h = 2300 + 2000 * (.55 * c + .45 * r());
      var rad = h * (.36 + .1 * r());
      peak(x, z, h, rad, .9 + .25 * r(), .9 + .25 * r(), 0, null);
    }

    var g = new T.Group();
    g.add(K.mesh(parts, r));
    return g;
  } });
})();
