#!/usr/bin/env node
// Mahara opportunity watcher. Reads watch/sources.json, checks each official source,
// updates opps.json, and writes watch/state.json + watch/queue.json.
// No dependencies. Run by .github/workflows/mahara-watch.yml once a day.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.resolve(import.meta.dirname, '..');
const W = path.join(ROOT, 'watch');
const ARGS = new Set(process.argv.slice(2));
const DRY = ARGS.has('--dry');
const ONLY = (() => { const i = process.argv.indexOf('--only'); return i > 0 ? process.argv[i + 1] : null; })();
const UA = 'Mozilla/5.0 (compatible; MaharaBot/1.0; +https://mahara-gyu1.onrender.com)';
const TODAY = new Date().toISOString().slice(0, 10);
const sha = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);

const readJSON = (p, d) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return d; } };
const writeJSON = (p, v) => fs.writeFileSync(p, JSON.stringify(v, null, 1) + '\n');

const sources = readJSON(path.join(W, 'sources.json'), { sources: [] }).sources;
const opps = readJSON(path.join(ROOT, 'opps.json'), { v: 1, rows: [] });
const state = readJSON(path.join(W, 'state.json'), { sources: {}, runs: [] });
const queue = readJSON(path.join(W, 'queue.json'), { items: [] });

const htmlToText = (h) => h
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"')
  .replace(/\s+/g, ' ')
  .trim();

async function get(url, timeoutMs = 20000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml' }, redirect: 'follow', signal: ctl.signal });
    const body = await r.text();
    return { ok: r.ok, status: r.status, url: r.url, text: htmlToText(body), html: body };
  } catch (e) {
    return { ok: false, status: 0, url, text: '', error: String(e.message || e).slice(0, 120) };
  } finally { clearTimeout(t); }
}

const has = (text, list) => (list || []).some((w) => text.includes(w.toLowerCase()));
const norm = (s) => String(s || '').toLowerCase();
const dateFrom = (text, rx) => {
  if (!rx) return null;
  const m = new RegExp(rx, 'i').exec(text);
  if (!m) return null;
  const months = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const d = +m[1], mon = months[norm(m[2]).slice(0, 3)], y = +m[3];
  if (!d || !mon || !y) return null;
  const iso = `${y}-${String(mon).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return iso >= TODAY ? iso : null;
};

const results = { checked: 0, ok: 0, unreachable: 0, changed: [], opened: [], closed: [], candidates: 0, queued: 0, errors: [] };

for (const src of sources) {
  if (ONLY && src.id !== ONLY) continue;
  results.checked++;
  const st = state.sources[src.id] || { lastSeenAt: null, lastOkAt: null, misses: 0 };
  const r = await get(src.url);
  const now = new Date().toISOString();
  if (!r.ok || r.text.length < 200) {
    st.misses = (st.misses || 0) + 1;
    st.lastError = r.error || ('http ' + r.status);
    st.lastMissAt = now;
    state.sources[src.id] = st;
    results.unreachable++;
    results.errors.push(`${src.id}: ${st.lastError}`);
    continue;
  }
  results.ok++;
  st.misses = 0;
  st.lastOkAt = now;
  st.lastError = null;
  const text = norm(r.text);
  const h = sha(r.text);
  const changed = st.hash && st.hash !== h;
  st.hash = h;
  st.lastSeenAt = now;
  state.sources[src.id] = st;
  if (changed) results.changed.push(src.id);

  // 1) update the row this source owns, if any
  const row = opps.rows.find((o) => o.src === src.id);
  if (row) {
    // Strong signal only: a phrase that says this intake is open right now.
    // Broad wording such as "apply" or "submit your application" appears on pages
    // with nothing open, so it never publishes anything: it asks for a decision.
    const open = has(text, src.open);
    const closed = has(text, src.closed);
    const weak = has(text, src.maybe);
    const dl = dateFrom(r.text, src.deadline);
    const was = row.state;
    if (open && !closed) { row.state = 'open'; row.open = 1; if (dl) row.dl = dl; if (was !== 'open') results.opened.push(src.id); }
    else if (closed && !open) { if (row.state === 'open') { row.state = 'follow'; row.open = 0; results.closed.push(src.id); } }
    // weak wording on a watched row is not a decision for anyone: the row keeps its state and
    // verifiedAt below tells the truth. Nothing is queued.
    else if (weak && row.state !== 'open') { if (DRY) console.log(`[weak] ${src.id} apply-style wording, intake not stated`); }
    row.verifiedAt = TODAY;
    if (DRY) console.log(`[row] ${src.id} strong=${open} closed=${closed} weak=${weak} dl=${dl || '-'} state=${was}->${row.state}`);
  }

  // 2) discover candidates on listing pages
  if (src.list && changed) {
    const anchors = [...r.html.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]{2,120}?)<\/a>/gi)]
      .map((m) => ({ href: m[1], label: htmlToText(m[2]) }))
      .filter((a) => a.label && new RegExp(src.list, 'i').test(a.label))
      .slice(0, 8);
    results.candidates += anchors.length;
    for (const a of anchors) {
      const url = new URL(a.href, src.url).href;
      const key = `${src.id}:${sha(url)}`;
      if (opps.rows.some((o) => o.key === key) || queue.items.some((q) => q.key === key)) continue;
      const d = await get(url);
      const dt = norm(d.text);
      const open = d.ok && has(dt, src.open) && !has(dt, src.closed);
      const dl = dateFrom(d.text, src.deadline);
      const item = {
        key, src: src.id, url, title: a.label, track: src.track || 'prog',
        org: src.org, foundAt: TODAY,
        why: open ? (dl ? `open, deadline ${dl}` : 'open, no stated deadline') : `unclear: ${d.ok ? (has(dt, src.closed) ? 'page says closed' : 'no open-intake wording on the detail page') : 'detail page ' + (d.status || d.error)}`,
      };
      if (open) {
        opps.rows.push({
          id: `${src.id}-${sha(url).slice(0, 6)}`, key, src: src.id, t: item.track,
          title: [a.label, a.label], org: src.org, u: url, loc: src.loc || ['مصر', 'Egypt'],
          paid: ['غير مذكور', 'Not stated'], dur: ['غير مذكور', 'Not stated'],
          req: ['', ''], desc: ['', ''], note: null, state: 'open', open: 1,
          rolling: dl ? 0 : 1, dl: dl || null, cid: 0, firstSeen: TODAY, verifiedAt: TODAY, archived: 0,
        });
        results.opened.push(item.key);
        if (DRY) console.log(`[new] ${a.label} -> ${url}`);
      } else {
        // a candidate we cannot confirm as open is not a question for the user: skip it and
        // let a later run pick it up when the page actually says the intake is open.
        if (DRY) console.log(`[skip] ${a.label} (${item.why})`);
      }
    }
  }
}

opps.updated = new Date().toISOString();
state.lastRunAt = state.lastRunAt || null;
state.runs = [{ at: new Date().toISOString(), ...results, changed: results.changed, opened: results.opened, closed: results.closed }, ...(state.runs || [])].slice(0, 30);
state.lastRun = state.runs[0];
if (results.ok > 0) state.lastGoodRunAt = state.runs[0].at;

const unreachable = Object.entries(state.sources).filter(([, v]) => (v.misses || 0) >= 7).map(([k]) => k);

if (!DRY) {
  writeJSON(path.join(ROOT, 'opps.json'), opps);
  writeJSON(path.join(W, 'state.json'), state);
  writeJSON(path.join(W, 'queue.json'), queue);
}
console.log(JSON.stringify({ dry: DRY, checked: results.checked, ok: results.ok, unreachable: results.unreachable, changed: results.changed, opened: results.opened, closed: results.closed, queued: results.queued, unreachableFor7Days: unreachable }, null, 1));
if (process.env.GITHUB_OUTPUT) {
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `unreachable=${unreachable.join(',')}\nqueued=${results.queued}\nopened=${results.opened.length}\n`);
}
if (results.ok === 0) { console.error('every source failed'); process.exit(1); }
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml' }, redirect: 'follow', signal: ctl.signal });
    const body = await r.text();
    return { ok: r.ok, status: r.status, url: r.url, text: htmlToText(body), html: body };
  } catch (e) {
    return { ok: false, status: 0, url, text: '', error: String(e.message || e).slice(0, 120) };
  } finally { clearTimeout(t); }
}

const has = (text, list) => (list || []).some((w) => text.includes(w.toLowerCase()));
const norm = (s) => String(s || '').toLowerCase();
const dateFrom = (text, rx) => {
  if (!rx) return null;
  const m = new RegExp(rx, 'i').exec(text);
  if (!m) return null;
  const months = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const d = +m[1], mon = months[norm(m[2]).slice(0, 3)], y = +m[3];
  if (!d || !mon || !y) return null;
  const iso = `${y}-${String(mon).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return iso >= TODAY ? iso : null;
};

const results = { checked: 0, ok: 0, unreachable: 0, changed: [], opened: [], closed: [], candidates: 0, queued: 0, errors: [] };

for (const src of sources) {
  if (ONLY && src.id !== ONLY) continue;
  results.checked++;
  const st = state.sources[src.id] || { lastSeenAt: null, lastOkAt: null, misses: 0 };
  const r = await get(src.url);
  const now = new Date().toISOString();
  if (!r.ok || r.text.length < 200) {
    st.misses = (st.misses || 0) + 1;
    st.lastError = r.error || ('http ' + r.status);
    st.lastMissAt = now;
    state.sources[src.id] = st;
    results.unreachable++;
    results.errors.push(`${src.id}: ${st.lastError}`);
    continue;
  }
  results.ok++;
  st.misses = 0;
  st.lastOkAt = now;
  st.lastError = null;
  const text = norm(r.text);
  const h = sha(r.text);
  const changed = st.hash && st.hash !== h;
  st.hash = h;
  st.lastSeenAt = now;
  state.sources[src.id] = st;
  if (changed) results.changed.push(src.id);

  // 1) update the row this source owns, if any
  const row = opps.rows.find((o) => o.src === src.id);
  if (row) {
    // Strong signal only: a phrase that says this intake is open right now.
    // Broad wording such as "apply" or "submit your application" appears on pages
    // with nothing open, so it never publishes anything: it asks for a decision.
    const open = has(text, src.open);
    const closed = has(text, src.closed);
    const weak = has(text, src.maybe);
    const dl = dateFrom(r.text, src.deadline);
    const was = row.state;
    if (open && !closed) { row.state = 'open'; row.open = 1; if (dl) row.dl = dl; if (was !== 'open') results.opened.push(src.id); }
    else if (closed && !open) { if (row.state === 'open') { row.state = 'follow'; row.open = 0; results.closed.push(src.id); } }
    else if (weak && row.state !== 'open') {
      const key = `${src.id}:row`;
      if (!queue.items.some((q) => q.key === key)) {
        queue.items.push({ key, src: src.id, url: src.url, title: (row.title && row.title[1]) || row.id, track: row.t, org: src.org, foundAt: TODAY,
          why: 'the page uses apply-style wording but never says the intake is open; needs a human look' });
        results.queued++;
      }
    }
    row.verifiedAt = TODAY;
    if (DRY) console.log(`[row] ${src.id} strong=${open} closed=${closed} weak=${weak} dl=${dl || '-'} state=${was}->${row.state}`);
  }

  // 2) discover candidates on listing pages
  if (src.list && changed) {
    const anchors = [...r.html.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]{2,120}?)<\/a>/gi)]
      .map((m) => ({ href: m[1], label: htmlToText(m[2]) }))
      .filter((a) => a.label && new RegExp(src.list, 'i').test(a.label))
      .slice(0, 8);
    results.candidates += anchors.length;
    for (const a of anchors) {
      const url = new URL(a.href, src.url).href;
      const key = `${src.id}:${sha(url)}`;
      if (opps.rows.some((o) => o.key === key) || queue.items.some((q) => q.key === key)) continue;
      const d = await get(url);
      const dt = norm(d.text);
      const open = d.ok && has(dt, src.open) && !has(dt, src.closed);
      const dl = dateFrom(d.text, src.deadline);
      const item = {
        key, src: src.id, url, title: a.label, track: src.track || 'prog',
        org: src.org, foundAt: TODAY,
        why: open ? (dl ? `open, deadline ${dl}` : 'open, no stated deadline') : `unclear: ${d.ok ? (has(dt, src.closed) ? 'page says closed' : 'no open-intake wording on the detail page') : 'detail page ' + (d.status || d.error)}`,
      };
      if (open) {
        opps.rows.push({
          id: `${src.id}-${sha(url).slice(0, 6)}`, key, src: src.id, t: item.track,
          title: [a.label, a.label], org: src.org, u: url, loc: src.loc || ['مصر', 'Egypt'],
          paid: ['غير مذكور', 'Not stated'], dur: ['غير مذكور', 'Not stated'],
          req: ['', ''], desc: ['', ''], note: null, state: 'open', open: 1,
          rolling: dl ? 0 : 1, dl: dl || null, cid: 0, firstSeen: TODAY, verifiedAt: TODAY, archived: 0,
        });
        results.opened.push(item.key);
        if (DRY) console.log(`[new] ${a.label} -> ${url}`);
      } else {
        queue.items.push(item);
        results.queued++;
        if (DRY) console.log(`[queue] ${a.label} (${item.why})`);
      }
    }
  }
}

opps.updated = new Date().toISOString();
state.lastRunAt = state.lastRunAt || null;
state.runs = [{ at: new Date().toISOString(), ...results, changed: results.changed, opened: results.opened, closed: results.closed }, ...(state.runs || [])].slice(0, 30);
state.lastRun = state.runs[0];
if (results.ok > 0) state.lastGoodRunAt = state.runs[0].at;

const unreachable = Object.entries(state.sources).filter(([, v]) => (v.misses || 0) >= 7).map(([k]) => k);

if (!DRY) {
  writeJSON(path.join(ROOT, 'opps.json'), opps);
  writeJSON(path.join(W, 'state.json'), state);
  writeJSON(path.join(W, 'queue.json'), queue);
}
console.log(JSON.stringify({ dry: DRY, checked: results.checked, ok: results.ok, unreachable: results.unreachable, changed: results.changed, opened: results.opened, closed: results.closed, queued: results.queued, unreachableFor7Days: unreachable }, null, 1));
if (process.env.GITHUB_OUTPUT) {
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `unreachable=${unreachable.join(',')}\nqueued=${results.queued}\nopened=${results.opened.length}\n`);
}
if (results.ok === 0) { console.error('every source failed'); process.exit(1); }
