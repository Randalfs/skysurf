// Node test for hand2/skins.js. Run: node skysurf/hand2/test_skins.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const threeSrc = fs.readFileSync(path.join(ROOT, 'three.min.js'), 'utf8');
const skinsSrc = fs.readFileSync(path.join(__dirname, 'skins.js'), 'utf8');

// Minimal fake 2D canvas: records the last ImageData written with putImageData.
function fakeCanvas() {
  const canvas = {
    width: 0,
    height: 0,
    _img: null,
    getContext() {
      return {
        createImageData(w, h) {
          return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
        },
        putImageData(img) { canvas._img = img; },
        fillRect() {}, clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {},
        fill() {}, stroke() {}, save() {}, restore() {}
      };
    }
  };
  return canvas;
}

// Context WITHOUT document: skins.js must not touch document at load time.
const ctx = { console };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(threeSrc, ctx);
assert.ok(ctx.THREE && ctx.THREE.MeshPhysicalMaterial, 'three.min.js did not expose THREE');
vm.runInContext(skinsSrc, ctx); // throws if load touches document
assert.ok(ctx.Hand2Skins, 'window.Hand2Skins missing');
assert.ok(Array.isArray(ctx.Hand2Skins.list) && ctx.Hand2Skins.list.length >= 9, 'list too short');
const REQUIRED = ['bare_light', 'bare_tan', 'bare_dark', 'tactical_black', 'leather_brown',
  'sport_neon', 'camo_sleeve', 'arctic_white', 'hazard_orange'];
const ids = ctx.Hand2Skins.list.map((e) => e.id);
for (const id of REQUIRED) assert.ok(ids.includes(id), 'missing skin ' + id);
console.log('load: ok (no document access at load), skins =', ids.length);

// Provide the fake canvas only now (inside make()).
ctx.document = { createElement: (tag) => { assert.strictEqual(tag, 'canvas'); return fakeCanvas(); } };

const THREE = ctx.THREE;
const S = 256; // must match the bake size in skins.js
let totalMs = 0;
for (const id of ids) {
  const t0 = Date.now();
  const m = ctx.Hand2Skins.make(id);
  const dt = Date.now() - t0;
  totalMs += dt;
  assert.ok(dt < 400, id + ": first make() too slow (" + dt + " ms)");
  assert.ok(m && m.skin && m.nail && m.sleeve, id + ': make() must return {skin,nail,sleeve}');
  assert.ok(m.skin.isMaterial && m.nail.isMaterial && m.sleeve.isMaterial, id + ': not THREE materials');
  assert.ok(m.skin.isMeshPhysicalMaterial, id + ': skin should be MeshPhysicalMaterial');
  assert.ok(m.skin.map && m.skin.normalMap && m.skin.roughnessMap, id + ': skin maps missing');
  assert.ok(m.sleeve.map && m.sleeve.normalMap, id + ': sleeve maps missing');
  assert.strictEqual(m.skin.vertexColors, true, id + ': vertexColors must be true');
  assert.strictEqual(typeof m.skin.onBeforeCompile, 'function', id + ': onBeforeCompile missing');
  for (const tex of [m.skin.map, m.skin.normalMap, m.skin.roughnessMap, m.sleeve.map]) {
    assert.strictEqual(tex.wrapS, THREE.RepeatWrapping, id + ': texture not RepeatWrapping');
    assert.strictEqual(tex.wrapT, THREE.RepeatWrapping, id + ': texture not RepeatWrapping');
    assert.ok(tex.image && tex.image.width === S && tex.image.height === S, id + ': texture not ' + S);
    assert.ok(tex.image._img || tex.image._img === null, id + ': canvas missing');
    assert.ok(tex.image._img && tex.image._img.data.length === S * S * 4, id + ': canvas not painted');
  }
  // canvas must actually contain varying data (not blank)
  const px = m.skin.map.image._img.data;
  let mn = 255, mx = 0;
  for (let i = 0; i < px.length; i += 4 * 37) { mn = Math.min(mn, px[i]); mx = Math.max(mx, px[i]); }
  assert.ok(mx - mn > 0, id + ': albedo is flat');
  console.log(`make(${id}): ok (${dt} ms) skin=${m.skin.name} sleeve color=#${m.sleeve.color.getHexString()}`);
}
console.log('first-pass total make() time:', totalMs, 'ms');

// Second call must be fast and reuse cached textures.
for (const id of ids) {
  const a = ctx.Hand2Skins.make(id);
  const t0 = Date.now();
  const b = ctx.Hand2Skins.make(id);
  const dt = Date.now() - t0;
  assert.ok(dt < 50, id + ': second make() too slow (' + dt + ' ms)');
  assert.strictEqual(a.skin.map, b.skin.map, id + ': textures not cached');
  assert.notStrictEqual(a.skin, b.skin, id + ': materials should be fresh per call');
}
console.log('second make() calls: fast and cached');

// Tileability: wrap-seam differences should be of the same order as neighbour differences.
function seamStats(canvas) {
  const d = canvas._img.data;
  const lum = (x, y) => d[(y * S + x) * 4];
  let seam = 0, inner = 0;
  for (let y = 0; y < S; y++) {
    seam += Math.abs(lum(S - 1, y) - lum(0, y));
    inner += Math.abs(lum(10, y) - lum(11, y));
  }
  for (let x = 0; x < S; x++) {
    seam += Math.abs(lum(x, S - 1) - lum(x, 0));
    inner += Math.abs(lum(x, 10) - lum(x, 11));
  }
  return { seam: seam / (2 * S), inner: inner / (2 * S) };
}
for (const id of ids) {
  const m = ctx.Hand2Skins.make(id);
  for (const [name, tex] of [['map', m.skin.map], ['normal', m.skin.normalMap]]) {
    const st = seamStats(tex.image);
    // Seam should not be a hard discontinuity (allow generous margin for high-frequency detail).
    assert.ok(st.seam < st.inner * 6 + 40, `${id} ${name}: seam discontinuity seam=${st.seam} inner=${st.inner}`);
  }
}
console.log('tileability check: ok');

// onBeforeCompile: shader injection must hit all three replacement points.
{
  const m = ctx.Hand2Skins.make('tactical_black');
  const fake = {
    uniforms: {},
    fragmentShader: '#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>\nvoid main(){}'
  };
  m.skin.onBeforeCompile(fake);
  assert.ok(fake.fragmentShader.includes('h2_glove'), 'color injection missing');
  assert.ok(fake.fragmentShader.includes('uKnuckleRough'), 'roughness injection missing');
  assert.ok(!fake.fragmentShader.includes('#include <color_fragment>'), 'color_fragment not replaced');
  assert.ok(!fake.fragmentShader.includes('#include <roughnessmap_fragment>'), 'roughness include not replaced');
  assert.ok(fake.uniforms.uGloveOn && fake.uniforms.uGloveOn.value === 1, 'glove uniform not set');
  // bare skin must have glove switch off
  const b = ctx.Hand2Skins.make('bare_tan');
  const f2 = { uniforms: {}, fragmentShader: '#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>' };
  b.skin.onBeforeCompile(f2);
  assert.strictEqual(f2.uniforms.uGloveOn.value, 0, 'bare skin should have glove switch off');
  console.log('onBeforeCompile injection: ok');
}

// Unknown id must throw.
assert.throws(() => ctx.Hand2Skins.make('nope'), /unknown skin/);
console.log('\nALL SKIN TESTS PASSED');
