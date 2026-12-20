import { describe, expect, it, beforeAll } from "vitest";
import {
  episodes,
  genres,
  seasons,
  series,
  seriesToGenres,
  videoSources,
} from "@repo/db";
import type { MediaHomeFeedHero } from "@repo/contracts";
import { buildApp, request, type App } from "../../utils/app";
import { db } from "../../utils/db";

interface SeedSeriesOptions {
  title: string;
  type?: "tv" | "movie";
  isFeatured?: boolean;
  genreIds?: string[];
  sourceTypes?: string[];
  seasonCount?: number;
  episodeCountPerSeason?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

async function seedGenre(name: string, slug: string): Promise<string> {
  const now = new Date();
  const id = crypto.randomUUID();
  await db.insert(genres).values({
    id,
    name,
    slug,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

async function seedSeries(options: SeedSeriesOptions): Promise<string> {
  const now = new Date();
  const createdAt = options.createdAt ?? now;
  const updatedAt = options.updatedAt ?? now;
  const seasonCount = options.seasonCount ?? 1;
  const episodeCountPerSeason = options.episodeCountPerSeason ?? 1;
  const sourceTypes = options.sourceTypes ?? [];

  const seriesId = crypto.randomUUID();
  await db.insert(series).values({
    id: seriesId,
    title: options.title,
    description: `${options.title} description`,
    type: options.type ?? "tv",
    isFeatured: options.isFeatured ?? false,
    createdAt,
    updatedAt,
  });

  for (const genreId of options.genreIds ?? []) {
    await db.insert(seriesToGenres).values({ seriesId, genreId });
  }

  let firstEpisodeId: string | null = null;
  for (let s = 1; s <= seasonCount; s++) {
    const seasonId = crypto.randomUUID();
    await db.insert(seasons).values({
      id: seasonId,
      seriesId,
      title: `Season ${s}`,
      seasonNumber: s,
      status: "completed",
      createdAt,
      updatedAt,
    });

    for (let e = 1; e <= episodeCountPerSeason; e++) {
      const episodeId = crypto.randomUUID();
      if (!firstEpisodeId) firstEpisodeId = episodeId;
      await db.insert(episodes).values({
        id: episodeId,
        title: `Episode ${e}`,
        order: e,
        seasonId,
        createdAt,
        updatedAt,
      });
    }
  }

  if (firstEpisodeId) {
    for (const type of sourceTypes) {
      await db.insert(videoSources).values({
        id: crypto.randomUUID(),
        episodeId: firstEpisodeId,
        type,
        url: `https://example.com/${seriesId}/${type}.m3u8`,
        label: type.toUpperCase(),
        createdAt,
        updatedAt,
      });
    }
  }

  return seriesId;
}

describe("GET /series/featured", () => {
  let app: App;

  beforeAll(async () => {
    app = await buildApp();
  });

  it("returns empty array when database has 0 series", async () => {
    const response = await request(app, { path: "/series/featured" });

    expect(response.status).toBe(200);
    const body = response.body as { data: MediaHomeFeedHero[] };
    expect(body.data).toEqual([]);
  });

  it("returns empty array when only unplayable series exist", async () => {
    await seedSeries({
      title: "Featured No Sources",
      isFeatured: true,
      sourceTypes: [],
    });

    const response = await request(app, { path: "/series/featured" });

    expect(response.status).toBe(200);
    const body = response.body as { data: MediaHomeFeedHero[] };
    expect(body.data).toEqual([]);
  });

  it("returns up to 10 featured playable series ordered by updatedAt desc, createdAt desc with enriched metadata and tags", async () => {
    const baseTime = Date.now();
    const actionGenreId = await seedGenre("Action", "action");
    const dramaGenreId = await seedGenre("Drama", "drama");

    // Non-featured playable series should be excluded while featured playable series exist
    await seedSeries({
      title: "Non Featured Newer",
      isFeatured: false,
      sourceTypes: ["direct"],
      updatedAt: new Date(baseTime + 99_000),
    });

    // Featured without video sources should be excluded
    await seedSeries({
      title: "Featured Unplayable",
      isFeatured: true,
      sourceTypes: [],
      updatedAt: new Date(baseTime + 100_000),
    });

    const featuredIds: string[] = [];
    for (let i = 0; i < 12; i++) {
      const id = await seedSeries({
        title: `Featured ${i + 1}`,
        type: i === 11 ? "movie" : "tv",
        isFeatured: true,
        genreIds: i === 11 ? [actionGenreId, dramaGenreId] : [actionGenreId],
        sourceTypes: ["direct"],
        seasonCount: i === 11 ? 2 : 1,
        episodeCountPerSeason: i === 11 ? 3 : 1,
        createdAt: new Date(baseTime + i * 500),
        updatedAt: new Date(baseTime + i * 1000),
      });
      featuredIds.push(id);
    }

    const response = await request(app, { path: "/series/featured" });

    expect(response.status).toBe(200);
    const body = response.body as { data: MediaHomeFeedHero[] };
    expect(body.data).toHaveLength(10);

    const expectedIds = featuredIds.slice().reverse().slice(0, 10);
    expect(body.data.map((item) => item.id)).toEqual(expectedIds);

    const topHero = body.data[0];
    expect(topHero.title).toBe("Featured 12");
    expect(topHero.seasonsCount).toBe(2);
    expect(topHero.episodesCount).toBe(6);
    expect(topHero.genres.map((g) => g.slug).sort()).toEqual([
      "action",
      "drama",
    ]);
    expect(topHero.tags[0]).toBe("Movie");
    expect(topHero.tags).toContain("Action");
    expect(topHero.tags).toContain("Drama");

    expect(body.data[1].tags[0]).toBe("TV Series");
  });

  it("falls back to up to 10 recently updated playable series when 0 are featured", async () => {
    const baseTime = Date.now();
    const ids: string[] = [];
    for (let i = 0; i < 12; i++) {
      const id = await seedSeries({
        title: `Recent ${i + 1}`,
        isFeatured: false,
        sourceTypes: ["embed"],
        createdAt: new Date(baseTime),
        updatedAt: new Date(baseTime + i * 1000),
      });
      ids.push(id);
    }

    const response = await request(app, { path: "/series/featured" });

    expect(response.status).toBe(200);
    const body = response.body as { data: MediaHomeFeedHero[] };
    expect(body.data).toHaveLength(10);
    expect(body.data.map((item) => item.id)).toEqual(
      ids.slice().reverse().slice(0, 10),
    );
  });

  it("filters by genre slug and falls back within that genre when no featured series match it", async () => {
    const baseTime = Date.now();
    const animeId = await seedGenre("Anime", "anime");
    const thrillerId = await seedGenre("Thriller", "thriller");
    const emptyGenreId = await seedGenre("Documentary", "documentary");

    // Featured series in Anime should NOT leak into Thriller
    const animeFeaturedId = await seedSeries({
      title: "Anime Featured",
      isFeatured: true,
      genreIds: [animeId],
      sourceTypes: ["direct"],
      updatedAt: new Date(baseTime + 5000),
    });

    // Non-featured playable series in Thriller (fallback inside Thriller)
    const thrillerOldId = await seedSeries({
      title: "Thriller Old",
      isFeatured: false,
      genreIds: [thrillerId],
      sourceTypes: ["direct"],
      updatedAt: new Date(baseTime + 1000),
    });
    const thrillerNewId = await seedSeries({
      title: "Thriller New",
      isFeatured: false,
      genreIds: [thrillerId],
      sourceTypes: ["direct"],
      updatedAt: new Date(baseTime + 2000),
    });

    // Unplayable series in Documentary
    await seedSeries({
      title: "Doc Unplayable",
      isFeatured: true,
      genreIds: [emptyGenreId],
      sourceTypes: [],
    });

    const animeRes = await request(app, {
      path: "/series/featured?genre=anime",
    });
    expect(animeRes.status).toBe(200);
    expect(
      (animeRes.body as { data: MediaHomeFeedHero[] }).data.map((i) => i.id),
    ).toEqual([animeFeaturedId]);

    const thrillerRes = await request(app, {
      path: "/series/featured?genre=thriller",
    });
    expect(thrillerRes.status).toBe(200);
    expect(
      (thrillerRes.body as { data: MediaHomeFeedHero[] }).data.map((i) => i.id),
    ).toEqual([thrillerNewId, thrillerOldId]);

    const docRes = await request(app, {
      path: "/series/featured?genre=documentary",
    });
    expect(docRes.status).toBe(200);
    expect((docRes.body as { data: MediaHomeFeedHero[] }).data).toEqual([]);

    const missingRes = await request(app, {
      path: "/series/featured?genre=does-not-exist",
    });
    expect(missingRes.status).toBe(200);
    expect((missingRes.body as { data: MediaHomeFeedHero[] }).data).toEqual([]);
  });

  it("honors sourceTypes filter as comma-separated string and repeated params", async () => {
    const baseTime = Date.now();
    const directId = await seedSeries({
      title: "Direct Featured",
      isFeatured: true,
      sourceTypes: ["direct"],
      updatedAt: new Date(baseTime + 3000),
    });
    const s3Id = await seedSeries({
      title: "S3 Featured",
      isFeatured: true,
      sourceTypes: ["s3"],
      updatedAt: new Date(baseTime + 2000),
    });
    await seedSeries({
      title: "Embed Featured",
      isFeatured: true,
      sourceTypes: ["embed"],
      updatedAt: new Date(baseTime + 1000),
    });

    const csvRes = await request(app, {
      path: "/series/featured?sourceTypes=direct,s3",
    });
    expect(csvRes.status).toBe(200);
    expect(
      (csvRes.body as { data: MediaHomeFeedHero[] }).data.map((i) => i.id),
    ).toEqual([directId, s3Id]);

    const arrayRes = await request(app, {
      path: "/series/featured?sourceTypes=direct&sourceTypes=s3",
    });
    expect(arrayRes.status).toBe(200);
    expect(
      (arrayRes.body as { data: MediaHomeFeedHero[] }).data.map((i) => i.id),
    ).toEqual([directId, s3Id]);

    const missingTypeRes = await request(app, {
      path: "/series/featured?sourceTypes=hls",
    });
    expect(missingTypeRes.status).toBe(200);
    expect((missingTypeRes.body as { data: MediaHomeFeedHero[] }).data).toEqual(
      [],
    );
  });
});
