#!/usr/bin/env node
// offsets.mjs — where the build leaves the live page, to the pixel: every text line and picture of texts-<W>.json (measure-page) located on the
// build. Prints the GAPS that are wrong (Δ against the nearest located row above in the same column, so one wrong margin is one row, not a
// cascade), then the type differences grouped by style, the wrapping differences, the pictures of another size and the texts not found.
// A round toward 1 % needs this: section tables tolerate 2–3 px, and 2 px on every text line is 3–6 % at 360 (backlinko b56-2, whose run
// wrote its own offsets script; bankofamerica 360 stayed at 5–7 % on 2–14 px of drift).
// Steps under 1 px have their own list, equal ones on one row: both 1 % runs on backlinko wrote a script for exactly that, and it took 360 from
// 1.78 % to 0.30 % in one round (b56-4, p56-4).
// Usage: node offsets.mjs <measure-dir> <build-url> [--widths 360,1440,2560] [--max 14] [--json <file>]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { arg, launch, openPage, settle, overlayOpts } from './common.mjs';
import { collectTexts } from './lib/texts-collector.mjs';

const [,, dir, url] = process.argv; if (!dir || !url || dir.startsWith('--')) { console.error('usage: offsets.mjs <measure-dir> <build-url> [--widths …] [--max 14] [--json <file>]'); process.exit(1); }
const widths = String(arg('--widths', '360,1440,2560')).split(',').map(Number).filter((W) => existsSync(join(dir, `texts-${W}.json`))); const MAX = Number(arg('--max', 14));
if (!widths.length) { console.log(`offsets: no texts-<W>.json in ${dir} (measured by an older version)`); process.exit(0); }
const key = (t) => t.toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"'); const sign = (v) => `${v > 0 ? '+' : ''}${Math.round(v * 10) / 10}`; const two = (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100) / 100}`; const dist = (p, s) => Math.round((p[s].y - p.ref[s].y) * 100) / 100; const q = (t) => `"${t.slice(0, 34)}"`;

export function compare(live, build) {
  const used = new Set(); const pairs = []; const missing = []; let run = 0;
  const L = live.rows.filter((r) => r.k === 't').sort((a, b) => a.y - b.y || a.x - b.x); const B = build.rows.filter((r) => r.k === 't');
  for (const a of L) {
    const k = key(a.t); const far = (x) => Math.abs(x.y - a.y - (a.fx ? 0 : run)) + Math.abs(x.x - a.x) / 4 + (!!x.fx === !!a.fx ? 0 : 100); const near = (list) => list.sort((x, y) => far(x) - far(y))[0]; // fixed on one side, sticky on the other: still the same text
    const free = B.filter((b) => !used.has(b)); let b = near(free.filter((x) => key(x.t) === k)); if (!b && k.length >= 8) b = near(free.filter((x) => key(x.t).startsWith(k.slice(0, 40)) || (x.t.length >= 8 && k.startsWith(key(x.t).slice(0, 40)))));
    // the same words elsewhere on the page are another text ("Security & Help" in the login card paired with the footer's, +6618 px)
    if (b && !a.fx && Math.abs(b.y - a.y - run) > 600) b = null;
    if (!b) { missing.push(a); continue; } used.add(b); if (!a.fx) run = b.y - a.y; pairs.push({ a, b, dy: b.y - a.y, dx: b.x - a.x });
  }
  const overlap = (p, o) => Math.min(p.a.x + p.a.w, o.a.x + o.a.w) - Math.max(p.a.x, o.a.x) > 0; const gaps = [];
  pairs.forEach((p, i) => { if (p.a.fx) return; let ref = null; for (let j = i - 1; j >= 0 && !ref; j -= 1) if (!pairs[j].a.fx && pairs[j].a.y < p.a.y - 2 && overlap(pairs[j], p)) ref = pairs[j]; p.gap = p.dy - (ref ? ref.dy : 0); p.ref = ref; if (Math.abs(p.gap) >= 0.9 || Math.abs(p.dx) >= 1) gaps.push(p); });
  // steps too small for a gap row that add up (a line-height 0.4 px off on every card): one row per whole pixel gained since the last row
  const drift = []; let from = null; for (const p of pairs) { if (p.a.fx) continue; if (!from || Math.abs(p.gap) >= 0.9) { from = p; continue; } if (!(p.ref && p.ref.b)) continue; const d = p.dy - from.dy; if (Math.abs(d) >= 1) { drift.push({ from, to: p, d }); from = p; } }
  // each step of 0.15–0.9 px, equal ones together (the same card repeated is one cause); a measurement written with one decimal is ±0.05
  const steps = new Map(); for (const p of pairs) { if (p.a.fx || !p.ref || Math.abs(p.gap) < 0.15 || Math.abs(p.gap) >= 0.9) continue; const k = `${Math.round(p.gap * 10)}|${p.a.fs}|${p.a.fw}|${p.a.lh}|${p.ref.a.fs}|${p.ref.a.fw}`; if (!steps.has(k)) steps.set(k, []); steps.get(k).push(p); }
  const styles = new Map(); for (const p of pairs) { const d = ['fs', 'fw', 'lh', 'ls', 'ff', 'c', 'tt', 'sm'].filter((f) => p.a[f] !== p.b[f] && !(Math.abs(parseFloat(p.a[f]) - parseFloat(p.b[f])) < 0.06 && ['fs', 'lh', 'ls'].includes(f)) && !(f === 'lh' && p.a.n === 1 && p.b.n === 1)); if (!d.length) continue; const s = d.map((f) => `${{ fs: 'size', fw: 'weight', lh: 'line-height', ls: 'letter-spacing', ff: 'family', c: 'colour', tt: 'transform', sm: 'smoothing' }[f]} ${p.b[f]} → ${p.a[f]}`).join(', '); if (!styles.has(s)) styles.set(s, []); styles.get(s).push(p); }
  const wraps = pairs.filter((p) => p.a.n !== p.b.n && key(p.a.t) === key(p.b.t));
  // pictures by order of nearness once the local offset is known
  const at = (y) => { let d = 0; for (const p of pairs) { if (p.a.fx) continue; if (p.a.y > y) break; d = p.dy; } return d; }; const usedM = new Set(); const media = []; let lost = 0;
  for (const a of live.rows.filter((r) => r.k === 'm')) { const b = build.rows.filter((r) => r.k === 'm' && !usedM.has(r)).map((r) => ({ r, d: Math.abs(r.x - a.x) + Math.abs(r.y - a.y - at(a.y)) + Math.abs(r.w - a.w) / 2 })).sort((x, y) => x.d - y.d)[0]; if (!b || b.d > Math.max(60, a.w * 0.5)) { lost += 1; continue; } usedM.add(b.r); const m = { a, b: b.r, dw: b.r.w - a.w, dh: b.r.h - a.h, dx: b.r.x - a.x, dy: b.r.y - a.y - at(a.y) }; if ([m.dw, m.dh, m.dx, m.dy].some((v) => Math.abs(v) >= 1.5)) media.push(m); }
  return { total: L.length, pairs, missing, gaps, drift, steps, styles, wraps, media, lost };
}

const browser = await launch(); const res = await Promise.all(widths.map(async (W) => {
  try { const page = await openPage(browser, url, { width: W, height: 900, wait: 800, ...overlayOpts() }); await settle(page, 800, 50, 400); return { W, r: compare(JSON.parse(readFileSync(join(dir, `texts-${W}.json`), 'utf8')), await page.evaluate(collectTexts)) }; } catch (e) { return { W, error: String(e.message || e).split('\n')[0] }; }
})); await browser.close();
for (const { W, r, error } of res) {
  if (error) { console.log(`offsets ${W}: ${error}`); continue; }
  const exact = r.pairs.filter((p) => Math.abs(p.dy) < 1 && Math.abs(p.dx) < 1).length; const top = (list, w) => [...list].sort((a, b) => w(b) - w(a)).slice(0, MAX);
  console.log(`offsets ${W}: ${r.pairs.length} of ${r.total} live texts found, ${exact} in place to 1 px; ${r.gaps.length} wrong gaps, ${r.styles.size} style differences, ${r.wraps.length} other wraps, ${r.media.length} pictures off, ${r.missing.length} texts and ${r.lost} pictures not found`);
  // the change to make, in page order: a gap error counts for everything below it
  top(r.gaps, (p) => Math.abs(p.gap) * 3 + Math.abs(p.dx)).sort((a, b) => a.a.y - b.a.y).forEach((p) => console.log(`  y${Math.round(p.a.y)} ${q(p.a.t)}${Math.abs(p.gap) >= 0.9 ? ` sits ${Math.abs(Math.round(p.gap * 10) / 10)} px too ${p.gap > 0 ? 'LOW' : 'HIGH'} ${p.ref ? `after ${q(p.ref.a.t)}` : 'from the page top'}` : ''}${Math.abs(p.dx) >= 1 ? ` x ${sign(p.dx)}` : ''} (total Δy ${sign(p.dy)})`));
  if (r.gaps.length > MAX) { const w = (p) => Math.abs(p.gap) * 3 + Math.abs(p.dx); const rest = [...r.gaps].sort((a, b) => w(b) - w(a)).slice(MAX); console.log(`  smaller gaps: ${rest.slice(0, 16).map((p) => `${q(p.a.t)} ${Math.abs(p.gap) >= 0.9 ? `y ${sign(p.gap)}` : ''}${Math.abs(p.dx) >= 1 ? ` x ${sign(p.dx)}` : ''}`).join(', ')}${rest.length > 16 ? ` … ${rest.length - 16} more` : ''}`); }
  r.drift.slice(0, 10).forEach((p) => console.log(`  drifts ${sign(p.d)} px in steps under 1 px from ${q(p.from.a.t)} (y${Math.round(p.from.a.y)}) to ${q(p.to.a.t)} (y${Math.round(p.to.a.y)}): a line-height, a picture ratio or a fractional padding in between`));
  { const by = [...r.steps.values()].map((ps) => ({ ps, sum: ps.reduce((n, p) => n + p.gap, 0) })).sort((x, y) => Math.abs(y.sum) - Math.abs(x.sum)); // what adds up to most first
    by.slice(0, 10).forEach(({ ps, sum }) => { const p = ps[0]; console.log(`  step ${two(p.gap)} px${ps.length > 1 ? ` ×${ps.length} (${two(sum)} together)` : ''}: ${q(p.a.t)} (y${two(p.a.y).replace('+', '')}) after ${q(p.ref.a.t)}: live ${dist(p, 'a')}, build ${dist(p, 'b')} px apart`); });
    if (by.length > 10) console.log(`  … ${by.length - 10} smaller steps`); }
  [...r.styles].sort((a, b) => b[1].length - a[1].length).slice(0, 8).forEach(([s, ps]) => console.log(`  style ×${ps.length} ${q(ps[0].a.t)}${ps[1] ? `, ${q(ps[1].a.t)}` : ''}: ${s}`));
  r.wraps.slice(0, 6).forEach((p) => console.log(`  wraps in ${p.b.n} line(s), live ${p.a.n}: ${q(p.a.t)} (y${Math.round(p.a.y)})`));
  top(r.media, (m) => Math.max(Math.abs(m.dw), Math.abs(m.dh), Math.abs(m.dx), Math.abs(m.dy))).slice(0, 8).forEach((m) => console.log(`  ${m.a.t} at ${Math.round(m.a.x)},${Math.round(m.a.y)}: ${m.b.w}×${m.b.h}, live ${m.a.w}×${m.a.h}; x ${sign(m.dx)}, y ${sign(m.dy)} against the text around it`));
  if (r.missing.length) console.log(`  not found: ${r.missing.slice(0, 10).map((a) => `${q(a.t)} (y${Math.round(a.y)})`).join(', ')}${r.missing.length > 10 ? ` … ${r.missing.length - 10} more` : ''}`);
}
if (typeof arg('--json', null) === 'string') writeFileSync(arg('--json'), JSON.stringify(res.map(({ W, r, error }) => ({ W, error, found: r?.pairs.length, total: r?.total, gaps: r?.gaps.map((p) => ({ t: p.a.t, y: p.a.y, gap: p.gap, dx: p.dx, dy: p.dy })) })), null, 1));
