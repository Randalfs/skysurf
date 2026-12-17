const fs=require('fs'),vm=require('vm');const f=process.argv[2];
function ctx2d(){const calls={n:0};return new Proxy({canvas:{width:512,height:512},getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),putImageData(){},createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),createPattern:()=>({}),measureText:()=>({width:10}),_c:calls},{get(t,k){if(k in t)return t[k];return ()=>{calls.n++}},set(t,k,v){t[k]=v;return true}})}
function canvas(){const c={width:512,height:512,getContext:()=>ctx2d()};return c}
const sandbox={window:{},document:{createElement:()=>canvas()},console,Math,Uint8ClampedArray,Float32Array,performance,
THREE:{CanvasTexture:class{constructor(c){this.image=c;this.repeat={set(){}}}},RepeatWrapping:1,SRGBColorSpace:'srgb',LinearSRGBColorSpace:'l',Color:class{},Vector2:class{}}};
sandbox.window=sandbox;vm.createContext(sandbox);
try{vm.runInContext(fs.readFileSync(f,'utf8'),sandbox);const ids=Object.keys(sandbox.FloorTex||{});if(!ids.length)throw new Error('no ids registered');
for(const id of ids){const t0=Date.now();const r=sandbox.FloorTex[id]();if(!r.detail||!r.detailNormal||!r.tint||!r.scale||!r.strength)throw new Error(id+': missing detail/detailNormal/tint/scale/strength');if(Date.now()-t0>1500)throw new Error(id+' too slow')}
console.log('PASS floors',ids.join(','))}catch(e){console.log('FAIL',e.message);process.exit(1)}
