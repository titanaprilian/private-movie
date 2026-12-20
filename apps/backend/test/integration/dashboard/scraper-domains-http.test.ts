import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { eq } from "drizzle-orm";
import { system as systemTable } from "@repo/db";
import type {
  ScraperDomainsConfig,
  TestScraperDomainResult,
} from "@repo/contracts";
import { buildApp, request, type App } from "../../utils/app";
import { authHeaders, registerAdminUser, registerUser } from "../../utils/auth";
import { db } from "../../utils/db";

type DataResponse<T> = { data: T };

describe("admin scraper-domains endpoints", () => {
  let app: App;
  let adminHeaders: Record<string, string>;
  let userHeaders: Record<string, string>;

  beforeAll(async () => {
    app = await buildApp();
  });

  beforeEach(async () => {
    const admin = await registerAdminUser(app);
    adminHeaders = authHeaders(admin.accessToken);
    const regular = await registerUser(app);
    userHeaders = authHeaders(regular.accessToken);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects unauthenticated and non-admin requests", async () => {
    expect(
      (await request(app, { path: "/api/admin/scraper-domains" })).status,
    ).toBe(401);
    expect(
      (
        await request(app, {
          method: "PATCH",
          path: "/api/admin/scraper-domains",
          body: { otakudesu: "https://otakudesu.best" },
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await request(app, {
          method: "POST",
          path: "/api/admin/scraper-domains/test",
          body: { baseUrl: "https://otakudesu.show" },
        })
      ).status,
    ).toBe(401);

    expect(
      (
        await request(app, {
          path: "/api/admin/scraper-domains",
          headers: userHeaders,
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app, {
          method: "PATCH",
          path: "/api/admin/scraper-domains",
          headers: userHeaders,
          body: { otakudesu: "https://otakudesu.best" },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app, {
          method: "POST",
          path: "/api/admin/scraper-domains/test",
          headers: userHeaders,
          body: { baseUrl: "https://otakudesu.show" },
        })
      ).status,
    ).toBe(403);
  });

  it("GET /api/admin/scraper-domains returns defaults when unset", async () => {
    const res = await request(app, {
      path: "/api/admin/scraper-domains",
      headers: adminHeaders,
    });
    expect(res.status).toBe(200);
    const body = res.body as DataResponse<ScraperDomainsConfig>;
    expect(body.data).toEqual({
      otakudesu: "https://otakudesu.show",
      dramula: "https://dramula.com",
    });
  });

  it("PATCH /api/admin/scraper-domains normalizes trailing slashes and persists to system", async () => {
    const patchRes = await request(app, {
      method: "PATCH",
      path: "/api/admin/scraper-domains",
      headers: adminHeaders,
      body: { otakudesu: "https://otakudesu.best///" },
    });
    expect(patchRes.status).toBe(200);
    expect((patchRes.body as DataResponse<ScraperDomainsConfig>).data).toEqual({
      otakudesu: "https://otakudesu.best",
      dramula: "https://dramula.com",
    });

    const rows = await db
      .select()
      .from(systemTable)
      .where(eq(systemTable.key, "scraper_domain_otakudesu"));
    expect(rows[0]?.value).toBe("https://otakudesu.best");

    const getRes = await request(app, {
      path: "/api/admin/scraper-domains",
      headers: adminHeaders,
    });
    expect(getRes.status).toBe(200);
    expect((getRes.body as DataResponse<ScraperDomainsConfig>).data).toEqual({
      otakudesu: "https://otakudesu.best",
      dramula: "https://dramula.com",
    });
  });

  it("PATCH /api/admin/scraper-domains rejects malformed, non-HTTP(S), path-bearing, query-bearing URLs with 400", async () => {
    const invalidUrls = [
      "not-a-url",
      "ftp://otakudesu.show",
      "https://otakudesu.show/anime",
      "https://otakudesu.show?foo=bar",
      "https://otakudesu.show#frag",
    ];
    for (const url of invalidUrls) {
      const res = await request(app, {
        method: "PATCH",
        path: "/api/admin/scraper-domains",
        headers: adminHeaders,
        body: { otakudesu: url },
      });
      expect(res.status, `expected 400 for ${url}`).toBe(400);
    }
  });

  it("POST /api/admin/scraper-domains/test returns connectivity result without mutating saved config", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response("<html>ok</html>", { status: 200, statusText: "OK" }),
      );

    const testRes = await request(app, {
      method: "POST",
      path: "/api/admin/scraper-domains/test",
      headers: adminHeaders,
      body: { provider: "otakudesu", baseUrl: "https://probe.otakudesu.test/" },
    });
    expect(testRes.status).toBe(200);
    const body = testRes.body as DataResponse<TestScraperDomainResult>;
    expect(body.data.ok).toBe(true);
    expect(body.data.statusCode).toBe(200);
    expect(body.data.error).toBeNull();
    expect(body.data.latencyMs).toBeGreaterThanOrEqual(0);
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://probe.otakudesu.test/",
      expect.objectContaining({
        method: "GET",
        signal: expect.any(AbortSignal),
      }),
    );

    const getRes = await request(app, {
      path: "/api/admin/scraper-domains",
      headers: adminHeaders,
    });
    expect((getRes.body as DataResponse<ScraperDomainsConfig>).data).toEqual({
      otakudesu: "https://otakudesu.show",
      dramula: "https://dramula.com",
    });
  });
});
