/* finds words and buttons that lie on top of each other, or are cut off by the edge of the screen (used by menu.py) */
(() => {
  const items = [], shown = e => { for (let q = e; q && q.nodeType === 1; q = q.parentElement) { const s = getComputedStyle(q); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < .1) return false; } return true; };
  const clip = (r, e) => { let b = { l: r.left, t: r.top, r: r.right, b: r.bottom }; for (let q = e; q && q !== document.body; q = q.parentElement) { const s = getComputedStyle(q); if (/hidden|auto|scroll|clip/.test(s.overflowX + s.overflowY)) { const c = q.getBoundingClientRect(); b = { l: Math.max(b.l, c.left), t: Math.max(b.t, c.top), r: Math.min(b.r, c.right), b: Math.min(b.b, c.bottom) }; } if (s.position === 'fixed') break; } return b; };
  const onTop = (e, b) => { const x = document.elementFromPoint(Math.max(0, Math.min(innerWidth - 1, (b.l + b.r) / 2)), Math.max(0, Math.min(innerHeight - 1, (b.t + b.b) / 2))); return x && (x === e || e.contains(x) || x.contains(e)); };
  const add = (e, r, what) => { const b = clip(r, e); if (b.r - b.l < 3 || b.b - b.t < 3) return; items.push({ e, b, what, top: onTop(e, b), cut: r.left < -2 || r.top < -2 || r.right > innerWidth + 2 || r.bottom > innerHeight + 2 }); };
  document.querySelectorAll('body *').forEach(e => {
    if (/^(SCRIPT|STYLE|OPTION|CANVAS)$/.test(e.tagName) || !shown(e)) return;
    if (/^(BUTTON|SELECT|INPUT|A)$/.test(e.tagName) || e.id === 'go') add(e, e.getBoundingClientRect(), (e.textContent || e.title || e.id || e.tagName).trim().slice(0, 30) || e.id || e.tagName);
    else for (const n of e.childNodes) if (n.nodeType === 3 && n.textContent.trim()) { const g = document.createRange(); g.selectNodeContents(n); for (const r of g.getClientRects()) add(e, r, '"' + n.textContent.trim().slice(0, 30) + '"'); }
  });
  const out = new Set(), panel = e => { let q = e; while (q.parentElement && q.parentElement !== document.body) q = q.parentElement; return q; };
  for (let i = 0; i < items.length; i++) {
    const A = items[i]; if (A.cut && A.top) out.add(A.what + ' is cut off by the edge of the screen');
    for (let j = i + 1; j < items.length; j++) {
      const B = items[j]; if (A.e === B.e || A.e.contains(B.e) || B.e.contains(A.e)) continue;
      const w = Math.min(A.b.r, B.b.r) - Math.max(A.b.l, B.b.l), h = Math.min(A.b.b, B.b.b) - Math.max(A.b.t, B.b.t); if (w < 3 || h < 3) continue;
      if (panel(A.e) !== panel(B.e) && !(A.top && B.top)) continue; /* one panel covers the other on purpose */
      out.add(A.what + ' and ' + B.what + ' overlap by ' + Math.round(w) + ' x ' + Math.round(h));
    }
  }
  return [...out];
})()
