#!/usr/bin/env node
// panels.mjs — every control of the page's chrome opened on the live page, one at a time: what appears, where (boxes), in which type, and what
// each tab or sub-menu inside adds. The measurement reads the page at rest, so the pack listed the hidden panels as text only: both 1 % runs
// on backlinko wrote a script to open the menus (≈ 1.5 min each, p56-4, b56-4) and bankofamerica's open menus were laid out by guess (p56-5).
// Writes panels.json and panel-<W>-<label>.png into the measure dir; pack.mjs prints them. Nothing is submitted and no link is followed: a
// navigation of the page is aborted. Works on a build too (open menus side by side).
// Usage: node panels.mjs <url> --out <dir> [--widths 1440,360] [--budget 60]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { arg, launch, openPage, overlayOpts } from './common.mjs';
import { installPanels } from './lib/panels-collector.mjs';

const url = process.argv[2]; const out = arg('--out', null);
if (!url || url.startsWith('--') || typeof out !== 'string') { console.error('usage: panels.mjs <url> --out <dir> [--widths 1440,360] [--budget 60]'); process.exit(1); }
mkdirSync(out, { recursive: true }); const widths = String(arg('--widths', '1440,360')).split(',').map(Number); const budget = Number(arg('--budget', 60)) * 1000; const t00 = Date.now(); const left = () => budget - (Date.now() - t00);
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'control'; const TOP = 16; const SUB = 10;
const browser = await launch();

// `part` of `parts`: the wide page's menus are shared between two pages, a first load is most of the time
async function run(W, part = 0, parts = 1) {
  const panels = []; const skipped = []; const silent = []; const H = W < 700 ? 800 : 900; let page = null;
  // the first load goes through openPage (consent, hides); the next ones reload the same page, whose cookies hold the consent answer — a full
  // openPage waits ≈ 7 s for consent controls that are gone
  let going = false; const hides = overlayOpts().hide;
  const load = async () => {
    if (!page) { page = await openPage(browser, url, { width: W, height: H, ...overlayOpts() }); await page.route('**/*', (r) => { const q = r.request(); return !going && q.isNavigationRequest() && q.frame() === page.mainFrame() ? r.abort('aborted') : r.continue(); }); page.context().on('page', (p) => { if (p !== page) p.close().catch(() => {}); }); } else {
      going = true; try { await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 }); } finally { going = false; }
      await page.waitForFunction((n) => document.querySelectorAll('header a, nav a, [role=banner] a, header button').length >= n, Math.max(1, Math.floor(nLinks * 0.8)), { timeout: 6000 }).catch(() => {}); await page.waitForTimeout(900);
      if (hides.length) await page.addStyleTag({ content: hides.map((x) => `${x} { display: none !important; }`).join('\n') }).catch(() => {});
    }
    nLinks = await page.evaluate(() => document.querySelectorAll('header a, nav a, [role=banner] a, header button').length); await page.evaluate(installPanels); await rest();
  }; let nLinks = 0;
  const park = () => page.mouse.move(Math.round(W / 2), H - 4); const wait = (ms) => page.waitForTimeout(ms);
  const rest = async () => { await park(); await wait(150); await page.evaluate(() => { window.scrollTo(0, 0); return window.__sdp.keep(true); }); };
  const fresh = () => page.evaluate(() => window.__sdp.fresh());
  // open control i of the current list: the pointer first (a hover menu), then a click; the state is read when it holds still
  const settled = async () => { let last = await fresh(); for (let k = 0; k < 16; k += 1) { await wait(150); const now = await fresh(); if (await page.evaluate(() => window.__sdp.pending())) { last = now; continue; } if (now.texts === last.texts && JSON.stringify(now.box) === JSON.stringify(last.box)) return now; last = now; } return last; };
  const open = async (c, hoverOk = true) => { const pt = await page.evaluate((i) => window.__sdp.point(i), c.i); if (!pt) return null; await page.mouse.move(pt[0], pt[1]); if (hoverOk) { await wait(300); const h = await fresh(); if (h.texts >= 2) { const s = await settled(); return { by: 'hover', ...s }; } } if (c.goes) return null; await page.mouse.click(pt[0], pt[1]); await wait(300); if (await gone()) return null; const s = await settled(); return s.texts && !(await gone()) ? { by: 'click', ...s } : null; };
  const shot = async (name, box) => { const f = `panel-${W}-${name}.png`; const y = Math.max(0, box[1] - (await page.evaluate(() => scrollY))); await page.screenshot({ path: join(out, f), clip: { x: 0, y: 0, width: W, height: Math.min(H, Math.max(120, Math.ceil(y + box[3] + 12))) } }).catch(() => {}); return f; };
  const gone = () => page.evaluate(() => window.__sdp.left()).catch(() => true);
  // Escape, or the page again: a second click on the control re-opened backlinko's search box under the next panel
  const closed = async () => { if (await gone()) return false; await page.evaluate(() => window.__sdp.back()); await page.keyboard.press('Escape').catch(() => {}); await park(); await wait(350); if ((await fresh()).texts) return false; await wait(200); return !(await fresh()).texts; };
  await load(); const list = await page.evaluate(() => window.__sdp.controls(false));
  for (const [n0, c0] of list.slice(0, TOP).entries()) { if (n0 % parts !== part) continue;
    if (left() < 3000) { skipped.push(c0.label); continue; }
    let c = c0; const again = async () => { await load(); const l = await page.evaluate(() => window.__sdp.controls(false)); c = l.find((x) => x.i === c0.i && x.label === c0.label) || l.find((x) => x.label === c0.label); return c && open(c); };
    let p = null; try { p = await open(c); } catch { p = null; } if (!p) { silent.push(c0.label); if (!(await closed().catch(() => false)) && left() > 6000) await load(); await page.evaluate(() => window.__sdp.controls(false)); continue; }
    const base = slug(c0.label); const twins = list.slice(0, n0).filter((x) => slug(x.label) === base).length; const name = twins ? `${base}-${twins + 1}` : base;
    const e = { n: n0, W, label: c0.label, at: c0.at, by: p.by, box: p.box, picture: await shot(name, p.box), rows: p.rows, inside: [] }; panels.push(e);
    // the tabs and sub-menus inside, each against the open panel
    const subs = await page.evaluate(() => window.__sdp.controls(true)); const parentRest = () => page.evaluate(() => window.__sdp.keep());
    if (subs.length) {
      await parentRest(); let n = 0;
      for (const s of subs.slice(0, SUB)) {
        if (left() < 3000) { skipped.push(`${c0.label} › ${s.label}`); continue; }
        let q = null; try { q = await open(s, false); } catch { q = null; }
        if (!q) { // it may be behind the last one (a drawer that slid): open the panel again and try once
          if (n && ((await gone()) || !(await page.evaluate((i) => window.__sdp.point(i), s.i))) && left() > 9000 && await again()) { const l = await page.evaluate(() => window.__sdp.controls(true)); await parentRest(); const m = l.find((x) => x.label === s.label); if (m) q = await open(m, false).catch(() => null); subs.forEach((x) => { const y = l.find((z) => z.label === x.label); if (y) x.i = y.i; }); }
          if (!q) { if (s.open || !n) e.inside.push({ label: s.label, first: true }); continue; }
        }
        n += 1; e.inside.push({ label: s.label, box: q.box, picture: await shot(`${name}-${slug(s.label)}`, [0, 0, 0, Math.max(p.box[1] + p.box[3], q.box[1] + q.box[3])]), rows: q.rows });
        await parentRest(); // the next one is read against this state: a tab replaces it, an accordion adds to it
      }
      if (!(await closed())) { if (left() > 6000) await load(); else { skipped.push(...list.slice(n0 + 1, TOP).filter((x, j) => (n0 + 1 + j) % parts === part).map((x) => x.label)); break; } }
    } else if (!(await closed()) && left() > 6000) await load();
    await page.evaluate(() => window.__sdp.controls(false));
  }
  if (!part) skipped.push(...list.slice(TOP).map((c) => c.label)); await page.close().catch(() => {}); return { W, panels, silent, skipped };
}
const res = await Promise.all(widths.map(async (W) => {
  const parts = W >= 900 ? 2 : 1; const rs = await Promise.all(Array.from({ length: parts }, (_, k) => run(W, k, parts).catch((e) => ({ panels: [], silent: [], skipped: [], error: String(e.message || e).split('\n')[0].slice(0, 160) }))));
  const error = rs.map((r) => r.error).filter(Boolean)[0]; return { W, panels: rs.flatMap((r) => r.panels).sort((x, y) => x.n - y.n), silent: rs.flatMap((r) => r.silent), skipped: rs.flatMap((r) => r.skipped), ...(error ? { error } : {}) };
})); await browser.close();
writeFileSync(join(out, 'panels.json'), JSON.stringify({ _schema: 'stardust-lite/panels@1', _writtenAt: new Date().toISOString(), url, widths: res }, null, 1));
for (const r of res) console.log(`panels ${r.W}: ${r.error ? `FAILED in part — ${r.error}; ` : ''}${`${r.panels.length} opened (${r.panels.map((p) => `"${p.label}"${p.inside.length ? ` +${p.inside.length} inside` : ''}`).join(', ')})${r.silent.length ? `; nothing appeared for ${r.silent.map((s) => `"${s}"`).join(', ')}` : ''}${r.skipped.length ? `; NOT OPENED (time or count): ${r.skipped.map((s) => `"${s}"`).join(', ')}` : ''}`}`);
console.log(`panels: ${join(out, 'panels.json')} in ${((Date.now() - t00) / 1000).toFixed(1)} s`); process.exit(0);
