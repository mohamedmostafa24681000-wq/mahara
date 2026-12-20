'use strict';
// Bounded ramp load test. No dependencies. Measures p50/p95/p99, rps, error rate per concurrency level.
// usage: node loadtest.js --base http://localhost:3100 --levels 1,2,4,8,16,32 --per 40 [--mix default|read|static]
const httpMod = require('node:http');
const httpsMod = require('node:https');
const { URL } = require('node:url');

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => {
  if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : '1']);
  return a;
}, []));
const BASE = new URL(args.base || 'http://localhost:3100');
const LEVELS = (args.levels || '1,2,4,8,16,32').split(',').map(Number);
const PER = +(args.per || 40);
const MIXNAME = args.mix || 'session';
const MOD = BASE.protocol === 'https:' ? httpsMod : httpMod;
const PORT = BASE.port || (BASE.protocol === 'https:' ? 443 : 80);

// A realistic session mix: one page load (html+css+js) plus the API calls the app makes on boot,
// plus the page-specific read (community / journey / leaderboard), plus a few detail reads.
const MIX = {
  session: [
    ['/index.html', 3],
    ['/style.css', 3],
    ['/app.js', 3],
    ['/api/catalog', 6],
    ['/api/exam/plan', 4],
    ['/api/me', 4],
    ['/api/community', 4],
    ['/api/journey', 3],
    ['/api/leaderboard', 2],
    ['/api/community?t=data', 2],
    ['/api/community?t=english', 1],
  ],
  api: [
    ['/api/catalog', 6], ['/api/exam/plan', 3], ['/api/community', 4], ['/api/journey', 3],
    ['/api/me', 3], ['/api/leaderboard', 2],
  ],
  static: [['/index.html', 2], ['/style.css', 3], ['/app.js', 3]],
};
const mix = MIX[MIXNAME] || MIX.session;
const pick = () => {
  const total = mix.reduce((a, m) => a + m[1], 0);
  let r = Math.random() * total;
  for (const m of mix) { r -= m[1]; if (r <= 0) return m[0]; }
  return mix[0][0];
};

function one(path, agent) {
  return new Promise((resolve) => {
    const t0 = process.hrtime.bigint();
    const req = MOD.request({
      host: BASE.hostname, port: PORT, path, method: 'GET', agent,
      headers: { 'accept-encoding': 'identity', connection: 'keep-alive' },
    }, (res) => {
      let n = 0;
      res.on('data', (c) => { n += c.length; });
      res.on('end', () => resolve({ path, ms: Number(process.hrtime.bigint() - t0) / 1e6, code: res.statusCode, bytes: n }));
      res.on('error', (e) => resolve({ path, ms: Number(process.hrtime.bigint() - t0) / 1e6, code: 0, err: e.code || 'res' }));
    });
    req.on('error', (e) => resolve({ path, ms: Number(process.hrtime.bigint() - t0) / 1e6, code: 0, err: e.code || 'req' }));
    req.end();
  });
}

const q = (arr, p) => { if (!arr.length) return null; const s = [...arr].sort((a, b) => a - b); return +s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))].toFixed(1); };

async function level(c, n) {
  const agent = new MOD.Agent({ keepAlive: true, maxSockets: c, maxFreeSockets: c });
  const out = [];
  let issued = 0;
  const t0 = process.hrtime.bigint();
  await Promise.all(Array.from({ length: c }, async () => {
    while (issued < n) { issued++; out.push(await one(pick(), agent)); }
  }));
  const wall = Number(process.hrtime.bigint() - t0) / 1e9;
  agent.destroy();
  const lat = out.filter((r) => r.code).map((r) => r.ms);
  const errs = out.filter((r) => !r.code || r.code >= 500);
  const byPath = {};
  for (const r of out) {
    const b = byPath[r.path] || (byPath[r.path] = { n: 0, lat: [], err: 0 });
    b.n++; b.lat.push(r.ms); if (!r.code || r.code >= 500) b.err++;
  }
  for (const k of Object.keys(byPath)) {
    const b = byPath[k];
    byPath[k] = { n: b.n, p50: q(b.lat, 50), p95: q(b.lat, 95), err: b.err };
  }
  return {
    concurrency: c, requests: out.length, wallSec: +wall.toFixed(2), rps: +(out.length / wall).toFixed(2),
    p50: q(lat, 50), p95: q(lat, 95), p99: q(lat, 99), max: lat.length ? +Math.max(...lat).toFixed(1) : null,
    errors: errs.length, errorRate: +(errs.length / out.length * 100).toFixed(1),
    errCodes: [...new Set(errs.map((e) => e.code || e.err))],
    byPath,
  };
}

(async () => {
  const results = [];
  for (const c of LEVELS) {
    const r = await level(c, PER);
    results.push(r);
    console.error(`c=${c} rps=${r.rps} p50=${r.p50} p95=${r.p95} p99=${r.p99} err=${r.errorRate}%`);
    await new Promise((res) => setTimeout(res, 1500)); // breathe between levels
  }
  console.log(JSON.stringify({ base: BASE.href, mix: MIXNAME, per: PER, results }, null, 1));
})();
