type CacheEntry<T> = {
  data: T | undefined;
  fetchedAt: number;
  inFlight?: Promise<T>;
};

const cache = new Map<string, CacheEntry<unknown>>();

const DEFAULT_TTL_MS = 60_000;

export async function cachedFetch<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs = DEFAULT_TTL_MS,
): Promise<T> {
  const now = Date.now();
  const cached = cache.get(key) as CacheEntry<T> | undefined;

  // Fresh cache hit
  if (cached?.data !== undefined && now - cached.fetchedAt < ttlMs) {
    return cached.data;
  }

  // Coalesce concurrent requests
  if (cached?.inFlight) {
    return cached.inFlight;
  }

  const entry: CacheEntry<T> = cached ?? { data: undefined, fetchedAt: 0 };

  entry.inFlight = fetcher()
    .then((data) => {
      cache.set(key, { data, fetchedAt: Date.now() });
      return data;
    })
    .catch((err) => {
      // Return stale data if available
      if (entry.data !== undefined) {
        return entry.data;
      }
      throw err;
    })
    .finally(() => {
      entry.inFlight = undefined;
    });

  cache.set(key, entry);

  // Stale-while-revalidate: return stale data if available
  if (cached?.data !== undefined) {
    return cached.data;
  }

  return entry.inFlight;
}
