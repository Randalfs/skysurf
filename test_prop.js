// usage: node test_prop.js props/prop_xxx.js
const path = require('path'), fs = require('fs');
global.THREE = require('./three.min.js'); global.window = global;
require('./skysurf_propkit.js'); require('./jungle_kit.js'); window.BayouProps = window.BayouProps || []; window.AndesProps = window.AndesProps || [];
const f = process.argv[2]; const isJ = /jungle_/.test(f), isA = /andes_/.test(f), isB = /bayou_/.test(f) || isA; const ARR = () => isJ ? window.JungleProps : isA ? window.AndesProps : isB ? window.BayouProps : window.SkyProps; const before = ARR().length;
try { eval(fs.readFileSync(f, 'utf8')); } catch (e) { console.log('FAIL load:', e.message); process.exit(1); }
if (ARR().length !== before + 1) { console.log('FAIL: file must push exactly one entry to window.' + (isJ ? 'JungleProps' : isA ? 'AndesProps' : isB ? 'BayouProps' : 'SkyProps')); process.exit(1); }
const p = ARR()[ARR().length - 1]; let ok = true;
for (const k of ['id', 'cat', 'size', 'build']) if (p[k] == null) { console.log('FAIL missing field', k); ok = false; }
if (!(isJ ? ['ground', 'tree', 'hang', 'float', 'far'] : ['island', 'far', 'sky', 'hero']).includes(p.cat)) { console.log('FAIL cat must be island|far|sky|hero'); ok = false; }
let maxTri = 0, maxH = 0;
for (let s = 1; s <= 6; s++) {
  let o; try { o = p.build(THREE, Kit_rng(s)); } catch (e) { console.log('FAIL build:', e.stack.split('\n').slice(0, 3).join(' | ')); process.exit(1); }
  if (!o || !o.isObject3D) { console.log('FAIL build must return an Object3D'); process.exit(1); }
  let tri = 0, bad = 0; const box = new THREE.Box3().setFromObject(o);
  o.traverse(m => { if (m.isMesh || m.isPoints) { const g = m.geometry, P = g.attributes.position; tri += (g.index ? g.index.count : P.count) / 3; for (let i = 0; i < P.array.length; i++) if (!isFinite(P.array[i])) bad++; if (m.isMesh && m.material && !m.material.vertexColors && !m.material.isShaderMaterial && !(m.material.map)) { /* ok */ } } });
  if (bad) { console.log('FAIL NaN positions', bad); ok = false; }
  maxTri = Math.max(maxTri, tri); maxH = Math.max(maxH, box.max.y - box.min.y);
  if (!isFinite(box.min.x) || box.isEmpty()) { console.log('FAIL empty/invalid bounds'); ok = false; }
}
function Kit_rng(s) { return SkyPropKit.rng(s * 7919); }
const TRI = isJ ? 2600 : 1600; if (maxTri > TRI) { console.log('FAIL triangles', Math.round(maxTri), '> ' + TRI); ok = false; }
console.log(ok ? 'PASS' : 'FAIL', p.id, 'cat=' + p.cat, 'tris<=' + Math.round(maxTri), 'height~' + Math.round(maxH), 'declared size=' + p.size);
process.exit(ok ? 0 : 1);
