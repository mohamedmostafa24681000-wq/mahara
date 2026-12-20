# Mehara | مِهارة
Needs Node.js 22.13+ only. No `npm install`.

Live demo: https://mahara-gyu1.onrender.com

## Run
1. `cp .env.example .env`
2. Fill `.env`: one AI key (`GROQ_API_KEY` for Groq, free; or `ANTHROPIC_API_KEY`; or `GEMINI_API_KEY`) and `ADMIN_EMAIL` + `ADMIN_PASSWORD`.
3. Start it with `node server.js`, then open http://localhost:3000
4. Log in with the admin email/password and open **الإدارة / Admin** to manage opportunities, companies, courses and application statuses.

## Notes
- First start seeds the database (`mehara.db`) from `companies.json` / `courses.json` plus 9 DEMO internships. After that, manage everything from the Admin page (the JSON files are only used for the first seed).
- The internships are demo data: replace them with real ones from the Admin page before launch.
- Voice (mic + speech) needs HTTPS or localhost and a browser with speech support (Chrome/Edge work best).
- Behind HTTPS set `NODE_ENV=production`. Rate limits reset on restart.
- Docker: `docker build -t mehara .` then `docker run -p 3000:3000 -v mehara-data:/data --env-file .env mehara`.
- Back up `mehara.db` regularly. Have the privacy/terms text (legal.html) reviewed before public launch.

## Demo activity (seed data)

The site looks empty on a fresh database. One command fills it with plausible activity, and one
takes it all back out:

```
node seed.js            # 32 users, enrollments, exam results, posts, replies, challenge entries
node seed.js --count    # what is seeded right now
node seed.js --remove   # delete every seeded row
```

- Seeded accounts are marked by their email domain: `seed+01@seed.mehara.local`. They have a random
  password hash, so nobody can log in as one.
- Avatars stay empty on purpose: the UI draws initials from the name, no photos are invented.
- Points are awarded by `points.js`, the same rules the app uses (one row per action, daily caps).
  Nothing writes a score or a total straight into a table.
- `--remove` only deletes rows owned by seeded accounts (plus the current week's seeded challenges),
  and cleans up replies/likes left on posts that no longer exist. Real accounts are never touched.
- Re-running `node seed.js` on a seeded database does nothing; run `--remove` first to reseed.

On a host with no shell (Render's free plan) set `SEED_SECRET` and call the same code over HTTP:

```
curl -X POST -H "content-type: application/json" -H "x-seed-secret: $SEED_SECRET" \
  https://mahara-gyu1.onrender.com/api/admin/seed     # or /api/admin/unseed
```

Both routes answer 503 unless `SEED_SECRET` is set, and 401 on a wrong secret.

## Load test

`node loadtest.js --base https://mahara-gyu1.onrender.com --levels 1,4,8,16,32 --per 40`
runs a bounded ramp of a realistic session mix (page load plus the API calls the app makes) and
prints rps, p50/p95/p99 and the error rate per concurrency level. Point it at localhost first.
