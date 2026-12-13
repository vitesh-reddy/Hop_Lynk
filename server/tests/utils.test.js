import { describe, expect, it } from 'vitest';
import { LruCache } from '../utils/lruCache.js';
import { groupReferrer } from '../utils/referrer.js';
import { encodeStatKey, decodeStatKey } from '../utils/statKeys.js';
import { normalizeUrl, isValidUrl, escapeRegex, isValidAlias } from '../utils/validateUrl.js';
import { hashVisitor, toDay } from '../utils/visitorHash.js';
import { csvCell, csvRow } from '../utils/csv.js';
import { buildClientUrl } from '../utils/clientUrl.js';

describe('LruCache', () => {
  it('returns a hit for a stored value and a miss for an unknown key', () => {
    const cache = new LruCache({ maxEntries: 2, ttlMs: 1000 });
    cache.set('a', 1);
    expect(cache.get('a')).toEqual({ hit: true, value: 1 });
    expect(cache.get('b')).toEqual({ hit: false });
  });

  it('caches null as a value, so a missing link counts as a hit', () => {
    const cache = new LruCache({ maxEntries: 2, ttlMs: 1000 });
    cache.set('gone', null);
    expect(cache.get('gone')).toEqual({ hit: true, value: null });
  });

  it('drops an entry once its TTL has passed', () => {
    let now = 0;
    const cache = new LruCache({ maxEntries: 2, ttlMs: 100, now: () => now });
    cache.set('a', 1);
    now = 100;
    expect(cache.get('a')).toEqual({ hit: false });
    expect(cache.size).toBe(0);
  });

  it('evicts the least recently used entry when full', () => {
    const cache = new LruCache({ maxEntries: 2, ttlMs: 1000 });
    cache.set('a', 1);
    cache.set('b', 2);
    cache.get('a');
    cache.set('c', 3);
    expect(cache.get('b').hit).toBe(false);
    expect(cache.get('a').hit).toBe(true);
    expect(cache.get('c').hit).toBe(true);
  });

  it('deletes and clears entries', () => {
    const cache = new LruCache({ maxEntries: 5, ttlMs: 1000 });
    cache.set('a', 1);
    cache.set('b', 2);
    cache.delete('a');
    expect(cache.size).toBe(1);
    cache.clear();
    expect(cache.size).toBe(0);
  });
});

describe('groupReferrer', () => {
  it.each([
    ['', 'Direct'],
    ['Direct', 'Direct'],
    ['not a url', 'Other'],
    ['https://l.instagram.com/?u=x', 'Instagram'],
    ['https://www.instagram.com/p/1', 'Instagram'],
    ['https://t.co/abc', 'X'],
    ['https://lnkd.in/xyz', 'LinkedIn'],
    ['https://www.google.co.in/search?q=1', 'Google'],
    ['https://wa.me/123', 'WhatsApp'],
    ['https://www.news-site.example/story', 'news-site.example'],
    ['https://m.example.org/', 'example.org'],
  ])('groups %s as %s', (raw, expected) => {
    expect(groupReferrer(raw)).toBe(expected);
  });
});

describe('stat keys', () => {
  it('replaces dots and a leading dollar, and decodes them back', () => {
    const encoded = encodeStatKey('$news.example.com');
    expect(encoded).not.toMatch(/[.]|^\$/);
    expect(decodeStatKey(encoded)).toBe('$news.example.com');
  });

  it('uses Unknown for an empty key', () => {
    expect(encodeStatKey('')).toBe('Unknown');
  });
});

describe('validateUrl', () => {
  it('adds https:// only when there is no scheme', () => {
    expect(normalizeUrl(' example.com/a ')).toBe('https://example.com/a');
    expect(normalizeUrl('http://example.com')).toBe('http://example.com');
    expect(normalizeUrl('ftp://example.com')).toBe('ftp://example.com');
  });

  it('returns an empty string for a value that is not a string', () => {
    expect(normalizeUrl(undefined)).toBe('');
  });

  it('accepts http and https and rejects other schemes', () => {
    expect(isValidUrl('https://example.com')).toBe(true);
    expect(isValidUrl(normalizeUrl('ftp://example.com'))).toBe(false);
    expect(isValidUrl(normalizeUrl('javascript:alert(1)'))).toBe(false);
    expect(isValidUrl('')).toBe(false);
  });

  it('checks alias format', () => {
    expect(isValidAlias('my_link-1')).toBe(true);
    expect(isValidAlias('ab')).toBe(false);
    expect(isValidAlias('')).toBe(true);
  });

  it('escapes regex characters so search text matches literally', () => {
    expect(new RegExp(escapeRegex('a.(b)*')).test('a.(b)*')).toBe(true);
    expect(new RegExp(escapeRegex('a.c')).test('abc')).toBe(false);
  });
});

describe('hashVisitor', () => {
  it('is stable within a day and changes with the day or the visitor', () => {
    const base = { ip: '1.2.3.4', userAgent: 'ua', day: '2026-12-13' };
    expect(hashVisitor(base)).toBe(hashVisitor(base));
    expect(hashVisitor(base)).not.toBe(hashVisitor({ ...base, day: '2026-12-14' }));
    expect(hashVisitor(base)).not.toBe(hashVisitor({ ...base, ip: '1.2.3.5' }));
    expect(hashVisitor(base)).toHaveLength(32);
  });

  it('formats a UTC day', () => {
    expect(toDay(new Date('2026-12-13T23:59:59Z'))).toBe('2026-12-13');
  });
});

describe('csv', () => {
  it('quotes cells, doubles quotes, formats dates and blocks formulas', () => {
    expect(csvCell('a"b')).toBe('"a""b"');
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell(new Date('2026-01-01T00:00:00Z'))).toBe('"2026-01-01T00:00:00.000Z"');
    expect(csvCell(null)).toBe('""');
    expect(csvRow(['a', 1])).toBe('"a","1"');
  });
});

describe('buildClientUrl', () => {
  it('prefixes CLIENT_URL when set and keeps the path relative otherwise', () => {
    const previous = process.env.CLIENT_URL;
    process.env.CLIENT_URL = 'https://app.example.com';
    expect(buildClientUrl('/x')).toBe('https://app.example.com/x');
    delete process.env.CLIENT_URL;
    expect(buildClientUrl('/x')).toBe('/x');
    if (previous !== undefined) process.env.CLIENT_URL = previous;
  });
});
