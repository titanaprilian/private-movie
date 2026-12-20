import { eq } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { system } from "@repo/db";

export const SCRAPER_DOMAIN_PROVIDER_KEYS = ["otakudesu", "dramula"] as const;

export type ScraperDomainProviderKey =
  (typeof SCRAPER_DOMAIN_PROVIDER_KEYS)[number];

export type ScraperDomainsConfig = Record<ScraperDomainProviderKey, string>;

export type ScraperDomainUpdateInput = Partial<
  Record<ScraperDomainProviderKey, string>
>;

export interface ScraperDomainTestResult {
  ok: boolean;
  statusCode: number | null;
  latencyMs: number;
  error: string | null;
}

export const DEFAULT_SCRAPER_DOMAINS: ScraperDomainsConfig = {
  otakudesu: "https://otakudesu.show",
  dramula: "https://dramula.com",
};

export const SCRAPER_DOMAIN_SYSTEM_KEYS: Record<
  ScraperDomainProviderKey,
  string
> = {
  otakudesu: "scraper_domain_otakudesu",
  dramula: "scraper_domain_dramula",
};

export const SCRAPER_DOMAIN_TEST_TIMEOUT_MS = 10_000;

export type ScraperDomainsDb<
  THKT extends PgQueryResultHKT = PgQueryResultHKT,
  TSchema extends Record<string, unknown> = Record<string, unknown>,
> = Pick<PgDatabase<THKT, TSchema>, "select" | "insert">;

export class InvalidScraperDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidScraperDomainError";
  }
}

export function isScraperDomainProviderKey(
  value: string,
): value is ScraperDomainProviderKey {
  return (SCRAPER_DOMAIN_PROVIDER_KEYS as readonly string[]).includes(value);
}

export function normalizeScraperOrigin(
  raw: string,
): { ok: true; origin: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "Domain URL cannot be empty" };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: `Invalid URL format: ${raw}` };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      ok: false,
      error: `Only http: and https: schemes are allowed (got ${parsed.protocol})`,
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      error: "Domain URL must not contain credentials",
    };
  }

  if (parsed.search || trimmed.includes("?")) {
    return {
      ok: false,
      error: "Domain URL must not contain query parameters",
    };
  }

  if (parsed.hash || trimmed.includes("#")) {
    return {
      ok: false,
      error: "Domain URL must not contain a fragment",
    };
  }

  if (parsed.pathname && !/^\/+$/.test(parsed.pathname)) {
    return {
      ok: false,
      error: `Domain URL must be a bare origin without a path (got ${parsed.pathname})`,
    };
  }

  return { ok: true, origin: parsed.origin };
}

export function rewriteUrlOrigin(
  rawUrl: string,
  activeBaseUrl: string,
): string {
  const normalized = normalizeScraperOrigin(activeBaseUrl);
  if (!normalized.ok) {
    return rawUrl;
  }

  let target: URL;
  try {
    target = new URL(rawUrl);
  } catch {
    return rawUrl;
  }

  if (target.protocol !== "http:" && target.protocol !== "https:") {
    return rawUrl;
  }

  return `${normalized.origin}${target.pathname}${target.search}${target.hash}`;
}

export function validateScraperDomainsInput(
  input: Record<string, unknown>,
):
  | { valid: true; normalized: ScraperDomainUpdateInput }
  | { valid: false; message: string } {
  const normalized: ScraperDomainUpdateInput = {};

  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) continue;

    if (!isScraperDomainProviderKey(key)) {
      return {
        valid: false,
        message: `Unknown scraper provider: ${key}. Allowed providers: ${SCRAPER_DOMAIN_PROVIDER_KEYS.join(", ")}`,
      };
    }

    if (typeof value !== "string") {
      return {
        valid: false,
        message: `Domain for ${key} must be a string`,
      };
    }

    const result = normalizeScraperOrigin(value);
    if (!result.ok) {
      return {
        valid: false,
        message: `Invalid domain for ${key}: ${result.error}`,
      };
    }

    normalized[key] = result.origin;
  }

  return { valid: true, normalized };
}

async function readSystemKey<
  THKT extends PgQueryResultHKT,
  TSchema extends Record<string, unknown>,
>(db: ScraperDomainsDb<THKT, TSchema>, key: string): Promise<string | null> {
  const rows = await db
    .select({ value: system.value })
    .from(system)
    .where(eq(system.key, key));
  return rows[0]?.value ?? null;
}

export async function loadScraperDomains<
  THKT extends PgQueryResultHKT,
  TSchema extends Record<string, unknown>,
>(db: ScraperDomainsDb<THKT, TSchema>): Promise<ScraperDomainsConfig> {
  const config: ScraperDomainsConfig = { ...DEFAULT_SCRAPER_DOMAINS };

  try {
    for (const provider of SCRAPER_DOMAIN_PROVIDER_KEYS) {
      const raw = await readSystemKey(db, SCRAPER_DOMAIN_SYSTEM_KEYS[provider]);
      if (raw !== null) {
        const normalized = normalizeScraperOrigin(raw);
        if (normalized.ok) {
          config[provider] = normalized.origin;
        }
      }
    }
  } catch {
    // system table may not exist yet or unit test passes a stub db; fall back to defaults.
  }

  return config;
}

export async function saveScraperDomains<
  THKT extends PgQueryResultHKT,
  TSchema extends Record<string, unknown>,
>(
  db: ScraperDomainsDb<THKT, TSchema>,
  input: ScraperDomainUpdateInput,
): Promise<ScraperDomainsConfig> {
  const validation = validateScraperDomainsInput(
    input as Record<string, unknown>,
  );
  if (!validation.valid) {
    throw new InvalidScraperDomainError(validation.message);
  }

  const current = await loadScraperDomains(db);
  const now = new Date();
  for (const [provider, origin] of Object.entries(validation.normalized) as [
    ScraperDomainProviderKey,
    string,
  ][]) {
    const key = SCRAPER_DOMAIN_SYSTEM_KEYS[provider];
    await db
      .insert(system)
      .values({ id: key, key, value: origin, createdAt: now })
      .onConflictDoUpdate({ target: system.key, set: { value: origin } });
  }

  return { ...current, ...validation.normalized };
}

export async function testScraperDomainConnectivity(
  baseUrl: string,
  options?: {
    fetchFn?: typeof fetch;
    timeoutMs?: number;
  },
): Promise<ScraperDomainTestResult> {
  const normalized = normalizeScraperOrigin(baseUrl);
  if (!normalized.ok) {
    return {
      ok: false,
      statusCode: null,
      latencyMs: 0,
      error: normalized.error,
    };
  }

  const fetchImpl = options?.fetchFn ?? fetch;
  const timeoutMs = options?.timeoutMs ?? SCRAPER_DOMAIN_TEST_TIMEOUT_MS;
  const startedAt = Date.now();

  try {
    const response = await fetchImpl(`${normalized.origin}/`, {
      method: "GET",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const latencyMs = Math.max(0, Date.now() - startedAt);
    return {
      ok: response.ok,
      statusCode: response.status,
      latencyMs,
      error: response.ok
        ? null
        : `HTTP ${response.status}: ${response.statusText}`,
    };
  } catch (error) {
    const latencyMs = Math.max(0, Date.now() - startedAt);
    return {
      ok: false,
      statusCode: null,
      latencyMs,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
