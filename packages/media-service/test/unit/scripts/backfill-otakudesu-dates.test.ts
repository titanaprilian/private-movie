import { describe, expect, it, vi } from "vitest";
import type { FetchFn } from "@repo/media-scraper";
import {
  parseCliArgs,
  runBackfillOtakudesuDates,
  type BackfillEpisodeRepository,
  type BackfillOtakudesuDatesDeps,
  type BackfillSeasonRecord,
} from "../../../src/scripts/backfill-otakudesu-dates";

const dummyFetchHtml: FetchFn = {
  get: vi.fn(),
  post: vi.fn(),
};

function makeSeason(
  overrides: Partial<BackfillSeasonRecord> = {},
): BackfillSeasonRecord {
  return {
    id: "season-1",
    title: "Season 1",
    scraperUrl: "https://otakudesu.cloud/anime/test-anime",
    episodeOffset: 0,
    ...overrides,
  };
}

describe("parseCliArgs", () => {
  it("returns defaults when no flags are provided", () => {
    expect(parseCliArgs([])).toEqual({
      dryRun: false,
      seasonId: undefined,
      delayMs: 500,
    });
  });

  it("parses --dry-run and --season-id=<id>", () => {
    expect(parseCliArgs(["--dry-run", "--season-id=abc-123"])).toEqual({
      dryRun: true,
      seasonId: "abc-123",
      delayMs: 500,
    });
  });

  it("parses --season-id <id> and --delay-ms=<ms>", () => {
    expect(
      parseCliArgs(["--season-id", "season-42", "--delay-ms=250"]),
    ).toEqual({
      dryRun: false,
      seasonId: "season-42",
      delayMs: 250,
    });
  });

  it("supports --delay-ms=0", () => {
    expect(parseCliArgs(["--dry-run", "--delay-ms=0"])).toEqual({
      dryRun: true,
      seasonId: undefined,
      delayMs: 0,
    });
  });

  it("rejects invalid --delay-ms and empty --season-id values", () => {
    expect(() => parseCliArgs(["--delay-ms=-1"])).toThrow();
    expect(() => parseCliArgs(["--delay-ms=abc"])).toThrow();
    expect(() => parseCliArgs(["--season-id="])).toThrow();
  });
});

describe("runBackfillOtakudesuDates", () => {
  it("logs proposed changes in --dry-run mode and makes zero updateEpisode calls", async () => {
    const updateEpisode = vi.fn();
    const findBySeasonIdAndOrder = vi.fn().mockResolvedValue({
      id: "ep-1",
      title: "Episode 1",
      airDate: null,
    });
    const log = vi.fn();

    const deps: BackfillOtakudesuDatesDeps = {
      listSeasons: vi.fn().mockResolvedValue([makeSeason()]),
      episodeRepository: {
        findBySeasonIdAndOrder,
        updateEpisode,
      } satisfies BackfillEpisodeRepository,
      provider: {
        parseSeries: vi.fn().mockResolvedValue({
          title: "Test Anime",
          episodes: [
            {
              title: "Test Anime Episode 1 Subtitle Indonesia",
              url: "https://otakudesu.cloud/episode/test-ep-1",
              date: "15 Januari 2024",
            },
          ],
        }),
      },
      fetchHtml: dummyFetchHtml,
      log,
      warn: vi.fn(),
    };

    const summary = await runBackfillOtakudesuDates(deps, { dryRun: true });

    expect(summary).toEqual({
      seasonsProcessed: 1,
      episodesUpdated: 1,
      episodesSkipped: 0,
      errors: [],
    });
    expect(updateEpisode).not.toHaveBeenCalled();
    expect(findBySeasonIdAndOrder).toHaveBeenCalledWith("season-1", 1);
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining("2024-01-15T00:00:00.000Z"),
    );
  });

  it("updates episodes.airDate in apply mode via episodeRepository.updateEpisode", async () => {
    const updateEpisode = vi.fn().mockResolvedValue({});
    const findBySeasonIdAndOrder = vi
      .fn()
      .mockResolvedValueOnce({
        id: "ep-1",
        title: "Episode 1",
        airDate: null,
      })
      .mockResolvedValueOnce({
        id: "ep-2",
        title: "Episode 2",
        airDate: new Date("2024-01-01T00:00:00.000Z"),
      });

    const deps: BackfillOtakudesuDatesDeps = {
      listSeasons: vi.fn().mockResolvedValue([makeSeason()]),
      episodeRepository: {
        findBySeasonIdAndOrder,
        updateEpisode,
      },
      provider: {
        parseSeries: vi.fn().mockResolvedValue({
          title: "Test Anime",
          episodes: [
            {
              title: "Test Anime Episode 1 Sub Indo",
              url: "https://otakudesu.cloud/episode/ep-1",
              date: "10 Mei 2024",
            },
            {
              title: "Test Anime Episode 2 Sub Indo",
              url: "https://otakudesu.cloud/episode/ep-2",
              date: "17 Mei 2024",
            },
          ],
        }),
      },
      fetchHtml: dummyFetchHtml,
      log: vi.fn(),
      warn: vi.fn(),
    };

    const summary = await runBackfillOtakudesuDates(deps, { dryRun: false });

    expect(summary).toEqual({
      seasonsProcessed: 1,
      episodesUpdated: 2,
      episodesSkipped: 0,
      errors: [],
    });
    expect(updateEpisode).toHaveBeenCalledTimes(2);
    expect(updateEpisode).toHaveBeenNthCalledWith(1, "ep-1", {
      airDate: new Date("2024-05-10T00:00:00.000Z"),
    });
    expect(updateEpisode).toHaveBeenNthCalledWith(2, "ep-2", {
      airDate: new Date("2024-05-17T00:00:00.000Z"),
    });
  });

  it("applies season.episodeOffset when looking up episodes by order", async () => {
    const updateEpisode = vi.fn().mockResolvedValue({});
    const findBySeasonIdAndOrder = vi.fn().mockResolvedValue({
      id: "ep-13",
      title: "Episode 13",
      airDate: null,
    });

    const deps: BackfillOtakudesuDatesDeps = {
      listSeasons: vi
        .fn()
        .mockResolvedValue([makeSeason({ id: "season-2", episodeOffset: 12 })]),
      episodeRepository: {
        findBySeasonIdAndOrder,
        updateEpisode,
      },
      provider: {
        parseSeries: vi.fn().mockResolvedValue({
          title: "Test Anime S2",
          episodes: [
            {
              title: "Test Anime Season 2 Episode 1 Sub Indo",
              url: "https://otakudesu.cloud/episode/s2-ep-1",
              date: "4 Oktober 2024",
            },
          ],
        }),
      },
      fetchHtml: dummyFetchHtml,
      log: vi.fn(),
      warn: vi.fn(),
    };

    const summary = await runBackfillOtakudesuDates(deps, { dryRun: false });

    expect(findBySeasonIdAndOrder).toHaveBeenCalledWith("season-2", 13);
    expect(updateEpisode).toHaveBeenCalledWith("ep-13", {
      airDate: new Date("2024-10-04T00:00:00.000Z"),
    });
    expect(summary.episodesUpdated).toBe(1);
    expect(summary.episodesSkipped).toBe(0);
  });

  it("skips unparseable dates, non-integer/unparseable episode titles, and missing local episodes", async () => {
    const updateEpisode = vi.fn();
    const findBySeasonIdAndOrder = vi
      .fn()
      .mockResolvedValueOnce({
        id: "ep-1",
        title: "Episode 1",
        airDate: null,
      })
      .mockResolvedValueOnce(null);

    const deps: BackfillOtakudesuDatesDeps = {
      listSeasons: vi.fn().mockResolvedValue([makeSeason()]),
      episodeRepository: {
        findBySeasonIdAndOrder,
        updateEpisode,
      },
      provider: {
        parseSeries: vi.fn().mockResolvedValue({
          title: "Test Anime",
          episodes: [
            {
              title: "Test Anime OVA Special",
              url: "https://otakudesu.cloud/episode/ova",
              date: "1 Januari 2024",
            },
            {
              title: "Test Anime Episode 12.5 Recap",
              url: "https://otakudesu.cloud/episode/12-5",
              date: "2 Januari 2024",
            },
            {
              title: "Test Anime Episode 1",
              url: "https://otakudesu.cloud/episode/ep-1",
              date: "tanggal tidak valid",
            },
            {
              title: "Test Anime Episode 2",
              url: "https://otakudesu.cloud/episode/ep-2",
              date: "3 Januari 2024",
            },
          ],
        }),
      },
      fetchHtml: dummyFetchHtml,
      log: vi.fn(),
      warn: vi.fn(),
    };

    const summary = await runBackfillOtakudesuDates(deps, { dryRun: false });

    expect(summary).toEqual({
      seasonsProcessed: 1,
      episodesUpdated: 0,
      episodesSkipped: 4,
      errors: [],
    });
    expect(updateEpisode).not.toHaveBeenCalled();
  });

  it("is idempotent: skips episodes whose airDate already matches parsedDate", async () => {
    const existingDate = new Date("2024-08-20T00:00:00.000Z");
    const updateEpisode = vi.fn();
    const findBySeasonIdAndOrder = vi.fn().mockResolvedValue({
      id: "ep-1",
      title: "Episode 1",
      airDate: existingDate,
    });

    const deps: BackfillOtakudesuDatesDeps = {
      listSeasons: vi.fn().mockResolvedValue([makeSeason()]),
      episodeRepository: {
        findBySeasonIdAndOrder,
        updateEpisode,
      },
      provider: {
        parseSeries: vi.fn().mockResolvedValue({
          title: "Test Anime",
          episodes: [
            {
              title: "Test Anime Episode 1",
              url: "https://otakudesu.cloud/episode/ep-1",
              date: "20 Agustus 2024",
            },
          ],
        }),
      },
      fetchHtml: dummyFetchHtml,
      log: vi.fn(),
      warn: vi.fn(),
    };

    const summary = await runBackfillOtakudesuDates(deps, { dryRun: false });

    expect(summary).toEqual({
      seasonsProcessed: 1,
      episodesUpdated: 0,
      episodesSkipped: 1,
      errors: [],
    });
    expect(updateEpisode).not.toHaveBeenCalled();
  });

  it("isolates per-season parse errors and continues processing remaining seasons", async () => {
    const updateEpisode = vi.fn().mockResolvedValue({});
    const findBySeasonIdAndOrder = vi.fn().mockResolvedValue({
      id: "ep-2",
      title: "Episode 1",
      airDate: null,
    });
    const sleep = vi.fn().mockResolvedValue(undefined);
    const warn = vi.fn();

    const season1 = makeSeason({
      id: "season-bad",
      scraperUrl: "https://otakudesu.cloud/anime/broken",
    });
    const season2 = makeSeason({
      id: "season-good",
      scraperUrl: "https://otakudesu.cloud/anime/good",
    });

    const parseSeries = vi
      .fn()
      .mockRejectedValueOnce(new Error("HTTP 404: Not Found"))
      .mockResolvedValueOnce({
        title: "Good Anime",
        episodes: [
          {
            title: "Good Anime Episode 1",
            url: "https://otakudesu.cloud/episode/good-1",
            date: "12 Desember 2024",
          },
        ],
      });

    const deps: BackfillOtakudesuDatesDeps = {
      listSeasons: vi.fn().mockResolvedValue([season1, season2]),
      episodeRepository: {
        findBySeasonIdAndOrder,
        updateEpisode,
      },
      provider: { parseSeries },
      fetchHtml: dummyFetchHtml,
      sleep,
      log: vi.fn(),
      warn,
    };

    const summary = await runBackfillOtakudesuDates(deps, {
      dryRun: false,
      delayMs: 100,
    });

    expect(summary).toEqual({
      seasonsProcessed: 1,
      episodesUpdated: 1,
      episodesSkipped: 0,
      errors: [
        {
          seasonId: "season-bad",
          scraperUrl: "https://otakudesu.cloud/anime/broken",
          error: "HTTP 404: Not Found",
        },
      ],
    });
    expect(sleep).toHaveBeenCalledTimes(1);
    expect(sleep).toHaveBeenCalledWith(100);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(updateEpisode).toHaveBeenCalledWith("ep-2", {
      airDate: new Date("2024-12-12T00:00:00.000Z"),
    });
  });

  it("forwards seasonId to listSeasons, treats null episodeOffset as 0, and skips null scraperUrl", async () => {
    const listSeasons = vi
      .fn()
      .mockResolvedValue([
        makeSeason({ id: "season-null-url", scraperUrl: null }),
        makeSeason({ id: "season-target", episodeOffset: null }),
      ]);
    const findBySeasonIdAndOrder = vi.fn().mockResolvedValue({
      id: "ep-1",
      title: "Episode 1",
      airDate: null,
    });
    const updateEpisode = vi.fn().mockResolvedValue({});

    const deps: BackfillOtakudesuDatesDeps = {
      listSeasons,
      episodeRepository: {
        findBySeasonIdAndOrder,
        updateEpisode,
      },
      provider: {
        parseSeries: vi.fn().mockResolvedValue({
          title: "Target Anime",
          episodes: [
            {
              title: "Target Anime Episode 1",
              url: "https://otakudesu.cloud/episode/target-1",
              date: "2024-03-15",
            },
          ],
        }),
      },
      fetchHtml: dummyFetchHtml,
      log: vi.fn(),
      warn: vi.fn(),
    };

    const summary = await runBackfillOtakudesuDates(deps, {
      dryRun: false,
      seasonId: "season-target",
    });

    expect(listSeasons).toHaveBeenCalledWith("season-target");
    expect(findBySeasonIdAndOrder).toHaveBeenCalledWith("season-target", 1);
    expect(updateEpisode).toHaveBeenCalledWith("ep-1", {
      airDate: new Date("2024-03-15T00:00:00.000Z"),
    });
    expect(summary).toEqual({
      seasonsProcessed: 1,
      episodesUpdated: 1,
      episodesSkipped: 0,
      errors: [],
    });
  });
});
