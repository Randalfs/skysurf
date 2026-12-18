const { codec } = require('./ghost.js'); const assert = require('assert');
const n = 60 * 20 + 1, raw = new Float32Array(n * 4);
for (let i = 0; i < n; i++) { const t = i / 20; raw[i*4] = 3000*Math.sin(t*.3) + 800*t + Math.random()*0.4; raw[i*4+1] = 500 + 200*Math.sin(t*1.7); raw[i*4+2] = -900*t + 600*Math.cos(t*.5); raw[i*4+3] = t*0.9 - 40 + 0.3*Math.sin(t*5); }
const s = codec.encode(raw, n, 60000); assert(s);
const d = codec.decode(s); assert(d && d.n === n && d.ms === 60000);
let mp = 0, my = 0;
for (let i = 0; i < n; i++) { mp = Math.max(mp, Math.hypot(d.x[i]-raw[i*4], d.y[i]-raw[i*4+1], d.z[i]-raw[i*4+2])); let dy = d.yaw[i]-raw[i*4+3]; dy -= 2*Math.PI*Math.round(dy/(2*Math.PI)); my = Math.max(my, Math.abs(dy)); }
console.log('chars', s.length, 'maxPosErr', mp.toFixed(3), 'maxYawErr', my.toFixed(4));
assert(mp < 2 && my < 0.02 && s.length < 60000);
const big = new Float32Array(20*300*4+8); assert.strictEqual(codec.encode(big, 6002, 1), s.length ? codec.encode(big,6002,1) : null);
console.log('5min chars', codec.encode(big, 6002, 1).length); console.log('OK');
