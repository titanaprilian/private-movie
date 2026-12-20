import type { MediaProvider } from "./types";
import { DramulaProvider } from "./providers/dramula";
import { OtakudesuProvider } from "./providers/otakudesu";

function normalizeHostname(input: string): string {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return "";
  if (trimmed.includes("://")) {
    try {
      return new URL(trimmed).hostname.toLowerCase();
    } catch {
      return "";
    }
  }
  return trimmed.replace(/\/+$/, "");
}

export class MediaScraper {
  private static defaultRegistry = new MediaScraper();

  private providers: MediaProvider[] = [];
  private customHostnames = new Map<string, string>();

  constructor(
    providers: MediaProvider[] = [
      new OtakudesuProvider(),
      new DramulaProvider(),
    ],
  ) {
    this.providers = [...providers];
  }

  public registerProvider(provider: MediaProvider): void {
    this.providers.push(provider);
  }

  public registerHostname(hostname: string, providerName: string): void {
    const normalizedHost = normalizeHostname(hostname);
    const normalizedProvider = providerName.trim().toLowerCase();
    if (!normalizedHost || !normalizedProvider) return;
    this.customHostnames.set(normalizedHost, normalizedProvider);
  }

  public getProviderByName(name: string): MediaProvider | null {
    const normalized = name.trim().toLowerCase();
    if (!normalized) return null;
    return (
      this.providers.find(
        (provider) => provider.name.toLowerCase() === normalized,
      ) ?? null
    );
  }

  public getProviderForUrl(
    url: string,
    providerName?: string,
  ): MediaProvider | null {
    if (providerName) {
      const explicit = this.getProviderByName(providerName);
      if (explicit) return explicit;
    }

    if (this.customHostnames.size > 0) {
      try {
        const hostname = new URL(url).hostname.toLowerCase();
        for (const [configuredHost, mappedProvider] of this.customHostnames) {
          if (
            hostname === configuredHost ||
            hostname.endsWith(`.${configuredHost}`)
          ) {
            const matched = this.getProviderByName(mappedProvider);
            if (matched) return matched;
          }
        }
      } catch {
        // Invalid URL falls through to provider canHandle matching.
      }
    }

    return this.providers.find((provider) => provider.canHandle(url)) ?? null;
  }

  public static registerProvider(provider: MediaProvider): void {
    this.defaultRegistry.registerProvider(provider);
  }

  public static registerHostname(hostname: string, providerName: string): void {
    this.defaultRegistry.registerHostname(hostname, providerName);
  }

  public static getProviderByName(name: string): MediaProvider | null {
    return this.defaultRegistry.getProviderByName(name);
  }

  public static unregisterAll(): void {
    this.defaultRegistry = new MediaScraper([]);
  }

  public static getProviderForUrl(
    url: string,
    providerName?: string,
  ): MediaProvider | null {
    return this.defaultRegistry.getProviderForUrl(url, providerName);
  }
}
