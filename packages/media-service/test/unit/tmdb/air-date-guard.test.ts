import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMediaService, saveTmdbSeries } from "../../../src";
import { episodes, seasons, series, videoSources } from "@repo/db";

function tmdbResponse(payload: unknown) {
  return new Response(JSON.stringify(payload), { status: 200 });
}

const tableName = (t: unknown) =>
  t === series
    ? "series"
    : t === seasons
      ? "seasons"
      : t === episodes
        ? "episodes"
        : t === videoSources
          ? "videoSources"
          : "other";

function buildMockDb(opts: {
  seriesRow: Record<string, unknown>;
  seasonRows: Array<Record<string, unknown>>;
  episodeRows: Array<Record<string, unknown>>;
  videoSourceRows?: Array<Record<string, unknown>>;
}) {
  const { seriesRow, seasonRows, episodeRows, videoSourceRows = [] } = opts;

  const txCalls: {
    updates: Array<{ table: string; set: Record<string, unknown> }>;
    inserts: Array<{
      table: string;
      values: Record<string, unknown>;
      conflictSet?: Record<string, unknown>;
    }>;
  } = { updates: [], inserts: [] };

  const mockTx = {
    select: vi.fn((_sel?: unknown) => ({
      from: (table: unknown) => {
        const name = tableName(table);
        return {
          where: vi.fn(async () => {
            if (name === "episodes") return episodeRows;
            if (name === "videoSources") return videoSourceRows;
            return [];
          }),
        };
      },
    })),
    update: vi.fn((table: unknown) => ({
      set: (setData: Record<string, unknown>) => ({
        where: vi.fn(async () => {
          txCalls.updates.push({ table: tableName(table), set: setData });
          return [];
        }),
      }),
    })),
    insert: vi.fn((table: unknown) => ({
      values: (
        values: Record<string, unknown> | Array<Record<string, unknown>>,
      ) => {
        const vals = Array.isArray(values) ? values : [values];
        const first = vals[0] ?? {};
        const returned =
          tableName(table) === "seasons"
            ? [
                {
                  ...first,
                  id:
                    seasonRows.find(
                      (s) => s.seasonNumber === first.seasonNumber,
                    )?.id ?? `season-${first.seasonNumber}`,
                },
              ]
            : [{ id: "genre-id-1" }];
        return {
          onConflictDoUpdate: vi.fn(
            (opts?: { set?: Record<string, unknown> }) => {
              for (const v of vals) {
                txCalls.inserts.push({
                  table: tableName(table),
                  values: v,
                  conflictSet: opts?.set,
                });
              }
              return {
                returning: vi.fn(async () => returned),
              };
            },
          ),
          onConflictDoNothing: vi.fn(async () => {
            for (const v of vals) {
              txCalls.inserts.push({ table: tableName(table), values: v });
            }
            return [];
          }),
        };
      },
    })),
    delete: vi.fn(() => ({ where: vi.fn(async () => []) })),
  };

  const mockDb: any = {
    select: vi.fn((_sel?: unknown) => ({
      from: (table: unknown) => {
        const name = tableName(table);
        const builder: any = {
          innerJoin: vi.fn(() => builder),
          where: vi.fn(() => {
            const rows =
              name === "series"
                ? [seriesRow]
                : name === "seasons"
                  ? seasonRows
                  : name === "episodes"
                    ? episodeRows
                    : name === "videoSources"
                      ? videoSourceRows
                      : [];
            const p: any = Promise.resolve(rows);
            p.orderBy = vi.fn(async () => rows);
            return p;
          }),
          orderBy: vi.fn(async () => {
            if (name === "seasons") return seasonRows;
            if (name === "episodes") return episodeRows;
            if (name === "videoSources") return videoSourceRows;
            return [];
          }),
        };
        return builder;
      },
    })),
    transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) =>
      cb(mockTx),
    ),
  };

  return { mockDb, txCalls };
}

describe("TMDB airDate preservation guard", () => {
  let fetchSpy: ReturnType<typeof vi.spyOn> | undefined;

  beforeEach(() => vi.clearAllMocks());
  afterEach(() => fetchSpy?.mockRestore());

  describe("getTmdbSyncPreview", () => {
    it("preserves airDate when episode has video sources and non-null airDate, and updates otherwise", async () => {
      const seriesRow = { id: "s1", title: "Show", type: "tv", tmdbId: 100 };
      const seasonRows = [
        {
          id: "season-1",
          seriesId: "s1",
          seasonNumber: 1,
          title: "Season 1",
          status: "ongoing",
        },
      ];
      const episodeRows = [
        {
          id: "ep-1",
          seasonId: "season-1",
          order: 1,
          title: "Ep 1",
          description: null,
          thumbnailUrl: null,
          airDate: new Date("2026-01-10T00:00:00.000Z"),
        },
        {
          id: "ep-2",
          seasonId: "season-1",
          order: 2,
          title: "Ep 2",
          description: null,
          thumbnailUrl: null,
          airDate: null,
        },
        {
          id: "ep-3",
          seasonId: "season-1",
          order: 3,
          title: "Ep 3",
          description: null,
          thumbnailUrl: null,
          airDate: new Date("2026-01-24T00:00:00.000Z"),
        },
      ];
      const videoSourceRows = [
        {
          id: "vs-1",
          episodeId: "ep-1",
          type: "embed",
          url: "https://stream.example/1",
          label: "S1",
          createdAt: new Date(),
        },
        {
          id: "vs-2",
          episodeId: "ep-2",
          type: "embed",
          url: "https://stream.example/2",
          label: "S1",
          createdAt: new Date(),
        },
      ];

      const { mockDb } = buildMockDb({
        seriesRow,
        seasonRows,
        episodeRows,
        videoSourceRows,
      });

      fetchSpy = vi.spyOn(global, "fetch").mockImplementation((async (
        url: string,
      ) => {
        if (url === "https://api.themoviedb.org/3/tv/100") {
          return tmdbResponse({
            id: 100,
            name: "Show",
            overview: null,
            poster_path: null,
            backdrop_path: null,
            vote_average: null,
            genres: [],
            seasons: [{ season_number: 1, name: "Season 1", episode_count: 3 }],
          });
        }
        if (url === "https://api.themoviedb.org/3/tv/100/season/1") {
          return tmdbResponse({
            season_number: 1,
            name: "Season 1",
            episodes: [
              {
                episode_number: 1,
                name: "Ep 1",
                overview: null,
                still_path: null,
                vote_average: null,
                air_date: "2026-02-01",
                runtime: null,
              },
              {
                episode_number: 2,
                name: "Ep 2",
                overview: null,
                still_path: null,
                vote_average: null,
                air_date: "2026-02-08",
                runtime: null,
              },
              {
                episode_number: 3,
                name: "Ep 3",
                overview: null,
                still_path: null,
                vote_average: null,
                air_date: "2026-02-15",
                runtime: null,
              },
            ],
          });
        }
        if (url.includes("/images")) return tmdbResponse({ logos: [] });
        throw new Error(`Unexpected ${url}`);
      }) as any);

      const svc = createMediaService(mockDb);
      const preview = await svc.getTmdbSyncPreview("s1", {
        type: "tv",
        tmdbId: 100,
      });

      // ep-1 has video sources AND non-null airDate -> airDateChanged is false (not in episodeChanges)
      const ep1Change = preview.episodeChanges.find(
        (c) => c.episodeNumber === 1,
      );
      expect(ep1Change).toBeUndefined();

      // ep-2 has video sources but airDate is null -> airDateChanged is true
      const ep2Change = preview.episodeChanges.find(
        (c) => c.episodeNumber === 2,
      );
      expect(ep2Change).toMatchObject({
        oldAirDate: null,
        newAirDate: "2026-02-08",
        airDateChanged: true,
      });

      // ep-3 has airDate but NO video sources -> airDateChanged is true
      const ep3Change = preview.episodeChanges.find(
        (c) => c.episodeNumber === 3,
      );
      expect(ep3Change).toMatchObject({
        oldAirDate: "2026-01-24",
        newAirDate: "2026-02-15",
        airDateChanged: true,
      });
    });

    it("keeps airDateChanged false and newAirDate equal to oldAirDate when another field changes on a protected episode", async () => {
      const seriesRow = { id: "s1", title: "Show", type: "tv", tmdbId: 100 };
      const seasonRows = [
        {
          id: "season-1",
          seriesId: "s1",
          seasonNumber: 1,
          title: "Season 1",
          status: "ongoing",
        },
      ];
      const episodeRows = [
        {
          id: "ep-1",
          seasonId: "season-1",
          order: 1,
          title: "Old Title",
          description: null,
          thumbnailUrl: null,
          airDate: new Date("2026-01-10T00:00:00.000Z"),
        },
      ];
      const videoSourceRows = [
        {
          id: "vs-1",
          episodeId: "ep-1",
          type: "embed",
          url: "https://stream.example/1",
          label: "S1",
          createdAt: new Date(),
        },
      ];

      const { mockDb } = buildMockDb({
        seriesRow,
        seasonRows,
        episodeRows,
        videoSourceRows,
      });

      fetchSpy = vi.spyOn(global, "fetch").mockImplementation((async (
        url: string,
      ) => {
        if (url === "https://api.themoviedb.org/3/tv/100") {
          return tmdbResponse({
            id: 100,
            name: "Show",
            overview: null,
            poster_path: null,
            backdrop_path: null,
            vote_average: null,
            genres: [],
            seasons: [{ season_number: 1, name: "Season 1", episode_count: 1 }],
          });
        }
        if (url === "https://api.themoviedb.org/3/tv/100/season/1") {
          return tmdbResponse({
            season_number: 1,
            name: "Season 1",
            episodes: [
              {
                episode_number: 1,
                name: "New Title",
                overview: null,
                still_path: null,
                vote_average: null,
                air_date: "2026-03-01",
                runtime: null,
              },
            ],
          });
        }
        if (url.includes("/images")) return tmdbResponse({ logos: [] });
        throw new Error(`Unexpected ${url}`);
      }) as any);

      const svc = createMediaService(mockDb);
      const preview = await svc.getTmdbSyncPreview("s1", {
        type: "tv",
        tmdbId: 100,
      });

      expect(preview.episodeChanges).toHaveLength(1);
      expect(preview.episodeChanges[0]).toMatchObject({
        titleChanged: true,
        airDateChanged: false,
        oldAirDate: "2026-01-10",
        newAirDate: "2026-01-10",
      });
    });
  });

  describe("syncTmdb", () => {
    it("omits airDate for matched and placeholder episodes with video sources & non-null airDate, and sets it otherwise", async () => {
      const seriesRow = { id: "s1", title: "Show", type: "tv", tmdbId: 100 };
      const seasonRows = [
        {
          id: "season-1",
          seriesId: "s1",
          seasonNumber: 1,
          title: "Season 1",
          status: "ongoing",
        },
      ];
      const episodeRows = [
        // Matched by passport, HAS sources + airDate -> preserve airDate
        {
          id: "ep-matched-protected",
          seasonId: "season-1",
          order: 1,
          title: "Ep 1",
          airDate: new Date("2026-01-10T00:00:00.000Z"),
          tmdbSeasonNumber: 1,
          tmdbEpisodeNumber: 1,
          isUnassigned: false,
        },
        // Matched by passport, NO sources -> overwrite airDate
        {
          id: "ep-matched-no-sources",
          seasonId: "season-1",
          order: 2,
          title: "Ep 2",
          airDate: new Date("2026-01-17T00:00:00.000Z"),
          tmdbSeasonNumber: 1,
          tmdbEpisodeNumber: 2,
          isUnassigned: false,
        },
        // Placeholder (null passport), HAS sources + airDate -> preserve airDate
        {
          id: "ep-placeholder-protected",
          seasonId: "season-1",
          order: 3,
          title: "Episode 3",
          airDate: new Date("2026-01-24T00:00:00.000Z"),
          tmdbSeasonNumber: null,
          tmdbEpisodeNumber: null,
          isUnassigned: false,
        },
        // Placeholder (null passport), HAS sources + airDate null -> set airDate
        {
          id: "ep-placeholder-null-date",
          seasonId: "season-1",
          order: 4,
          title: "Episode 4",
          airDate: null,
          tmdbSeasonNumber: null,
          tmdbEpisodeNumber: null,
          isUnassigned: false,
        },
      ];
      const videoSourceRows = [
        {
          id: "vs-1",
          episodeId: "ep-matched-protected",
          type: "embed",
          url: "https://stream.example/1",
          label: "S1",
          createdAt: new Date(),
        },
        {
          id: "vs-3",
          episodeId: "ep-placeholder-protected",
          type: "embed",
          url: "https://stream.example/3",
          label: "S1",
          createdAt: new Date(),
        },
        {
          id: "vs-4",
          episodeId: "ep-placeholder-null-date",
          type: "embed",
          url: "https://stream.example/4",
          label: "S1",
          createdAt: new Date(),
        },
      ];

      const { mockDb, txCalls } = buildMockDb({
        seriesRow,
        seasonRows,
        episodeRows,
        videoSourceRows,
      });

      fetchSpy = vi.spyOn(global, "fetch").mockImplementation((async (
        url: string,
      ) => {
        if (url === "https://api.themoviedb.org/3/tv/100") {
          return tmdbResponse({
            id: 100,
            name: "Show",
            overview: null,
            poster_path: null,
            backdrop_path: null,
            vote_average: null,
            genres: [],
            seasons: [{ season_number: 1, name: "Season 1", episode_count: 4 }],
          });
        }
        if (url === "https://api.themoviedb.org/3/tv/100/season/1") {
          return tmdbResponse({
            season_number: 1,
            name: "Season 1",
            episodes: [
              {
                episode_number: 1,
                name: "Official 1",
                air_date: "2026-04-01",
              },
              {
                episode_number: 2,
                name: "Official 2",
                air_date: "2026-04-08",
              },
              {
                episode_number: 3,
                name: "Official 3",
                air_date: "2026-04-15",
              },
              {
                episode_number: 4,
                name: "Official 4",
                air_date: "2026-04-22",
              },
            ],
          });
        }
        if (url.includes("/images")) return tmdbResponse({ logos: [] });
        throw new Error(`Unexpected ${url}`);
      }) as any);

      const svc = createMediaService(mockDb);
      await svc.syncTmdb("s1", { type: "tv", tmdbId: 100 });

      const epUpdates = txCalls.updates.filter((u) => u.table === "episodes");
      expect(epUpdates).toHaveLength(4);

      const u1 = epUpdates.find((u) => u.set.tmdbEpisodeNumber === 1)!;
      expect("airDate" in u1.set).toBe(false);

      const u2 = epUpdates.find((u) => u.set.tmdbEpisodeNumber === 2)!;
      expect(u2.set.airDate).toEqual(new Date("2026-04-08"));

      const u3 = epUpdates.find((u) => u.set.tmdbEpisodeNumber === 3)!;
      expect("airDate" in u3.set).toBe(false);

      const u4 = epUpdates.find((u) => u.set.tmdbEpisodeNumber === 4)!;
      expect(u4.set.airDate).toEqual(new Date("2026-04-22"));
    });

    it("omits airDate from onConflictDoUpdate.set when local slot has video sources & non-null airDate", async () => {
      const seriesRow = { id: "s1", title: "Show", type: "tv", tmdbId: 100 };
      const seasonRows = [
        {
          id: "season-1",
          seriesId: "s1",
          seasonNumber: 1,
          title: "Season 1",
          status: "completed",
        },
      ];
      // Episode at order 2 has a different TMDB passport so TMDB ep 2 won't match it
      // via passportIndex/fallbackIndex, and no ongoingSeason exists, so insert hits slot (season-1, 2).
      const episodeRows = [
        {
          id: "ep-slot-2",
          seasonId: "season-1",
          order: 2,
          title: "Slot 2",
          airDate: new Date("2026-01-17T00:00:00.000Z"),
          tmdbSeasonNumber: 9,
          tmdbEpisodeNumber: 99,
          isUnassigned: false,
        },
      ];
      const videoSourceRows = [
        {
          id: "vs-slot-2",
          episodeId: "ep-slot-2",
          type: "embed",
          url: "https://stream.example/slot2",
          label: "S1",
          createdAt: new Date(),
        },
      ];

      const { mockDb, txCalls } = buildMockDb({
        seriesRow,
        seasonRows,
        episodeRows,
        videoSourceRows,
      });

      fetchSpy = vi.spyOn(global, "fetch").mockImplementation((async (
        url: string,
      ) => {
        if (url === "https://api.themoviedb.org/3/tv/100") {
          return tmdbResponse({
            id: 100,
            name: "Show",
            overview: null,
            poster_path: null,
            backdrop_path: null,
            vote_average: null,
            genres: [],
            seasons: [{ season_number: 1, name: "Season 1", episode_count: 2 }],
          });
        }
        if (url === "https://api.themoviedb.org/3/tv/100/season/1") {
          return tmdbResponse({
            season_number: 1,
            name: "Season 1",
            episodes: [
              {
                episode_number: 2,
                name: "Official 2",
                air_date: "2026-04-08",
              },
              {
                episode_number: 3,
                name: "Official 3",
                air_date: "2026-04-15",
              },
            ],
          });
        }
        if (url.includes("/images")) return tmdbResponse({ logos: [] });
        throw new Error(`Unexpected ${url}`);
      }) as any);

      const svc = createMediaService(mockDb);
      await svc.syncTmdb("s1", { type: "tv", tmdbId: 100 });

      const epInserts = txCalls.inserts.filter((i) => i.table === "episodes");
      expect(epInserts).toHaveLength(2);

      const conflictEp2 = epInserts.find(
        (i) => i.values.tmdbEpisodeNumber === 2,
      )!;
      expect(conflictEp2.conflictSet).toBeDefined();
      expect("airDate" in conflictEp2.conflictSet!).toBe(false);

      const conflictEp3 = epInserts.find(
        (i) => i.values.tmdbEpisodeNumber === 3,
      )!;
      expect(conflictEp3.conflictSet).toBeDefined();
      expect(conflictEp3.conflictSet!.airDate).toEqual(new Date("2026-04-15"));
    });
  });

  describe("saveTmdbSeries", () => {
    it("omits airDate in onConflictDoUpdate.set for episodes with video sources and non-null airDate", async () => {
      const { mockDb, txCalls } = buildMockDb({
        seriesRow: { id: "s1", title: "Show", type: "tv", tmdbId: 100 },
        seasonRows: [
          {
            id: "season-1",
            seriesId: "s1",
            seasonNumber: 1,
            title: "Season 1",
          },
        ],
        episodeRows: [
          {
            id: "ep-1",
            seasonId: "season-1",
            order: 1,
            airDate: new Date("2026-01-10T00:00:00.000Z"),
          },
          {
            id: "ep-2",
            seasonId: "season-1",
            order: 2,
            airDate: null,
          },
          {
            id: "ep-3",
            seasonId: "season-1",
            order: 3,
            airDate: new Date("2026-01-24T00:00:00.000Z"),
          },
        ],
        videoSourceRows: [
          { id: "vs-1", episodeId: "ep-1" },
          { id: "vs-2", episodeId: "ep-2" },
        ],
      });

      await saveTmdbSeries(mockDb, {
        tmdbId: 100,
        type: "tv",
        title: "Show",
        description: null,
        posterPath: null,
        backdropPath: null,
        logoUrl: null,
        firstAirDate: "2026-01-10",
        voteAverage: 8,
        genres: [],
        seasons: [
          {
            seasonNumber: 1,
            name: "Season 1",
            overview: null,
            posterPath: null,
            airDate: "2026-01-10",
            episodes: [
              {
                episode_number: 1,
                name: "Ep 1",
                air_date: "2026-05-01",
              },
              {
                episode_number: 2,
                name: "Ep 2",
                air_date: "2026-05-08",
              },
              {
                episode_number: 3,
                name: "Ep 3",
                air_date: "2026-05-15",
              },
            ],
          },
        ],
      });

      const epInserts = txCalls.inserts.filter((i) => i.table === "episodes");
      expect(epInserts).toHaveLength(3);

      const ep1 = epInserts.find((i) => i.values.order === 1)!;
      expect("airDate" in ep1.conflictSet!).toBe(false);

      const ep2 = epInserts.find((i) => i.values.order === 2)!;
      expect(ep2.conflictSet!.airDate).toEqual(new Date("2026-05-08"));

      const ep3 = epInserts.find((i) => i.values.order === 3)!;
      expect(ep3.conflictSet!.airDate).toEqual(new Date("2026-05-15"));
    });
  });
});
