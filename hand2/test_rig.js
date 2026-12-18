// Node test for hand2/rig.js.  Run: node skysurf/hand2/test_rig.js   (non-zero exit on failure)
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const ctx = { console: { log: console.log, warn() {}, error: console.error } };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'three.min.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'rig.js'), 'utf8'), ctx);
const THREE = ctx.THREE, R = ctx.Hand2Rig;

const fails = [];
function check(cond, msg) { if (!cond) { fails.push(msg); console.log('  FAIL: ' + msg); } }
const f3 = (v) => '(' + [v.x, v.y, v.z].map((a) => a.toFixed(3)).join(', ') + ')';

// ---- handle ellipse signed distance (axis +Z, z 0.02..0.36, rx .035, ry .045)
function sd(x, y, z) {
  const rx = 0.035, ry = 0.045, a = x / rx, b = y / ry, g = Math.hypot(a, b);
  let d;
  if (g < 1e-6) d = -rx; else d = (g - 1) / (Math.hypot(x / (rx * rx), y / (ry * ry)) / g);
  const dz = Math.max(0.02 - z, z - 0.36, 0);
  if (dz > 0) d = d < 0 ? dz : Math.hypot(d, dz);
  return d;
}

// world-space skinning (mesh bound at identity): p' = sum w * boneWorld * boneInverse * p
function skinAll(rig) {
  const g = rig.mesh.geometry, P = g.attributes.position.array, SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array;
  const sk = rig.mesh.skeleton, nb = sk.bones.length, M = new Float64Array(nb * 16), tm = new THREE.Matrix4();
  rig.root.updateMatrixWorld(true);
  for (let i = 0; i < nb; i++) { tm.multiplyMatrices(sk.bones[i].matrixWorld, sk.boneInverses[i]); for (let k = 0; k < 16; k++) M[i * 16 + k] = tm.elements[k]; }
  const nv = P.length / 3, out = new Float32Array(nv * 3);
  for (let v = 0; v < nv; v++) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; let ox = 0, oy = 0, oz = 0;
    for (let k = 0; k < 4; k++) {
      const w = SW[v * 4 + k]; if (!w) continue; const b = SI[v * 4 + k] * 16;
      ox += w * (M[b] * x + M[b + 4] * y + M[b + 8] * z + M[b + 12]);
      oy += w * (M[b + 1] * x + M[b + 5] * y + M[b + 9] * z + M[b + 13]);
      oz += w * (M[b + 2] * x + M[b + 6] * y + M[b + 10] * z + M[b + 14]);
    }
    out[v * 3] = ox; out[v * 3 + 1] = oy; out[v * 3 + 2] = oz;
  }
  return out;
}

function structural(detail) {
  console.log('--- detail: ' + detail);
  const t0 = Date.now();
  const rig = R.create({ detail });
  const g = rig.mesh.geometry, tris = g.index.count / 3, nv = g.attributes.position.count;
  const nBones = rig.mesh.skeleton.bones.length;
  console.log(`  build ${Date.now() - t0} ms; skin tris=${tris} verts=${nv} bones=${nBones}; nails=${rig.nails.length} sleeve=${rig.sleeve ? rig.sleeve.geometry.index.count / 3 + ' tris' : 'none'}`);
  if (detail === 'high') check(tris >= 18000, 'high detail needs >= 18000 tris, got ' + tris);
  check(rig.mesh.isSkinnedMesh && rig.mesh.name === 'hand2_skin', 'mesh name/type');
  check(rig.nails.length === 5, '5 nails');
  const want = ['forearm', 'wrist', 'thumb0', 'thumb1', 'thumb2'];
  ['index', 'middle', 'ring', 'pinky'].forEach((n) => { for (let i = 0; i < 4; i++) want.push(n + i); });
  want.forEach((n) => check(rig.bones[n] && rig.bones[n].isBone, 'bone ' + n));
  check(rig.sleeve && rig.sleeve.name === 'hand2_sleeve', 'sleeve');
  ['thumb', 'index', 'middle', 'ring', 'pinky'].forEach((n) => check(rig.nails.some((m) => m.name === 'hand2_nail_' + n), 'nail ' + n));
  // NaN + weights + ranges
  let nan = 0, badW = 0, badI = 0, maxWE = 0, badU = 0, badC = 0;
  const A = g.attributes;
  ['position', 'normal', 'uv', 'color', 'skinWeight'].forEach((k) => { const a = A[k].array; for (let i = 0; i < a.length; i++) if (!isFinite(a[i])) nan++; });
  for (let v = 0; v < nv; v++) {
    let s = 0; for (let k = 0; k < 4; k++) { s += A.skinWeight.array[v * 4 + k]; if (A.skinIndex.array[v * 4 + k] >= nBones) badI++; if (A.skinWeight.array[v * 4 + k] < 0) badW++; }
    maxWE = Math.max(maxWE, Math.abs(s - 1)); if (Math.abs(s - 1) > 1e-4) badW++;
    for (let k = 0; k < 3; k++) { const c = A.color.array[v * 3 + k]; if (c < -1e-6 || c > 1 + 1e-6) badC++; }
    const u = A.uv.array[v * 2]; if (u < -1e-6 || u > 1 + 1e-6) badU++;
  }
  console.log(`  NaN=${nan} weight-sum max err=${maxWE.toExponential(1)} bad weights=${badW} bad skinIndex=${badI} colour out of 0..1=${badC} uv.u out of 0..1=${badU}`);
  check(nan === 0, 'NaN in attributes'); check(badW === 0, 'weights not normalized'); check(badI === 0, 'skinIndex out of range'); check(badC === 0, 'colour range'); check(badU === 0, 'u range');
  let ni = 0; for (let i = 0; i < g.index.count; i++) if (g.index.array[i] >= nv) ni++;
  check(ni === 0, 'index out of range');
  [rig.sleeve].concat(rig.nails).forEach((m) => { const a = m.geometry.attributes; ['position', 'normal', 'uv', 'color'].forEach((k) => { for (let i = 0; i < a[k].array.length; i++) if (!isFinite(a[k].array[i])) { check(false, 'NaN in ' + m.name + '.' + k); break; } }); });
  // setMaterials / dispose paths
  const m1 = new THREE.MeshBasicMaterial(), m2 = new THREE.MeshBasicMaterial(), m3 = new THREE.MeshBasicMaterial();
  rig.setMaterials({ skin: m1, nail: m2, sleeve: m3 });
  check(rig.mesh.material === m1 && rig.nails[0].material === m2 && rig.sleeve.material === m3, 'setMaterials');
  const rig2 = R.create({ detail, materials: { skin: m1, nail: m2, sleeve: m3 }, sleeve: false });
  check(rig2.sleeve === null && rig2.mesh.material === m1, 'materials opt / sleeve:false');
  rig2.dispose();
  return rig;
}

function evalPose(rig, pose, label) {
  rig.applyPose(pose);
  const pos = skinAll(rig), g = rig.mesh.geometry, parts = rig.mesh.userData.parts, nv = pos.length / 3;
  let nan = 0; for (let i = 0; i < pos.length; i++) if (!isFinite(pos[i])) nan++;
  check(nan === 0, label + ': NaN in skinned positions');
  // cross-check against three's own skinning (r160 getVertexPosition on a SkinnedMesh already applies applyBoneTransform) for a few vertices
  const v3 = new THREE.Vector3(); let md = 0;
  rig.mesh.updateMatrixWorld(true); rig.mesh.skeleton.update();
  for (let v = 0; v < nv; v += Math.max(1, Math.floor(nv / 40))) {
    rig.mesh.getVertexPosition(v, v3); v3.applyMatrix4(rig.mesh.matrixWorld);
    md = Math.max(md, Math.hypot(v3.x - pos[v * 3], v3.y - pos[v * 3 + 1], v3.z - pos[v * 3 + 2]));
  }
  check(md < 1e-3, label + ': own skinning differs from three applyBoneTransform by ' + md);
  let maxPen = 0, penV = 0;
  for (let v = 0; v < nv; v++) { const d = sd(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); if (d < 0) { penV++; if (-d > maxPen) maxPen = -d; } }
  const rest = g.attributes.position.array, gaps = {};
  ['index', 'middle', 'ring', 'pinky', 'thumb'].forEach((n) => {
    let m = 1e9; for (let v = parts[n][0]; v < parts[n][1]; v++) m = Math.min(m, sd(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2])); gaps[n] = m;
  });
  { let m = 1e9; for (let v = parts.body[0]; v < parts.body[1]; v++) { const y = rest[v * 3 + 1]; if (y > 0.05 && y < 0.3) m = Math.min(m, sd(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2])); } gaps.palm = m; }
  const fa = rig.bones.forearm.matrixWorld.elements, wr = rig.bones.wrist.matrixWorld.elements;
  const elbow = new THREE.Vector3(fa[12], fa[13], fa[14]), wrist = new THREE.Vector3(wr[12], wr[13], wr[14]);
  const dir = elbow.clone().sub(wrist).normalize();
  const tips = rig.fingertips(), tipD = {};
  Object.keys(tips).forEach((n) => { tipD[n] = sd(tips[n].x, tips[n].y, tips[n].z); });
  return { maxPen, penV, gaps, elbow, dir, tips, tipD, pos };
}

let rigHigh = null;
['high', 'low'].forEach((d) => { const r = structural(d); if (d === 'high') rigHigh = r; });

// ---- poses
console.log('--- POSE_OPEN / POSE_HAMMER (high detail)');
const open = evalPose(rigHigh, R.POSE_OPEN, 'open');
console.log('  open: fingertips index ' + f3(open.tips.index) + ' middle ' + f3(open.tips.middle) + ' thumb ' + f3(open.tips.thumb));
const H = evalPose(rigHigh, R.POSE_HAMMER, 'hammer');
const names = ['index', 'middle', 'ring', 'pinky', 'thumb', 'palm'];
const gapVals = names.map((n) => H.gaps[n]);
const meanGap = names.reduce((s, n) => s + Math.max(0, H.gaps[n]), 0) / names.length;
console.log('  hammer: max handle penetration = ' + H.maxPen.toFixed(4) + ' (' + H.penV + ' verts inside)');
console.log('  hammer: min gap per group  ' + names.map((n) => n + '=' + H.gaps[n].toFixed(4)).join('  '));
console.log('  hammer: mean contact gap = ' + meanGap.toFixed(4));
console.log('  hammer: fingertips ' + Object.keys(H.tips).map((n) => n + ' ' + f3(H.tips[n]) + ' d=' + H.tipD[n].toFixed(4)).join('\n          '));
console.log('  hammer: forearm end (elbow) = ' + f3(H.elbow) + '  axis dir = ' + f3(H.dir) + '  (target 0.45,-0.55,0.70)');
const tgt = new THREE.Vector3(0.45, -0.55, 0.70).normalize();
console.log('  hammer: forearm axis angle to contract target = ' + (Math.acos(Math.min(1, H.dir.dot(tgt))) * 57.2958).toFixed(1) + ' deg');
check(H.maxPen <= 0.003, 'max handle penetration ' + H.maxPen.toFixed(4) + ' > 0.003');
names.forEach((n) => { check(H.gaps[n] <= 0.015, n + ' contact gap ' + H.gaps[n].toFixed(4) + ' > 0.015'); });
Object.keys(H.tips).forEach((n) => { check(H.tipD[n] >= -0.001, n + ' tip inside handle (' + H.tipD[n].toFixed(4) + ')'); check(H.tipD[n] <= 0.03, n + ' tip farther than 0.03 from handle (' + H.tipD[n].toFixed(4) + ')'); });
check(H.elbow.z > 1.0, 'forearm end z ' + H.elbow.z.toFixed(3) + ' <= 1.0');

// low detail should still run both poses
const low = R.create({ detail: 'low' }); const Lw = evalPose(low, R.POSE_HAMMER, 'low hammer'); evalPose(low, R.POSE_OPEN, 'low open');
console.log('--- low detail hammer: max penetration ' + Lw.maxPen.toFixed(4));
// repeated applyPose must be stable
for (let i = 0; i < 100; i++) rigHigh.applyPose(R.POSE_HAMMER);
const again = evalPose(rigHigh, R.POSE_HAMMER, 'hammer again'); check(Math.abs(again.maxPen - H.maxPen) < 1e-6, 'applyPose not idempotent');
const sleeveParent = rigHigh.sleeve.parent; check(sleeveParent === rigHigh.bones.forearm, 'sleeve parented to forearm bone');
rigHigh.dispose();

console.log(fails.length ? '\nRESULT: FAIL (' + fails.length + ')' : '\nRESULT: PASS');
process.exit(fails.length ? 1 : 0);
