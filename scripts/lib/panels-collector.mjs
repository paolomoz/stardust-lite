// panels-collector.mjs — the browser side of panels.mjs (self-contained, installed once per load as window.__sdp): which controls open
// something, what is visible now, and what became visible since — with boxes and type, the same values a pack row has.
export function installPanels() {
  const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim(); const r2 = (v) => Math.round(v * 10) / 10;
  const consent = '#onetrust-consent-sdk,#CybotCookiebotDialog,#usercentrics-root,#truste-consent-track,.ch2-dialog,.ch2-container';
  // visible to a visitor: not transparent, on the screen's width, not cut to nothing by an ancestor (a closed drawer is often height 0 + hidden)
  const shown = (e) => {
    if (e.checkVisibility && !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false; const b = e.getBoundingClientRect(); if (b.width < 2 || b.height < 1) return false;
    let [l, t, r, m] = [b.left, b.top, b.right, b.bottom]; let pos = getComputedStyle(e).position;
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (pos === 'fixed') break; if (pos === 'absolute' && s.position === 'static') continue; pos = s.position; if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { const q = p.getBoundingClientRect(); l = Math.max(l, q.left); r = Math.min(r, q.right); if (!/auto|scroll/.test(s.overflowY)) { t = Math.max(t, q.top); m = Math.min(m, q.bottom); } } }
    return Math.min(r, innerWidth) - Math.max(l, 0) > 1 && m - t > 0.5;
  };
  const text = (e) => { const c = e.cloneNode(true); c.querySelectorAll('svg,style,script').forEach((x) => x.remove()); return clean(c.textContent); };
  const label = (e) => clean(e.getAttribute('aria-label') || text(e) || e.getAttribute('title') || e.querySelector('img')?.alt || e.querySelector('svg title')?.textContent || (e.matches('button,[role=button],summary') && e.querySelector('svg,img,i,span') ? `icon at ${Math.round(e.getBoundingClientRect().left)},${Math.round(e.getBoundingClientRect().top)}` : '')).slice(0, 60);
  const own = (e) => clean([...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join(' ')); const clear = (c) => !c || c === 'transparent' || /, 0\)$/.test(c);
  const all = () => [...document.querySelectorAll('body *')].filter((e) => !e.closest(consent) && !e.parentElement?.closest('svg') && !/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/i.test(e.tagName));
  const goes = (e) => e.tagName === 'A' && e.getAttribute('href') && !/^(#|javascript:|$)/i.test(e.getAttribute('href'));
  const S = { rest: new Set(), root: new Set(), els: [], path: location.pathname };
  S.keep = (root) => { S.rest = new Set(all().filter(shown)); if (root) S.root = S.rest; return S.rest.size; }; S.back = () => { S.rest = S.root; }; S.left = () => location.pathname !== S.path; // a router changed the page without a navigation
  // controls: in the chrome every button-like element and every list item holding a hidden list; elsewhere only what declares a panel
  S.controls = (inside) => {
    const chrome = [...document.querySelectorAll('header,[role=banner],nav,[role=navigation]')].filter((e) => !e.closest('main,footer')); const inChrome = (e) => chrome.some((c) => c.contains(e)) || e.getBoundingClientRect().bottom + scrollY < 220;
    const q = 'button,summary,[role=button],[role=tab],[aria-expanded],[aria-haspopup]:not([aria-haspopup=false]),a[href="#"],a[href^="javascript:"],a:not([href]),li';
    let list = [...document.querySelectorAll(q)].filter((e) => shown(e) && !e.closest(consent) && !e.disabled && (inside ? !S.rest.has(e) : true));
    list = list.filter((e) => { if (e.tagName === 'LI') return inChrome(e) && !inside && [...e.querySelectorAll('ul,div')].some((x) => !shown(x) && x.querySelector('a[href]')); if (e.type === 'submit' && e.form && [...e.form.elements].some((f) => f !== e && f.type !== 'hidden' && shown(f))) return false; const says = e.matches('summary,[aria-expanded],[role=tab],[aria-haspopup]:not([aria-haspopup=false])'); return inside ? !goes(e) : inChrome(e) ? !goes(e) || says : e.matches('summary,[aria-expanded=false],[aria-haspopup=dialog]') && !goes(e); });
    list = list.filter((e) => !/^(close|dismiss|accept|reject|hide|log ?out|sign ?out|play|pause|next|previous|prev)\b/i.test(label(e)) && label(e));
    // one control per thing: a list item gives way to the control it holds, a wrapper to its button
    list = list.filter((e) => !list.some((o) => o !== e && e.contains(o))); const seen = new Set(); S.els = list.filter((e) => { const b = e.getBoundingClientRect(); const k = `${label(e)}|${Math.round(b.left)}|${Math.round(b.top)}`; if (seen.has(k)) return false; seen.add(k); return true; });
    return S.els.map((e, i) => { const b = e.getBoundingClientRect(); return { i, label: label(e), at: inChrome(e) ? 'header' : `y${Math.round(b.top + scrollY)}`, goes: !!goes(e), open: e.getAttribute('aria-expanded') === 'true' || e.getAttribute('aria-selected') === 'true' }; });
  };
  S.point = (i) => { const e = S.els[i]; if (!e?.isConnected || !shown(e)) return null; let b = e.getBoundingClientRect(); if (b.top < 0 || b.bottom > innerHeight) { e.scrollIntoView({ block: 'center', behavior: 'instant' }); b = e.getBoundingClientRect(); } const pt = [Math.min(innerWidth - 2, Math.max(1, b.left + b.width / 2)), b.top + Math.min(b.height / 2, 40)]; const hit = document.elementFromPoint(...pt); /* under another layer (a drawer slid over it): the click would land on that layer's link */ return hit && (e.contains(hit) || hit.contains(e)) && !(hit !== e && hit.closest('a[href]') && !e.contains(hit.closest('a[href]')) && !hit.closest('a[href]').contains(e)) ? pt : null; };
  S.fresh = () => {
    const f = all().filter((e) => !S.rest.has(e) && shown(e)); const rows = []; let u = null;
    for (const e of f) {
      const c = getComputedStyle(e); const b = e.getBoundingClientRect(); const box = [b.left, b.top + scrollY, b.width, b.height].map(r2); const t = own(e); const tag = e.tagName.toLowerCase(); const a = e.closest('a[href]'); let row = null;
      if (t) { const g = document.createRange(); g.selectNodeContents(e); const q = g.getBoundingClientRect(); row = { k: /^h[1-6]$/.test(tag) ? tag : 't', t: t.slice(0, 160), box: [q.left, q.top + scrollY, q.width, q.height].map(r2), type: `${c.fontSize}/${c.lineHeight} ${c.fontWeight} ${c.fontFamily.split(',')[0].replace(/["']/g, '')} ${c.color}${c.textTransform === 'none' ? '' : ` ${c.textTransform}`}`, ...(a ? { href: a.getAttribute('href') } : {}) }; } else if (/^(input|select|textarea)$/.test(tag)) row = { k: 'field', t: `${e.type || tag} "${e.placeholder || e.getAttribute('aria-label') || e.name || ''}"`, box }; else if (/^(img|svg|video|iframe)$/.test(tag) && b.width > 3) row = { k: tag, t: tag === 'img' ? `${(e.currentSrc || e.src || '').split(/[?#]/)[0].split('/').pop().slice(-60)}${e.alt ? ` alt "${e.alt}"` : ''}` : label(e.closest('a,button') || e), box, ...(tag === 'img' && /^http/.test(e.currentSrc || e.src || '') ? { src: e.currentSrc || e.src } : {}), ...(a ? { href: a.getAttribute('href') } : {}) };
      const bd = ['Top', 'Right', 'Bottom', 'Left'].map((s) => (parseFloat(c[`border${s}Width`]) && !clear(c[`border${s}Color`]) ? `${c[`border${s}Width`]} ${c[`border${s}Color`]}` : '')); const paint = [clear(c.backgroundColor) ? '' : `bg ${c.backgroundColor}`, bd.some(Boolean) ? `border ${new Set(bd).size === 1 ? bd[0] : bd.map((x) => x || '0').join(' | ')}` : '', c.boxShadow === 'none' ? '' : `shadow ${c.boxShadow}`, c.backgroundImage === 'none' ? '' : `image ${c.backgroundImage.slice(0, 90)}`].filter(Boolean);
      if (paint.length && tag !== 'svg') rows.push({ k: 'box', t: [...paint, c.padding !== '0px' ? `pad ${c.padding}` : '', c.borderRadius !== '0px' ? `radius ${c.borderRadius}` : ''].filter(Boolean).join(' '), box }); if (row) rows.push(row);
      if (row || paint.length) u = u ? [Math.min(u[0], box[0]), Math.min(u[1], box[1]), Math.max(u[2], box[0] + box[2]), Math.max(u[3], box[1] + box[3])] : [box[0], box[1], box[0] + box[2], box[1] + box[3]];
    }
    return { box: u ? [u[0], u[1], u[2] - u[0], u[3] - u[1]].map(r2) : null, texts: rows.filter((r) => r.k !== 'box').length, rows };
  };
  // a menu's pictures are often fetched when it opens: read before they land the card is 114 px short and has no picture row (bankofamerica)
  S.pending = () => [...document.images].filter((i) => !i.complete && !S.rest.has(i) && i.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) !== false && !i.closest(consent)).length;
  window.__sdp = S;
}
