const CACHE_PREFIX = 'cryovanta_cache_v2:';

export interface CachedEntry<T> {
  data: T;
  savedAt: string;
  isCachedFallback: boolean;
}

export function getLastSyncTimestamp(): string | null {
  try {
    return localStorage.getItem('cryovanta_last_sync');
  } catch {
    return null;
  }
}

export function clearLocalCache(): void {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(CACHE_PREFIX))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore storage errors
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  timeoutMs = 12000
): Promise<{ data: T; fromCache: boolean; cachedAt?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const method = (options.method || 'GET').toUpperCase();
  const cacheKey = `${CACHE_PREFIX}${path}`;

  try {
    const res = await fetch(path, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    clearTimeout(timer);

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      throw new Error(`HTTP ${res.status}: ${errText}`);
    }

    const json = (await res.json()) as T;
    if (method === 'GET') {
      try {
        const nowIso = new Date().toISOString();
        localStorage.setItem(cacheKey, JSON.stringify({ data: json, savedAt: nowIso }));
        localStorage.setItem('cryovanta_last_sync', nowIso);
      } catch {
        // ignore quota errors
      }
    }
    return { data: json, fromCache: false };
  } catch (err) {
    clearTimeout(timer);
    if (method === 'GET') {
      try {
        const raw = localStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw) as { data: T; savedAt: string };
          return { data: parsed.data, fromCache: true, cachedAt: parsed.savedAt };
        }
      } catch {
        // ignore parse errors
      }
    }
    throw err;
  }
}
