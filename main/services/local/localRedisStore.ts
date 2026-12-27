/**
 * Local replacement for the parts of RedisHelper this app uses.
 * Values live in memory and are lost when the app restarts.
 */
interface Entry {
  value: string;
  expiresAt: number;
}

const DEFAULT_TTL_SECONDS = 24 * 60 * 60;

// Kept on globalThis so pages, API routes and hot reloads share one store
const globalStore = globalThis as typeof globalThis & {
  __localRedisEntries?: Map<string, Entry>;
};
const entries = (globalStore.__localRedisEntries ??= new Map());

function readEntry(key: string): Entry | null {
  const entry = entries.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    entries.delete(key);
    return null;
  }
  return entry;
}

export const localRedisStore = {
  async get(key: string, parseJson = true) {
    const entry = readEntry(key);
    if (!entry) return null;
    if (!parseJson) return entry.value;
    try {
      return JSON.parse(entry.value);
    } catch {
      return entry.value;
    }
  },

  async set(key: string, value: unknown, ttlSeconds = DEFAULT_TTL_SECONDS) {
    entries.set(key, {
      value: typeof value === "string" ? value : JSON.stringify(value),
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
    return true;
  },

  async delete(key: string) {
    return entries.delete(key) ? 1 : 0;
  },

  async increment(key: string, by = 1) {
    const entry = readEntry(key);
    const next = Number(entry?.value ?? 0) + by;
    entries.set(key, {
      value: String(next),
      expiresAt: entry?.expiresAt ?? Date.now() + DEFAULT_TTL_SECONDS * 1000,
    });
    return next;
  },
};
