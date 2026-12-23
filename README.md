# AthleteOS

AthleteOS is a web app I built to track my workouts, nutrition, and performance in one place.

I run marathons and also do cycling and strength training. I was using different apps for each thing, and it was hard to understand overall training load and recovery. So I built this to solve that problem.

**Try it without an account: [athelete-os.vercel.app/demo](https://athelete-os.vercel.app/demo).** The demo is read-only and uses sample data.

![The dashboard with training load, distance, nutrition and recovery. Sample data.](public/screenshots/dashboard-dark.webp)

*Every picture here is the real app showing sample data from the demo.*

| Analytics | Training history |
| --- | --- |
| ![Insights and fitness and fatigue charts. Sample data.](public/screenshots/analytics-light.webp) | ![A table of workouts with distance, effort and load. Sample data.](public/screenshots/history-light.webp) |
| **Personal records** | **Race planner** |
| ![Best times for running, cycling and swimming. Sample data.](public/screenshots/records-light.webp) | ![Upcoming races with days left. Sample data.](public/screenshots/races-light.webp) |

## What it does

- Logs running, cycling, swimming and strength sessions, and works out their training load
- Shows fitness against fatigue, weekly distance and activity mix
- Explains each insight with its numbers, method, confidence and limits
- Tracks meals, macros and water against your own targets
- Keeps personal records and plans races with target times
- Exports a weekly report as PDF or Excel, and all your data as JSON
- Imports activities from Strava, and has a leaderboard you can choose to join
- Can be installed on a phone or computer, and opens without a connection to say that it is offline

## How training load works

Load is the amount of work multiplied by how hard it felt, from 1 to 10. Fatigue is the average daily load over 7 days and fitness over 28.

| Sport | Load |
| --- | --- |
| Running | km × 10 × effort ÷ 5 |
| Cycling | km × 6 × effort ÷ 5 |
| Swimming | metres ÷ 100 × 8 × effort ÷ 5 |
| Strength | minutes × 1.5 × effort ÷ 5 |

Insights come from fixed rules in [`src/utils/insights.js`](src/utils/insights.js), not from AI. They need four weeks of workouts. They are not medical advice.

## How it is built

```mermaid
flowchart LR
  B[Browser<br>React, Redux Toolkit] -->|pages and /api| V[Vercel<br>static site]
  V -->|forwards /api| R[Render<br>Node, Express]
  R --> N[(Neon<br>PostgreSQL)]
  R --> G[Google sign-in]
  R --> S[Strava]
  R --> E[Resend email]
  R --> F[Edamam food lookup]
```

- The browser only talks to the site's own address. Vercel forwards `/api` to the backend, so the session cookie is first-party, HttpOnly and never visible to scripts.
- Google, Strava, Resend and Edamam are optional. Without their keys, the app hides the feature or says it is unavailable.
- The server refuses every change from the demo account. Its sample data is rebuilt daily.
- Database migrations in `backend/migrations` run when the backend starts.

| Folder | Holds |
| --- | --- |
| `src/pages`, `src/components` | The interface |
| `src/store`, `src/utils` | State, formulas, insights and exports |
| `backend` | The API, migrations and its tests |
| `e2e` | Browser tests |

## Run it on your computer

You need Node.js 22.12 or later and PostgreSQL.

```sh
npm ci && npm ci --prefix backend
cp backend/.env.example backend/.env   # fill in DATABASE_URL and JWT_SECRET
npm run dev                            # http://localhost:5173
```

To make yourself an administrator: `npm run make-admin --prefix backend -- you@example.com`

## Test it

```sh
npm run lint
npm test                   # interface
npm test --prefix backend  # API, against PostgreSQL
npm run test:e2e           # the production build in Chrome: demo, sign-up, offline, accessibility
```

The backend and browser tests create and delete databases named `athleteos_test_*` and `athleteos_e2e`, using `TEST_DATABASE_URL` if it is set. Never point it at your real database server.

`npm run screenshots` retakes the pictures above from the demo while `npm run dev` is running.

## Environment variables

[`.env.example`](.env.example) lists every frontend setting and [`backend/.env.example`](backend/.env.example) every backend setting, with an example and where to get each one. Git ignores real `.env` files.

**In Vercel:** open the project, then Settings > Environment Variables, choose Production, and add:

| Name | Needed | Value |
| --- | --- | --- |
| `BACKEND_API_URL` | Yes | The Render address with `/api` at the end |
| `SITE_URL` | No | Only for a custom domain that Vercel does not report |

**In Render:** open the backend service, then Environment, and add:

| Name | Needed | Secret |
| --- | --- | --- |
| `NODE_ENV` (`production`), `FRONTEND_URL` | Yes | No |
| `DATABASE_URL`, `JWT_SECRET` | Yes | **Yes** |
| `GOOGLE_CLIENT_ID` | For Google sign-in | No |
| `GOOGLE_CLIENT_SECRET` | For Google sign-in | **Yes** |
| `MAIL_FROM` | For reset emails | No |
| `RESEND_API_KEY` | For reset emails | **Yes** |
| `STRAVA_CLIENT_ID` | For Strava | No |
| `STRAVA_CLIENT_SECRET` | For Strava | **Yes** |
| `EDAMAM_APP_ID` | For food lookup | No |
| `EDAMAM_APP_KEY` | For food lookup | **Yes** |

The demo needs no settings.

The site's address, `athelete-os.vercel.app`, is not spelled like the product. Copy it exactly, because the usual spelling leads to someone else's site.

**These must match:**

| This | Must be |
| --- | --- |
| `FRONTEND_URL` in Render | The site's address, `https://athelete-os.vercel.app`, with no slash at the end |
| Google's authorised redirect URI | `https://athelete-os.vercel.app/api/auth/google/callback` |
| Strava's authorisation callback domain | `athelete-os.vercel.app` |
| `STRAVA_REDIRECT_URI` in Render | Not set. It follows `FRONTEND_URL` |
| `BACKEND_API_URL` in Vercel | The Render address with `/api` |
| The domain in `MAIL_FROM` | A domain verified in Resend |

**Secrets stay in Render.** Never add them to Vercel, and never give one a name starting with `VITE_`, because Vite can copy those into the files that every visitor downloads.

**Check that it worked:**

| Setting | How to check |
| --- | --- |
| `DATABASE_URL` | The backend's `/health` page says `"database":"connected"` |
| `JWT_SECRET` | The backend starts. It refuses a missing, short or published secret |
| `BACKEND_API_URL` | `/api/auth/options` on the site shows a short line of JSON. After a change, redeploy in Vercel |
| `FRONTEND_URL` | Signing in works. If it is wrong, the server refuses the site |
| Google | "Continue with Google" appears and brings you back signed in |
| Resend | "Forgot password" sends an email whose link opens the site |
| Strava | Settings offers "Connect with Strava" and connecting brings you back |

## Deploy it

1. Back up the database, for example with a Neon branch. Migrations run on the first start.
2. Set the Render variables, then deploy the `backend` folder with `npm ci` and `npm start`.
3. Set `BACKEND_API_URL` in Vercel, then deploy the root folder. `vercel.ts` holds the routing and headers.
4. Go through the checks above, then open `/demo`.

A free Render service sleeps when nobody uses it, so the first visit can take up to a minute. The landing page appears at once, and the demo button says that the server is waking up.

## Strava

Imports are visible only to the athlete they belong to. They are deleted when they have not been refreshed for seven days, or when the athlete disconnects. They are never used for insights, the leaderboard or admin pages, because [Strava's API agreement](https://www.strava.com/legal/api) limits those uses.
