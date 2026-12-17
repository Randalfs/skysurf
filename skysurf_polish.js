/* Minimal, smooth, silky polish layer for the Skysurf theme (wraps its apply after props are scattered). */
(function () {
  var pack = window.ThemePack || [], th = null, i;
  for (i = 0; i < pack.length; i++) if (pack[i].id === 'skysurf') th = pack[i];
  if (!th) return;
  var prev = th.apply;
  th.apply = function (ctx) {
    var d = prev.call(this, ctx);
    try {
      ctx.setSky([0.30, 0.28, 0.66], [1.0, 0.70, 0.64], [1.0, 0.88, 0.74], 1.25);
      if (ctx.fog) { ctx.fog.near = 5200; ctx.fog.far = 27000; }
      ctx.setLights({ hemi: 1.0, sun: 1.1, sunColor: 0xffd2a0, hemiSky: 0xffd6c4, hemiGround: 0x9a86c8 });
      ctx.setPost({ bloom: 0.72, bloomThreshold: 0.8, saturation: 1.07, contrast: 1.03, exposure: 1.06, vignette: 0.22, grain: 0.01, aberration: 0.0, speedBlur: 0.38, haze: 0.45 });
      ctx.setGodRays(0.9, [1.0, 0.82, 0.55]);
      ctx.setRampFx({ macro: 0.15, wear: 0.12, detail: 0.14, clearcoat: 0.85, clearcoatRoughness: 0.14, sheen: 0.7, iridescence: 0.18, anisotropy: 0.15 });
    } catch (e) { console.error('skysurf polish', e); }
    return d;
  };
})();
