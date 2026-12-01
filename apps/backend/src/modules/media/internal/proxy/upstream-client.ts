import {
  loadProxyConfig,
  type ProxyConfig,
} from "../../../../config/proxy-config";
import type { UpstreamFetch } from "../types";

const PROXY_COOLDOWN_MS = 60_000;
const FAILOVER_STATUSES = new Set([403, 429, 502, 503]);

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

export interface UpstreamFetchOptions {
  pools: ProxyConfig;
  fetchFn?: FetchFn;
  now?: () => number;
  cooldownMs?: number;
}

function redactProxyUrl(proxyUrl: string): string {
  try {
    const url = new URL(proxyUrl);
    return `${url.protocol}//${url.host}`;
  } catch {
    return "invalid-proxy";
  }
}

function scrubSecrets(message: string, proxyUrls: string[]): string {
  let scrubbed = message;
  for (const proxyUrl of proxyUrls) {
    scrubbed = scrubbed.split(proxyUrl).join(redactProxyUrl(proxyUrl));
    try {
      const { username, password } = new URL(proxyUrl);
      for (const secret of [password, username]) {
        if (secret) scrubbed = scrubbed.split(secret).join("***");
      }
    } catch {
      /* unparseable entries never enter a pool */
    }
  }
  return scrubbed;
}

/** FNV-1a 32-bit: stable, dependency-free session-key hash. */
function hashSessionKey(key: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

export function createUpstreamFetch(
  options: UpstreamFetchOptions,
): UpstreamFetch {
  const fetchFn: FetchFn = options.fetchFn ?? ((url, init) => fetch(url, init));
  const now = options.now ?? Date.now;
  const cooldownMs = options.cooldownMs ?? PROXY_COOLDOWN_MS;
  const cooledUntil = new Map<string, number>();
  const allProxies = [...options.pools.embed, ...options.pools.relay];

  const isCooling = (proxy: string) => (cooledUntil.get(proxy) ?? 0) > now();
  const cool = (proxy: string) => cooledUntil.set(proxy, now() + cooldownMs);

  function pickProxy(
    pool: string[],
    sessionKey: string,
    exclude?: string,
  ): string | undefined {
    const start = hashSessionKey(sessionKey) % pool.length;
    for (let i = 0; i < pool.length; i++) {
      const candidate = pool[(start + i) % pool.length]!;
      if (candidate !== exclude && !isCooling(candidate)) return candidate;
    }
    return exclude === undefined ? pool[start] : undefined;
  }

  async function attempt(
    url: string,
    init: RequestInit | undefined,
    proxy: string,
  ): Promise<Response | Error> {
    try {
      const res = await fetchFn(url, { ...init, proxy } as RequestInit);
      if (FAILOVER_STATUSES.has(res.status)) cool(proxy);
      return res;
    } catch (error) {
      cool(proxy);
      const message = error instanceof Error ? error.message : String(error);
      return new Error(
        `Upstream fetch via ${redactProxyUrl(proxy)} failed: ${scrubSecrets(message, allProxies)}`,
      );
    }
  }

  const shouldFailover = (result: Response | Error) =>
    result instanceof Error || FAILOVER_STATUSES.has(result.status);

  return async (url, init, { scope, sessionKey }) => {
    const pool = options.pools[scope];
    if (pool.length === 0) {
      return fetchFn(url, init);
    }

    const primary = pickProxy(pool, sessionKey)!;
    const first = await attempt(url, init, primary);
    const method = (init?.method ?? "GET").toUpperCase();
    const retryable = method === "GET" || method === "HEAD";

    if (shouldFailover(first) && retryable) {
      const next = pickProxy(pool, sessionKey, primary);
      if (next) {
        const second = await attempt(url, init, next);
        if (first instanceof Response) void first.body?.cancel();
        if (second instanceof Error) throw second;
        return second;
      }
    }
    if (first instanceof Error) throw first;
    return first;
  };
}

export const upstreamFetch: UpstreamFetch = createUpstreamFetch({
  pools: loadProxyConfig(process.env, (label) =>
    console.warn(`[upstream-proxy] ignoring invalid proxy entry: ${label}`),
  ),
});
