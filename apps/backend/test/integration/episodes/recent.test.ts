import { describe, expect, it, beforeAll } from "vitest";
import {
  episodes,
  genres,
  seasons,
  series,
  seriesToGenres,
  videoSources,
} from "@repo/db";
import type { MediaRecentEpisodeItem } from "@repo/contracts";
import { buildApp, request, type App } from "../../utils/app";
import { db } from "../../utils/db";

interface RecentResponseBody {
  data: {
    episodes: MediaRecentEpisodeItem[];
    meta: {
      total: number;
      page: number;
      limit: number;
    };
  };
}

async function seedGenre(name: string, slug: string): Promise<string> {
  const id = `genre-${slug}-${crypto.randomUUID()}`;
  const now = new Date();
  await db.insert(genres).values({
    id,
    name,
    slug,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

async function seedSeriesWithSeason(options: {
  title: string;
  genreIds?: string[];
  seasonNumber?: number | null;
  seasonTitle?: string;
}): Promise<{ seriesId: string; seasonId: string }> {
  const now = new Date();
  const seriesId = `series-${crypto.randomUUID()}`;
  const seasonId = `season-${crypto.randomUUID()}`;

  await db.insert(series).values({
    id: seriesId,
    title: options.title,
    posterUrl: `https://img.example.com/${seriesId}-poster.jpg`,
    backdropUrl: `https://img.example.com/${seriesId}-backdrop.jpg`,
    createdAt: now,
    updatedAt: now,
  });

  if (options.genreIds && options.genreIds.length > 0) {
    await db.insert(seriesToGenres).values(
      options.genreIds.map((genreId) => ({
        seriesId,
        genreId,
      })),
    );
  }

  await db.insert(seasons).values({
    id: seasonId,
    seriesId,
    title: options.seasonTitle ?? "Season 1",
    seasonNumber: options.seasonNumber ?? 1,
    createdAt: now,
    updatedAt: now,
  });

  return { seriesId, seasonId };
}

async function seedEpisode(options: {
  id?: string;
  seasonId: string;
  title: string;
  order: number;
  airDate?: Date | null;
  createdAt?: Date;
  sources?: Array<{
    type: "embed" | "direct" | "s3";
    url?: string;
    label?: string;
    quality?: string | null;
    createdAt: Date;
  }>;
}): Promise<string> {
  const id = options.id ?? `ep-${crypto.randomUUID()}`;
  const createdAt = options.createdAt ?? new Date("2026-08-01T00:00:00.000Z");

  await db.insert(episodes).values({
    id,
    seasonId: options.seasonId,
    title: options.title,
    order: options.order,
    thumbnailUrl: `https://img.example.com/${id}-thumb.jpg`,
    duration: 2400,
    rating: "8.5",
    airDate: options.airDate ?? null,
    createdAt,
    updatedAt: createdAt,
  });

  if (options.sources && options.sources.length > 0) {
    await db.insert(videoSources).values(
      options.sources.map((src, idx) => ({
        id: `vs-${crypto.randomUUID()}`,
        episodeId: id,
        type: src.type,
        url: src.url ?? `https://cdn.example.com/${id}-${idx}.mp4`,
        label: src.label ?? `Server ${idx + 1}`,
        quality: src.quality ?? "1080p",
        createdAt: src.createdAt,
        updatedAt: src.createdAt,
      })),
    );
  }

  return id;
}

describe("GET /episodes/recent", () => {
  let app: App;

  beforeAll(async () => {
    app = await buildApp();
  });

  it("returns playable episodes only, excluding episodes without video sources", async () => {
    const { seasonId } = await seedSeriesWithSeason({ title: "Drama A" });

    await seedEpisode({
      seasonId,
      title: "Playable Episode",
      order: 1,
      airDate: new Date("2026-08-10T00:00:00.000Z"),
      sources: [
        {
          type: "direct",
          createdAt: new Date("2026-08-11T00:00:00.000Z"),
        },
      ],
    });

    await seedEpisode({
      seasonId,
      title: "TMDB Unplayable Episode",
      order: 2,
      airDate: new Date("2026-08-12T00:00:00.000Z"),
      sources: [],
    });

    const response = await request(app, { path: "/episodes/recent" });

    expect(response.status).toBe(200);
    const body = response.body as RecentResponseBody;
    expect(body.data.meta).toEqual({ total: 1, page: 1, limit: 20 });
    expect(body.data.episodes).toHaveLength(1);
    const item = body.data.episodes[0];
    expect(item.title).toBe("Playable Episode");
    expect(item.airDate).toBe("2026-08-10T00:00:00.000Z");
    expect(item.series.title).toBe("Drama A");
    expect(item.season.seasonNumber).toBe(1);
    expect(item.season.title).toBe("Season 1");
    expect(item.videoSources).toHaveLength(1);
  });

  it("orders by air_date DESC NULLS LAST, then MAX(video_sources.created_at) DESC, then episodes.id DESC", async () => {
    const { seasonId } = await seedSeriesWithSeason({ title: "Order Series" });

    await seedEpisode({
      id: "ep-older-air",
      seasonId,
      title: "Older Air Date",
      order: 1,
      airDate: new Date("2026-08-01T00:00:00.000Z"),
      sources: [
        { type: "direct", createdAt: new Date("2026-08-20T00:00:00.000Z") },
      ],
    });

    await seedEpisode({
      id: "ep-newer-air",
      seasonId,
      title: "Newer Air Date",
      order: 2,
      airDate: new Date("2026-08-10T00:00:00.000Z"),
      sources: [
        { type: "direct", createdAt: new Date("2026-08-10T00:00:00.000Z") },
      ],
    });

    await seedEpisode({
      id: "ep-tie-a",
      seasonId,
      title: "Tie Source Older",
      order: 3,
      airDate: new Date("2026-08-05T00:00:00.000Z"),
      sources: [
        { type: "direct", createdAt: new Date("2026-08-06T00:00:00.000Z") },
      ],
    });

    await seedEpisode({
      id: "ep-tie-b",
      seasonId,
      title: "Tie Source Newer",
      order: 4,
      airDate: new Date("2026-08-05T00:00:00.000Z"),
      sources: [
        { type: "direct", createdAt: new Date("2026-08-07T00:00:00.000Z") },
      ],
    });

    await seedEpisode({
      id: "ep-id-1",
      seasonId,
      title: "Same Air And Source 1",
      order: 5,
      airDate: new Date("2026-08-03T00:00:00.000Z"),
      sources: [
        { type: "direct", createdAt: new Date("2026-08-04T00:00:00.000Z") },
      ],
    });

    await seedEpisode({
      id: "ep-id-2",
      seasonId,
      title: "Same Air And Source 2",
      order: 6,
      airDate: new Date("2026-08-03T00:00:00.000Z"),
      sources: [
        { type: "direct", createdAt: new Date("2026-08-04T00:00:00.000Z") },
      ],
    });

    await seedEpisode({
      id: "ep-null-older",
      seasonId,
      title: "Null Air Older Source",
      order: 7,
      airDate: null,
      sources: [
        { type: "direct", createdAt: new Date("2026-08-15T00:00:00.000Z") },
      ],
    });

    await seedEpisode({
      id: "ep-null-newer",
      seasonId,
      title: "Null Air Newer Source",
      order: 8,
      airDate: null,
      sources: [
        { type: "direct", createdAt: new Date("2026-08-16T00:00:00.000Z") },
      ],
    });

    const response = await request(app, { path: "/episodes/recent" });

    expect(response.status).toBe(200);
    const body = response.body as RecentResponseBody;
    expect(body.data.episodes.map((e) => e.id)).toEqual([
      "ep-newer-air",
      "ep-tie-b",
      "ep-tie-a",
      "ep-id-2",
      "ep-id-1",
      "ep-older-air",
      "ep-null-newer",
      "ep-null-older",
    ]);
    expect(body.data.episodes[6].airDate).toBeNull();
    expect(body.data.episodes[7].airDate).toBeNull();
  });

  it("includes multiple episodes from the same series without per-series deduplication", async () => {
    const { seasonId } = await seedSeriesWithSeason({ title: "Multi Ep Show" });

    for (let i = 1; i <= 3; i++) {
      await seedEpisode({
        seasonId,
        title: `Episode ${i}`,
        order: i,
        airDate: new Date(`2026-08-0${i}T00:00:00.000Z`),
        sources: [
          {
            type: "embed",
            createdAt: new Date(`2026-08-0${i}T12:00:00.000Z`),
          },
        ],
      });
    }

    const response = await request(app, { path: "/episodes/recent" });

    expect(response.status).toBe(200);
    const body = response.body as RecentResponseBody;
    expect(body.data.meta.total).toBe(3);
    expect(body.data.episodes.map((e) => e.title)).toEqual([
      "Episode 3",
      "Episode 2",
      "Episode 1",
    ]);
  });

  it("filters by genre slug", async () => {
    const koreanGenreId = await seedGenre("Korean Drama", "korean-drama");
    const animeGenreId = await seedGenre("Anime", "anime");

    const korean = await seedSeriesWithSeason({
      title: "K-Drama",
      genreIds: [koreanGenreId],
    });
    const anime = await seedSeriesWithSeason({
      title: "Anime Show",
      genreIds: [animeGenreId],
    });

    await seedEpisode({
      seasonId: korean.seasonId,
      title: "K-Drama Ep 1",
      order: 1,
      airDate: new Date("2026-08-05T00:00:00.000Z"),
      sources: [
        { type: "direct", createdAt: new Date("2026-08-05T00:00:00.000Z") },
      ],
    });

    await seedEpisode({
      seasonId: anime.seasonId,
      title: "Anime Ep 1",
      order: 1,
      airDate: new Date("2026-08-06T00:00:00.000Z"),
      sources: [
        { type: "direct", createdAt: new Date("2026-08-06T00:00:00.000Z") },
      ],
    });

    const response = await request(app, {
      path: "/episodes/recent?genre=korean-drama",
    });

    expect(response.status).toBe(200);
    const body = response.body as RecentResponseBody;
    expect(body.data.meta.total).toBe(1);
    expect(body.data.episodes).toHaveLength(1);
    expect(body.data.episodes[0].title).toBe("K-Drama Ep 1");
  });

  it("filters by sourceTypes (comma-separated and repeated params) and returns only matching sources", async () => {
    const { seasonId } = await seedSeriesWithSeason({
      title: "Sources Series",
    });

    await seedEpisode({
      seasonId,
      title: "Embed Only",
      order: 1,
      airDate: new Date("2026-08-03T00:00:00.000Z"),
      sources: [
        { type: "embed", createdAt: new Date("2026-08-03T00:00:00.000Z") },
      ],
    });

    await seedEpisode({
      seasonId,
      title: "Mixed Sources",
      order: 2,
      airDate: new Date("2026-08-02T00:00:00.000Z"),
      sources: [
        { type: "embed", createdAt: new Date("2026-08-02T01:00:00.000Z") },
        { type: "direct", createdAt: new Date("2026-08-02T02:00:00.000Z") },
      ],
    });

    await seedEpisode({
      seasonId,
      title: "S3 Only",
      order: 3,
      airDate: new Date("2026-08-01T00:00:00.000Z"),
      sources: [
        { type: "s3", createdAt: new Date("2026-08-01T00:00:00.000Z") },
      ],
    });

    const commaResponse = await request(app, {
      path: "/episodes/recent?sourceTypes=direct,s3",
    });
    expect(commaResponse.status).toBe(200);
    const commaBody = commaResponse.body as RecentResponseBody;
    expect(commaBody.data.meta.total).toBe(2);
    expect(commaBody.data.episodes.map((e) => e.title)).toEqual([
      "Mixed Sources",
      "S3 Only",
    ]);
    expect(commaBody.data.episodes[0].videoSources.map((s) => s.type)).toEqual([
      "direct",
    ]);

    const repeatedResponse = await request(app, {
      path: "/episodes/recent?sourceTypes=direct&sourceTypes=s3",
    });
    expect(repeatedResponse.status).toBe(200);
    const repeatedBody = repeatedResponse.body as RecentResponseBody;
    expect(repeatedBody.data.meta.total).toBe(2);
    expect(repeatedBody.data.episodes.map((e) => e.title)).toEqual([
      "Mixed Sources",
      "S3 Only",
    ]);
  });

  it("paginates accurately without duplicates or gaps and validates limit", async () => {
    const { seasonId } = await seedSeriesWithSeason({ title: "Paged Series" });

    for (let i = 1; i <= 5; i++) {
      await seedEpisode({
        id: `ep-page-${i}`,
        seasonId,
        title: `Paged Ep ${i}`,
        order: i,
        airDate: new Date(`2026-08-0${i}T00:00:00.000Z`),
        sources: [
          {
            type: "direct",
            createdAt: new Date(`2026-08-0${i}T01:00:00.000Z`),
          },
        ],
      });
    }

    const page1 = await request(app, {
      path: "/episodes/recent?page=1&limit=2",
    });
    const page2 = await request(app, {
      path: "/episodes/recent?page=2&limit=2",
    });
    const page3 = await request(app, {
      path: "/episodes/recent?page=3&limit=2",
    });
    const page99 = await request(app, {
      path: "/episodes/recent?page=99&limit=2",
    });
    const invalidLimit = await request(app, {
      path: "/episodes/recent?limit=101",
    });

    expect(page1.status).toBe(200);
    expect(page2.status).toBe(200);
    expect(page3.status).toBe(200);
    expect(page99.status).toBe(200);
    expect(invalidLimit.status).toBe(400);

    const b1 = page1.body as RecentResponseBody;
    const b2 = page2.body as RecentResponseBody;
    const b3 = page3.body as RecentResponseBody;
    const b99 = page99.body as RecentResponseBody;

    expect(b1.data.meta).toEqual({ total: 5, page: 1, limit: 2 });
    expect(b2.data.meta).toEqual({ total: 5, page: 2, limit: 2 });
    expect(b3.data.meta).toEqual({ total: 5, page: 3, limit: 2 });
    expect(b99.data.meta).toEqual({ total: 5, page: 99, limit: 2 });
    expect(b99.data.episodes).toEqual([]);

    const allIds = [
      ...b1.data.episodes,
      ...b2.data.episodes,
      ...b3.data.episodes,
    ].map((e) => e.id);
    expect(allIds).toEqual([
      "ep-page-5",
      "ep-page-4",
      "ep-page-3",
      "ep-page-2",
      "ep-page-1",
    ]);
  });
});
