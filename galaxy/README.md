# Galactic Odyssey (theme id `galaxy`)

Original space-opera theme, 8 stages. No franchise names, ships, logos or silhouettes.

Engine: `../theme_galaxy.js` (registers `{id:'galaxy', name:'Galactic Odyssey'}` into `window.ThemePack`).
Stages: `galaxy/stage_1.js` .. `stage_8.js`, loaded BEFORE `theme_galaxy.js`.

## Stage contract
Each stage file does:

    (window.GalaxyStages = window.GalaxyStages || [])[n-1] = {
      name,                                   // shown on the title card
      sky:   {top, mid, bottom},              // hex ints
      fog:   {color, near, far},
      hemi:  {sky, ground, intensity},
      sun:   {color, intensity},
      ramp:  {color, emissive},               // tints the metal ramp / its glowing strips
      post:  {bloom, saturation, contrast, exposure, tint:[r,g,b]},
      particles: {color, size, count<=400, speed, kind:'dust'|'snow'|'embers'|'rain'|'spores'|'none'},
      build(ctx, range) -> THREE.Group
    };

`build` runs once at theme apply. `range = {i0, i1}` are path indices (`ctx.path[i].p=[x,y,z]`) covering that
stage's eighth of the run plus ~4% overlap. Keep scenery near those indices, off the track (lateral >= 3000), plus 1-3 hero
backdrop objects. Budget: <= 6 instanced ids, <= 120k tris. No per-frame work. The engine adds the group to the
scene, toggles `.visible`, and disposes geometries/materials/textures.

## Engine behaviour
- Stage = floor(8 * curIdx / FINISH0). Stage s and s+1 are visible (preload); the previous stays visible during the fade.
- 2.5 s crossfade of sky, fog, hemi/sun, ramp colour/emissive, post tint/exposure/bloom/sat/contrast, particles.
- Big centred title card ("STAGE 3 / 8" + name) fades in/out on each change (DOM element removed on dispose).
- One shared 400-point particle system around the camera; kind morphs velocity/sway.
- Missing/failed stages fall back to a neutral deep-space look with an empty group.
