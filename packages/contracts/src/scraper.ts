/**
 * Scraper provider contracts shared by the frontend "Add from URL" dropdown
 * and the backend Elysia `source` validators.
 *
 * Add new providers here — backend validation derives from this array.
 */

export const SCRAPER_PROVIDERS = ["otakudesu", "dramula"] as const;

export type ScraperProvider = (typeof SCRAPER_PROVIDERS)[number];

export const DEFAULT_SCRAPER_DOMAINS: Record<ScraperProvider, string> = {
  otakudesu: "https://otakudesu.show",
  dramula: "https://dramula.com",
};

export type ScraperDomainsConfig = Record<ScraperProvider, string>;

export type UpdateScraperDomainsDto = Partial<Record<ScraperProvider, string>>;

export interface TestScraperDomainRequest {
  provider?: ScraperProvider;
  baseUrl: string;
}

export interface TestScraperDomainResult {
  ok: boolean;
  statusCode: number | null;
  latencyMs: number;
  error: string | null;
}

export type ScraperDomainsResponse = {
  data: ScraperDomainsConfig;
};

export type TestScraperDomainResponse = {
  data: TestScraperDomainResult;
};
