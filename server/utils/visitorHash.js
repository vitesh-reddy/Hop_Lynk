import crypto from 'crypto';

/**
 * Builds a daily, salted visitor hash for counting unique visitors.
 * The hash changes every day and needs the server's secret, so it can't be
 * reversed into an IP address, and the IP itself is never stored.
 * @param {{ ip: string, userAgent: string, day: string }} visitor
 * @returns {string}
 */
export const hashVisitor = ({ ip, userAgent, day }) => {
  const key = crypto.createHmac('sha256', process.env.JWT_SECRET || '').update('hoplynk-visitor').digest();
  return crypto.createHmac('sha256', key).update(`${day}|${ip}|${userAgent}`).digest('hex').slice(0, 32);
};

/**
 * @param {Date} date
 * @returns {string} The UTC day, as YYYY-MM-DD
 */
export const toDay = (date) => date.toISOString().slice(0, 10);
