# How the opportunities catalog keeps itself current

Notes for whoever touches this next. Every claim here was learned the hard way.

## 1. The site refreshes the catalog, not GitHub

GitHub Actions scheduled workflows **never fire in this repo**. Proven with a throwaway
probe workflow on a ten-minute cron: zero runs across two due slots, and the repo has
never had a single run with `event=schedule` — while the workflow file is valid, the
workflow is `active`, `main` is the default branch, the repo is not archived, and Actions
reports operational. Manual `workflow_dispatch` works fine, so the file is not the problem.

What actually refreshes the data:

- `server.js` runs `watch/watch.mjs` **in-process** when the last completed check is older
  than `HEAL_MS` (6 hours), and 20 seconds after boot if that is already true.
- `/api/health` → `opps` block: `lastCheck`, `checkAgeSec`, `rows`, `sourcesChecked`,
  `sourcesReachable`, `runId` (`site-selfcheck` when the site ran it), `alarm`
  (`ok` | `check_stale` | `catalog_empty`).
- `alarm: check_stale` means no completed check in 26 hours. Content age never alarms.

Do not describe the page as "updating on a schedule from GitHub". It updates itself.

## 2. Durable state lives in the database, and the backup has a WAL trap

`opps.json` in the image is only a starting point. After every sweep the server saves the
applied catalog and the watcher state into a `kv` table (`opps_catalog`, `watch_state`),
and on boot `restoreDurable()` writes them back to disk **only when the database copy is
newer than the file in the image**. The database is what the private backup carries.

The trap: SQLite runs in **WAL mode**. Writes land in `mehara.db-wal`; the main file's
size and modification time do not move. `backup.js` decides whether to save by comparing
a signature — it must watch **both** `mehara.db` and `mehara.db-wal`. When it watched only
the main file, snapshots silently stopped covering new writes while still logging
`[backup] saved`. The snapshot content was never the problem: `VACUUM INTO` does capture
WAL content. Only the trigger was.

If you ever simplify that signature back to the main file alone, the backup becomes
theatre again.

**And a save only happens when the signature moves.** That is deliberate: a quiet site has
nothing to write. The trap in the other direction is the alarm: it used to fire on
`lastSaveAgoSec > 900`, which on an idle site reads as an outage while every part of the
backup is healthy (Dec 20, 2026: one save 19 s after boot, then nothing for 26 min and
`alarm: backup_save_stale` with `lastError` empty). Health now reads:

- `unsavedAgoSec` — how long a database change has waited for a save. `> 900` is the only
  thing that raises `backup_save_stale`. `null` means the snapshot already matches the
  database, which is the normal state of an idle site, however long ago the last save was.
- `probeOk` / `probeAgoSec` — a read-only GET of the same contents endpoint every 5 min.
  A dead token or an API the site cannot reach turns `backup_save_failing` even when there
  is nothing to save. It never writes, so it cannot bloat the repo.
- `saves === 0` after 5 min up is still `backup_save_stale`: a process that never saved once
  is broken.

`lastSaveAgoSec` is informational now. Do not make it an alarm condition again; on a site
nobody is using it grows for hours by design.

After every completed sweep the server calls `BKR.flush()` so a fresh snapshot lands even if
the sweep changed nothing, and `ok`/`lastError` prove the write path end to end.

## 3. The hourly pull merges, never overwrites

`pullOpps()` fetches `opps.json` from GitHub every hour (and 90 s after boot). If the file's
`lastCheck` is **older** than what the site holds, it may add rows and touch nothing else:
no overwrite, no archive, and it does **not** copy the file's `lastCheck` over the newer
one. Copying it was a real bug — it faked staleness, dropped freshness from 12:17 to 04:13,
and triggered a sweep nobody asked for. If the file is newer or equal, it applies normally
with prune and saves the catalog.

## 4. Editing files on GitHub through the web editor: delete, then create

The per-file editor **appends**. Select-all-then-paste leaves the old content in place,
which once produced a doubled `server.js`. The reliable route:

1. Open `/<repo>/delete/main/<path>`, commit the deletion.
2. Open `/new/main?filename=<path>`, paste the whole local file into the empty box, commit.
3. Verify the committed bytes against the local file by sha256 (contents API, decode base64)
   **before** deploying. Length is not enough; Arabic text makes byte size and character
   count differ.

## 5. Hashed assets, service workers and phones

- `style.css` and `app.js` are served under hashed names (`ASSETV` sha1 prefix), and
  `sw.js` caches them.
- **Bump the cache name in `sw.js`** (`mh-vN-YYYYMMDD`) on any deploy that changes
  `app.js` or `style.css`, or returning phones keep the old bundle.
  Treat the bump as a deploy step, not a nicety: it goes in the same commit as the
  change, and the deploy is not done until the live `/sw.js` serves the new name.
- The install prompt is a strip in the page flow — first child of `main`, under the header —
  never a fixed overlay. It must not cover a card, a badge or a count. Dismissing it leaves
  a one-line link that reopens it.

## 6. Deploying

Auto-deploy is **off**. Push, then Render → Manual Deploy → Deploy latest commit. "Live" on
the dashboard is not evidence that the committed code runs: check the deploy's commit sha
and then the live behaviour. Deploys start a fresh container, so the disk copy of
`opps.json` resets to the image; the database restore is what keeps the site's own checks.

## 7. Being a polite crawler

The watcher fetches one source at a time with a 1.2 s gap, sends
`MaharaBot/1.0 (+https://mahara-gyu1.onrender.com)`, and backs a source off until midnight
UTC on `429` or `403`. The run line in the log names every backed-off source:

```
[opps] selfcheck log { "checked": 17, "ok": 16, "unreachable": 1, "skippedBackoff": 1,
  "backedOff": [ "valeo-git (http 429, backed off until ...Z)" ], "changed": [...],
  "opened": [], "closed": [], "queued": 0 }
```

## 8. Known facts worth not re-learning

- `mcit.gov.eg` and `itida.gov.eg` refuse Node clients (`ECONNRESET` from both `fetch` and
  the `https` module) while `curl` and a browser read them fine. The `mcit` source was
  dropped for that reason; its row stays with a note that registration is announced
  through ITIDA and NTI.
- Valeo's Workday answers `429` regularly and is backed off daily. That is expected.
- Rows carry `state` (`open` / `follow`) and `verifiedAt`. A row we cannot verify keeps its
  last verified date and is never queued as a question.

## 9. Proving it still works

- Health: `curl -s https://mahara-gyu1.onrender.com/api/health | jq .opps`
- A sweep: wait for `lastCheck` to move, or restart the service after the 6 h mark.
- Durability: put a fixture source in a temp copy, let the sweep publish a row, then restart
  against the same database with the old `opps.json` restored and confirm the row survives.
  Never put a fixture in the public catalog.

## 10. Offline

The site is meant to open and work with no connection.

- `sw.js` caches the shell: every page, the hashed `style.*.css` / `app.*.js` this deploy serves, the
  icons, the covers and the three JSON files. It deliberately does **not** intercept `/api/`: a dead
  connection has to reach the page as a connection error, because that is what `offline.js` listens for.
- `offline.js` (loaded by the server's HTML rewrite, before `app.js`) replaces `window.fetch` for
  `/api/`. Reads are network-first and the last good answer is kept in IndexedDB; when the network
  fails, the cached body is served. `/api/me` is cached the same way, so a signed-in user stays signed
  in offline. The daily exam set falls back to the cached `/api/exam/bank`.
- Writes go to an outbox when the connection is down (or when the request fails): each carries an
  `x-op-id`. The server stores the first response for that id in the `ops` table and replays it, so a
  retry after a lost response cannot create a second post. 401 keeps the change queued; other 4xx drop it.
- AI routes (`/api/ai`, `/api/ai/exam`, `/api/assistant`) are never queued. Offline they answer
  `503 {error:"offline"}`, and `app.js` shows `e_offline`.
- A strip at the top says the site is offline and how many changes are waiting. `MAH.pending()`,
  `MAH.flush()` and `MAH.refresh()` are the handles for testing from the console.
- The warm pass (`refresh`) runs at most once per ten minutes, and only marks itself done when it
  actually landed, so an interrupted pass retries on the next visit instead of leaving a cold cache.

## 11. Admin routes and SEED_SECRET

`POST /api/admin/seed`, `POST /api/admin/unseed` and `POST /api/admin/post-delete` all read the
`SEED_SECRET` environment variable and answer `503 {"error":"disabled"}` when it is unset, `401` on a
wrong or missing `x-seed-secret` header (constant-time compare), and are rate limited per IP. The
header is the only way in; there is no session or admin-cookie path.

The value of `SEED_SECRET` is not recorded anywhere in the repo, and it cannot be read back out of the
running service. Before any of those three routes can be called again, someone has to set a new value:
Render dashboard -> the `mahara` service -> Environment -> edit `SEED_SECRET` -> save and deploy. That
form is a controlled React input and does not always accept a programmatic fill; a human editing it in
the browser is the reliable path.

Consequences worth knowing:

- The seeding path is live and was used against production, but `--remove` / `unseed` has never been
  exercised on production - only the dry run was, and only while the secret was known.
- `post-delete` has been verified for its `401` path on production. Its success path is unverified
  because the secret was already lost when the route was added.
- Rotating the secret is safe: nothing else reads it, and the routes are dead weight until it is set.
