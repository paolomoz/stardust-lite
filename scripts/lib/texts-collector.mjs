// texts-collector.mjs — every visible text and picture with its exact place (runs inside the page, self-contained for Playwright). The SAME
// function reads the live page (measure-page → texts-<W>.json) and the build (offsets.mjs), so a difference is the build's, not the reader's.
export function collectTexts() {
  const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim(); const r1 = (v) => Math.round(v * 100) / 100; /* 0.01 px: steps of 0.2–0.8 px add up to a line on a long page */
  const out = []; const consent = '#onetrust-consent-sdk,#CybotCookiebotDialog,#usercentrics-root,#truste-consent-track,.ch2-dialog,.ch2-container';
  const seen = (e) => (e.checkVisibility ? e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : true) && !e.closest(consent);
  const on = (b) => b.width > 1 && b.height > 1 && b.right > 1 && b.left < innerWidth - 1 && b.bottom + scrollY > 0;
  const pinned = (e) => { for (let n = e; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).position === 'fixed') return true; return false; };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode; const t = clean(n.nodeValue); const e = n.parentElement; if (!t || !e || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|TITLE)$/i.test(e.tagName) || e.closest('svg') || !seen(e)) continue;
    const g = document.createRange(); g.selectNodeContents(n); const rs = [...g.getClientRects()].filter((b) => b.width > 1); if (!rs.length || !on(rs[0])) continue;
    // a screen-reader text is clipped to a pixel by an ancestor: not on the picture
    let clip = false; for (let p = e, i = 0; p && i < 3; p = p.parentElement, i += 1) { const b = p.getBoundingClientRect(); const s = getComputedStyle(p); if (s.display !== 'contents' && s.overflow !== 'visible' && (b.width <= 2 || b.height <= 2)) clip = true; } if (clip) continue;
    const tops = new Set(rs.map((b) => Math.round(b.top / 4))); const s = getComputedStyle(e); const f = rs[0];
    out.push({ k: 't', t: t.slice(0, 120), x: r1(f.left), y: r1(f.top + f.height / 2 + scrollY), w: r1(f.width), n: tops.size, fs: s.fontSize, fw: s.fontWeight, lh: s.lineHeight, ls: s.letterSpacing, ff: s.fontFamily.split(',')[0].replace(/["']/g, '').toLowerCase(), c: s.color, tt: s.textTransform, sm: s.webkitFontSmoothing || 'auto', ...(pinned(e) ? { fx: 1 } : {}) });
  }
  for (const e of document.querySelectorAll('img,video,svg,iframe')) { if (e.parentElement?.closest('svg') || !seen(e)) continue; const b = e.getBoundingClientRect(); if (!on(b) || b.width < 8 || b.height < 8) continue; out.push({ k: 'm', t: e.tagName.toLowerCase(), x: r1(b.left), y: r1(b.top + scrollY), w: r1(b.width), h: r1(b.height), ...(pinned(e) ? { fx: 1 } : {}) }); }
  return { W: innerWidth, doc: document.documentElement.scrollHeight, rows: out.slice(0, 3000) };
}
