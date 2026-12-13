/**
 * Formats a number with K/M suffixes.
 * @param {number} num
 * @returns {string}
 */
export const formatNumber = (num) => {
  if (!num && num !== 0) return '0';
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toString();
};

/**
 * Formats a date to a human-readable relative string.
 * @param {string|Date} date
 * @returns {string}
 */
export const formatRelativeDate = (date) => {
  if (!date) return 'Never';
  const d = new Date(date);
  const now = new Date();
  const diffMs = now - d;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffSec < 60) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

/**
 * Formats a date to a short display format.
 * @param {string|Date} date
 * @returns {string}
 */
export const formatDate = (date) => {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

/**
 * Extracts the hostname from a URL for display.
 * @param {string} url
 * @returns {string}
 */
export const getHostname = (url) => {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
};

/**
 * Builds the full short URL from a short code.
 * @param {string} shortCode
 * @returns {string}
 */
export const buildShortUrl = (shortCode) => {
  return `${window.location.origin}/r/${shortCode}`;
};

/**
 * Formats one part's share of a whole as a whole percentage.
 * @param {number} value
 * @param {number} total
 * @returns {string}
 */
export const formatShare = (value, total) => {
  if (!total) return '0%';
  const percent = (value / total) * 100;
  if (percent > 0 && percent < 1) return '<1%';
  return `${Math.round(percent)}%`;
};

/**
 * Formats a UTC YYYY-MM-DD day as a short month and day.
 * @param {string} day
 * @returns {string}
 */
export const formatDay = (day) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

/**
 * Splits a destination URL into its domain and the rest, for setting them apart.
 * @param {string} url
 * @returns {{ domain: string, path: string }}
 */
export const splitDestination = (url) => {
  try {
    const parsed = new URL(url);
    const path = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    return { domain: parsed.hostname.replace(/^www\./, ''), path: path === '/' ? '' : path };
  } catch {
    return { domain: url, path: '' };
  }
};

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });

/**
 * Names a country from its two-letter code, keeping anything else as it is.
 * @param {string} code
 * @returns {string}
 */
export const countryName = (code) => (/^[A-Z]{2}$/.test(code) ? regionNames.of(code) : code);

/**
 * Pairs a run of daily counts that ends today with their UTC days.
 * @param {number[]} counts oldest first
 * @param {number} [now]
 * @returns {{ date: string, clicks: number }[]}
 */
export const daysEndingToday = (counts, now = Date.now()) =>
  counts.map((clicks, i) => ({
    date: new Date(now - (counts.length - 1 - i) * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    clicks,
  }));
