/**
 * MongoDB field names can't contain "." or start with "$", but browser names,
 * countries and referrer domains are used as keys in the daily stats maps.
 * These helpers swap those characters for look-alikes that are allowed.
 */
const DOT = '．';
const DOLLAR = '＄';

/**
 * @param {string} key
 * @returns {string}
 */
export const encodeStatKey = (key) => {
  const value = String(key || 'Unknown').replace(/\./g, DOT);
  return value.startsWith('$') ? DOLLAR + value.slice(1) : value;
};

/**
 * @param {string} key
 * @returns {string}
 */
export const decodeStatKey = (key) => key.replace(new RegExp(DOT, 'g'), '.').replace(new RegExp(`^${DOLLAR}`), '$');
