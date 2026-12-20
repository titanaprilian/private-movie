import { beforeEach, describe, expect, it } from "vitest";
import { MediaScraper, type MediaProvider, type FetchFn } from "../../src";

describe("MediaScraper Registry", () => {
  const dummyProvider: MediaProvider = {
    name: "dummy",
    canHandle: (url: string) => url.includes("example.com"),
    parseSeries: async () => ({ title: "Test", episodes: [] }),
    parseEpisode: async () => ({ title: "Test Ep", videoSources: [] }),
    resolveVideoSources: async () => [],
  };

  beforeEach(() => {
    MediaScraper.unregisterAll();
  });

  it("returns null when no provider matches the URL", () => {
    expect(
      MediaScraper.getProviderForUrl("https://unknown.com/video"),
    ).toBeNull();
  });

  it("returns registered provider when URL matches canHandle", () => {
    MediaScraper.registerProvider(dummyProvider);
    const provider = MediaScraper.getProviderForUrl(
      "https://example.com/video",
    );
    expect(provider).toBe(dummyProvider);
    expect(provider?.name).toBe("dummy");
  });

  it("supports instance-based provider registration and lookup", () => {
    const scraper = new MediaScraper([dummyProvider]);
    expect(scraper.getProviderForUrl("https://example.com/item")).toBe(
      dummyProvider,
    );
    expect(scraper.getProviderForUrl("https://other.com/item")).toBeNull();
  });

  it("looks up providers by explicit name case-insensitively", () => {
    const scraper = new MediaScraper([dummyProvider]);
    expect(scraper.getProviderByName("dummy")).toBe(dummyProvider);
    expect(scraper.getProviderByName("DUMMY")).toBe(dummyProvider);
    expect(scraper.getProviderByName("missing")).toBeNull();

    MediaScraper.registerProvider(dummyProvider);
    expect(MediaScraper.getProviderByName("dummy")).toBe(dummyProvider);
  });

  it("resolves providers by custom configured hostnames and subdomains", () => {
    const scraper = new MediaScraper([dummyProvider]);
    scraper.registerHostname("rebranded-host.org", "dummy");

    expect(
      scraper.getProviderForUrl("https://rebranded-host.org/episode/1"),
    ).toBe(dummyProvider);
    expect(
      scraper.getProviderForUrl("https://www.rebranded-host.org/episode/1"),
    ).toBe(dummyProvider);
    expect(
      scraper.getProviderForUrl("https://not-rebranded-host.org/episode/1"),
    ).toBeNull();

    // Also supports passing full URLs to registerHostname
    scraper.registerHostname("https://Another-Mirror.NET/path/", "dummy");
    expect(
      scraper.getProviderForUrl("https://another-mirror.net/watch/2"),
    ).toBe(dummyProvider);
  });

  it("prefers explicit providerName in getProviderForUrl when provided", () => {
    const scraper = new MediaScraper([dummyProvider]);
    expect(
      scraper.getProviderForUrl("https://completely-new.invalid/ep/1", "dummy"),
    ).toBe(dummyProvider);
    expect(
      scraper.getProviderForUrl(
        "https://example.com/ep/1",
        "nonexistent-provider",
      ),
    ).toBe(dummyProvider);
  });
});
