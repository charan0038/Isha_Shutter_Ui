const PREFIX = 'isha_cache:';

interface CacheEntry<T> {
  data: T;
  ts: number;
}

const memCache = new Map<string, CacheEntry<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();

function readCacheEntry<T>(key: string): CacheEntry<T> | null {
  const mem = memCache.get(key);
  if (mem) return mem as CacheEntry<T>;
  try {
    const raw = sessionStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    memCache.set(key, parsed);
    return parsed;
  } catch {
    return null;
  }
}

export function readCache<T>(key: string): T | null {
  return readCacheEntry<T>(key)?.data ?? null;
}

export function writeCache<T>(key: string, data: T): void {
  const entry: CacheEntry<T> = { data, ts: Date.now() };
  memCache.set(key, entry);
  try {
    sessionStorage.setItem(PREFIX + key, JSON.stringify(entry));
  } catch {
    // ignore storage quota errors
  }
}

export function invalidateCache(...prefixes: string[]): void {
  for (const key of Array.from(memCache.keys())) {
    if (prefixes.length === 0 || prefixes.some((p) => key.startsWith(p))) {
      memCache.delete(key);
    }
  }
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith(PREFIX)) {
        const shortKey = k.slice(PREFIX.length);
        if (prefixes.length === 0 || prefixes.some((p) => shortKey.startsWith(p))) {
          toRemove.push(k);
        }
      }
    }
    toRemove.forEach((k) => sessionStorage.removeItem(k));
  } catch {
    // ignore
  }
}

/**
 * Stale-while-revalidate fetcher with in-flight deduplication.
 * Immediately invokes `onData` with cached data if present, then fetches fresh data
 * unless `maxAgeMs` is provided and the cached entry is still fresh.
 */
export async function swrFetch<T>(
  key: string,
  fetcher: () => Promise<T>,
  onData?: (data: T, fromCache: boolean) => void,
  maxAgeMs?: number
): Promise<T> {
  const cached = readCacheEntry<T>(key);
  if (cached !== null) {
    onData?.(cached.data, true);
    if (maxAgeMs !== undefined && Date.now() - cached.ts < maxAgeMs) {
      return cached.data;
    }
  }

  let req = inFlight.get(key) as Promise<T> | undefined;
  if (!req) {
    req = fetcher()
      .then((fresh) => {
        writeCache(key, fresh);
        return fresh;
      })
      .finally(() => {
        inFlight.delete(key);
      });
    inFlight.set(key, req);
  }

  const fresh = await req;
  onData?.(fresh, false);
  return fresh;
}
