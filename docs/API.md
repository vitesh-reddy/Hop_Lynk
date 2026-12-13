# Hop Lynk API

The API is an Express app built in [server/app.js](../server/app.js). Paths below are relative to the site's origin. That's `http://localhost:3000` when the API runs on its own, or the Vite dev server at `http://localhost:5173`, which forwards `/api` and `/r` to it.

## Conventions

Requests and responses are JSON. Every response has `success`, and most have `data` or `message`.

```json
{ "success": false, "message": "This alias is already taken. Please choose another." }
```

Errors go through one handler that sets the status from the error [[CP1](../server/middleware/error.middleware.js#L10-L55)].

| Cause | Status |
|---|---|
| A Mongoose validation failure, such as a password under 8 characters | `400`, with each field's message joined |
| An id that isn't a valid ObjectId | `400` "Invalid resource ID format" |
| Missing, invalid or expired session, or a wrong password | `401` |
| A write from the read-only demo account | `403` |
| A link that doesn't exist or belongs to someone else | `404` "URL not found" |
| A duplicate email or alias | `409` |
| A link that is switched off, expired or out of clicks, when unlocking | `410` |
| Too many requests | `429` |
| Anything else | `500` |

With `NODE_ENV=development`, error responses also carry the `stack`.

### Session

Signing up, logging in or starting the demo sets a `token` cookie holding a JWT. It lasts 7 days, or `JWT_EXPIRES_IN`. The cookie is HTTP-only. In production it's also `Secure` and `SameSite=Strict`, and elsewhere it's `SameSite=Lax` [[CP2](../server/utils/generateToken.js#L8-L24)]. Routes marked "Signed in" read that cookie and answer `401` without a valid one [[CP3](../server/middleware/auth.middleware.js#L4-L29)].

### Limits

Limits are counted per client IP and per API instance [[CP4](../server/middleware/rateLimit.middleware.js)]. Behind a proxy, set `TRUST_PROXY` so the IP comes from `X-Forwarded-For`. On Vercel that's automatic.

| Requests | Limit | Setting |
|---|---|---|
| Everything except short links | 200 per 15 minutes | `RATE_LIMIT_MAX` |
| Short links, `/r/:shortCode` | 300 per minute | `REDIRECT_RATE_LIMIT_MAX` |
| Signup, login, demo and account deletion | 10 per 15 minutes | `AUTH_RATE_LIMIT_MAX` |
| Password attempts on one link | 10 per 15 minutes | `UNLOCK_RATE_LIMIT_MAX` |

Session checks with `GET /api/auth/me` don't count against the login limit. Responses carry the `RateLimit-*` headers. Request bodies are capped at 10 KB, and keys starting with `$` or containing `.` are removed.

## Endpoints

| Method | Path | Access | What it does |
|---|---|---|---|
| GET | `/health` | Public | `{"status": "OK", "timestamp": ...}` |
| GET | `/r/:shortCode` | Public | Redirects with `302` to the original URL and records the click. A missing code goes to `/link-not-found`, a link that's off, expired or out of clicks goes to `/link-expired`, and a password-protected link goes to `/unlock/:shortCode` |
| POST | `/api/public/links/:shortCode/unlock` | Public | Checks a protected link's `password` and returns `{ "originalUrl" }`, recording the click. `401` for a wrong password, `404` for a missing link, `410` for a closed one |
| GET | `/api/public/overview` | Public | Site-wide totals and clicks per day for the landing page |
| POST | `/api/auth/signup` | Public | Creates an account from `name`, `email` and `password` and signs it in. `201`, or `409` if the email is taken |
| POST | `/api/auth/login` | Public | Signs in with `email` and `password`. `401` for wrong credentials |
| POST | `/api/auth/demo` | Public | Signs into the shared read-only demo account. `404` unless `DEMO_EMAIL` is set and `npm run seed` has created that account |
| POST | `/api/auth/logout` | Signed in | Clears the session cookie |
| GET | `/api/auth/me` | Signed in | The signed-in user's `_id`, `name`, `email`, `isDemo` and dates |
| DELETE | `/api/auth/me` | Signed in | Deletes the account, its links and their clicks. Takes `password`. `401` for a wrong password |
| GET | `/api/urls` | Signed in | The user's links, newest first. Takes `page`, `limit` (1 to 50, default 10) and `search` |
| POST | `/api/urls` | Signed in | Creates a link. `201` with the link |
| GET | `/api/urls/:id` | Signed in | One of the user's links |
| PATCH | `/api/urls/:id` | Signed in | Changes `originalUrl`, `customAlias`, `expiresAt`, `isActive`, `maxClicks` or `password`. Only the fields sent change |
| DELETE | `/api/urls/:id` | Signed in | Deletes the link and everything recorded about it |
| PATCH | `/api/urls/:id/toggle` | Signed in | Switches the link between active and inactive |
| GET | `/api/analytics/:urlId` | Signed in | The link's analytics, described below |
| GET | `/api/analytics/:urlId/clicks.csv` | Signed in | Every stored click of the link as a CSV download |

Every `/api/urls` and `/api/analytics` query also filters by the signed-in user, so one user's links answer `404` to anyone else [[CP5](../server/services/url.service.js#L135-L139)]. The demo account gets `403` from every route that would change data [[CP6](../server/middleware/demo.middleware.js)].

## Creating and changing a link

`POST /api/urls` takes:

| Field | Type | Notes |
|---|---|---|
| `originalUrl` | string | Required. `https://` is added when there's no scheme, and only `http` and `https` are accepted |
| `customAlias` | string | Optional. 3 to 30 letters, digits, `-` or `_`. Becomes the short code, and has to be free |
| `expiresAt` | ISO timestamp | Optional. Must be in the future |
| `maxClicks` | integer | Optional. The link closes after this many clicks. `1` makes a one-time link |
| `password` | string | Optional, 4 to 72 characters. Visitors must enter it on the unlock page |

`PATCH /api/urls/:id` takes the same fields plus `isActive`. Sending `null` for `maxClicks`, `password` or `expiresAt` removes it. Without an alias, the short code is 8 random characters from `nanoid`.

```bash
curl -X POST http://localhost:3000/api/urls \
  -H 'Content-Type: application/json' -b cookies.txt \
  -d '{"originalUrl": "shop.example.com/winter-sale", "customAlias": "winter-sale", "maxClicks": 5000}'
```

```json
{
  "success": true,
  "data": {
    "_id": "6b1da537e20d35fc74af9990",
    "userId": "6b1da4ea44d7ecae247953a9",
    "originalUrl": "https://shop.example.com/winter-sale",
    "shortCode": "winter-sale",
    "customAlias": "winter-sale",
    "isActive": true,
    "expiresAt": null,
    "totalClicks": 0,
    "maxClicks": 5000,
    "isProtected": false,
    "lastVisitedAt": null,
    "createdAt": "2026-12-13T10:15:00.000Z",
    "updatedAt": "2026-12-13T10:15:00.000Z",
    "__v": 0
  }
}
```

The password hash never appears in a response [[CP7](../server/models/Url.model.js)]. The short link is then `/r/winter-sale`.

## Listing links

`GET /api/urls?page=1&limit=10&search=sale` matches `search` literally against the original URL, short code and alias, ignoring case.

```json
{
  "success": true,
  "urls": [ { "_id": "...", "shortCode": "winter-sale", "totalClicks": 980, "clicksLast14Days": [22, 20, 16, 18, 21, 25, 19, 28, 26, 32, 40, 41, 61, 45] } ],
  "pagination": { "total": 8, "page": 1, "limit": 10, "pages": 1 }
}
```

Each link also has `clicksLast14Days`, its clicks on each of the last 14 UTC days, oldest first and ending today, with `0` for days without clicks. One query reads the daily stats of the whole page through the `(urlId, day)` index [[CP10](../server/services/url.service.js#L106-L125)].

## Link analytics

`GET /api/analytics/:urlId` returns the following. The breakdowns and `uniqueVisitors` come from the link's all-time stats, and `clicksByDay` from its last 30 daily stats documents, so the response costs the same for any link [[CP8](../server/services/analytics.service.js#L52-L92)].

| Field | Holds |
|---|---|
| `url` | The link itself |
| `stats` | `totalClicks`, `uniqueVisitors`, `uniqueCountries` and `lastVisitedAt` |
| `charts.byBrowser`, `charts.byOS`, `charts.byReferrer` | The top 10, as `{ "name", "value" }` |
| `charts.byDevice` | Every device type, as `{ "name", "value" }` |
| `charts.byCountry` | The top 15, as `{ "name", "value" }` |
| `charts.clicksByDay` | 30 entries, oldest first, as `{ "date": "YYYY-MM-DD", "clicks" }`, with `0` for days without clicks |
| `recent` | The 10 latest clicks, each with `browser`, `os`, `device`, `country`, `referrer`, `source` and `timestamp` |

`source` is the referrer grouped by site, so `l.instagram.com` and `www.instagram.com` are both "Instagram". `uniqueVisitors` adds up each day's unique visitors, so someone who clicks on two days counts twice.

`GET /api/analytics/:urlId/clicks.csv` streams the raw clicks newest first, with the columns `timestamp`, `browser`, `os`, `device`, `country`, `source` and `referrer`. A value that starts with `=`, `+`, `-` or `@` gets a leading apostrophe, so a spreadsheet never runs it as a formula.

## Site overview

`GET /api/public/overview` returns `totalUrls`, `activeLinks`, `totalClicks`, `clicksLast7Days`, `topReferrer` and `topCountry`, plus `clicksByDay` for the last 14 days. The top referrer and country cover the last 30 days. Each API instance reuses one result for a minute [[CP9](../server/services/public.service.js)].
