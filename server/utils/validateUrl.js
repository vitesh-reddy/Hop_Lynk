const ALLOWED_PROTOCOLS = ['http:', 'https:'];

/**
 * Strictly validates a URL — must be http or https with a valid structure.
 * @param {string} url
 * @returns {boolean}
 */
export const isValidUrl = (url) => {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    if (!ALLOWED_PROTOCOLS.includes(parsed.protocol)) return false;
    // Must have a real hostname (no localhost in production, allow in dev)
    if (!parsed.hostname || parsed.hostname.length < 1) return false;
    return true;
  } catch {
    return false;
  }
};

/**
 * Normalizes a URL — prepends https:// only when no scheme is given, so a
 * link such as ftp://host keeps its scheme and fails isValidUrl.
 * @param {string} url
 * @returns {string}
 */
export const normalizeUrl = (url) => {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
};

/**
 * Escapes text so it matches literally inside a regular expression.
 * @param {string} text
 * @returns {string}
 */
export const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Validates a custom alias — alphanumeric, hyphens, underscores only.
 * @param {string} alias
 * @returns {boolean}
 */
export const isValidAlias = (alias) => {
  if (!alias) return true; // optional
  return /^[a-zA-Z0-9_-]{3,30}$/.test(alias);
};
