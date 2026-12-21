#!/usr/bin/env node
// Mahara course watcher. Reads watch/course-sources.json, pulls real free courses from the
// catalogs listed there, verifies every link answers, and appends the new ones to courses.json.
// No dependencies. Run once a day by .github/workflows/mahara-courses.yml, and safe to run
// by hand: `node watch/courses.mjs --dry` only reports what it would add.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const W = path.join(ROOT, 'watch');
const DRY = process.argv.includes('--dry');
const LIMIT = (() => { const i = process.argv.indexOf('--limit'); return i > 0 ? Math.max(1, +process.argv[i + 1] || 0) : null; })();
const UA = 'MaharaBot/1.0 (course watcher for mahara-gyu1.onrender.com; +https://mahara-gyu1.onrender.com)';
const GAP_MS = 1200;
const gap = () => new Promise((r) => setTimeout(r, GAP_MS));

const readJSON = (p, d) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return d; } };
const writeJSON = (p, v) => fs.writeFileSync(p, JSON.stringify(v, null, 1) + '\n');

const cfg = readJSON(path.join(W, 'course-sources.json'), { sources: [], limits: {} });
const lim = { maxTotal: 240, maxPerRun: 10, minMinutes: 30, maxMinutes: 1200, levels: ['beginner', 'intermediate'], ...(cfg.limits || {}) };
const courses = readJSON(path.join(ROOT, 'courses.json'), []);
const state = readJSON(path.join(W, 'course-state.json'), { runs: [] });

// a link is the identity of a course: strip the query string and any trailing slash
const clean = (u) => { try { const x = new URL(String(u)); return x.origin + x.pathname.replace(/\/+$/, '') + '/'; } catch { return String(u || '').trim(); } };
const ukey = (u) => clean(u).toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '');
const tkey = (t) => String(t || '').toLowerCase().replace(/[\s\-_–—:,.()]+/g, ' ').trim();

const haveUrl = new Set(courses.map((c) => ukey(c.u)));
const haveTitle = new Set(courses.map((c) => tkey([].concat(c.n)[0])));

async function get(url, timeoutMs = 25000) {
 const ctl = new AbortController();
 const t = setTimeout(() => ctl.abort(), timeoutMs);
 try {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json,text/html;q=0.9' }, redirect: 'follow', signal: ctl.signal });
  const text = await r.text();
  return { ok: r.ok, status: r.status, url: r.url, text };
 } catch (e) {
  return { ok: false, status: 0, url, text: '', error: String(e.message || e).slice(0, 120) };
 } finally { clearTimeout(t); }
}

const results = { checked: 0, ok: 0, candidates: 0, verified: 0, added: [], skipped: { deadLink: 0, duplicate: 0, capped: 0, errors: [] } };

// --- source: the Microsoft Learn catalog (published as JSON for client use) ---------------
function fromMsLearn(src, data) {
 const items = [...(data.learningPaths || []), ...(data.courses || [])];
 const out = [];
 for (const it of items) {
  const subjects = (it.subjects || []).map(String);
  const rule = src.tracks.find((r) => r.subjects.some((s) => subjects.includes(s)));
  if (!rule) continue;
  const levels = (it.levels || []).map(String);
  if (!levels.some((l) => lim.levels.includes(l))) continue;
  const roles = (it.roles || []).map(String);
  if (lim.roles && lim.roles.length && !roles.some((r) => lim.roles.includes(r))) continue;
  const products = (it.products || []).map(String);
  if ((lim.excludeProducts || []).some((p) => products.includes(p))) continue;
  if (lim.products && lim.products.length && (!products.length || !products.every((p) => lim.products.includes(p)))) continue;
  const mins = +it.duration_in_minutes || 0;
  if (mins < lim.minMinutes || mins > lim.maxMinutes) continue;
  const title = String(it.title || '').trim();
  if (!title || !it.url) continue;
  if (lim.excludeTitle && new RegExp(lim.excludeTitle, 'i').test(title)) continue;
  out.push({
   track: rule.track,
   title: title.slice(0, 150),
   url: clean(it.url),
   minutes: mins,
   level: levels.includes('beginner') ? 'b' : levels.includes('intermediate') ? 'i' : 'a',
   popularity: +it.popularity || 0,
   uid: String(it.uid || ''),
  });
 }
 return out;
}

const BUILDERS = { 'mslearn-catalog': fromMsLearn };

// --- pick a few per run, spread across tracks so one subject cannot take the whole batch ---
function pick(cands, max) {
 const byTrack = new Map();
 for (const c of cands) {
  if (haveUrl.has(ukey(c.url))) { results.skipped.duplicate++; continue; }
  if (haveTitle.has(tkey(c.title))) { results.skipped.duplicate++; continue; }
  const list = byTrack.get(c.track) || [];
  if (list.some((x) => ukey(x.url) === ukey(c.url) || tkey(x.title) === tkey(c.title))) continue;
  list.push(c);
  byTrack.set(c.track, list);
 }
 for (const list of byTrack.values()) list.sort((a, b) => b.popularity - a.popularity || a.minutes - b.minutes);
 const tracks = [...byTrack.keys()];
 const chosen = [];
 let round = 0;
 while (chosen.length < max) {
  let moved = false;
  for (const t of tracks) {
   const list = byTrack.get(t);
   if (list && list[round]) { chosen.push(list[round]); moved = true; if (chosen.length >= max) break; }
  }
  if (!moved) break;
  round++;
 }
 return chosen;
}

for (const src of cfg.sources || []) {
 const build = BUILDERS[src.type];
 if (!build) { results.skipped.errors.push(`${src.id}: unknown source type ${src.type}`); continue; }
 results.checked++;
 const r = await get(src.url, 60000);
 if (!r.ok) { results.skipped.errors.push(`${src.id}: fetch failed ${r.error || 'http ' + r.status}`); continue; }
 let data;
 try { data = JSON.parse(r.text); } catch (e) { results.skipped.errors.push(`${src.id}: bad json`); continue; }
 results.ok++;
 const cands = build(src, data);
 results.candidates += cands.length;
 const room = Math.max(0, Math.min(src.maxPerRun || lim.maxPerRun, lim.maxTotal - courses.length - results.added.length));
 if (!room) { results.skipped.capped++; continue; }
 for (const c of pick(cands, LIMIT ? Math.min(LIMIT, room) : room)) {
  await gap();
  const v = await get(c.url);
  if (!v.ok || v.status !== 200) { results.skipped.deadLink++; results.skipped.errors.push(`${c.url} -> ${v.status || v.error}`); continue; }
  results.verified++;
  const entry = {
   t: c.track,
   p: src.provider,
   n: c.title,
   u: c.url,
   f: 1,
   pc: 0,
   l: 'en',
   lv: c.level,
   h: Math.max(1, Math.round(c.minutes / 60)),
   note: 'أُضيف تلقائيًا من كتالوج ' + src.provider,
  };
  results.added.push(entry);
  haveUrl.add(ukey(entry.u));
  haveTitle.add(tkey(entry.n));
 }
}

if (!DRY && results.added.length) {
 courses.push(...results.added);
 writeJSON(path.join(ROOT, 'courses.json'), courses);
}

if (!DRY) {
 state.runs = [{ at: new Date().toISOString(), added: results.added.map((c) => ({ t: c.t, n: c.n, u: c.u })), checked: results.checked, ok: results.ok, candidates: results.candidates, verified: results.verified, errors: results.skipped.errors.slice(0, 20) }, ...(state.runs || [])].slice(0, 30);
 state.total = courses.length;
 writeJSON(path.join(W, 'course-state.json'), state);
}

console.log('[courses] ' + JSON.stringify({ dry: DRY, sourcesChecked: results.checked, sourcesOk: results.ok, candidates: results.candidates, verified: results.verified, added: results.added.length, deadLink: results.skipped.deadLink, duplicate: results.skipped.duplicate, total: courses.length, errors: results.skipped.errors.slice(0, 8) }));
if (DRY) for (const c of results.added) console.log('[would add]', c.t, '|', c.n, '|', c.u);
