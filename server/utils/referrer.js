const KNOWN_SOURCES = [
  [/(^|\.)instagram\.com$/, 'Instagram'],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, 'Facebook'],
  [/(^|\.)(twitter\.com|x\.com|t\.co)$/, 'X'],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'LinkedIn'],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, 'WhatsApp'],
  [/(^|\.)(telegram\.org|telegram\.me|t\.me)$/, 'Telegram'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'],
  [/(^|\.)reddit\.com$/, 'Reddit'],
  [/(^|\.)github\.com$/, 'GitHub'],
  [/(^|\.)bing\.com$/, 'Bing'],
  [/(^|\.)duckduckgo\.com$/, 'DuckDuckGo'],
  [/(^|\.)google\.[a-z.]+$/, 'Google'],
];

/**
 * Groups a raw Referer header into a source name, so that
 * l.instagram.com and www.instagram.com both count as Instagram.
 * @param {string} rawReferrer
 * @returns {string}
 */
export const groupReferrer = (rawReferrer) => {
  if (!rawReferrer || rawReferrer === 'Direct') return 'Direct';

  let hostname;
  try {
    hostname = new URL(rawReferrer).hostname.toLowerCase();
  } catch {
    return 'Other';
  }

  const known = KNOWN_SOURCES.find(([pattern]) => pattern.test(hostname));
  if (known) return known[1];

  return hostname.replace(/^(www|m)\./, '');
};
