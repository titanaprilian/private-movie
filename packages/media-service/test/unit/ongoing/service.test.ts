import { describe, expect, it, vi } from "vitest";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { createOngoingScraperService } from "../../../src/internal/ongoing/service";
import { SeasonNotFoundError } from "../../../src/internal/seasons/repository";
import type { SeasonsRepository } from "../../../src/internal/seasons/repository";
import type { SeriesRepository } from "../../../src/internal/series/repository";
import type { EpisodeRepository } from "../../../src/internal/episodes/repository";
import type { VideoSourceRepository } from "../../../src/internal/video-sources/repository";
import type { MediaScraper } from "@repo/media-scraper";
import type { SeasonRow, SeriesRow } from "@repo/db";

describe("createOngoingScraperService (unit boundaries)", () => {
  const dummyDb = {} as unknown as PgDatabase<never, Record<string, unknown>>;

  it("throws SeasonNotFoundError if target season is missing", async () => {
    const mockSeasonsRepo = {
      findById: vi.fn().mockResolvedValue(null),
    } as unknown as SeasonsRepository;

    const service = createOngoingScraperService(dummyDb, {
      seasonsRepository: mockSeasonsRepo,
    });

    await expect(
      service.syncAndScrapeOngoingSeason("missing-season-id"),
    ).rejects.toThrow(SeasonNotFoundError);
  });

  it("returns error result and records lastScrapeError when season is not ongoing", async () => {
    const seasonRow: SeasonRow = {
      id: "s-1",
      seriesId: "series-1",
      title: "Season 1",
      description: null,
      posterUrl: null,
      seasonNumber: 1,
      status: "completed",
      scraperUrl: "https://otakudesu.cloud/anime/s1",
      source: "otakudesu",
      episodeOffset: 0,
      lastScrapedAt: null,
      lastScrapeError: null,
      tmdbSyncStatus: "PENDING",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const updateSeason = vi.fn().mockResolvedValue(seasonRow);
    const mockSeasonsRepo = {
      findById: vi.fn().mockResolvedValue(seasonRow),
      updateSeason,
    } as unknown as SeasonsRepository;

    const service = createOngoingScraperService(dummyDb, {
      seasonsRepository: mockSeasonsRepo,
    });

    const result = await service.syncAndScrapeOngoingSeason("s-1");

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/not in ongoing status/i);
    expect(updateSeason).toHaveBeenCalledWith(
      "s-1",
      expect.objectContaining({
        lastScrapeError: expect.stringMatching(/not in ongoing status/i),
      }),
    );
  });

  it("returns error result when scraperUrl is missing", async () => {
    const seasonRow: SeasonRow = {
      id: "s-1",
      seriesId: "series-1",
      title: "Season 1",
      description: null,
      posterUrl: null,
      seasonNumber: 1,
      status: "ongoing",
      scraperUrl: null,
      source: "otakudesu",
      episodeOffset: 0,
      lastScrapedAt: null,
      lastScrapeError: null,
      tmdbSyncStatus: "PENDING",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const updateSeason = vi.fn().mockResolvedValue(seasonRow);
    const mockSeasonsRepo = {
      findById: vi.fn().mockResolvedValue(seasonRow),
      updateSeason,
    } as unknown as SeasonsRepository;

    const service = createOngoingScraperService(dummyDb, {
      seasonsRepository: mockSeasonsRepo,
    });

    const result = await service.syncAndScrapeOngoingSeason("s-1");

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/missing scraperUrl or source/i);
    expect(updateSeason).toHaveBeenCalledWith(
      "s-1",
      expect.objectContaining({
        lastScrapeError: expect.stringMatching(/missing scraperUrl or source/i),
      }),
    );
  });

  it("updates episode airDate from scrapedEp.date when video sources are saved", async () => {
    const seasonRow: SeasonRow = {
      id: "s-1",
      seriesId: "series-1",
      title: "Season 1",
      description: null,
      posterUrl: null,
      seasonNumber: 1,
      status: "ongoing",
      scraperUrl: "https://otakudesu.cloud/anime/s1",
      source: "otakudesu",
      episodeOffset: 0,
      lastScrapedAt: null,
      lastScrapeError: null,
      tmdbSyncStatus: "PENDING",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const seriesRow: SeriesRow = {
      id: "series-1",
      title: "Test Anime",
      description: null,
      posterUrl: null,
      backdropUrl: null,
      logoUrl: null,
      rating: null,
      type: "tv",
      tmdbId: null,
      tmdbSyncStatus: "PENDING",
      isFeatured: false,
      isOngoingHighlighted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const ep1 = {
      id: "ep-1",
      seasonId: "s-1",
      title: "Episode 1",
      order: 1,
      description: null,
      duration: null,
      thumbnailUrl: null,
      rating: null,
      airDate: null,
      tmdbSeasonNumber: null,
      tmdbEpisodeNumber: null,
      isUnassigned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      videoSources: [],
    };

    const mockSeasonsRepo = {
      findById: vi.fn().mockResolvedValue(seasonRow),
      updateSeason: vi.fn().mockResolvedValue(seasonRow),
    } as unknown as SeasonsRepository;

    const mockSeriesRepo = {
      findById: vi.fn().mockResolvedValue(seriesRow),
      findByIdWithEpisodes: vi.fn().mockResolvedValue({
        ...seriesRow,
        seasons: [{ ...seasonRow, episodes: [ep1] }],
        episodes: [ep1],
      }),
    } as unknown as SeriesRepository;

    const updateEpisode = vi.fn().mockResolvedValue(ep1);
    const mockEpisodeRepo = {
      upsert: vi.fn(),
      updateEpisode,
    } as unknown as EpisodeRepository;

    const mockVideoSourceRepo = {
      upsert: vi.fn().mockResolvedValue({}),
    } as unknown as VideoSourceRepository;

    const mockMediaScraper = {
      getProviderForUrl: vi.fn().mockReturnValue({
        name: "otakudesu",
        parseSeries: vi.fn().mockResolvedValue({
          title: "Test Anime",
          episodes: [
            {
              title: "Test Anime Episode 1 Sub Indo",
              url: "https://otakudesu.cloud/ep-1",
              date: "10 Mei 2026",
            },
          ],
        }),
        resolveVideoSources: vi.fn().mockResolvedValue([
          {
            type: "embed",
            url: "https://stream.example/embed/1",
            label: "StreamSB",
            quality: "720p",
          },
        ]),
      }),
    } as unknown as typeof MediaScraper;

    const service = createOngoingScraperService(dummyDb, {
      seasonsRepository: mockSeasonsRepo,
      seriesRepository: mockSeriesRepo,
      episodeRepository: mockEpisodeRepo,
      videoSourceRepository: mockVideoSourceRepo,
      mediaScraper: mockMediaScraper,
      fetchHtml: { get: vi.fn(), post: vi.fn() },
    });

    const result = await service.syncAndScrapeOngoingSeason("s-1");

    expect(result.success).toBe(true);
    expect(result.episodesScraped).toBe(1);
    expect(updateEpisode).toHaveBeenCalledTimes(1);
    expect(updateEpisode).toHaveBeenCalledWith("ep-1", {
      airDate: new Date(Date.UTC(2026, 4, 10)),
    });
  });

  it("falls back to current Date when scrapedEp.date is null or invalid and video sources are saved", async () => {
    const seasonRow: SeasonRow = {
      id: "s-1",
      seriesId: "series-1",
      title: "Season 1",
      description: null,
      posterUrl: null,
      seasonNumber: 1,
      status: "ongoing",
      scraperUrl: "https://otakudesu.cloud/anime/s1",
      source: "otakudesu",
      episodeOffset: 0,
      lastScrapedAt: null,
      lastScrapeError: null,
      tmdbSyncStatus: "PENDING",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const seriesRow: SeriesRow = {
      id: "series-1",
      title: "Test Anime",
      description: null,
      posterUrl: null,
      backdropUrl: null,
      logoUrl: null,
      rating: null,
      type: "tv",
      tmdbId: null,
      tmdbSyncStatus: "PENDING",
      isFeatured: false,
      isOngoingHighlighted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const ep1 = {
      id: "ep-1",
      seasonId: "s-1",
      title: "Episode 1",
      order: 1,
      description: null,
      duration: null,
      thumbnailUrl: null,
      rating: null,
      airDate: null,
      tmdbSeasonNumber: null,
      tmdbEpisodeNumber: null,
      isUnassigned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      videoSources: [],
    };
    const ep2 = { ...ep1, id: "ep-2", title: "Episode 2", order: 2 };
    const ep3 = { ...ep1, id: "ep-3", title: "Episode 3", order: 3 };

    const mockSeasonsRepo = {
      findById: vi.fn().mockResolvedValue(seasonRow),
      updateSeason: vi.fn().mockResolvedValue(seasonRow),
    } as unknown as SeasonsRepository;

    const mockSeriesRepo = {
      findById: vi.fn().mockResolvedValue(seriesRow),
      findByIdWithEpisodes: vi.fn().mockResolvedValue({
        ...seriesRow,
        seasons: [{ ...seasonRow, episodes: [ep1, ep2, ep3] }],
        episodes: [ep1, ep2, ep3],
      }),
    } as unknown as SeriesRepository;

    const updateEpisode = vi.fn().mockResolvedValue(ep1);
    const mockEpisodeRepo = {
      upsert: vi.fn(),
      updateEpisode,
    } as unknown as EpisodeRepository;

    const mockVideoSourceRepo = {
      upsert: vi.fn().mockResolvedValue({}),
    } as unknown as VideoSourceRepository;

    const mockMediaScraper = {
      getProviderForUrl: vi.fn().mockReturnValue({
        name: "otakudesu",
        parseSeries: vi.fn().mockResolvedValue({
          title: "Test Anime",
          episodes: [
            {
              title: "Episode 1",
              url: "https://otakudesu.cloud/ep-1",
              date: null,
            },
            {
              title: "Episode 2",
              url: "https://otakudesu.cloud/ep-2",
              date: "invalid-date-string",
            },
            {
              title: "Episode 3",
              url: "https://otakudesu.cloud/ep-3",
              date: "10 Mei 2026",
            },
          ],
        }),
        resolveVideoSources: vi.fn().mockImplementation((url: string) => {
          if (url.endsWith("/ep-3")) {
            return Promise.resolve([]);
          }
          return Promise.resolve([
            {
              type: "direct",
              url: "https://stream.example/video.mp4",
              label: "Direct",
              quality: "720p",
            },
          ]);
        }),
      }),
    } as unknown as typeof MediaScraper;

    const service = createOngoingScraperService(dummyDb, {
      seasonsRepository: mockSeasonsRepo,
      seriesRepository: mockSeriesRepo,
      episodeRepository: mockEpisodeRepo,
      videoSourceRepository: mockVideoSourceRepo,
      mediaScraper: mockMediaScraper,
      fetchHtml: { get: vi.fn(), post: vi.fn() },
    });

    const before = Date.now();
    const result = await service.syncAndScrapeOngoingSeason("s-1");
    const after = Date.now();

    expect(result.success).toBe(true);
    expect(result.episodesScraped).toBe(2);
    expect(updateEpisode).toHaveBeenCalledTimes(2);
    expect(updateEpisode).toHaveBeenNthCalledWith(1, "ep-1", {
      airDate: expect.any(Date),
    });
    expect(updateEpisode).toHaveBeenNthCalledWith(2, "ep-2", {
      airDate: expect.any(Date),
    });

    const firstDate = updateEpisode.mock.calls[0][1].airDate as Date;
    const secondDate = updateEpisode.mock.calls[1][1].airDate as Date;
    expect(firstDate.getTime()).toBeGreaterThanOrEqual(before);
    expect(firstDate.getTime()).toBeLessThanOrEqual(after);
    expect(secondDate.getTime()).toBeGreaterThanOrEqual(before);
    expect(secondDate.getTime()).toBeLessThanOrEqual(after);
  });

  it("updates existing Season 2 Episode 2 in place via tmdbEpisodeNumber when scraped as Ep 2 with offset=14", async () => {
    const seasonRow: SeasonRow = {
      id: "s-2",
      seriesId: "series-1",
      title: "Season 2",
      description: null,
      posterUrl: null,
      seasonNumber: 2,
      status: "ongoing",
      scraperUrl: "https://otakudesu.cloud/anime/s2",
      source: "otakudesu",
      episodeOffset: 14,
      lastScrapedAt: null,
      lastScrapeError: null,
      tmdbSyncStatus: "SYNCED",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const seriesRow: SeriesRow = {
      id: "series-1",
      title: "The Ramparts of Ice",
      description: null,
      posterUrl: null,
      backdropUrl: null,
      logoUrl: null,
      rating: null,
      type: "tv",
      tmdbId: 283428,
      tmdbSyncStatus: "SYNCED",
      isFeatured: false,
      isOngoingHighlighted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const ep2 = {
      id: "ep-s2-2",
      seasonId: "s-2",
      title: "Episode 16",
      order: 2,
      description: null,
      duration: null,
      thumbnailUrl: null,
      rating: null,
      airDate: null,
      tmdbSeasonNumber: 1,
      tmdbEpisodeNumber: 16,
      isUnassigned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      videoSources: [],
    };

    const mockSeasonsRepo = {
      findById: vi.fn().mockResolvedValue(seasonRow),
      updateSeason: vi.fn().mockResolvedValue(seasonRow),
    } as unknown as SeasonsRepository;

    const mockSeriesRepo = {
      findById: vi.fn().mockResolvedValue(seriesRow),
      findByIdWithEpisodes: vi.fn().mockResolvedValue({
        ...seriesRow,
        seasons: [{ ...seasonRow, episodes: [ep2] }],
        episodes: [ep2],
      }),
    } as unknown as SeriesRepository;

    const epUpsert = vi.fn();
    const mockEpisodeRepo = {
      upsert: epUpsert,
      updateEpisode: vi.fn().mockResolvedValue(ep2),
    } as unknown as EpisodeRepository;

    const vsUpsert = vi.fn().mockResolvedValue({});
    const mockVideoSourceRepo = {
      upsert: vsUpsert,
    } as unknown as VideoSourceRepository;

    const mockMediaScraper = {
      getProviderForUrl: vi.fn().mockReturnValue({
        name: "otakudesu",
        parseSeries: vi.fn().mockResolvedValue({
          title: "The Ramparts of Ice",
          episodes: [
            {
              title: "Episode 2 Sub Indo",
              url: "https://otakudesu.cloud/ep-2",
              date: "10 Mei 2026",
            },
          ],
        }),
        resolveVideoSources: vi.fn().mockResolvedValue([
          {
            type: "embed",
            url: "https://stream.example/embed/16",
            label: "StreamSB",
            quality: "720p",
          },
        ]),
      }),
    } as unknown as typeof MediaScraper;

    const service = createOngoingScraperService(dummyDb, {
      seasonsRepository: mockSeasonsRepo,
      seriesRepository: mockSeriesRepo,
      episodeRepository: mockEpisodeRepo,
      videoSourceRepository: mockVideoSourceRepo,
      mediaScraper: mockMediaScraper,
      fetchHtml: { get: vi.fn(), post: vi.fn() },
    });

    const result = await service.syncAndScrapeOngoingSeason("s-2");

    expect(result.success).toBe(true);
    expect(result.episodesScraped).toBe(1);
    expect(epUpsert).not.toHaveBeenCalled();
    expect(vsUpsert).toHaveBeenCalledWith(
      expect.objectContaining({ episodeId: "ep-s2-2" }),
    );
  });

  it("updates existing Season 2 Episode 2 in place via tmdbEpisodeNumber when scraped as Ep 16 with offset=0", async () => {
    const seasonRow: SeasonRow = {
      id: "s-2",
      seriesId: "series-1",
      title: "Season 2",
      description: null,
      posterUrl: null,
      seasonNumber: 2,
      status: "ongoing",
      scraperUrl: "https://otakudesu.cloud/anime/s2",
      source: "otakudesu",
      episodeOffset: 0,
      lastScrapedAt: null,
      lastScrapeError: null,
      tmdbSyncStatus: "SYNCED",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const seriesRow: SeriesRow = {
      id: "series-1",
      title: "The Ramparts of Ice",
      description: null,
      posterUrl: null,
      backdropUrl: null,
      logoUrl: null,
      rating: null,
      type: "tv",
      tmdbId: 283428,
      tmdbSyncStatus: "SYNCED",
      isFeatured: false,
      isOngoingHighlighted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const ep2 = {
      id: "ep-s2-2",
      seasonId: "s-2",
      title: "Episode 16",
      order: 2,
      description: null,
      duration: null,
      thumbnailUrl: null,
      rating: null,
      airDate: null,
      tmdbSeasonNumber: 1,
      tmdbEpisodeNumber: 16,
      isUnassigned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      videoSources: [],
    };

    const mockSeasonsRepo = {
      findById: vi.fn().mockResolvedValue(seasonRow),
      updateSeason: vi.fn().mockResolvedValue(seasonRow),
    } as unknown as SeasonsRepository;

    const mockSeriesRepo = {
      findById: vi.fn().mockResolvedValue(seriesRow),
      findByIdWithEpisodes: vi.fn().mockResolvedValue({
        ...seriesRow,
        seasons: [{ ...seasonRow, episodes: [ep2] }],
        episodes: [ep2],
      }),
    } as unknown as SeriesRepository;

    const epUpsert = vi.fn();
    const mockEpisodeRepo = {
      upsert: epUpsert,
      updateEpisode: vi.fn().mockResolvedValue(ep2),
    } as unknown as EpisodeRepository;

    const vsUpsert = vi.fn().mockResolvedValue({});
    const mockVideoSourceRepo = {
      upsert: vsUpsert,
    } as unknown as VideoSourceRepository;

    const mockMediaScraper = {
      getProviderForUrl: vi.fn().mockReturnValue({
        name: "otakudesu",
        parseSeries: vi.fn().mockResolvedValue({
          title: "The Ramparts of Ice",
          episodes: [
            {
              title: "Episode 16 Sub Indo",
              url: "https://otakudesu.cloud/ep-16",
              date: "10 Mei 2026",
            },
          ],
        }),
        resolveVideoSources: vi.fn().mockResolvedValue([
          {
            type: "embed",
            url: "https://stream.example/embed/16",
            label: "StreamSB",
            quality: "720p",
          },
        ]),
      }),
    } as unknown as typeof MediaScraper;

    const service = createOngoingScraperService(dummyDb, {
      seasonsRepository: mockSeasonsRepo,
      seriesRepository: mockSeriesRepo,
      episodeRepository: mockEpisodeRepo,
      videoSourceRepository: mockVideoSourceRepo,
      mediaScraper: mockMediaScraper,
      fetchHtml: { get: vi.fn(), post: vi.fn() },
    });

    const result = await service.syncAndScrapeOngoingSeason("s-2");

    expect(result.success).toBe(true);
    expect(result.episodesScraped).toBe(1);
    expect(epUpsert).not.toHaveBeenCalled();
    expect(vsUpsert).toHaveBeenCalledWith(
      expect.objectContaining({ episodeId: "ep-s2-2" }),
    );
  });

  it("inserts genuinely new episode placeholder sequentially at maxOrder + 1", async () => {
    const seasonRow: SeasonRow = {
      id: "s-2",
      seriesId: "series-1",
      title: "Season 2",
      description: null,
      posterUrl: null,
      seasonNumber: 2,
      status: "ongoing",
      scraperUrl: "https://otakudesu.cloud/anime/s2",
      source: "otakudesu",
      episodeOffset: 14,
      lastScrapedAt: null,
      lastScrapeError: null,
      tmdbSyncStatus: "SYNCED",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const seriesRow: SeriesRow = {
      id: "series-1",
      title: "The Ramparts of Ice",
      description: null,
      posterUrl: null,
      backdropUrl: null,
      logoUrl: null,
      rating: null,
      type: "tv",
      tmdbId: 283428,
      tmdbSyncStatus: "SYNCED",
      isFeatured: false,
      isOngoingHighlighted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const existingEps = Array.from({ length: 14 }, (_, i) => ({
      id: `ep-s2-${i + 1}`,
      seasonId: "s-2",
      title: `Episode ${i + 15}`,
      order: i + 1,
      description: null,
      duration: null,
      thumbnailUrl: null,
      rating: null,
      airDate: null,
      tmdbSeasonNumber: 1,
      tmdbEpisodeNumber: i + 15,
      isUnassigned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      videoSources: [{ id: `vs-${i + 1}` }],
    }));

    const mockSeasonsRepo = {
      findById: vi.fn().mockResolvedValue(seasonRow),
      updateSeason: vi.fn().mockResolvedValue(seasonRow),
    } as unknown as SeasonsRepository;

    const mockSeriesRepo = {
      findById: vi.fn().mockResolvedValue(seriesRow),
      findByIdWithEpisodes: vi.fn().mockResolvedValue({
        ...seriesRow,
        seasons: [{ ...seasonRow, episodes: existingEps }],
        episodes: existingEps,
      }),
    } as unknown as SeriesRepository;

    const epUpsert = vi.fn().mockResolvedValue({
      id: "ep-s2-15",
      seasonId: "s-2",
      title: "Episode 15",
      order: 15,
    });
    const mockEpisodeRepo = {
      upsert: epUpsert,
      updateEpisode: vi.fn(),
    } as unknown as EpisodeRepository;

    const mockVideoSourceRepo = {
      upsert: vi.fn().mockResolvedValue({}),
    } as unknown as VideoSourceRepository;

    const mockMediaScraper = {
      getProviderForUrl: vi.fn().mockReturnValue({
        name: "otakudesu",
        parseSeries: vi.fn().mockResolvedValue({
          title: "The Ramparts of Ice",
          episodes: [
            {
              title: "Episode 15 Sub Indo",
              url: "https://otakudesu.cloud/ep-15",
              date: "10 Mei 2026",
            },
          ],
        }),
        resolveVideoSources: vi.fn().mockResolvedValue([
          {
            type: "embed",
            url: "https://stream.example/embed/29",
            label: "StreamSB",
            quality: "720p",
          },
        ]),
      }),
    } as unknown as typeof MediaScraper;

    const service = createOngoingScraperService(dummyDb, {
      seasonsRepository: mockSeasonsRepo,
      seriesRepository: mockSeriesRepo,
      episodeRepository: mockEpisodeRepo,
      videoSourceRepository: mockVideoSourceRepo,
      mediaScraper: mockMediaScraper,
      fetchHtml: { get: vi.fn(), post: vi.fn() },
    });

    await service.syncAndScrapeOngoingSeason("s-2");

    expect(epUpsert).toHaveBeenCalledWith({
      seasonId: "s-2",
      title: "Episode 15",
      order: 15,
    });
  });

  it("rewrites stored season scraperUrl and discovered episode URLs to active provider domain without mutating scraperUrl", async () => {
    const seasonRow: SeasonRow = {
      id: "s-rewrite",
      seriesId: "series-1",
      title: "Season 1",
      description: null,
      posterUrl: null,
      seasonNumber: 1,
      status: "ongoing",
      scraperUrl: "https://otakudesu.blog/anime/frieren-sub-indo/",
      source: "otakudesu",
      episodeOffset: 0,
      lastScrapedAt: null,
      lastScrapeError: null,
      tmdbSyncStatus: "PENDING",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const seriesRow: SeriesRow = {
      id: "series-1",
      title: "Frieren",
      description: null,
      posterUrl: null,
      backdropUrl: null,
      logoUrl: null,
      rating: null,
      type: "tv",
      tmdbId: null,
      tmdbSyncStatus: "PENDING",
      isFeatured: false,
      isOngoingHighlighted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const ep1 = {
      id: "ep-1",
      seasonId: "s-rewrite",
      title: "Episode 1",
      order: 1,
      description: null,
      duration: null,
      thumbnailUrl: null,
      rating: null,
      airDate: null,
      tmdbSeasonNumber: null,
      tmdbEpisodeNumber: null,
      isUnassigned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      videoSources: [],
    };

    const updateSeason = vi.fn().mockResolvedValue(seasonRow);
    const parseSeries = vi.fn().mockResolvedValue({
      title: "Frieren",
      episodes: [
        {
          title: "Frieren Episode 1 Sub Indo",
          url: "https://otakudesu.blog/episode/frieren-ep-1-sub-indo/",
          date: "10 Mei 2026",
        },
      ],
    });
    const resolveVideoSources = vi.fn().mockResolvedValue([
      {
        type: "embed",
        url: "https://stream.example/embed/1",
        label: "StreamSB",
        quality: "720p",
      },
    ]);
    const getProviderForUrl = vi.fn().mockReturnValue({
      name: "otakudesu",
      parseSeries,
      resolveVideoSources,
    });

    const service = createOngoingScraperService(dummyDb, {
      seasonsRepository: {
        findById: vi.fn().mockResolvedValue(seasonRow),
        updateSeason,
      } as unknown as SeasonsRepository,
      seriesRepository: {
        findById: vi.fn().mockResolvedValue(seriesRow),
        findByIdWithEpisodes: vi.fn().mockResolvedValue({
          ...seriesRow,
          seasons: [{ ...seasonRow, episodes: [ep1] }],
          episodes: [ep1],
        }),
      } as unknown as SeriesRepository,
      episodeRepository: {
        upsert: vi.fn(),
        updateEpisode: vi.fn().mockResolvedValue(ep1),
      } as unknown as EpisodeRepository,
      videoSourceRepository: {
        upsert: vi.fn().mockResolvedValue({}),
      } as unknown as VideoSourceRepository,
      mediaScraper: {
        getProviderForUrl,
      } as unknown as typeof MediaScraper,
      fetchHtml: { get: vi.fn(), post: vi.fn() },
      scraperDomains: {
        otakudesu: "https://otakudesu.show",
      },
    });

    const result = await service.syncAndScrapeOngoingSeason("s-rewrite");

    expect(result.success).toBe(true);
    expect(getProviderForUrl).toHaveBeenCalledWith(
      "https://otakudesu.show/anime/frieren-sub-indo/",
      "otakudesu",
    );
    expect(parseSeries).toHaveBeenCalledWith(
      "https://otakudesu.show/anime/frieren-sub-indo/",
      expect.anything(),
    );
    expect(resolveVideoSources).toHaveBeenCalledWith(
      "https://otakudesu.show/episode/frieren-ep-1-sub-indo/",
      expect.anything(),
      undefined,
      undefined,
    );
    for (const call of updateSeason.mock.calls) {
      expect(call[1]).not.toHaveProperty("scraperUrl");
    }
  });
});
