# Secret Santa Guess

A Christmas game. Everyone knows who *they* are giving a gift to, but not who anyone else is. Players guess the full giver → receiver list. After the reveal, the admin enters the real pairs and everyone gets a score.

## Flow

1. **Admin** logs in with the `ADMIN_USER` / `ADMIN_PASSWORD` set in `.env`, then adds users (name, username, password).
2. The admin ticks which users are playing and clicks **Start event**. The player list is locked at this point.
3. **Players** log in, click **Start guessing**, choose a receiver for every giver (each person once, nobody pairs with themselves) and submit. A submission is final.
4. The admin clicks **Close guessing**. After that nobody can submit, and anyone who hasn't submitted scores 0.
5. The admin enters the **Final result**, and scores are published. Saving the result again fixes mistakes and recalculates scores.
6. Players refresh their dashboards to see their score. The public leaderboard is at **`/leaderboard`** and anyone with the link can open it.

The admin can **Reset event** to clear guesses and results and start over. Users are kept.

## Run locally

```bash
cp .env.example .env   # fill in values
npm install
npm run dev            # http://localhost:3000, auto-reload
npm run build && npm run start   # production-style
```

## Environments

`APP_ENV` is `dev` or `prod`.

| | dev | prod |
|---|---|---|
| Database | `draw_names_dev` | `draw_names_prod` |
| Cookies | not `Secure` | `Secure` (HTTPS only) |

Both can use the same Atlas cluster (`MONGODB_URI`), because the data lives in separate databases. Set `MONGODB_DB` to use a different database name.

## Deploy on Render

Create a **Web Service** in the Render dashboard:

| Setting | Value |
|---|---|
| Runtime | Node |
| Build Command | `npm ci && npm run build` |
| Start Command | `npm run start` |
| Health Check Path | `/health` |

Environment variables: `APP_ENV=prod`, `MONGODB_URI`, `ADMIN_USER`, `ADMIN_PASSWORD`, and `JWT_SECRET` (a long random string).

**Don't set `PORT`.** Render sets it for you (default `10000`), and the app reads it automatically.

In MongoDB Atlas → **Network Access**, allow Render to connect (`0.0.0.0/0`, or Render's outbound IPs).

## API

| Method | Path | Who |
|---|---|---|
| GET | `/health` | anyone (returns `200 {"message":"ok"}`) |
| POST | `/api/auth/login`, `/api/auth/logout` · GET `/api/auth/me` | anyone |
| GET | `/api/game` · POST `/api/game/submit` | user |
| GET/POST | `/api/admin/users` · PATCH/DELETE `/api/admin/users/:id` | admin |
| GET | `/api/admin/event` · POST `/api/admin/event/{start,close,result,reset}` | admin |
| GET | `/api/public/leaderboard` | anyone |
| POST | `/api/admin/users/:id/reset-link` | admin (returns a one-time token valid 15 min) |
| DELETE | `/api/admin/users/:id/submission` | admin (clear a player's guesses while open) |
| GET | `/api/auth/reset/:token` · POST `/api/auth/reset` | anyone with a valid reset link |
| POST | `/api/auth/password` | logged-in player (set a new password for their own account) |
