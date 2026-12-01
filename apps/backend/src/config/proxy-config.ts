export interface ProxyConfig {
  embed: string[];
  relay: string[];
}

type EnvDict = Record<string, string | undefined>;

function parseProxyList(
  raw: string | undefined,
  onInvalid?: (label: string) => void,
): string[] {
  if (!raw) {
    return [];
  }
  const proxies: string[] = [];
  for (const entry of raw.split(",")) {
    const trimmed = entry.trim();
    if (trimmed === "") {
      continue;
    }
    try {
      const url = new URL(trimmed);
      if (url.protocol === "http:" || url.protocol === "https:") {
        proxies.push(trimmed);
        continue;
      }
      onInvalid?.(`${url.protocol}//${url.host}`);
    } catch {
      onInvalid?.("unparseable entry");
    }
  }
  return proxies;
}

/**
 * Pure parser for outbound proxy pools. `EMBED_PROXY_URLS` and
 * `RELAY_PROXY_URLS` override `UPSTREAM_PROXY_URLS` per scope when non-empty.
 * Invalid entries are dropped; `onInvalid` receives a credential-free label.
 */
export function loadProxyConfig(
  env: EnvDict = process.env,
  onInvalid?: (label: string) => void,
): ProxyConfig {
  const upstream = parseProxyList(env.UPSTREAM_PROXY_URLS, onInvalid);
  const embed = parseProxyList(env.EMBED_PROXY_URLS, onInvalid);
  const relay = parseProxyList(env.RELAY_PROXY_URLS, onInvalid);
  return {
    embed: embed.length > 0 ? embed : upstream,
    relay: relay.length > 0 ? relay : upstream,
  };
}
