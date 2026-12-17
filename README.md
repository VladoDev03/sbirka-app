# Sbirka

## Run locally
1. Copy `.env.example` to `server/.env` and fill it in (Google values are optional).
2. `cd server && npm install && npx prisma generate && npm run db:migrate && npm run db:seed && npm run dev`
3. In a second terminal: `cd client && npm install && npm run dev`, then open http://localhost:5173.

The seed creates `admin@`, `maria@` and `ivan@example.com`, all with your `SEED_PASSWORD`. Seed a development database only.

## Deploy to Render with Neon
1. **Neon:** create a project in an EU (Frankfurt) region. In *Connect*, copy the pooled string (host contains `-pooler`) as `DATABASE_URL` and the direct one as `DIRECT_URL`.
2. **GitHub:** push this folder to a repository named `sbirka-app`.
3. **Render:** New > Blueprint, pick the repository. Enter both database URLs and set `CLIENT_URL` to `https://<your-service>.onrender.com`. Check the real address after the first deploy and correct it if Render added a suffix.
4. **Google (optional):** in Google Cloud Console create an OAuth client of type *Web application* with redirect URI `https://<your-service>.onrender.com/api/auth/google/callback`. Set the client ID, secret and that URI as `GOOGLE_CALLBACK_URL` in Render, then redeploy.
5. **First admin:** register in the app, then run in the Neon SQL editor:
   `UPDATE "User" SET role = 'ADMIN' WHERE username = 'your_username';`

Migrations run during each build. Free Render services sleep when idle, so the first request afterwards is slow.

## URL
https://sbirka-app.onrender.com
