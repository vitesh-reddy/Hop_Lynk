# Architecture

Hop Lynk is built around one fact about URL shorteners: links are read far more often than they are written, and every read is also a write, because a click has to be counted. This page covers how the code handles that, what each choice costs, and how the code is laid out. [PERFORMANCE.md](PERFORMANCE.md) has the load tests that measure it, and [API.md](API.md) lists every endpoint.

## The three paths

A short link has three kinds of traffic with very different needs.

| Path | Example | What matters |
|---|---|---|
| Redirect | A visitor opens `/r/winter-sale` | Latency and throughput. It's most of the traffic, and the visitor is waiting |
| Click recording | Counting that visit by browser, country and referrer | Total database work, never the visitor's wait |
| Analytics | The owner opens a link's analytics page | Staying fast as a link collects millions of clicks |

Each path is designed separately below.

![Opening a short link, from the click to the stored analytics](images/redirect_flow.png)

## Redirect path

Before scaling, the app read MongoDB on every redirect and wrote to it twice. After scaling, it answers most redirects from memory [[CP1](../server/services/redirect.service.js#L36-L79)].

1. **An in-memory LRU cache in each API instance**, 10,000 links for 30 seconds by default. A hot link costs no database work at all.
2. **Redis, when `REDIS_URL` is set,** shares links between instances. A link one instance has loaded is a Redis read for the others, not a MongoDB query.
3. **MongoDB** is the source of truth. The lookup uses the unique index on `shortCode` and reads only the five fields a redirect needs, as a plain object.

Two details keep the cache from leaking load back to MongoDB.

- **Concurrent misses share one lookup.** When a burst of requests arrives for a code that isn't cached, the first starts the lookup and the rest wait for that same promise. In the load test, one worker sends 1.9 link lookups to MongoDB per 1,000 redirects.
- **Missing codes are cached too,** in memory only. A client asking for random codes reaches MongoDB once per code per instance per 30 seconds, and never spends Redis commands.

**The trade-off is staleness.** When an owner edits, switches off or deletes a link, the instance that served the request drops it from its memory and from Redis straight away [[CP2](../server/services/redirect.service.js#L85-L90)]. Other instances keep their copy until it expires, so a change can take up to 30 seconds to reach every instance (`REDIRECT_CACHE_TTL_MS`). Two things are never stale:

- **Expiry dates,** because they are checked on every request against the cached date.
- **Click limits,** because they are counted in MongoDB, as the next section explains.

**Click-limited and one-time links need an exact count.** A redirect for one of them makes one conditional update, "add 1 if `totalClicks` is below `maxClicks`", and redirects only if the update matched [[CP3](../server/services/redirect.service.js#L102-L108)]. Two visitors can never both get the last click of a one-time link. A test fires two at once and gets exactly one redirect.

## Click recording

Before scaling, the app wrote two documents per click, during the request. After scaling, it redirects first and records clicks in batches [[CP4](../server/services/click.service.js#L86-L213)].

- **Each click joins a buffer in memory,** after the redirect has been sent.
- **The buffer is written** every second, or as soon as it holds 500 clicks, whichever comes first.
- **A batch is at most five database round trips** however many clicks it holds:
  - one `insertMany` of raw clicks
  - one `insertMany` of visitor markers, for visitors this instance hasn't marked yet
  - one `bulkWrite` that adds to each link's counter
  - one `bulkWrite` that upserts each link's daily stats with `$inc`
  - one `bulkWrite` that upserts each link's all-time stats with `$inc`

  The last three run at the same time.

  The load test measured about 10 round trips per 1,000 clicks on one worker, against 3,000 before scaling, and every click it sent was stored.
- **Every write in a batch is a commutative increment or an insert,** so batches from different instances never conflict, and the order they land in doesn't matter.

What this costs:

| Risk | What happens | Bound |
|---|---|---|
| The API crashes | Clicks still in memory are lost (at-most-once recording) | About one second of traffic per instance |
| MongoDB slows down | Batches queue in memory | At 100,000 waiting clicks (`CLICK_MAX_PENDING`) new clicks are dropped and counted, so a slow database can't exhaust memory, and redirects keep working |
| The API is stopped | `SIGTERM` stops new connections, writes the buffer, then exits | Nothing lost [[CP5](../server/server.js#L21-L31)] |
| It runs on Vercel | A serverless function can be frozen between requests, so a buffer could sit unwritten | There, each click is written straight away inside `waitUntil()`, which keeps the function alive until the write finishes |

Analytics are allowed to lose about a second of clicks in a crash, and redirects aren't allowed to wait. For a link shortener that's the right way round. A billing system would make the opposite choice.

## Analytics path

Before scaling, the analytics page ran a count and five aggregations over every raw click of the link, so its cost grew with the link's popularity. Under ten concurrent requests, the load test timed its median at 27 ms for a link with 10,000 clicks, 238 ms for 100,000 and 2.7 s for 1,000,000.

After scaling, the code keeps two kinds of stats documents, both updated by the same batches that record clicks:
- a **daily stats document** per link per UTC day
- an **all-time stats document** per link

Each holds click and unique-visitor counts, and maps of counts by browser, OS, device, country and referrer source. The daily documents answer questions about a window of days, such as the dashboard's last 14 days and the landing page's top referrer of the last 30.

The analytics page makes three reads at once [[CP6](../server/services/analytics.service.js#L52-L92)]. It reads the link's all-time stats document for the breakdowns, its last 30 daily stats documents for clicks per day, and the 10 latest raw clicks through the `(urlId, timestamp)` index. That's at most 41 small documents whatever the link's age or click count, and the load test measured a median of 9 ms for links with 10,000 to 1,000,000 clicks and for links up to two years old.

This is the CQRS idea in small: writes go to the raw clicks, and reads come from a model built for them. The trade-offs:

- **A breakdown has to be planned before the clicks arrive.** Adding "clicks by hour" later means a backfill from the raw clicks.
- **Each click is counted twice,** in its day and in its link's all-time document, which costs every batch one more `bulkWrite`. With eight writers each spreading its batches over 500 links, the load test measured that as about a quarter of the write capacity.
- **Unique visitors are counted per day.** The all-time total adds up each day's count, so someone who clicks on two days counts twice.
- **Map keys can't contain `.` or start with `$`** in MongoDB. Referrer domains do, so keys are stored with look-alike characters and decoded on read [[CP7](../server/utils/statKeys.js)].

Clicks recorded before the stats existed are added to them by `npm run backfill:stats`, run once after deploying. It sets each day's numbers from the raw clicks, then each link's all-time numbers from all of its days, so running it twice is safe, and days whose raw clicks have been removed still count [[CP13](../server/scripts/backfillDailyStats.js)]. Raw clicks are still kept for the recent-clicks table and the CSV export. With `CLICK_RETENTION_DAYS` set, a TTL index removes them after that many days, and the daily and all-time stats keep the history [[CP8](../server/models/Analytics.model.js#L19-L27)].

### Unique visitors without storing IPs

A visitor is identified by an HMAC of the day, their IP and their user agent, keyed from the server's secret [[CP9](../server/utils/visitorHash.js)]. Each batch inserts one marker for the first click of each visitor in it, into a collection with a unique index on link, day and hash. A marker that fails as a duplicate means that visitor was already counted that day, and the rest add to the unique visitors. Markers expire after two days. The IP is used for the hash and the country lookup and is never saved, and because the hash changes daily and needs the secret, it can't be turned back into an IP.

Each instance also remembers the visitors it has marked, up to `VISITOR_CACHE_SIZE` (100,000 by default) for 26 hours, so a returning visitor costs no marker at all [[CP14](../server/services/click.service.js#L27-L36)]. A visitor that has dropped out of that memory is checked against MongoDB again, so the count stays right. The load test is why this memory exists. Without it, eight instances re-inserting the same duplicate markers queued on the unique index, and writes fell from about 47,000 clicks a second with new visitors to 1,980 with returning ones.

## Running many instances

The API keeps no session state in memory, because a session is a signed JWT in a cookie, so any instance can serve any request. [cluster.js](../server/cluster.js) runs one worker per CPU core on one port. The same code runs as many containers behind a load balancer, or as many Vercel function instances.

Some state is per instance, by design:

| State | Per instance because | Effect |
|---|---|---|
| Link cache | Memory is the fastest tier | Up to 30 s of staleness after a change |
| Click buffer | Batching only helps if it's local | Each instance writes its own batches |
| Visitors already marked | Checking a shared store would cost a call per click | An instance that hasn't seen a visitor tries one marker insert, and MongoDB's unique index decides |
| Rate-limit counters | Keeping them in Redis would cost commands on every request | A client can get the limit once per instance |
| Site overview | It's asked for on every landing page view | Each instance reuses one result for a minute |

Moving rate limits into Redis would make them exact across instances. It's a deliberate choice not to: on Upstash's free plan of 500K commands a month, that would spend the quota on counting requests.

### Keeping Redis inside a free plan

Redis is optional, and the code spends commands carefully [[CP10](../server/config/redis.js)].
- Memory answers hot links, so Redis sees only memory misses.
- Missing codes never reach Redis.
- Every key has a TTL (`REDIS_CACHE_TTL_SECONDS`, an hour by default).
- Every key starts with `REDIS_KEY_PREFIX`, so the database can be shared with other projects, and nothing ever flushes it.
- Each instance stops using Redis for the rest of the UTC day after `REDIS_DAILY_COMMAND_BUDGET` commands (5,000 by default) and falls back to MongoDB.
- A Redis error is a cache miss, never a failed redirect.

Tests and load tests never use Upstash. Tests use an in-memory Redis mock, and the load tests run without Redis.

## Security

| Concern | How it's handled |
|---|---|
| Client IPs behind a proxy | `TRUST_PROXY` sets how many proxies to trust, and it's on by default on Vercel. Without it, every visitor shares the proxy's IP and rate limit, and with it set wrongly, anyone can fake their country with `X-Forwarded-For` [[CP11](../server/app.js#L24-L27)] |
| Where the API listens | `127.0.0.1` unless `HOST` says otherwise, such as `0.0.0.0` in a container |
| CORS | Only `CLIENT_URL`, with credentials, and never every origin when it's unset |
| Guessing link passwords | Passwords are stored as bcrypt hashes, and attempts are limited to 10 per 15 minutes per client per link |
| Abusing the public demo | The demo account is read-only on the server, so it can't be used to create links that redirect to phishing pages [[CP12](../server/middleware/demo.middleware.js)] |
| Formulas in the CSV export | A referrer is visitor input, so a value that starts like a formula gets a leading apostrophe |
| Searching your links | Search text is escaped before it becomes a regex, so `(` can't break the query |
| Deleting an account | The password is asked for again, and the account's links, clicks, stats and visitor markers are all removed |

## Data model

| Collection | Holds | Indexes |
|---|---|---|
| `users` | name, email, bcrypt password hash (cost 12, not returned by queries unless asked for), `isDemo` | `email` unique |
| `urls` | owner, `originalUrl`, `shortCode`, alias, `isActive`, `expiresAt`, `maxClicks`, `isProtected`, link password hash (never sent in a response), `totalClicks`, `lastVisitedAt` | `shortCode` unique, `(userId, createdAt)`, `(userId, isActive)` |
| `analytics` | one raw click: link, browser, OS, device, country, referrer, grouped source, time | `(urlId, timestamp)`, plus a TTL on `timestamp` when `CLICK_RETENTION_DAYS` is set |
| `dailystats` | per link per UTC day: clicks, unique visitors, and count maps by browser, OS, device, country and referrer source | `(urlId, day)` unique, `day` |
| `linkstats` | per link, all time: the same counts and maps as `dailystats` | `urlId` unique |
| `dailyvisitors` | per link per day: one visitor hash | `(urlId, day, hash)` unique, TTL of 2 days |

## Code layout

A request runs through the middleware in [app.js](../server/app.js): logging, Helmet, the global rate limit, CORS, body parsing with a 10 KB cap and NoSQL-operator stripping. It then reaches a route.

| Layer | Folder | What it does |
|---|---|---|
| Routes | [routes/](../server/routes) | Map paths to controllers, with `protect`, `blockDemoWrites` and the rate limits each route needs |
| Controllers | [controllers/](../server/controllers) | Read the request, call a service, send `{ success, data }` |
| Services | [services/](../server/services) | The redirect cache, click recording, analytics, links and accounts. They throw `AppError` with a status |
| Models | [models/](../server/models) | Mongoose schemas for the six collections |
| Config | [config/](../server/config) | The MongoDB connection and the optional Redis client |
| Utilities | [utils/](../server/utils) | The LRU cache, short codes, JWT cookies, user-agent parsing, referrer grouping, visitor hashes, CSV cells and URL checks |

[server.js](../server/server.js) connects to MongoDB, listens and shuts down cleanly, and exports the app, which is what Vercel runs.

## Web app

The client is React with Vite and Tailwind CSS v4. [App.jsx](../client/src/App.jsx) sets up these routes.

| Path | Page |
|---|---|
| `/` | Landing page with the site-wide totals |
| `/login`, `/signup` | Sign in, create an account, or try the demo |
| `/dashboard` | The user's links, with search, paging and the create, edit, QR, switch and delete actions |
| `/analytics/:urlId` | One link's stats and charts, and the CSV export |
| `/profile` | The user's name, email and join date, and deleting the account |
| `/unlock/:shortCode` | The password form for a protected link |
| `/link-not-found`, `/link-expired` | Where a broken short link lands |

`/dashboard`, `/analytics/:urlId` and `/profile` sit behind `ProtectedRoute`. On start, `App` calls `checkAuth()` in the Zustand [auth store](../client/src/store/authStore.js), which asks `GET /api/auth/me` whether the cookie is still valid. The shared [Axios instance](../client/src/services/api.js) sends cookies with every request. On a `401` it clears the auth state, and it sends the user to `/login` only from one of those three pages, so a signed-out visitor stays on the landing page. Unlocking a link and deleting the account send their requests with `passwordCheck`, because their `401` means a wrong password, and the instance leaves those alone.

The `useUrls` and `useAnalytics` hooks make the link and analytics calls. [HopFlow.jsx](../client/src/components/analytics/HopFlow.jsx) draws a link's referrers and its countries or devices as ribbons as wide as their clicks, with the layout worked out in [hopFlow.js](../client/src/utils/hopFlow.js). [PulseStrip.jsx](../client/src/components/analytics/PulseStrip.jsx) draws clicks per day on the analytics page, on the landing page, and in each dashboard row from the `clicksLast14Days` that `GET /api/urls` adds to each link. The browser, OS and device breakdowns are bar lists in [BarList.jsx](../client/src/components/analytics/BarList.jsx), and `ThemeContext` switches between the light and dark themes. Everything is styled with Tailwind utilities, and the colours, type scale and animations they use are set in [index.css](../client/src/index.css).
