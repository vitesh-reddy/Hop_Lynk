import autocannon from 'autocannon';
import { readArgs, summarize } from './args.js';

/*
 * Redirect throughput: many clients opening short links lt0 to lt<links-1>.
 * Popularity follows a Zipf curve, so a few links get most of the traffic,
 * as on a real shortener.
 *
 *   node loadtest/redirects.js --url http://127.0.0.1:4200 --label new-1-worker
 *
 * With --rate, the clients send that many requests per second in total
 * instead of as many as they can, which finds the highest rate a setup can
 * sustain while every click is still recorded.
 */
const args = readArgs({ url: 'http://127.0.0.1:3000', links: 1000, zipf: 1.1, connections: 200, duration: 20, workers: 4, rate: 0, label: 'redirects' });

const links = Number(args.links);
const weights = Array.from({ length: links }, (_, i) => 1 / (i + 1) ** Number(args.zipf));
const total = weights.reduce((sum, w) => sum + w, 0);
const cumulative = [];
weights.reduce((sum, w, i) => (cumulative[i] = sum + w / total), 0);

// A fixed list of paths drawn from the curve, shared by every worker
const paths = Array.from({ length: 50000 }, () => {
  const roll = Math.random();
  let low = 0;
  let high = links - 1;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (cumulative[mid] < roll) low = mid + 1;
    else high = mid;
  }
  return `/r/lt${low}`;
});

const result = await autocannon({
  url: args.url,
  connections: Number(args.connections),
  duration: Number(args.duration),
  workers: Number(args.workers),
  requests: paths.map((path) => ({ method: 'GET', path })),
  // autocannon applies overallRate to each worker, so it's split between them
  ...(Number(args.rate) > 0 && { overallRate: Number(args.rate) / Number(args.workers) }),
});

console.log(JSON.stringify(summarize(args.label, result)));
