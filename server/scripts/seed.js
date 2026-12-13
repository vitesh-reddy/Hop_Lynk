import 'dotenv/config';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User.model.js';
import Url from '../models/Url.model.js';
import { writeClicks } from '../services/click.service.js';
import { deleteLinksData } from '../services/url.service.js';
import { groupReferrer } from '../utils/referrer.js';
import { hashVisitor, toDay } from '../utils/visitorHash.js';

/*
 * Fills the database with mock data for the demo account.
 *
 *   npm run seed                                   demo account with 8 mock links
 *   npm run seed -- --links 1000 --clicks 20       also 1,000 load-test links, lt0 to lt999
 *   npm run seed -- --heavy 10000,1000000          also links heavy-10000 and heavy-1000000 with that many clicks
 *   npm run seed -- --aged 30,365                  also links aged-30 and aged-365, with 50 clicks a day for that many days
 *
 * Every name, URL and click is made up. Clicks go through writeClicks(), the
 * same code the API uses, so the daily stats match the raw clicks.
 */

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, arg, i, all) => (arg.startsWith('--') ? [...pairs, [arg.slice(2), all[i + 1]]] : pairs), [])
);

const DAY_MS = 24 * 60 * 60 * 1000;
const CHUNK = 5000;

const weighted = (options) => {
  const total = options.reduce((sum, [, weight]) => sum + weight, 0);
  return () => {
    let roll = Math.random() * total;
    for (const [value, weight] of options) {
      roll -= weight;
      if (roll <= 0) return value;
    }
    return options[0][0];
  };
};

const pickBrowser = weighted([['Chrome', 55], ['Safari', 20], ['Edge', 8], ['Firefox', 7], ['Samsung Internet', 6], ['Opera', 4]]);
const pickOs = weighted([['Android', 38], ['iOS', 24], ['Windows', 20], ['Mac OS', 12], ['Linux', 6]]);
const pickDevice = weighted([['Mobile', 60], ['Desktop', 34], ['Tablet', 6]]);
const pickCountry = weighted([['US', 30], ['IN', 22], ['GB', 10], ['DE', 8], ['CA', 7], ['BR', 6], ['AU', 5], ['FR', 5], ['JP', 4], ['SG', 3]]);
const pickReferrer = weighted([
  ['', 28],
  ['https://l.instagram.com/', 16],
  ['https://t.co/x7Kd2', 12],
  ['https://www.linkedin.com/feed/', 11],
  ['https://www.google.com/', 10],
  ['https://web.whatsapp.com/', 9],
  ['https://news.ycombinator.com/', 7],
  ['https://www.reddit.com/r/webdev/', 7],
]);

/**
 * Makes mock clicks for one link over the last `days` days, newer days busier.
 */
const mockClicks = (urlId, count, days = 60) => {
  const visitors = Math.max(1, Math.round(count * 0.6));
  return Array.from({ length: count }, () => {
    const timestamp = new Date(Date.now() - Math.floor(Math.random() ** 1.7 * days * DAY_MS));
    const day = toDay(timestamp);
    const referrer = pickReferrer() || 'Direct';
    return {
      urlId,
      browser: pickBrowser(),
      os: pickOs(),
      device: pickDevice(),
      country: pickCountry(),
      referrer,
      source: groupReferrer(referrer),
      timestamp,
      day,
      visitorHash: hashVisitor({ ip: `visitor-${Math.floor(Math.random() * visitors)}`, userAgent: 'seed', day }),
    };
  });
};

const writeMockClicks = async (urlId, count, days) => {
  for (let done = 0; done < count; done += CHUNK) {
    await writeClicks(mockClicks(urlId, Math.min(CHUNK, count - done), days));
  }
};

const DEMO_LINKS = [
  { originalUrl: 'https://shop.example.com/winter-sale', shortCode: 'winter-sale', clicks: 980 },
  { originalUrl: 'https://events.example.org/devfest-2026/register', shortCode: 'devfest', clicks: 760 },
  { originalUrl: 'https://blog.example.com/posts/scaling-a-url-shortener', shortCode: 'scaling-post', clicks: 640 },
  { originalUrl: 'https://docs.example.dev/getting-started', shortCode: null, clicks: 420 },
  { originalUrl: 'https://forms.example.org/feedback', shortCode: null, clicks: 310, expiresInDays: 20 },
  { originalUrl: 'https://cdn.example.net/brochure-2026.pdf', shortCode: 'brochure', clicks: 260, maxClicks: 5000 },
  { originalUrl: 'https://example.com/launch-preview', shortCode: 'launch', clicks: 180, password: 'demo1234' },
  { originalUrl: 'https://example.com/careers', shortCode: 'careers', clicks: 150, isActive: false },
];

const randomCode = () => crypto.randomBytes(6).toString('base64url').slice(0, 8);

const createLink = async (userId, { originalUrl, shortCode, expiresInDays, maxClicks, password, isActive = true }) => {
  const passwordHash = password ? await bcrypt.hash(password, 12) : null;
  return Url.create({
    userId,
    originalUrl,
    shortCode: shortCode || randomCode(),
    customAlias: shortCode,
    isActive,
    expiresAt: expiresInDays ? new Date(Date.now() + expiresInDays * DAY_MS) : null,
    maxClicks: maxClicks || null,
    isProtected: Boolean(passwordHash),
    passwordHash,
  });
};

const seed = async () => {
  await mongoose.connect(process.env.MONGO_URI);

  const email = process.env.DEMO_EMAIL || 'demo@hoplynk.app';
  let user = await User.findOne({ email });
  if (user) {
    await deleteLinksData(await Url.find({ userId: user._id }).select('_id shortCode').lean());
  } else {
    user = await User.create({ name: 'Alex Morgan', email, password: crypto.randomBytes(24).toString('hex'), isDemo: true });
  }

  for (const spec of DEMO_LINKS) {
    const url = await createLink(user._id, spec);
    await writeMockClicks(url._id, spec.clicks);
  }
  console.log(`Seeded ${DEMO_LINKS.length} demo links for ${email}`);

  const links = Number(args.links) || 0;
  const clicks = Number(args.clicks) || 0;
  for (let i = 0; i < links; i += 1) {
    const url = await createLink(user._id, { originalUrl: `https://example.com/load-test/${i}`, shortCode: `lt${i}` });
    if (clicks) await writeMockClicks(url._id, clicks);
  }
  if (links) console.log(`Seeded ${links} load-test links with ${clicks} clicks each`);

  const heavySizes = String(args.heavy || '').split(',').map(Number).filter((n) => n > 0);
  for (const size of heavySizes) {
    const url = await createLink(user._id, { originalUrl: `https://example.com/heavy/${size}`, shortCode: `heavy-${size}` });
    await writeMockClicks(url._id, size);
    console.log(`Seeded heavy-${size} with ${size} clicks`);
  }

  // Links whose clicks are spread over many days, to measure how the
  // analytics page's cost grows with a link's age
  const agedDays = String(args.aged || '').split(',').map(Number).filter((n) => n > 0);
  for (const days of agedDays) {
    const url = await createLink(user._id, { originalUrl: `https://example.com/aged/${days}`, shortCode: `aged-${days}` });
    await writeMockClicks(url._id, days * 50, days);
    console.log(`Seeded aged-${days} with ${days * 50} clicks over ${days} days`);
  }

  await mongoose.disconnect();
};

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
