/**
 * Small in-process LRU cache with a per-entry time to live.
 * A Map keeps insertion order, so the first key is always the least recently used.
 */
export class LruCache {
  /**
   * @param {{ maxEntries: number, ttlMs: number, now?: () => number }} options
   */
  constructor({ maxEntries, ttlMs, now = Date.now }) {
    this.maxEntries = maxEntries;
    this.ttlMs = ttlMs;
    this.now = now;
    this.entries = new Map();
  }

  /**
   * @param {string} key
   * @returns {{ hit: boolean, value?: unknown }}
   */
  get(key) {
    const entry = this.entries.get(key);
    if (!entry) return { hit: false };

    if (entry.expiresAt <= this.now()) {
      this.entries.delete(key);
      return { hit: false };
    }

    // Move to the most recently used end
    this.entries.delete(key);
    this.entries.set(key, entry);
    return { hit: true, value: entry.value };
  }

  set(key, value) {
    this.entries.delete(key);
    this.entries.set(key, { value, expiresAt: this.now() + this.ttlMs });

    if (this.entries.size > this.maxEntries) {
      this.entries.delete(this.entries.keys().next().value);
    }
  }

  delete(key) {
    this.entries.delete(key);
  }

  clear() {
    this.entries.clear();
  }

  get size() {
    return this.entries.size;
  }
}
