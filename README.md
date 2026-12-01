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
