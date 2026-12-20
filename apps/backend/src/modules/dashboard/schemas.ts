import { t } from "elysia";
import type { AuthenticationService } from "@repo/contracts";
import type { DbClient } from "@repo/db";
import type { OngoingSeasonScheduler } from "../media";
import type { StorageUsageProvider } from "./internal/types";

/**
 * Request validation schemas and OpenAPI metadata for the dashboard HTTP
 * adapter. Kept at the module root so `http.ts` stays a readable route
 * table of contents. Never exported from the module public entry point
 * (`index.ts`) — the public seam stays protocol-agnostic.
 */

export interface DashboardRoutesOptions {
  db: DbClient;
  authService: AuthenticationService;
  scheduler?: Pick<
    OngoingSeasonScheduler,
    | "runNow"
    | "isEnabled"
    | "isExecuting"
    | "getIntervalMs"
    | "getLastRunAt"
    | "getLastRunResult"
    | "getNextRunAt"
    | "setEnabled"
    | "updateInterval"
  >;
  storageUsageProvider?: StorageUsageProvider;
  storageService?: StorageUsageProvider;
}

const updateSchedulerConfigBody = t.Object({
  intervalMinutes: t.Optional(t.Number()),
  isEnabled: t.Optional(t.Boolean()),
});

const updateScraperDomainsBody = t.Object({
  otakudesu: t.Optional(t.String()),
  dramula: t.Optional(t.String()),
});

const testScraperDomainBody = t.Object({
  provider: t.Optional(t.Union([t.Literal("otakudesu"), t.Literal("dramula")])),
  baseUrl: t.String(),
});

export const getDashboardRouteSchema = {
  detail: {
    tags: ["Dashboard & Scheduler"],
    summary: "Get admin dashboard",
    description:
      "Returns aggregated library statistics, scheduler status, and storage usage.",
  },
};

export const runSchedulerRouteSchema = {
  detail: {
    tags: ["Dashboard & Scheduler"],
    summary: "Run ongoing-season scheduler",
    description:
      "Triggers an immediate run of the ongoing-season sync scheduler.",
  },
};

export const updateSchedulerConfigRouteSchema = {
  body: updateSchedulerConfigBody,
  detail: {
    tags: ["Dashboard & Scheduler"],
    summary: "Update scheduler config",
    description:
      "Updates the ongoing-season scheduler interval and enabled state.",
  },
};

export const getScraperDomainsRouteSchema = {
  detail: {
    tags: ["Dashboard & Scheduler"],
    summary: "Get scraper provider domains",
    description:
      "Returns the configured or default base origin URL for each scraper provider.",
  },
};

export const updateScraperDomainsRouteSchema = {
  body: updateScraperDomainsBody,
  detail: {
    tags: ["Dashboard & Scheduler"],
    summary: "Update scraper provider domains",
    description:
      "Validates and persists updated bare http/https origins for scraper providers.",
  },
};

export const testScraperDomainRouteSchema = {
  body: testScraperDomainBody,
  detail: {
    tags: ["Dashboard & Scheduler"],
    summary: "Test scraper domain connectivity",
    description:
      "Performs a lightweight GET request against the candidate base origin with a 10s timeout without mutating saved configuration.",
  },
};
