import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SCRAPER_DOMAINS,
  InvalidScraperDomainError,
  SCRAPER_DOMAIN_SYSTEM_KEYS,
  SCRAPER_DOMAIN_TEST_TIMEOUT_MS,
  loadScraperDomains,
  normalizeScraperOrigin,
  rewriteUrlOrigin,
  saveScraperDomains,
  testScraperDomainConnectivity,
  validateScraperDomainsInput,
  type ScraperDomainsDb,
} from "../../../src/internal/scraper-domains/domain-config";

function createInMemoryDb(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  const db = {
    select: () => ({
      from: () => ({
        where: async (cond: unknown) => {
          const chunks = (cond as { queryChunks?: Array<{ value?: unknown }> })
            ?.queryChunks;
          const match = chunks?.find(
            (chunk) =>
              typeof chunk?.value === "string" && store.has(chunk.value),
          );
          if (match && typeof match.value === "string") {
            return [{ value: store.get(match.value)! }];
          }
          return [];
        },
      }),
    }),
    insert: () => ({
      values: (row: { key: string; value: string }) => ({
        onConflictDoUpdate: async () => {
          store.set(row.key, row.value);
        },
      }),
    }),
  } as unknown as ScraperDomainsDb;

  return { db, store };
}

describe("normalizeScraperOrigin", () => {
  it("accepts bare http/https origins and strips trailing slashes", () => {
    expect(normalizeScraperOrigin("https://otakudesu.show")).toEqual({
      ok: true,
      origin: "https://otakudesu.show",
    });
    expect(normalizeScraperOrigin("  https://otakudesu.show///  ")).toEqual({
      ok: true,
      origin: "https://otakudesu.show",
    });
    expect(normalizeScraperOrigin("http://LOCALHOST:8080/")).toEqual({
      ok: true,
      origin: "http://localhost:8080",
    });
  });

  it("rejects empty, malformed, non-HTTP(S), credentials, paths, queries, and fragments", () => {
    expect(normalizeScraperOrigin("   ").ok).toBe(false);
    expect(normalizeScraperOrigin("not-a-url").ok).toBe(false);
    expect(normalizeScraperOrigin("ftp://otakudesu.show").ok).toBe(false);
    expect(normalizeScraperOrigin("javascript:alert(1)").ok).toBe(false);
    expect(normalizeScraperOrigin("https://user:pass@otakudesu.show").ok).toBe(
      false,
    );
    expect(normalizeScraperOrigin("https://otakudesu.show/anime").ok).toBe(
      false,
    );
    expect(normalizeScraperOrigin("https://otakudesu.show?foo=1").ok).toBe(
      false,
    );
    expect(normalizeScraperOrigin("https://otakudesu.show?").ok).toBe(false);
    expect(normalizeScraperOrigin("https://otakudesu.show#top").ok).toBe(false);
    expect(normalizeScraperOrigin("https://otakudesu.show#").ok).toBe(false);
  });
});

describe("rewriteUrlOrigin", () => {
  it("rewrites only the origin while preserving path, query, and hash", () => {
    expect(
      rewriteUrlOrigin(
        "https://otakudesu.blog/anime/grand-blue/?page=2#ep-1",
        "https://otakudesu.show/",
      ),
    ).toBe("https://otakudesu.show/anime/grand-blue/?page=2#ep-1");
  });

  it("returns original URL when target or base URL is invalid", () => {
    expect(rewriteUrlOrigin("not-a-url", "https://otakudesu.show")).toBe(
      "not-a-url",
    );
    expect(
      rewriteUrlOrigin(
        "https://otakudesu.blog/anime/s1",
        "https://otakudesu.show/path",
      ),
    ).toBe("https://otakudesu.blog/anime/s1");
  });
});

describe("validateScraperDomainsInput", () => {
  it("normalizes valid partial updates", () => {
    expect(
      validateScraperDomainsInput({
        otakudesu: "https://otakudesu.best/",
        dramula: undefined,
      }),
    ).toEqual({
      valid: true,
      normalized: { otakudesu: "https://otakudesu.best" },
    });
  });

  it("rejects unknown providers and non-string or invalid URLs", () => {
    expect(
      validateScraperDomainsInput({ unknown: "https://example.com" }).valid,
    ).toBe(false);
    expect(validateScraperDomainsInput({ otakudesu: 123 }).valid).toBe(false);
    expect(
      validateScraperDomainsInput({ otakudesu: "https://bad.example/path" })
        .valid,
    ).toBe(false);
  });
});

describe("loadScraperDomains / saveScraperDomains", () => {
  it("falls back to built-in defaults when unset or when db throws", async () => {
    const { db } = createInMemoryDb();
    expect(await loadScraperDomains(db)).toEqual(DEFAULT_SCRAPER_DOMAINS);

    const brokenDb = {
      select: () => {
        throw new Error("table missing");
      },
      insert: vi.fn(),
    } as unknown as ScraperDomainsDb;
    expect(await loadScraperDomains(brokenDb)).toEqual(DEFAULT_SCRAPER_DOMAINS);
  });

  it("persists normalized domains and supports partial updates", async () => {
    const { db, store } = createInMemoryDb();
    const updated = await saveScraperDomains(db, {
      otakudesu: "https://otakudesu.best/",
    });
    expect(updated).toEqual({
      otakudesu: "https://otakudesu.best",
      dramula: DEFAULT_SCRAPER_DOMAINS.dramula,
    });
    expect(store.get(SCRAPER_DOMAIN_SYSTEM_KEYS.otakudesu)).toBe(
      "https://otakudesu.best",
    );
  });

  it("throws InvalidScraperDomainError on invalid update", async () => {
    const { db } = createInMemoryDb();
    await expect(
      saveScraperDomains(db, { otakudesu: "https://bad.example/anime" }),
    ).rejects.toThrow(InvalidScraperDomainError);
  });
});

describe("testScraperDomainConnectivity", () => {
  it("returns ok result with statusCode and latencyMs on 2xx", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValue(
        new Response("<html>ok</html>", { status: 200, statusText: "OK" }),
      );
    const result = await testScraperDomainConnectivity(
      "https://otakudesu.show/",
      { fetchFn: mockFetch as unknown as typeof fetch },
    );
    expect(mockFetch).toHaveBeenCalledWith(
      "https://otakudesu.show/",
      expect.objectContaining({
        method: "GET",
        signal: expect.any(AbortSignal),
      }),
    );
    expect(result.ok).toBe(true);
    expect(result.statusCode).toBe(200);
    expect(result.error).toBeNull();
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    expect(SCRAPER_DOMAIN_TEST_TIMEOUT_MS).toBe(10_000);
  });

  it("returns non-ok result on HTTP error status", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValue(
        new Response("blocked", { status: 403, statusText: "Forbidden" }),
      );
    const result = await testScraperDomainConnectivity(
      "https://otakudesu.show",
      { fetchFn: mockFetch as unknown as typeof fetch },
    );
    expect(result).toMatchObject({
      ok: false,
      statusCode: 403,
      error: "HTTP 403: Forbidden",
    });
  });

  it("returns error result on network/timeout failure", async () => {
    const mockFetch = vi
      .fn()
      .mockRejectedValue(new DOMException("Timed out", "TimeoutError"));
    const result = await testScraperDomainConnectivity(
      "https://otakudesu.show",
      { fetchFn: mockFetch as unknown as typeof fetch },
    );
    expect(result.ok).toBe(false);
    expect(result.statusCode).toBeNull();
    expect(result.error).toMatch(/Timed out/);
  });

  it("rejects invalid URL without calling fetch", async () => {
    const mockFetch = vi.fn();
    const result = await testScraperDomainConnectivity(
      "https://otakudesu.show/path",
      { fetchFn: mockFetch as unknown as typeof fetch },
    );
    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
    expect(result.statusCode).toBeNull();
    expect(result.error).toMatch(/bare origin/i);
  });
});
