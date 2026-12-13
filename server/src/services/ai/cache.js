import { createHash } from "node:crypto";

const DEFAULT_TTL_MS = 10 * 60 * 1000;
const DEFAULT_MAX_ENTRIES = 200;

const store = new Map();

export function normalizeInput(value) {
  return String(value ?? "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** SHA-256 of user id + normalized parts, so one user never reads another's entry. */
export function hashInput(userId, ...parts) {
  const hash = createHash("sha256");
  hash.update(String(userId));
  for (const part of parts) hash.update("\u0000" + normalizeInput(part));
  return hash.digest("hex");
}

export function cacheGet(key, now = Date.now()) {
  const entry = store.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= now) {
    store.delete(key);
    return undefined;
  }
  return entry.value;
}

export function cacheSet(key, value, { ttlMs = DEFAULT_TTL_MS, maxEntries = DEFAULT_MAX_ENTRIES, now = Date.now() } = {}) {
  store.delete(key);
  store.set(key, { value, expiresAt: now + ttlMs });
  while (store.size > maxEntries) {
    store.delete(store.keys().next().value); // evict the oldest
  }
}

export function cacheClear() {
  store.clear();
}

export function cacheSize() {
  return store.size;
}
