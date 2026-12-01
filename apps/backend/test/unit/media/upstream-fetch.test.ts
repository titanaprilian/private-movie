import { describe, it, expect, vi } from "vitest";
import { loadProxyConfig } from "../../../src/config/proxy-config";
import { createUpstreamFetch } from "../../../src/modules/media";

const P1 = "http://user1:secret1@proxy1.test:8080";
const P2 = "http://user2:secret2@proxy2.test:8080";
const P3 = "http://proxy3.test:8080";

type Call = { url: string; proxy?: string };

function setup(
  pools: { embed: string[]; relay: string[] },
  respond: (call: Call) => Response | Error,
  now = () => 0,
) {
  const calls: Call[] = [];
  const fetchFn = vi.fn(async (url: string, init?: RequestInit) => {
    const call = { url, proxy: (init as { proxy?: string })?.proxy };
    calls.push(call);
    const result = respond(call);
    if (result instanceof Error) throw result;
    return result;
  });
  const upstreamFetch = createUpstreamFetch({
    pools,
    fetchFn: fetchFn as unknown as typeof fetch,
    now,
  });
  return { upstreamFetch, calls, fetchFn };
}

const ok = () => new Response("ok", { status: 200 });

describe("loadProxyConfig", () => {
  it("returns empty pools when nothing is set", () => {
    expect(loadProxyConfig({})).toEqual({ embed: [], relay: [] });
  });

  it("uses UPSTREAM_PROXY_URLS as default and trims/drops empties", () => {
    const cfg = loadProxyConfig({
      UPSTREAM_PROXY_URLS: ` ${P1} , ,${P2},`,
    });
    expect(cfg).toEqual({ embed: [P1, P2], relay: [P1, P2] });
  });

  it("lets scope vars override the default pool", () => {
    const cfg = loadProxyConfig({
      UPSTREAM_PROXY_URLS: P1,
      EMBED_PROXY_URLS: P2,
    });
    expect(cfg).toEqual({ embed: [P2], relay: [P1] });
  });

  it("drops non-http entries and reports credential-free labels", () => {
    const invalid: string[] = [];
    const cfg = loadProxyConfig(
      { UPSTREAM_PROXY_URLS: `socks5://u:pw@h.test:1080,garbage,${P3}` },
      (label) => invalid.push(label),
    );
    expect(cfg.embed).toEqual([P3]);
    expect(invalid).toHaveLength(2);
    expect(invalid.join(" ")).not.toContain("pw");
  });
});

describe("upstreamFetch", () => {
  it("falls back to direct fetch with no proxy option when pool is empty", async () => {
    const { upstreamFetch, fetchFn } = setup({ embed: [], relay: [] }, ok);
    await upstreamFetch(
      "https://a.test/x",
      { method: "GET" },
      {
        scope: "embed",
        sessionKey: "k",
      },
    );
    expect(fetchFn).toHaveBeenCalledWith("https://a.test/x", { method: "GET" });
  });

  it("picks the same proxy for the same session key", async () => {
    const { upstreamFetch, calls } = setup(
      { embed: [P1, P2, P3], relay: [] },
      ok,
    );
    for (let i = 0; i < 5; i++) {
      await upstreamFetch(`https://a.test/${i}`, undefined, {
        scope: "embed",
        sessionKey: "session-A",
      });
    }
    expect(new Set(calls.map((c) => c.proxy)).size).toBe(1);
  });

  it("spreads different session keys across the pool", async () => {
    const { upstreamFetch, calls } = setup(
      { embed: [P1, P2, P3], relay: [] },
      ok,
    );
    for (let i = 0; i < 60; i++) {
      await upstreamFetch("https://a.test/", undefined, {
        scope: "embed",
        sessionKey: `user-${i}`,
      });
    }
    expect(new Set(calls.map((c) => c.proxy)).size).toBe(3);
  });

  it("uses the pool of the requested scope", async () => {
    const { upstreamFetch, calls } = setup({ embed: [P1], relay: [P2] }, ok);
    const ctx = { sessionKey: "k" };
    await upstreamFetch("https://a.test/", undefined, {
      ...ctx,
      scope: "embed",
    });
    await upstreamFetch("https://a.test/", undefined, {
      ...ctx,
      scope: "relay",
    });
    expect(calls.map((c) => c.proxy)).toEqual([P1, P2]);
  });

  it.each([403, 429, 502, 503])(
    "fails over on %i for GET and cools the failing proxy",
    async (status) => {
      let t = 0;
      const ctx = { scope: "embed" as const, sessionKey: "sticky" };
      // Discover the preferred proxy.
      const probe = setup({ embed: [P1, P2], relay: [] }, ok);
      await probe.upstreamFetch("https://a.test/", undefined, ctx);
      const first = probe.calls[0]!.proxy;
      const { upstreamFetch, calls } = setup(
        { embed: [P1, P2], relay: [] },
        (call) => (call.proxy === first ? new Response("x", { status }) : ok()),
        () => t,
      );

      const res = await upstreamFetch("https://a.test/", undefined, ctx);
      expect(res.status).toBe(200);
      expect(calls).toHaveLength(2);
      expect(calls[1]!.proxy).not.toBe(first);

      await upstreamFetch("https://a.test/", undefined, ctx);
      expect(calls[2]!.proxy).not.toBe(first);

      t = 61_000;
      await upstreamFetch("https://a.test/", undefined, ctx);
      expect(calls[3]!.proxy).toBe(first);
    },
  );

  it("fails over on network error", async () => {
    const probe = setup({ embed: [P1, P2], relay: [] }, ok);
    const ctx = { scope: "embed" as const, sessionKey: "net" };
    await probe.upstreamFetch("https://a.test/", undefined, ctx);
    const first = probe.calls[0]!.proxy;
    const { upstreamFetch, calls } = setup(
      { embed: [P1, P2], relay: [] },
      (c) => (c.proxy === first ? new Error("connect ECONNREFUSED") : ok()),
    );
    const res = await upstreamFetch("https://a.test/", undefined, ctx);
    expect(res.status).toBe(200);
    expect(calls).toHaveLength(2);
  });

  it("returns the retry response as-is when it also fails", async () => {
    const { upstreamFetch, calls } = setup(
      { embed: [P1, P2], relay: [] },
      () => new Response("x", { status: 429 }),
    );
    const res = await upstreamFetch("https://a.test/", undefined, {
      scope: "embed",
      sessionKey: "k",
    });
    expect(res.status).toBe(429);
    expect(calls).toHaveLength(2);
  });

  it("does not fail over for POST but still cools the proxy", async () => {
    const { upstreamFetch, calls } = setup(
      { embed: [P1, P2], relay: [] },
      () => new Response("x", { status: 403 }),
    );
    const ctx = { scope: "embed" as const, sessionKey: "post" };
    const res = await upstreamFetch(
      "https://a.test/",
      { method: "POST", body: "b" },
      ctx,
    );
    expect(res.status).toBe(403);
    expect(calls).toHaveLength(1);
    await upstreamFetch("https://a.test/", { method: "POST", body: "b" }, ctx);
    expect(calls[1]!.proxy).not.toBe(calls[0]!.proxy);
  });

  it("uses the preferred proxy when every proxy is cooling and never goes direct", async () => {
    const { upstreamFetch, calls } = setup(
      { embed: [P1, P2], relay: [] },
      () => new Response("x", { status: 503 }),
    );
    const ctx = { scope: "embed" as const, sessionKey: "k" };
    await upstreamFetch("https://a.test/", undefined, ctx);
    calls.length = 0;
    await upstreamFetch("https://a.test/", { method: "POST" }, ctx);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.proxy).toBeDefined();
  });

  it("never leaks proxy credentials in thrown errors", async () => {
    const { upstreamFetch } = setup(
      { embed: [P1], relay: [] },
      (c) => new Error(`tunnel to ${c.proxy} failed (secret1)`),
    );
    const err = await upstreamFetch("https://a.test/", undefined, {
      scope: "embed",
      sessionKey: "k",
    }).catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    const text = `${(err as Error).message} ${String((err as Error).cause ?? "")}`;
    expect(text).not.toContain("secret1");
    expect(text).not.toContain("user1");
    expect(text).toContain("proxy1.test:8080");
  });
});
