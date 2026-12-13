# Hop Lynk

A URL shortener with per-link analytics. You shorten a link with a random 8-character code or your own alias, and can give it an expiry date, a click limit or a password. Then you share it as a link or a QR code, and see every click by referrer, country, device, browser and day. It's built with MongoDB, Express, React and Node.js, and deployed on Vercel.

The backend is designed for a shortener's real traffic, where nearly every request is a redirect, and every redirect is also a click to count.
- Redirects are served from a two-level cache.
- Clicks are written in batches.
- The analytics come from stats added up as clicks arrive.

In a load test on one Apple M4 Pro laptop, with 14 CPU cores and 48 GB of memory, eight worker processes served 34,860 redirects a second from 100 connections and stored every click. MongoDB 6.0 and the load generator ran on the same laptop, so there was no network between the API and the database. One worker makes about 10 database round trips per 1,000 clicks, where the same app before scaling made 3,000. The analytics page answers in 9 ms whether a link has ten thousand clicks or a million, and whether it's a month old or two years.

Live at [hop-lynk.vercel.app](https://hop-lynk.vercel.app).

![The landing page, where clicks from Instagram, a newsletter, X, a QR poster and direct visits hop through /r/winter-sale to five countries](docs/images/landing.png)

## Features

- Create a short link with a random code or a custom alias.
- Give a link an expiry date, a click limit (one click makes a one-time link) or a password. A visitor to a protected link gets a password page first.
- Copy a link, download its QR code, edit it, switch it off, or delete it with everything recorded about it.
- Search your links by destination, code or alias, and see each one's clicks for the last 14 days.
- See each link's clicks, unique visitors, countries, last click and clicks per day. A flow chart shows which referrers the clicks came from and which countries or devices they were opened on, and bar lists break them down by browser, OS and device. Referrers are grouped by site, so `l.instagram.com` and `instagram.com` both count as Instagram.
- Export a link's clicks as CSV.
- Look around without signing up, through a read-only demo account.
- Delete your account and all its data from the profile page.
- Light and dark themes, and a layout that works on a phone.

| Links | Link analytics |
|---|---|
| ![Dashboard with the create bar and mock links, each with its short code, destination, last 14 days of clicks and click count](docs/images/dashboard.png) | ![Analytics page for /r/winter-sale with its destination, actions, clicks, unique visitors, countries and last click](docs/images/analytics.png) |
| **Where the clicks came from** | **Clicks per day and breakdowns** |
| ![Flow chart where referrers on the left narrow into the link and widen out to countries on the right, each ribbon as wide as its clicks](docs/images/analytics-flow.png) | ![Clicks per day for 30 days, then bar lists by browser, OS and device](docs/images/analytics-charts.png) |
| **Creating a link** | **A password-protected link** |
| ![The create bar with its alias, expiry, click limit and password options open](docs/images/create-link.png) | ![Unlock page asking for the link's password](docs/images/unlock.png) |
| **Dark theme** | **On a phone** |
| ![Dashboard in the dark theme](docs/images/dashboard-dark.png) | <img src="docs/images/dashboard-mobile.png" alt="Dashboard on a phone" width="300"> |

Every name, link and click in these screenshots is made up, most of them by `npm run seed`.

## Built to scale

Before scaling, the app read MongoDB on every redirect, wrote each click during the request, and built the analytics page from every raw click. Both versions ran the same load test on the laptop above. Each row compares one process with one, except the row for eight workers.

| | Before scaling | After scaling | Improvement |
|---|---|---|---|
| Redirects a second, one process | 2,351 | 7,740 | 3.3 times as many |
| Redirects a second, eight worker processes | runs as one process only | 34,860 | 14.8 times as many |
| Median redirect time | 42 ms | 11 ms | 3.8 times faster |
| 99th percentile redirect time | 52 ms | 22 ms | 2.4 times faster |
| MongoDB round trips per 1,000 clicks | 3,000 | 10.2 | 294 times fewer |
| Clicks lost at full speed | 0 | 0 | the same |
| Analytics page, link with 1 million clicks | 2,657 ms | 9 ms | 295 times faster |
| Analytics page, link with 2 years of daily clicks | 67 ms | 9 ms | 7.4 times faster |

![Redirects a second: 2,351 before scaling, 7,740 after scaling on one worker and 34,860 on eight](docs/images/redirect_throughput.png)

[docs/PERFORMANCE.md](docs/PERFORMANCE.md) has the load tests behind these numbers and how to rerun them. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains each design choice and what it costs. In short:

- **Redirects are read from memory first.** Each API instance keeps hot links in an LRU cache, and Redis shares them between instances. Concurrent misses for one link share a single database query, and missing codes are cached so random guesses don't reach the database.
- **Clicks are written in batches, after the redirect.** A batch of up to 500 clicks is at most five database round trips. A crash can lose about a second of clicks, and a slow database can't grow the backlog past a set limit.
- **Analytics read pre-aggregated stats.** Every batch also adds to one document per link per day and one per link for all time. The analytics page reads the all-time document and the last 30 days, so a link two years old with a million clicks costs the same as a new one.
- **Click limits are exact.** One conditional update counts each click on a limited link, so two visitors can never both get the last click of a one-time link.
- **Unique visitors are counted without storing IPs,** through a daily, salted hash.
- **The API is stateless,** with sessions in signed cookies, so it runs as many workers or instances as needed. [cluster.js](server/cluster.js) runs one per CPU core.

## How a short link works

![Opening a short link, from the click to the stored analytics](docs/images/redirect_flow.png)

1. A visitor opens `/r/winter-sale`.
2. The API checks its in-memory cache.
3. On a miss it asks Redis, if Redis is configured.
4. On another miss it reads the link from MongoDB through the unique index on `shortCode`. Concurrent misses for the same code share this one query.
5. The visitor gets a `302` to the original URL. A missing code goes to "link not found" instead. A link that's switched off, expired or out of clicks goes to "link expired", and a password-protected one goes to its unlock page.
6. The click joins an in-memory buffer.
7. Every second, or at 500 clicks, the buffer is written. The raw clicks go in one `insertMany`.
8. Visitor markers for visitors this instance hasn't seen today go in another, and a unique index rejects the ones another instance has already counted.
9. One `bulkWrite` adds to the links' click counters, one to each link's daily stats and one to its all-time stats, all three at once.

On Vercel, where a function can be frozen between requests, each click is written straight away inside `waitUntil()` instead.

## Deployment

![Hop Lynk on Vercel, from the browser to MongoDB, with Upstash Redis as an optional cache](docs/images/deployment.png)

One Vercel project serves both halves. [vercel.json](vercel.json) builds the React app as static files and runs the Express API as a serverless function for `/api/*` and `/r/*`. The API stores everything in MongoDB, and uses Upstash Redis as a shared link cache when `REDIS_URL` is set. Redis is kept within Upstash's free plan:
- every key expires
- missing codes never reach Redis
- each instance has a daily command budget, after which it falls back to MongoDB

Vercel deploys the `prod` branch, and the [CI/CD workflow](.github/workflows/ci.yml) is what moves code onto it. Every pull request and every push runs the server tests with coverage, the client tests and the client build. When all of them pass on `main`, the workflow fast-forwards `prod` to that commit, waits for Vercel's production deployment of it to succeed, and then checks that the live API answers an anonymous request. If `prod` ever has commits of its own, the fast-forward fails and nothing is overwritten.

## Security

- Sessions are JWTs in HTTP-only cookies, `Secure` and `SameSite=Strict` in production. Passwords are bcrypt hashes at cost 12.
- Every route has a rate limit per client IP. Short links have their own higher limit, and password guesses are limited per link. `TRUST_PROXY` makes the IP come from the proxy's `X-Forwarded-For` header, and only from a proxy that's trusted.
- The demo account is read-only on the server, so nobody can use it to create links to phishing pages.
- Only `http` and `https` destinations are accepted, search text is escaped before it becomes a regex, and the CSV export makes formula-looking values safe for spreadsheets.
- CORS allows only `CLIENT_URL`, and the API listens on `127.0.0.1` unless `HOST` says otherwise.

## Tech stack

| Part | Built with |
|---|---|
| Front end | React 18, Vite, Tailwind CSS v4, React Router 6, Zustand, React Hook Form, qrcode.react, Bricolage Grotesque and Martian Mono type |
| API | Node.js 18+, Express 4, Mongoose 8, ioredis, jsonwebtoken, bcryptjs, nanoid, ua-parser-js, geoip-lite, Helmet, express-rate-limit |
| Data | MongoDB, with Redis (Upstash) as an optional shared cache |
| Hosting | Vercel, with the API as a serverless function, deployed from the `prod` branch by GitHub Actions |
| Testing | Vitest, Supertest, Testing Library, mongodb-memory-server, autocannon for load tests, GitHub Actions |

## Run it locally

You need Node.js 18 or newer and a MongoDB database. Redis is optional.

```bash
cd server
cp .env.example .env    # set MONGO_URI and JWT_SECRET
npm install
npm run seed            # optional: a read-only demo account with mock links and clicks
npm run dev             # API on http://localhost:3000
```

```bash
cd client
npm install
npm run dev             # app on http://localhost:5173
```

In development, Vite forwards `/api` and `/r` to the API on port 3000, so the client needs no settings. Set `API_PROXY_TARGET` to forward them to an API somewhere else. To make "Try the demo" work, set `DEMO_EMAIL` to the email the seed script used (`demo@hoplynk.app` by default). `npm run start:cluster` runs one API worker per CPU core.

Run the tests with `npm test` in `server/` or `client/`, or `npm run test:coverage`. The server tests start an in-memory MongoDB, so they need no database.

### Settings

The API reads these from `server/.env`. Only `MONGO_URI` and `JWT_SECRET` are required.

| Variable | Default | What it's for |
|---|---|---|
| `MONGO_URI` | | MongoDB connection string |
| `JWT_SECRET` | | Signs session tokens and keys the visitor hash |
| `PORT`, `HOST` | `3000`, `127.0.0.1` | Where the API listens. Use `HOST=0.0.0.0` in a container |
| `NODE_ENV` | `development` | `production` turns on secure cookies and serves the built client |
| `CLIENT_URL` | | The app's origin, for CORS and the error-page redirects |
| `TRUST_PROXY` | `1` on Vercel | How many proxies to trust for the client IP |
| `JWT_EXPIRES_IN` | `7d` | Session length |
| `DEMO_EMAIL` | | The seeded demo account. Leave unset to turn the demo off |
| `REDIS_URL` | | Redis connection string, such as Upstash's `rediss://` URL |
| `REDIS_KEY_PREFIX` | `hoplynk:` | Starts every key, so the database can be shared |
| `REDIS_CACHE_TTL_SECONDS` | `3600` | How long a link stays in Redis |
| `REDIS_DAILY_COMMAND_BUDGET` | `5000` | Redis commands per instance per day before falling back to MongoDB |
| `REDIRECT_CACHE_SIZE`, `REDIRECT_CACHE_TTL_MS` | `10000`, `30000` | The in-memory link cache |
| `CLICK_BATCH_SIZE`, `CLICK_FLUSH_MS` | `500`, `1000` | When the click buffer is written |
| `CLICK_MAX_PENDING` | `100000` | Clicks that may wait in memory before new ones are dropped |
| `CLICK_RETENTION_DAYS` | | Delete raw clicks after this many days. The daily and all-time stats stay |
| `VISITOR_CACHE_SIZE` | `100000` | Visitors each instance remembers having counted, so their repeat clicks write no marker |
| `OVERVIEW_CACHE_TTL_MS` | `60000` | How long each instance reuses the landing page totals |
| `RATE_LIMIT_MAX` | `200` | Requests per IP per 15 minutes, except short links |
| `REDIRECT_RATE_LIMIT_MAX` | `300` | Short-link requests per IP per minute |
| `AUTH_RATE_LIMIT_MAX` | `10` | Signup, login and demo attempts per IP per 15 minutes |
| `UNLOCK_RATE_LIMIT_MAX` | `10` | Password attempts per IP per link per 15 minutes |
| `WEB_CONCURRENCY` | CPU cores | Workers started by `npm run start:cluster` |

[docs/API.md](docs/API.md) lists every endpoint.

## Project layout

```text
client/src/
  pages/          landing, login, signup, dashboard, analytics, profile, unlock, link not found, link expired
  components/     create bar and link list, hop flow and pulse charts, shared UI
  hooks/          useUrls, useAnalytics
  store/          Zustand auth store
  services/       Axios instance
server/
  app.js          the Express app and its middleware
  server.js       connects, listens and shuts down cleanly
  cluster.js      one worker per CPU core
  routes/         auth, urls, analytics, public, short links
  controllers/    request handlers
  services/       redirect cache, click recording, analytics, links, accounts
  models/         User, Url, Analytics, DailyStat, LinkStat, DailyVisitor
  middleware/     auth, demo guard, click details, rate limits, security, errors
  config/         MongoDB and the optional Redis client
  utils/          LRU cache, short codes, tokens, referrers, visitor hashes, CSV, URL checks
  scripts/seed.js mock data for the demo and the load tests
  loadtest/       autocannon load tests and their results
  tests/          the API test suite
.github/workflows/ci.yml   tests every push, and deploys main through prod when they pass
vercel.json       build and routing for Vercel
```

Built by [Vitesh Reddy](https://github.com/vitesh-reddy). MIT License.
