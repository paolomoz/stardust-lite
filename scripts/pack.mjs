#!/usr/bin/env node
// pack.mjs — the authoring pack of a measured page: everything needed to write the document and the CSS once, in one file. The brief's page
// head (fonts, colours, cap), then per section every visible text, picture and painted box in reading order with its position INSIDE the
// section and its type values at the base width, and beside it the same node's box at the other widths (`=` when unchanged, `—` when absent).
// Nodes that exist at another width only (a mobile menu, an art-directed picture) are listed after the section: a draft built from the base
// width drops them silently. bankofamerica (lab/opus-5-6): both models discarded the generated draft and wrote the page by hand; the reading
// before that took spec-view on every section at three widths, because the cards give value ranges and not positions.
// Before the sections: what the page DOES (menus, tabs, carousels, forms …), the fixed layers and the text of every hidden panel, from
// measure-page's extras-<W>.json. --icons <dir> writes the page's inline SVGs there, one file per drawing, and the svg rows name the file.
// Usage: node pack.mjs <measure-dir> [--widths 360,1440,2560] [--base 1440] [--out <file>] [--icons <dir>]   (default: <measure-dir>/PACK.md)
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { arg } from './common.mjs';

const dir = process.argv[2];
if (!dir || dir.startsWith('--') || !existsSync(dir)) { console.error('usage: pack.mjs <measure-dir> [--widths 360,1440,2560] [--base 1440] [--out <file>]'); process.exit(1); }
const widths = String(arg('--widths', '360,1440,2560')).split(',').map(Number).filter((w) => existsSync(join(dir, `spec-${w}.json`)));
if (!widths.length) { console.error(`pack: no spec-<W>.json in ${dir} (run measure-page)`); process.exit(1); }
const base = Number(arg('--base', widths.includes(1440) ? 1440 : widths[0]));
if (!widths.includes(base)) { console.error(`pack: no spec-${base}.json for the base width`); process.exit(1); }
const others = widths.filter((w) => w !== base); const out = typeof arg('--out', null) === 'string' ? arg('--out') : join(dir, 'PACK.md');
const specs = Object.fromEntries(widths.map((w) => [w, JSON.parse(readFileSync(join(dir, `spec-${w}.json`), 'utf8'))]));

const extras = Object.fromEntries(widths.map((w) => { try { return [w, JSON.parse(readFileSync(join(dir, `extras-${w}.json`), 'utf8'))]; } catch { return [w, null]; } }));
let panels = null; try { panels = JSON.parse(readFileSync(join(dir, 'panels.json'), 'utf8')); } catch { /* not opened: the hidden panels' texts only */ }
let missing = []; try { missing = (JSON.parse(readFileSync(join(dir, 'summary.json'), 'utf8')).notes || []).filter((n) => /^MISSING/.test(n)); } catch { /* no summary */ }
// the inline SVGs as icon files: one per drawing, named after its control; scripts and handlers never leave the page
const iconDir = typeof arg('--icons', null) === 'string' ? arg('--icons') : null; const icons = new Map(); const iconAt = {};
for (const w of widths) { iconAt[w] = []; for (const s of extras[w]?.svgs || []) { if (!s.svg) continue; const src = s.svg.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, '').replace(/\s(class|style|id|data-[\w-]+)="[^"]*"/g, (m, a) => (a === 'id' || a === 'style' || (a === 'class' && /<style/i.test(s.svg)) ? m : '')); if (!icons.has(src)) { const b0 = s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28) || 'icon'; let n = b0; for (let k = 2; [...icons.values()].includes(n); k += 1) n = `${b0}-${k}`; icons.set(src, n); } iconAt[w].push({ box: s.box, name: icons.get(src), colour: s.colour, tf: s.tf || '', sprite: /<use\b/.test(src) }); } }
if (iconDir && icons.size) { mkdirSync(iconDir, { recursive: true }); for (const [src, n] of icons) writeFileSync(join(iconDir, `${n}.svg`), `${/xmlns=/.test(src.slice(0, 400)) ? src : src.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')}\n`); }
const iconOf = (it) => iconAt[base].find((i) => i.box.every((v, j) => Math.abs(v - it.box[j]) < 2));

const MEDIA = ['img', 'video', 'svg', 'iframe', 'canvas'];
const clear = (c) => !c || c === 'transparent' || /^rgba\(.*, 0\)$/.test(c);
const hex = (c) => String(c || '').replace(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/g, (_, r, g, b, a) => `#${[r, g, b].map((x) => Number(x).toString(16).padStart(2, '0')).join('')}${a !== undefined && Number(a) < 1 ? `/${a}` : ''}`);
const fam = (ff) => String(ff || '').split(',')[0].replace(/["']/g, '').trim();
const border = (b) => { if (!b || /^(?:[^|]*rgba\([^)]*, 0\)[^|]*\|?)+$/.test(b)) return ''; const e = hex(b).split(' | '); return new Set(e).size === 1 ? e[0] : e.join(' | '); };
// a paint row that paints nothing (a transparent tab border, a wrapper with a padding only) is noise: 40 % of the rows on a tab list
const paints = (it) => !clear(it.bg) || it.bgi || border(it.border) || it.shadow;
const seen = (it, W) => it.box && it.box[2] > 1 && it.box[3] > 1 && it.box[0] + it.box[2] > 0 && it.box[0] < W && (it.k === 'paint' ? paints(it) : MEDIA.includes(it.k) || it.t);
const file = (s) => String(s || '').split(/[?#]/)[0].split('/').pop().slice(-60);
const keyOf = (it) => (it.k === 'paint' ? `p|${it.tag}.${it.cls}` : MEDIA.includes(it.k) ? `m|${it.k}|${file(it.src)}|${it.alt || ''}` : `t|${it.t}`);
// the same node at another width: the n-th occurrence of its key in the paired section
const index = (sec, W) => { const m = new Map(); for (const it of (sec?.items || []).filter((x) => seen(x, W))) { const k = keyOf(it); if (!m.has(k)) m.set(k, []); m.get(k).push(it); } return m; };
const twin = (W, i) => { const o = specs[W].secs; const s = specs[base].secs[i]; return o.length === specs[base].secs.length ? o[i] : o.find((x) => x.id === s.id) || null; };
const rel = (it, sec) => [it.box[0], it.box[1] - sec.box[1], it.box[2], it.box[3]].map(Math.round);
const at = (b) => `${b[0]},${b[1]} ${b[2]}×${b[3]}`;
const type = (it) => [`${it.fs}/${it.lh}`, it.fw, fam(it.ff), hex(it.c), it.tt && it.tt !== 'none' ? it.tt : '', it.ta && !['start', 'left'].includes(it.ta) ? it.ta : '', it.fst && it.fst !== 'normal' ? it.fst : '', it.ls && it.ls !== 'normal' ? `ls ${it.ls}` : ''].filter(Boolean).join(' ');
const desc = (it) => {
  if (it.k === 'paint') return `box ${it.tag}.${String(it.cls).split(' ')[0]}${clear(it.bg) ? '' : ` bg ${hex(it.bg)}`}${it.bgi ? ` image ${file(/url\("?([^")]+)/.exec(it.bgi)?.[1]) || it.bgi.slice(0, 80)}${it.bgs && !/^auto 0% 0%( repeat)?$/.test(it.bgs) ? ` (${it.bgs})` : ''}` : ''}${it.pad && it.pad !== '0px' ? ` pad ${it.pad}` : ''}${it.br ? ` radius ${it.br}` : ''}${border(it.border) ? ` border ${border(it.border)}` : ''}${it.shadow ? ` shadow ${hex(it.shadow)}` : ''}`;
  if (it.k === 'svg') { const i = iconOf(it); return `svg${i ? ` ${iconDir ? `${iconDir}/` : ''}${i.name}.svg colour ${hex(i.colour)}${i.tf ? ` transform ${i.tf}` : ''}${i.sprite ? ' (a sprite reference: redraw it)' : ''}` : ''}`; }
  if (MEDIA.includes(it.k)) return `${it.k} ${file(it.src)}${it.fit && it.fit !== 'fill' ? ` ${it.fit}` : ''}${it.alt ? ` alt "${it.alt}"` : ''}${it.broken ? ' BROKEN on the live page' : ''}`;
  return `${it.k} ${type(it)}${clear(it.bg) ? '' : ` bg ${hex(it.bg)}`}${it.pad && it.pad !== '0px' ? ` pad ${it.pad}` : ''}${it.href ? ` → ${it.href}` : ''} | ${it.t}`;
};

const L = []; const S = specs[base];
const brief = spawnSync(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), 'brief.mjs'), dir, '--widths', widths.join(','), '--base', String(base)], { encoding: 'utf8' });
if (brief.status) { console.error(`pack: brief failed\n${brief.stderr}`); process.exit(1); }
L.push(`# Authoring pack — ${S.url}`, '', brief.stdout.split('\n\n')[0], '', `Rows: \`x,y w×h\` with y from the section's top, at ${base}; then ${others.join(' and ')} (\`=\` same box, \`—\` not there; the type is repeated only where it changes). Pictures of the page: ${widths.map((w) => `live-${w}.png`).join(', ')}.`, '');
{ const E = extras[base]; if (missing.length) L.splice(2, 0, ...missing.map((m) => `**${m}**`), '');
  if (E) {
    const t = (l) => `${l.h ? `${l.h} ` : ''}${l.field ? `[${l.field}] ` : ''}${l.img ? `img ${file(l.img)} ` : ''}${l.t}${l.href ? ` → ${l.href}` : ''}`; const B = E.behaviours; const n = L.length;
    L.push(`Font smoothing: ${E.smoothing}.`, '', '## What the page does — each works on the built page or is a register row', '');
    if (B.menus.length) L.push(`- opens something: ${B.menus.map((m) => `"${m.label}" (${m.at}${m.open ? ', open at rest' : ''})`).join(', ')}`);
    for (const x of B.tabs) L.push(`- tabs at ${x.at}: ${x.tabs.map((y) => `"${y}"`).join(', ')}`);
    if (B.accordions.length) L.push(`- accordions: ${B.accordions.map((x) => `"${x.label}" (${x.at})`).join(', ')}`);
    for (const x of B.carousels) L.push(`- carousel at ${x.at}, ${x.box[2]}×${x.box[3]}${x.slides ? `, ${x.slides} slides` : ''}`);
    for (const x of B.forms) L.push(`- form at ${x.at}${x.shown ? '' : ' (hidden at rest)'}: ${x.method} ${x.action || '(no action: a script handles it)'} — ${x.fields.join(', ') || 'no field'} — "${x.submit}"`);
    for (const x of B.media) L.push(`- ${x.kind} at ${x.at}, ${x.box[2]}×${x.box[3]}${x.autoplay ? ', autoplay' : ''}: ${x.src}`);
    if (L.length === n + 4) L.push('- nothing found');
    for (const f of E.fixed) L.push('', `### Fixed layer ${f.sel} (${f.position}${f.inChrome ? ', the header or footer' : ', OUTSIDE the header, sections and footer'}) ${at(f.box)}${clear(f.bg) ? '' : ` bg ${hex(f.bg)}`}${f.bgi ? ` image ${f.bgi}` : ''}`, ...(f.inChrome ? [] : f.texts.map((x) => `- ${at(x.box)} | ${hex(x.type)}${x.href ? ` → ${x.href}` : ''} | ${x.t}`)));
    // the hidden panels at the base width, then those another width adds (a drawer whose links are the desktop menu's is not repeated)
    // the panels as they open (panels.mjs): boxes from the panel's corner, the type only where it changes; then the hidden texts nothing opened
    const known = new Set(); const bare = (t2) => String(t2 || '').toLowerCase().replace(/\W+/g, '');
    const opened = new Set(); const put = (rs, o) => { let last = ''; return rs.map((x) => { const y = x.type ? hex(x.type) : ''; const tt = y && y !== last ? ` ${y} |` : ''; if (y) last = y; opened.add(bare(x.t)); return `- ${at([x.box[0] - o[0], x.box[1] - o[1], x.box[2], x.box[3]].map(Math.round))} | ${x.k === 't' ? '' : `${x.k} `}${tt ? `${tt.trim()} ` : ''}${x.k === 'box' ? hex(x.t) : x.t}${x.href ? ` → ${x.href}` : ''}`; }); };
    for (const w of panels?.widths || []) {
      if (w.panels.length) L.push('', `### Opened at ${w.W} — build each as it opens; rows are \`x,y w×h\` from the panel's corner`);
      for (const p of w.panels) { const o = p.box; L.push('', `#### "${p.label}" (${p.at}, on ${p.by}) at ${w.W}: ${at(o.map(Math.round))} on the page, ${p.picture}`, ...put(p.rows.slice(0, 140), o)); if (p.rows.length > 140) L.push(`- … ${p.rows.length - 140} more rows in panels.json`); for (const q of p.inside) { if (q.first) { L.push('', `"${p.label}" › "${q.label}": what is listed above, open at first`); continue; } L.push('', `"${p.label}" › "${q.label}" adds (${q.picture}):`, ...put(q.rows.slice(0, 90), o)); } }
      { const src = [...new Set(w.panels.flatMap((p) => [p, ...p.inside]).flatMap((p) => p.rows || []).map((x) => x.src).filter(Boolean))].filter((u) => !L.some((l) => l.includes(u))); if (src.length) L.push('', `Pictures seen only in an open panel (not in media/, fetch what you use): ${src.join(' ')}`); }
      if (w.skipped.length) L.push('', `**Not opened at ${w.W} (time): ${w.skipped.map((x) => `"${x}"`).join(', ')}** — open them by hand.`);
    }
    for (const W of [base, ...others]) for (const p of extras[W]?.hidden || []) { const fresh = p.lines.filter((l) => !known.has(`${l.t}|${l.href || ''}`) && !opened.has(bare(l.t))); if (!fresh.length || (W !== base && fresh.length < p.lines.length * 0.2)) continue; p.lines.forEach((l) => known.add(`${l.t}|${l.href || ''}`)); L.push('', `### Hidden ${p.role}${panels ? ', never seen open' : ''}${p.opener ? ` behind "${p.opener}"` : ''}${W === base ? '' : ` (at ${W})`}${p.more ? ` — ${p.more} more lines in extras-${W}.json` : ''}`, ...(W === base && !panels ? p.lines : fresh).map((l) => `- ${t(l)}`)); }
    L.push('');
  } }
let rows = 0; let only = 0;
S.secs.forEach((s, i) => {
  const tw = Object.fromEntries(others.map((W) => [W, twin(W, i)])); const ix = Object.fromEntries(others.map((W) => [W, index(tw[W], W)])); const used = Object.fromEntries(others.map((W) => [W, new Map()]));
  L.push(`## ${i} ${s.id.slice(0, 60)} — ${base}: y${Math.round(s.box[1])} h${Math.round(s.box[3])} pad ${s.pad}${clear(s.bg) ? '' : ` bg ${hex(s.bg)}`}${others.map((W) => (tw[W] ? ` | ${W}: h${Math.round(tw[W].box[3])} pad ${tw[W].pad}` : ` | ${W}: —`)).join('')}`);
  const items = s.items.filter((it) => seen(it, base)).sort((a, b) => a.box[1] - b.box[1] || a.box[0] - b.box[0]);
  for (const it of items) {
    const b = rel(it, s); const k = keyOf(it);
    const cols = others.map((W) => { const n = used[W].get(k) || 0; used[W].set(k, n + 1); const o = ix[W].get(k)?.[n]; if (!o) return `${W} —`; const ob = rel(o, tw[W]); const same = ob.every((v, j) => Math.abs(v - b[j]) < 1); const t = it.k !== 'paint' && !MEDIA.includes(it.k) && type(o) !== type(it) ? ` (${type(o)})` : it.k === 'paint' && ['bg', 'bgi', 'bgs', 'pad', 'br', 'border', 'shadow'].some((f) => (o[f] || '') !== (it[f] || '')) ? ` (${desc(o).replace(/^box \S+ ?/, '') || 'no paint'})` : ''; return `${W} ${same ? '=' : at(ob)}${t}`; });
    L.push(`- ${at(b)} | ${cols.join(' | ')} | ${desc(it)}`); rows += 1;
  }
  for (const W of others) {
    const extra = [...ix[W].entries()].flatMap(([k, list]) => list.slice(used[W].get(k) || 0)).filter((it) => it.k !== 'paint').sort((a, b) => a.box[1] - b.box[1]);
    if (extra.length) { L.push(`  only at ${W}:`); for (const it of extra) { L.push(`  - ${at(rel(it, tw[W]))} | ${desc(it)}`); only += 1; } }
  }
  L.push('');
});
writeFileSync(out, `${L.join('\n')}\n`);
console.log(`pack: ${out} — ${S.secs.length} sections, ${rows} rows at ${base}, ${only} at another width only, ${icons.size} svg${iconDir ? ` → ${iconDir}/` : ''}, ${(Buffer.byteLength(L.join('\n')) / 1024).toFixed(0)} KB`);
