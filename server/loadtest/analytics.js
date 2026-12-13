import autocannon from 'autocannon';
import jwt from 'jsonwebtoken';
import { readArgs, summarize } from './args.js';

/*
 * Analytics page latency for one link, as its owner. The session cookie is
 * signed with the server's JWT_SECRET, as a real login would set it.
 *
 *   JWT_SECRET=... node loadtest/analytics.js --url http://127.0.0.1:4200 --user <id> --link <id>
 */
const args = readArgs({ url: 'http://127.0.0.1:3000', connections: 10, duration: 20, label: 'analytics' });

const token = jwt.sign({ id: args.user }, process.env.JWT_SECRET, { expiresIn: '1h' });

const result = await autocannon({
  url: `${args.url}/api/analytics/${args.link}`,
  connections: Number(args.connections),
  duration: Number(args.duration),
  headers: { cookie: `token=${token}` },
});

console.log(JSON.stringify(summarize(args.label, result)));
