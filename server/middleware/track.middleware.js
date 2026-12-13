import geoip from 'geoip-lite';
import { parseUserAgent } from '../utils/parseUserAgent.js';
import { groupReferrer } from '../utils/referrer.js';
import { hashVisitor, toDay } from '../utils/visitorHash.js';

/**
 * Reads everything the analytics need from a redirect request.
 * Raw IP is used only for the geo lookup and the daily visitor hash, and is NOT persisted.
 * @param {import('express').Request} req
 * @param {string} urlId
 * @returns {object} A click event for recordClick()
 */
export const buildClickEvent = (req, urlId) => {
  // Extract IP — never stored. req.ip honours the trust proxy setting, so a
  // visitor can't pick their own country with a made-up X-Forwarded-For.
  const rawIp = req.ip || req.socket?.remoteAddress || '';

  // Geo lookup (synchronous, in-memory — no network call)
  const geo = geoip.lookup(rawIp);
  const country = geo?.country || 'Unknown';

  // Parse user agent
  const uaString = req.headers['user-agent'] || '';
  const { browser, os, device } = parseUserAgent(uaString);

  // Referrer — cap length
  const rawReferrer = req.headers.referer || req.headers.referrer || '';
  const referrer = rawReferrer
    ? rawReferrer.substring(0, 500)
    : 'Direct';

  const timestamp = new Date();
  const day = toDay(timestamp);

  return {
    urlId,
    browser,
    os,
    device,
    country,
    referrer,
    source: groupReferrer(referrer),
    timestamp,
    day,
    visitorHash: hashVisitor({ ip: rawIp, userAgent: uaString, day }),
  };
};
