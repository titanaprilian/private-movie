import { Elysia } from "elysia";
import type {
  ScraperDomainsConfig,
  TestScraperDomainRequest,
  TestScraperDomainResult,
  UpdateScraperDomainsDto,
} from "@repo/contracts";
import { adminGuard } from "../../lib/auth";
import { errorResponse, successResponse } from "../../lib/response";
import {
  loadScraperDomains,
  saveSchedulerConfig,
  saveScraperDomains,
  testScraperDomainConnectivity,
  validateSchedulerConfigInput,
  validateScraperDomainsInput,
} from "../media";
import { createDashboardRepository } from "./internal/repository";
import { createDashboardService } from "./internal/service";
import {
  getDashboardRouteSchema,
  getScraperDomainsRouteSchema,
  runSchedulerRouteSchema,
  testScraperDomainRouteSchema,
  updateSchedulerConfigRouteSchema,
  updateScraperDomainsRouteSchema,
  type DashboardRoutesOptions,
} from "./schemas";

export type { DashboardRoutesOptions } from "./schemas";

export const dashboardRoutes = (options: DashboardRoutesOptions) => {
  const repository = createDashboardRepository(options.db);
  const dashboardService = createDashboardService(repository, {
    scheduler: options.scheduler ?? undefined,
    storageUsageProvider:
      options.storageUsageProvider ?? options.storageService ?? undefined,
  });
  return new Elysia({ name: "dashboard-routes" })
    .use(adminGuard({ db: options.db, authService: options.authService }))
    .get(
      "/admin/dashboard",
      async () => successResponse(await dashboardService.getDashboard()),
      getDashboardRouteSchema,
    )
    .post(
      "/admin/scheduler/run",
      async ({ set }) => {
        if (!options.scheduler)
          return errorResponse(set, 503, new Error("Scheduler unavailable"));
        if (options.scheduler.isExecuting()) {
          set.status = 409;
          return successResponse({
            started: false,
            alreadyExecuting: true,
            isExecuting: true,
          });
        }
        const result = await options.scheduler.runNow();
        return successResponse({
          started: true,
          alreadyExecuting: false,
          isExecuting: options.scheduler.isExecuting(),
          result: result
            ? {
                totalProcessed: result.totalProcessed,
                successCount: result.successCount,
                failureCount: result.failureCount,
              }
            : null,
        });
      },
      runSchedulerRouteSchema,
    )
    .patch(
      "/admin/scheduler/config",
      async ({ body, set }) => {
        const validation = validateSchedulerConfigInput(
          body as { intervalMinutes?: unknown; isEnabled?: unknown },
        );
        if (!validation.valid) {
          return errorResponse(
            set,
            400,
            new Error(validation.message ?? "Invalid scheduler config"),
          );
        }
        const input = body as { intervalMinutes?: number; isEnabled?: boolean };
        const saved = await saveSchedulerConfig(options.db, {
          intervalMinutes: input.intervalMinutes,
          isEnabled: input.isEnabled,
        });
        options.scheduler?.updateInterval(saved.intervalMinutes * 60000);
        options.scheduler?.setEnabled(saved.isEnabled);
        return successResponse({
          intervalMinutes: saved.intervalMinutes,
          isEnabled: saved.isEnabled,
        });
      },
      updateSchedulerConfigRouteSchema,
    )
    .get(
      "/admin/scraper-domains",
      async () => {
        const domains: ScraperDomainsConfig = await loadScraperDomains(
          options.db,
        );
        return successResponse(domains);
      },
      getScraperDomainsRouteSchema,
    )
    .patch(
      "/admin/scraper-domains",
      async ({ body, set }) => {
        const validation = validateScraperDomainsInput(
          body as Record<string, unknown>,
        );
        if (!validation.valid) {
          return errorResponse(set, 400, new Error(validation.message));
        }
        const saved: ScraperDomainsConfig = await saveScraperDomains(
          options.db,
          validation.normalized as UpdateScraperDomainsDto,
        );
        return successResponse(saved);
      },
      updateScraperDomainsRouteSchema,
    )
    .post(
      "/admin/scraper-domains/test",
      async ({ body }) => {
        const input = body as TestScraperDomainRequest;
        const result: TestScraperDomainResult =
          await testScraperDomainConnectivity(input.baseUrl);
        return successResponse(result);
      },
      testScraperDomainRouteSchema,
    );
};
