/* dev tool: find scenery that blocks the rider's view of the track. Load in console:
   await import('/tools/occ_hunt.js?'+Date.now()); await __hunt(['woodland',...]) */
(function () {
  function scene() { var d = new THREE.Object3D(); __ctx.add(d); var s = d; while (s.parent) s = s.parent; d.parent.remove(d); return s; }
  function vis(o) { for (var p = o; p; p = p.parent) if (!p.visible) return false; return true; }
  window.__occScan = function () {
    var sc = scene(), P = __g.path, rc = new THREE.Raycaster(), hits = new Map(), V = THREE.Vector3;
    rc.camera = __ctx.camera; sc.updateMatrixWorld(true);
    var W = __g.W, G = __g.G, A = __g.ANG;
    for (var i = 4; i < P.length - 16; i += 2) {
      for (var sd = -1; sd <= 1; sd++) {
        var a = P[i], lat = sd * (G + W * Math.cos(A) * .3), h = sd ? W * Math.sin(A) * .3 : 0;
        var o = new V(a.p[0] + a.r[0] * lat, a.p[1] + h + 90, a.p[2] + a.r[2] * lat);
        for (var k = 6; k <= 14; k += 4) {
          var b = P[i + k], e = new V(b.p[0], b.p[1] + 120, b.p[2]);
          var dv = e.clone().sub(o), L = dv.length(); rc.set(o, dv.normalize()); rc.far = L;
          var hs = rc.intersectObject(sc, true);
          for (var n = 0; n < hs.length; n++) {
            var ob = hs[n].object;
            if (!ob.isMesh || !vis(ob)) continue;
            var m = Array.isArray(ob.material) ? ob.material[0] : ob.material;
            if (m && m.transparent && m.opacity < .35) continue;
            if (ob.geometry && ob.geometry.type === 'TorusGeometry') continue;
            if (m && m.side === THREE.BackSide) continue;
            if (ob.userData.track) continue;
            var key = ob.uuid + (ob.isInstancedMesh ? ':' + hs[n].instanceId : '');
            var r = hits.get(key);
            if (!r) {
              var bb = new THREE.Box3().setFromObject(ob);
              r = { n: 0, i: [], geo: ob.geometry.type, mat: m && m.type, sz: Math.round(Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z)), inst: !!ob.isInstancedMesh, nc: !!ob.userData.noClear, tcl: !!ob.userData.tcl, name: ob.name || (ob.parent && ob.parent.name) || '' , obj: ob };
              hits.set(key, r);
            }
            r.n++; if (r.i.length < 4 && r.i.indexOf(i) < 0) r.i.push(i);
          }
        }
      }
    }
    return Array.from(hits.values()).filter(function (r) { return r.sz < 60000; }).sort(function (a, b) { return b.n - a.n; });
  };
  window.__hunt = async function (ids, wait) {
    var ts = document.getElementById('themeSel'), out = {};
    ids = ids || Array.from(ts.options).map(function (o) { return o.value; });
    for (var t = 0; t < ids.length; t++) {
      ts.value = ids[t]; ts.dispatchEvent(new Event('change'));
      await new Promise(function (q) { setTimeout(q, wait || 1800); });
      var r = __occScan(); var p0 = r.map(function (x) { return x.obj.getWorldPosition(new THREE.Vector3()); });
      __g.spawnAt(Math.min(200, __g.path.length - 20), 1); await new Promise(function (q) { setTimeout(q, 400); });
      r = r.filter(function (x, k) { return x.obj.getWorldPosition(new THREE.Vector3()).distanceTo(p0[k]) < 50; });
      if (r.length) out[ids[t]] = r.slice(0, 6).map(function (x) { return [x.n, x.geo, x.mat, x.sz, x.inst ? 'I' : '', x.nc ? 'NC' : '', x.tcl ? 'T' : '', x.name, x.i.join('/')].join(' '); });
    }
    return out;
  };
})();
