#!/usr/bin/env python3
"""After a fall, does everybody get going again, or does somebody fall in the same place for ever?
  python3 tools/test/falls.py map [map ...]       e.g.  falls.py sunset surf_cinder random:12
From the start and from every checkpoint, ten riders try to reach the next checkpoint: four steady ones, five clumsy ones (they steer with
the mouse, react late and wobble) and one who does nothing at all. STUCK = 10 falls without reaching it, SLOW = not there after 90 seconds."""
import sys
from game import *
CODE = r'''(o)=>{ const g=__g,t=__test,K=g.K,falls=t.falls,DT=1/128,C=g.checkpoints,cl=(x,a,b)=>Math.max(a,Math.min(b,x)),out=[];
 const rnd=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let x=Math.imul(s^s>>>15,1|s);x=x+Math.imul(x^x>>>7,61|x)^x;return((x^x>>>14)>>>0)/4294967296;};
 const ramp=j=>{let b=null;for(const r of t.ramps){const l=r.o&&r.o.lat||0;if(j>=r.i0&&j<=r.i1&&Math.abs(l)<700&&(!b||r.i0>b.i0))b=r;}return b;};
 const R=[{h:.25},{h:.42},{h:.6},{h:.8},{h:.4,w:1},{h:.5,w:2},{h:.3,w:3},{h:.6,w:4},{h:.45,w:5},{idle:1}];
 window.__freeze=true; for(let c=-1;c<C.length;c++){ const row=[]; for(const q of R){ g.restartRun(); for(const k in K)K[k]=false; if(c>=0){const b=g.backTo?g.backTo[c]:C[c];g.spawnAt(b.i,b.s,b.o);} falls.length=0; const rr=rnd((q.w||0)*977+c*13); let key='',next=0,aim=q.h,head=0,n=0,s; const goal=c+1<C.length?c+1:99;
  for(;n<128*90;n++){ s=g.state(); if(s.finished||s.cpIdx>=goal||falls.length>9)break;
   if(!q.idle&&n>=next){ const p=g.pos,v=g.vel,h=Math.hypot(v.x,v.z)||1; next=n+(q.w?20+Math.floor(rr()*20):1); if(q.w)aim=cl(q.h+(rr()-.5)*.4,.12,.88);
     const j=Math.min(t.N-2,s.curIdx+cl(Math.round(h*.42/170),3,9)),r=ramp(j),e=r?t.rampPt(j,r.s,cl(aim,.1,.9),r.o):g.path[j].p,dx=e[0]-p.x,dz=e[2]-p.z,turn=(v.x*dz-v.z*dx)/(h*(Math.hypot(dx,dz)||1)); key=Math.abs(turn)>.012?(turn>0?'KeyD':'KeyA'):''; head=Math.atan2(-dx,-dz)+(q.w?(rr()-.5)*.16:0); }
   if(q.w){ const y=s.yaw,d=Math.atan2(Math.sin(head-y),Math.cos(head-y)); g.setYaw(y+cl(d*5,-3,3)*DT); } /* a hand on a mouse; the game presses A and D itself */
   else if(!q.idle){K.KeyA=key==='KeyA';K.KeyD=key==='KeyD';g.setYaw(Math.atan2(-g.vel.x,-g.vel.z));}
   g.tick(DT); }
  const ok=s.finished||s.cpIdx>=goal; row.push([ok?falls.length:falls.length>9?-1:-2,+(n/128).toFixed(0),falls.slice(0,4)]); } out.push({from:c<0?'start':'checkpoint '+(c+1),i:c<0?3:C[c].i,row}); }
 return out; }'''
with sync_playwright() as p:
    lock = turn(); total = 0
    for m in [a for a in sys.argv[1:] if a != '-v'] or ['sunset']:
        with Game(p, 'skysurf', m, rig=True, size=(480, 270)) as g:
            stuck = most = 0
            for r in g.js(CODE):
                bad = [f'{"steady clumsy idle".split()[(k > 3) + (k > 8)]} {k + 1} at {x[2]}' for k, x in enumerate(r['row']) if x[0] < 0]; stuck += len(bad); most = max([most] + [x[0] for x in r['row']])
                print(f'   {m} from {r["from"]} ({r["i"]}): falls {[x[0] if x[0] >= 0 else "STUCK" if x[0] == -1 else "SLOW" for x in r["row"]]}, seconds at most {max(x[1] for x in r["row"])}' + (f'   {bad}' if bad and '-v' in sys.argv else ''), flush=True)
            total += stuck; print(f'{m}: {stuck} STUCK, otherwise {most} falls at most | errors: {g.errors or "none"}', flush=True)
    print('all together:', total, 'STUCK')
