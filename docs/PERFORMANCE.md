# Performance

These load tests compare Hop Lynk before scaling with Hop Lynk after it, against the same MongoDB and the same mock data. Before scaling, the app read MongoDB on every redirect, wrote each click during the request, and built the analytics page from every raw click. After scaling, it has the link cache, batched click writes and pre-aggregated stats that [ARCHITECTURE.md](ARCHITECTURE.md) describes.

Everything ran on one Apple M4 Pro laptop with 14 CPU cores and 48 GB of memory. MongoDB 6.0 and the load generator ran on the same laptop, so there was no network between the API and the database. Every number on this page comes from runs on 13 December 2026, and the raw results of every run are in [server/loadtest/results/2026-12-13.json](../server/loadtest/results/2026-12-13.json).

## The results

| | Before scaling, 1 process | After scaling, 1 worker | After scaling, 8 workers |
|---|---|---|---|
| Redirects a second | 2,351 | 7,740 | 34,860 |
| Median redirect time | 42 ms | 11 ms | 2 ms |
| 99th percentile | 52 ms | 22 ms | 12 ms |
| MongoDB round trips per 1,000 clicks | 3,000 | 10.2 | 14.6 |
| Clicks lost | 0 | 0 | 0 |

![Redirects a second: 2,351 before scaling, 7,740 after scaling on one worker and 34,860 on eight](images/redirect_throughput.png)

These runs used 100 connections for 30 seconds, each sending requests as fast as the server answered. After scaling, one worker serves 3.3 times as many redirects as the single process before it, and eight workers serve 14.8 times as many. Each of the 1,045,840 redirects in the eight-worker run was stored as a raw click, an increment of its link's counter and an entry in its daily stats.

The analytics page answers in a median of 9 ms for every link tested, from 10,000 clicks to 1,000,000 and from 30 days old to two years. Before scaling, it takes 2,657 ms for the link with a million clicks.

## Redirects

[loadtest/redirects.js](../server/loadtest/redirects.js) opens the short links `lt0` to `lt999` through [autocannon](https://github.com/mcollina/autocannon). Their popularity follows a Zipf curve with exponent 1.1, so a few links get most of the traffic, as on a real shortener. Every response in every redirect run was a `302`.

### Every click is stored

Before and after each run, the test waits until the counts in MongoDB stop changing, which means every buffered click has been written. It then compares the redirects autocannon received with what was stored, using [loadtest/counts.js](../server/loadtest/counts.js) for the clicks and [loadtest/dbOps.js](../server/loadtest/dbOps.js) for MongoDB's command counters. With `--rate`, autocannon sends a fixed number of requests a second, and without it, as many as the server answers.

| Setup | Requests a second asked for | Redirects a second | Redirects served | Raw clicks stored | Seconds to drain after | MongoDB round trips per 1,000 clicks |
|---|---|---|---|---|---|---|
| Before scaling | as many as answered | 2,351 | 70,507 | 70,607 | 2.9 | 3,000 |
| After scaling, 1 worker | 4,000 | 4,017 | 120,476 | 120,480 | 3.0 | 11.3 |
| | 6,000 | 6,022 | 180,609 | 180,613 | 5.5 | 11.0 |
| | 8,000 | 7,758 | 232,727 | 232,800 | 5.6 | 10.5 |
| | 10,000 | 7,729 | 231,855 | 231,955 | 5.7 | 10.4 |
| | as many as answered | 7,740 | 232,175 | 232,275 | 5.7 | 10.2 |
| After scaling, 8 workers | 10,000 | 10,040 | 301,095 | 301,099 | 3.3 | 21.8 |
| | 20,000 | 20,057 | 601,501 | 601,505 | 3.6 | 18.5 |
| | 30,000 | 29,915 | 897,286 | 897,290 | 6.5 | 15.8 |
| | 40,000 | 35,289 | 1,058,615 | 1,058,692 | 6.9 | 14.7 |
| | as many as answered | 34,860 | 1,045,840 | 1,045,940 | 7.3 | 14.6 |

In every run the raw clicks, the link counters and the daily stats each grew by at least the number of redirects served. The few extra clicks are requests that were in flight when autocannon stopped counting, or that it gave up on after its 10-second timeout, and that the server answered and recorded anyway. There are never more of them than the connections plus those timeouts, so a run with 100 connections and no timeouts has at most 100.

One worker tops out at about 7,750 redirects a second, and asking for 8,000 or 10,000 gets no more. Eight workers top out at about 35,000. The drain time includes the check itself, two counts with a 2-second pause between them, which grows as the collections grow. It took 2.9 seconds before scaling, where each click is written during the request and there is nothing to drain.

Round trips per 1,000 clicks are higher at low rates and with more workers, because part of them is a fixed cost. Each worker reads a link from MongoDB once every 30 seconds for its own cache, and writes its own batches, which are smaller when traffic is light. In the eight-worker runs, the round trips per 1,000 clicks are:
- 2 `insert` commands for the raw clicks, in batches of 500, plus one for each batch that holds a visitor its worker hasn't seen today
- 6 `update` commands, the three `bulkWrite` calls of each batch
- 6.6 to 12.6 `find` commands, the cache misses

autocannon reports a 99th percentile of 4 to 5 seconds for every run with `--rate`, even at 4,000 a second, where the unpaced runs at nearly twice the rate show 22 ms. That points at autocannon's pacing, not the server, so this page gives no latency for paced runs.

### Two minutes at full speed

A 30-second run can hide a backlog that grows slowly. These runs last 120 seconds, as fast as the server answers.

| Setup | Redirects a second | Median | 99th percentile | Redirects served | Raw clicks stored | Seconds to drain after |
|---|---|---|---|---|---|---|
| After scaling, 1 worker | 7,725 | 11 ms | 22 ms | 926,951 | 927,051 | 8.9 |
| After scaling, 8 workers | 33,291 | 2 ms | 13 ms | 3,994,810 | 3,994,910 | 8.1 |

Eight workers served nearly four million redirects in the two minutes, and every one was stored. One count of the 24 million raw clicks in the database after all the runs took 3.4 seconds, so by the end the check alone took 8 to 9 seconds. The drains after these runs took no longer than that, so the click buffers kept up with full-speed traffic for the whole two minutes.

### By number of connections

Each of these runs lasted 20 seconds.

| Connections | Before scaling, redirects a second | Before scaling, median and 99th percentile | 1 worker, redirects a second | 1 worker, median and 99th percentile | 8 workers, redirects a second | 8 workers, median and 99th percentile |
|---|---|---|---|---|---|---|
| 10 | 2,424 | 3 and 6 ms | 7,569 | 0 and 8 ms | 23,132 | 0 and 1 ms |
| 50 | 2,381 | 19 and 36 ms | 7,880 | 4 and 14 ms | 32,277 | 1 and 10 ms |
| 100 | 2,236 | 43 and 61 ms | 7,512 | 11 and 25 ms | 30,497 | 2 and 18 ms |
| 200 | 2,188 | 92 and 136 ms | 7,434 | 25 and 49 ms | 31,300 | 4 and 28 ms |

Past 50 connections the throughput stays level, so more connections only make each request wait longer. At 200 connections one worker after scaling keeps its median at 25 ms, where the single process before scaling takes 92 ms.

At 200 connections every setup had 43 to 52 requests time out after autocannon's 10 seconds. macOS limits a listening socket's queue to 128 waiting connections (`kern.ipc.somaxconn`), and the timeouts happen before scaling too, so they most likely come from that queue and not from either version of the server. That hasn't been checked further. The other runs on this page use 100 connections, which stays under it.

The eight-worker figure at 100 connections is 30,497 here, and 34,860 and 35,189 in two 30-second runs. Repeat runs on this laptop differ by up to about 15 percent, so a smaller difference between two rows means little.

### By number of workers

| Workers | Redirects a second | Median | 99th percentile | MongoDB round trips per 1,000 clicks |
|---|---|---|---|---|
| 1 | 7,731 | 11 ms | 23 ms | 11.1 |
| 2 | 15,455 | 5 ms | 14 ms | 12.0 |
| 4 | 28,380 | 2 ms | 12 ms | 12.9 |
| 8 | 35,189 | 2 ms | 12 ms | 15.8 |
| 12 | 33,718 | 2 ms | 18 ms | 19.1 |

![Redirects a second by number of workers, against a dashed line for linear scaling from one worker](images/worker_scaling.png)

Two workers serve twice as many redirects as one, and four serve 3.7 times as many. Past four, the workers share the laptop's 14 cores with MongoDB and autocannon's four threads, and twelve workers serve fewer than eight. On separate machines each worker would keep its cores, so these figures are a lower bound for that case.

### What the cache and the batches are worth

These runs change one setting on one worker and keep everything else the same.

| Setup | Redirects a second | Clicks stored | Link lookups per 1,000 redirects | MongoDB round trips per 1,000 redirects |
|---|---|---|---|---|
| After scaling, default settings | 7,740 | all 232,175 | 1.9 | 10.2 |
| Link cache entries kept for 1 ms, `REDIRECT_CACHE_TTL_MS=1` | 6,918 | all 207,533 | 130.0 | 139.2 |
| Batches of one click, `CLICK_BATCH_SIZE=1` | 8,799 | 101,012 of 263,953 | 1.9 | 1,533.6 |

With the cache nearly off, 130 of every 1,000 redirects send a link lookup to MongoDB, against 1.9 with it. The number isn't higher because concurrent misses for one link share a single lookup, and an entry serves every request that arrives in its millisecond. Throughput drops by only 11 percent here, because MongoDB is on the same laptop and a lookup takes well under a millisecond. Over a network each of those lookups would add a round trip to the redirect.

Written one click at a time, one worker stores about 1,250 clicks a second while it serves 8,799 redirects a second. Worked out from those two rates, the backlog reached its cap of 100,000 clicks (`CLICK_MAX_PENDING`) after about 13 seconds, and from then on new clicks were dropped, 162,941 of them, 62 percent of the run. The redirects kept working, which is what the cap is for, and they ran faster, most likely because a dropped click costs the worker nothing. In batches of 500, one writer stores about 9,700 clicks a second, as the next section shows.

## Click writes

[loadtest/writeThroughput.js](../server/loadtest/writeThroughput.js) calls the same `writeClicks()` the server uses, with full batches of 500 spread over the 1,000 load-test links, from one to eight processes at once. This is how fast the click buffers can be emptied. With new visitors every click needs a visitor marker, and with returning visitors none does.

| Writers | New visitors, clicks a second | Returning visitors, clicks a second |
|---|---|---|
| 1 | 9,732 | 10,417 |
| 2 | 17,316 | 18,692 |
| 4 | 27,165 | 28,623 |
| 8 | 34,973 | 37,471 |

Eight writers store about as many clicks a second as eight workers serve redirects. The two-minute runs above show the buffers keeping up with full-speed traffic, on a laptop where the same cores also serve the redirects.

Counting each click into its link's all-time stats costs write capacity. The same test ran with and without that `bulkWrite`, alternating the two versions twice.

| Writers | Visitors | With all-time stats, clicks a second | Without, clicks a second |
|---|---|---|---|
| 1 | new | 8,457 and 8,909 | 10,025 and 10,204 |
| 1 | returning | 10,127 and 9,926 | 11,364 and 11,268 |
| 8 | new | 35,088 and 33,970 | 46,444 and 44,506 |
| 8 | returning | 36,322 and 36,446 | 47,761 and 49,459 |

With one writer the all-time stats cost 11 to 16 percent, and with eight about a quarter. Each batch in this test spreads its 500 clicks over 500 different links, so it updates 500 more documents that every other writer is updating too, which is the worst case for a per-link write. Real traffic is skewed, like the Zipf curve of the redirect tests, so a batch touches fewer links and the cost should be smaller, though these runs don't measure that. The flat analytics times below are what this pays for.

After all the runs, the all-time stats in the database added up to 22,286,883 clicks. That is exactly the daily stats' 23,726,883 less the 1,440,000 clicks written by the version without all-time stats.

## Analytics page

[loadtest/analytics.js](../server/loadtest/analytics.js) asks for one link's analytics with 10 connections for 15 seconds, signed in as the link's owner. The links come from the seed script. The `heavy` links have their clicks spread over the last 60 days, and the `aged` links have 50 clicks a day on average over the given number of days, with newer days busier.

| Link | Clicks | Days with clicks | Before scaling, median and 99th percentile | After scaling, median and 99th percentile |
|---|---|---|---|---|
| `heavy-10000` | 10,000 | 61 | 27 and 49 ms | 9 and 16 ms |
| `heavy-100000` | 100,000 | 61 | 238 and 402 ms | 9 and 15 ms |
| `heavy-1000000` | 1,000,000 | 61 | 2,657 and 3,248 ms | 9 and 15 ms |
| `aged-30` | 1,500 | 31 | 12 and 20 ms | 9 and 15 ms |
| `aged-90` | 4,500 | 91 | 16 and 26 ms | 9 and 14 ms |
| `aged-365` | 18,250 | 366 | 36 and 68 ms | 9 and 15 ms |
| `aged-730` | 36,500 | 731 | 67 and 128 ms | 9 and 15 ms |

![Analytics median response time on a log scale: before scaling it grows with clicks and with age, after scaling it stays at 9 ms](images/analytics_latency.png)

Before scaling, each request runs a count and five aggregations over every raw click of the link, so its time grows with the link's clicks. Alone, one request for the million-click link took 0.60 to 0.64 seconds, and with 10 at once the median was 2,657 ms. After scaling, the page reads one all-time stats document, the last 30 daily stats documents and the 10 latest clicks, so neither the number of clicks nor the link's age changes its cost.

## What the load tests found

Two problems in the scaled code showed up only under load, and both are fixed.

### Duplicate visitor markers stalled writes

The batched write path, as first written, inserted a visitor marker for every click, and relied on the unique index to reject the ones for returning visitors. Returning visitors already slowed writes down with four writers, and with eight the write rate collapsed.

| Writers | New visitors, clicks a second | Returning visitors, clicks a second |
|---|---|---|
| 2 | 19,139 | 14,184 |
| 4 | 33,898 | 23,055 |
| 8 | 47,337 | 1,980 |

The likely cause is eight processes inserting the same duplicate markers and contending for the same unique-index entries. That is inferred from the numbers, because four writers were fine and the fix removed the collapse, and it wasn't traced inside MongoDB. The fix is that each instance remembers the visitors it has marked, up to `VISITOR_CACHE_SIZE`, and sends one marker per visitor per batch. With that change alone, the same test with eight writers stored 42,838 clicks a second with new visitors and 51,037 with returning ones. The all-time stats came later, which is why these two figures are above the ones in the write table.

### The analytics page slowed down with a link's age

The stats-based analytics page, as first written, added up every daily stats document of the link, and the `aged` links showed what that costs.

| Link | Before scaling, median | Daily stats only, median | After scaling, median |
|---|---|---|---|
| `aged-30` | 13 ms | 12 ms | 9 ms |
| `aged-90` | 17 ms | 22 ms | 9 ms |
| `aged-365` | 39 ms | 70 ms | 9 ms |
| `aged-730` | 70 ms | 140 ms | 9 ms |

A link with two years of daily clicks loaded twice as slowly as before scaling, because reading 731 documents with their count maps took longer than grouping 36,500 small clicks. The fix is one all-time stats document per link, which every batch adds to, so the page reads that document and the last 30 days. The first two columns come from a run earlier the same day, against the same mock data.

## Click limits under concurrency

[loadtest/clickLimit.js](../server/loadtest/clickLimit.js) creates a new link with a limit of 1,000 clicks and sends 5,000 requests at it, 100 at a time.

| Setup | Sent to the destination | Sent to `/link-expired` | `totalClicks` stored |
|---|---|---|---|
| After scaling, 1 worker | 1,000 | 4,000 | 1,000 |
| After scaling, 8 workers | 1,000 | 4,000 | 1,000 |

The limit held exactly with eight processes racing for the last clicks. Before scaling, the app has no click limits, so it isn't in this table.

## Memory

[loadtest/cacheMemory.js](../server/loadtest/cacheMemory.js) fills each in-process cache with entries shaped like the real ones and measures the heap.

| Cache | Entries | Memory | Bytes per entry |
|---|---|---|---|
| Links, at the default `REDIRECT_CACHE_SIZE` | 10,000 | 3.1 MB | 313 |
| Links | 100,000 | 27.9 MB | 279 |
| Visitors already marked, at the default `VISITOR_CACHE_SIZE` | 100,000 | 30.2 MB | 302 |

Each worker has its own caches, so eight workers with full caches hold about eight times these figures. A smaller `VISITOR_CACHE_SIZE` saves memory, and costs one marker insert for each returning visitor that no longer fits.

## How the tests were run

- The laptop runs macOS and Node.js 18.20.2.
- MongoDB 6.0.14 runs with WiredTiger, MongoDB's default storage engine, started by `mongodb-memory-server` with its data in a temporary folder.
- autocannon 7.15.0 runs with four worker threads.
- The data comes from `npm run seed -- --links 1000 --clicks 20 --heavy 10000,100000,1000000 --aged 30,90,365,730`. That's 1,000 load-test links with 20 clicks each, three links with 10,000, 100,000 and 1,000,000 clicks, and four links with clicks every day for 30, 90, 365 and 730 days, all mock data.
- Each set of redirect runs starts with a 5-second warm-up, and the servers aren't restarted between runs unless a run needs a different worker count or setting.
- The rate limits are raised for both versions. After scaling, the code takes `RATE_LIMIT_MAX`, `REDIRECT_RATE_LIMIT_MAX` and `AUTH_RATE_LIMIT_MAX` from the environment. Before scaling, the limits are written in the code, so its limiter file was edited in a throwaway copy for the test. Otherwise both versions would answer `429` within the first second.
- Redis isn't used. Each worker uses only its own memory cache, so the multi-worker figures are without the shared cache. The tests never use the Upstash database, whose free plan allows 500K commands a month.

## What these numbers don't show

- Workers, MongoDB and the load generator share one laptop. A deployment pays a network round trip for every database call, which makes the drop from 3,000 round trips per 1,000 clicks to about 10 matter more there.
- In the redirect tests every request comes from one IP address and one user agent, so each link has one visitor a day. The write test covers new visitors.
- The Vercel path, where each click is written straight away inside `waitUntil()`, isn't load tested.

## Run it yourself

Start MongoDB, then seed the data from `server/`:

```bash
MONGO_URI=mongodb://127.0.0.1:27017/hoplynk-bench JWT_SECRET=<secret> DEMO_EMAIL=bench@hoplynk.app \
  npm run seed -- --links 1000 --clicks 20 --heavy 10000,100000,1000000 --aged 30,90,365,730
```

Start the API with one worker, or with 8 by setting `WEB_CONCURRENCY=8`, and raise the rate limits for the test:

```bash
MONGO_URI=... JWT_SECRET=<secret> PORT=4200 WEB_CONCURRENCY=1 \
  RATE_LIMIT_MAX=100000000 REDIRECT_RATE_LIMIT_MAX=100000000 AUTH_RATE_LIMIT_MAX=100000000 \
  node cluster.js
```

For a redirect run, read the counts and the command counters before and after it, waiting each time until the counts stop changing:

```bash
MONGO_URI=... node loadtest/counts.js
MONGO_URI=... node loadtest/dbOps.js
node loadtest/redirects.js --url http://127.0.0.1:4200 --duration 30 --connections 100 --workers 4 --label new-1-worker
node loadtest/redirects.js --url http://127.0.0.1:4200 --duration 30 --connections 100 --workers 4 --rate 6000 --label new-1-worker
```

The other tests:

```bash
MONGO_URI=... DEMO_EMAIL=bench@hoplynk.app node loadtest/ids.js   # the user id and the heavy and aged links' ids
JWT_SECRET=<secret> node loadtest/analytics.js --url http://127.0.0.1:4200 --user <user id> --link <link id> --duration 15
MONGO_URI=... JWT_SECRET=<secret> node loadtest/writeThroughput.js --clicks 40000 --batch 500 --visitors new
MONGO_URI=... node loadtest/clickLimit.js --url http://127.0.0.1:4200 --limit 1000 --requests 5000 --concurrency 100
node --expose-gc loadtest/cacheMemory.js --kind visitors --entries 100000
```
