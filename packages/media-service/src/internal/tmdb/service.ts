import { randomUUID } from "node:crypto";
import { asc, eq, inArray } from "drizzle-orm";
import {
  episodes,
  genres,
  seasons,
  series,
  seriesToGenres,
  slugifyGenre,
  videoSources,
} from "@repo/db";
import {
  createSeriesRepositoryInternal,
  type SeriesWithSeasons,
} from "../series/repository";

export class TmdbFetchError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "TmdbFetchError";
  }
}

export interface TmdbImageItem {
  file_path: string;
  vote_average?: number | null;
  iso_639_1?: string | null;
  [key: string]: unknown;
}

export interface TmdbImagesResponse {
  logos?: TmdbImageItem[];
  [key: string]: unknown;
}

export function selectBestTmdbLogo(logos?: TmdbImageItem[]): string | null {
  if (!logos || logos.length === 0) {
    return null;
  }

  const englishLogos = logos.filter(
    (img) => img.iso_639_1 === "en" || img.iso_639_1 === "en-US",
  );

  const candidatePool = englishLogos.length > 0 ? englishLogos : logos;

  const sorted = [...candidatePool].sort(
    (a, b) => (b.vote_average ?? 0) - (a.vote_average ?? 0),
  );

  const bestLogo = sorted[0];
  if (!bestLogo?.file_path) {
    return null;
  }

  return `https://image.tmdb.org/t/p/w500${bestLogo.file_path}`;
}

export interface TmdbSeasonEpisodeItem {
  id?: number;
  episode_number: number;
  name?: string | null;
  overview?: string | null;
  runtime?: number | null;
  still_path?: string | null;
  vote_average?: number | null;
  air_date?: string | null;
  season_number?: number;
  [key: string]: unknown;
}

export interface TmdbSeasonResponse {
  id?: number;
  name?: string;
  overview?: string;
  poster_path?: string | null;
  season_number?: number;
  episodes?: TmdbSeasonEpisodeItem[];
  [key: string]: unknown;
}

export interface TmdbSeriesSeasonMeta {
  id?: number;
  season_number: number;
  name?: string | null;
  overview?: string | null;
  poster_path?: string | null;
  air_date?: string | null;
  episode_count?: number;
}

export interface TmdbSeriesDetailsResponse {
  id: number;
  name?: string;
  title?: string;
  overview?: string | null;
  poster_path?: string | null;
  backdrop_path?: string | null;
  first_air_date?: string | null;
  release_date?: string | null;
  vote_average?: number | null;
  status?: string | null;
  runtime?: number | null;
  genres?: Array<{ id: number; name: string }>;
  seasons?: TmdbSeriesSeasonMeta[];
  [key: string]: unknown;
}

export interface TmdbEpisodeDetails {
  id?: number;
  episode_number: number;
  name?: string | null;
  overview?: string | null;
  runtime?: number | null;
  still_path?: string | null;
  vote_average?: number | null;
  air_date?: string | null;
  [key: string]: unknown;
}

export interface TmdbSeasonDetailsResponse {
  id?: number;
  season_number?: number;
  name?: string | null;
  overview?: string | null;
  poster_path?: string | null;
  air_date?: string | null;
  episodes?: TmdbEpisodeDetails[];
  [key: string]: unknown;
}

export interface TmdbSeasonFullData {
  seasonNumber: number;
  name: string;
  overview: string | null;
  posterPath: string | null;
  airDate: string | null;
  episodes: TmdbEpisodeDetails[];
}

export interface TmdbSeriesFullData {
  tmdbId: number;
  type: "tv" | "movie";
  title: string;
  description: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  logoUrl: string | null;
  firstAirDate: string | null;
  voteAverage: number | null;
  genres: string[];
  seasons: TmdbSeasonFullData[];
}

export interface FetchTmdbSeriesOptions {
  type?: "tv" | "movie";
  token?: string;
  fetchFn?: (url: string, init?: RequestInit) => Promise<any>;
  logFn?: (message: string) => void;
  sleepFn?: (ms: number) => Promise<void>;
  includeSpecials?: boolean;
}

export interface TmdbImportInput {
  type: "tv" | "movie";
  tmdbId: number;
  includeSpecials?: boolean;
}

export interface TmdbSyncInput {
  type: "tv" | "movie";
  tmdbId: number;
  includeSpecials?: boolean;
  skipGenres?: boolean;
}

export interface TmdbSyncPreviewInput {
  type: "tv" | "movie";
  tmdbId: number;
  includeSpecials?: boolean;
}

export interface EpisodeChangeItem {
  seasonNumber: number;
  episodeNumber: number;
  oldTitle: string;
  newTitle: string;
  oldOverview: string | null;
  newOverview: string | null;
  oldThumbnailUrl: string | null;
  newThumbnailUrl: string | null;
  oldAirDate: string | null;
  newAirDate: string | null;
  titleChanged: boolean;
  overviewChanged: boolean;
  thumbnailChanged: boolean;
  airDateChanged: boolean;
}

export interface SeasonSyncDiffItem {
  seasonNumber: number;
  name: string;
  incomingEpisodeCount: number;
  localEpisodeCount: number;
  diff: number;
  isNewSeason: boolean;
  badgeText: string;
  badgeType: "existing" | "new-eps" | "new-season";
  matchedSeasonCount?: number;
  targetSeasonTitle?: string | null;
}

export interface TmdbSyncPreviewResult {
  seriesId: string;
  seriesUpdated: boolean;
  series: {
    title: string;
    overview: string | null;
    posterUrl: string | null;
    backdropUrl: string | null;
    logoUrl: string | null;
    rating: string | null;
    releaseDate: string | null;
    genres: string[];
    status?: string | null;
  };
  totalNewEpisodes: number;
  totalNewSeasons: number;
  totalUpdatedEpisodes: number;
  seasonDiffs: SeasonSyncDiffItem[];
  episodeChanges: EpisodeChangeItem[];
}

export interface TmdbPreviewSeason {
  seasonNumber: number;
  name: string;
  episodeCount: number;
  posterUrl: string | null;
}

export interface TmdbPreviewResult {
  title: string;
  overview: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  logoUrl: string | null;
  releaseDate: string | null;
  genres: string[];
  totalSeasons?: number;
  totalEpisodes?: number;
  status?: string | null;
  seasons?: TmdbPreviewSeason[];
  runtime?: number | null;
}

export interface GetTmdbPreviewOptions {
  type?: "tv" | "movie";
  includeSpecials?: boolean;
  token?: string;
  fetchFn?: (url: string, init?: RequestInit) => Promise<any>;
}

export async function getTmdbPreview(
  tmdbId: number,
  options: GetTmdbPreviewOptions = {},
): Promise<TmdbPreviewResult> {
  const type = options.type ?? "tv";
  const token =
    options.token ?? process.env.TMDB_TOKEN ?? process.env.TMDB_API_KEY;

  const defaultFetchFn = async (url: string, init?: RequestInit) => {
    const res = await fetch(url, init);
    if (!res.ok) {
      if (res.status === 429) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        return defaultFetchFn(url, init);
      }
      throw new TmdbFetchError(
        `TMDB API Error: ${res.status} ${res.statusText}`,
        res.status,
      );
    }
    return res.json();
  };

  const fetchFn = options.fetchFn ?? defaultFetchFn;
  const headers: Record<string, string> = {
    accept: "application/json",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (type === "movie") {
    const movieUrl = `https://api.themoviedb.org/3/movie/${tmdbId}`;
    const movieData: TmdbSeriesDetailsResponse = await fetchFn(movieUrl, {
      headers,
    });

    const movieImagesUrl = `https://api.themoviedb.org/3/movie/${tmdbId}/images?include_image_language=en-US,en,null`;
    const movieImagesData: TmdbImagesResponse = await fetchFn(movieImagesUrl, {
      headers,
    }).catch(() => ({ logos: [] }));
    const logoUrl = selectBestTmdbLogo(movieImagesData.logos);

    const title = movieData.title || movieData.name || `Movie ${tmdbId}`;
    const posterUrl = movieData.poster_path
      ? `https://image.tmdb.org/t/p/w500${movieData.poster_path}`
      : null;
    const backdropUrl = movieData.backdrop_path
      ? `https://image.tmdb.org/t/p/original${movieData.backdrop_path}`
      : null;
    const releaseDate =
      movieData.release_date || movieData.first_air_date || null;

    return {
      title,
      overview: movieData.overview ?? "",
      posterUrl,
      backdropUrl,
      logoUrl,
      releaseDate,
      genres: (movieData.genres || []).map((g) => g.name),
      runtime: movieData.runtime ?? null,
    };
  } else {
    const seriesUrl = `https://api.themoviedb.org/3/tv/${tmdbId}`;
    const seriesData: TmdbSeriesDetailsResponse = await fetchFn(seriesUrl, {
      headers,
    });

    const tvImagesUrl = `https://api.themoviedb.org/3/tv/${tmdbId}/images?include_image_language=en-US,en,null`;
    const tvImagesData: TmdbImagesResponse = await fetchFn(tvImagesUrl, {
      headers,
    }).catch(() => ({ logos: [] }));
    const logoUrl = selectBestTmdbLogo(tvImagesData.logos);

    const includeSpecials = options.includeSpecials ?? false;
    const rawSeasons = Array.isArray(seriesData.seasons)
      ? seriesData.seasons
      : [];
    const targetSeasons = rawSeasons.filter((s) =>
      includeSpecials ? s.season_number >= 0 : s.season_number > 0,
    );

    const seasonsPreview: TmdbPreviewSeason[] = targetSeasons.map((s) => ({
      seasonNumber: s.season_number,
      name: s.name || `Season ${s.season_number}`,
      episodeCount: s.episode_count ?? 0,
      posterUrl: s.poster_path
        ? `https://image.tmdb.org/t/p/w500${s.poster_path}`
        : null,
    }));

    const totalEpisodes = seasonsPreview.reduce(
      (sum, s) => sum + s.episodeCount,
      0,
    );

    return {
      title: seriesData.name || seriesData.title || `Series ${tmdbId}`,
      overview: seriesData.overview ?? "",
      posterUrl: seriesData.poster_path
        ? `https://image.tmdb.org/t/p/w500${seriesData.poster_path}`
        : null,
      backdropUrl: seriesData.backdrop_path
        ? `https://image.tmdb.org/t/p/original${seriesData.backdrop_path}`
        : null,
      logoUrl,
      releaseDate: seriesData.first_air_date ?? null,
      genres: (seriesData.genres || []).map((g) => g.name),
      status: seriesData.status ?? null,
      totalSeasons: seasonsPreview.length,
      totalEpisodes,
      seasons: seasonsPreview,
    };
  }
}

export async function fetchTmdbSeriesData(
  tmdbId: number,
  options: FetchTmdbSeriesOptions = {},
): Promise<TmdbSeriesFullData> {
  const type = options.type ?? "tv";
  const log = options.logFn ?? console.log;
  const sleepFn =
    options.sleepFn ??
    ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));
  const token =
    options.token ?? process.env.TMDB_TOKEN ?? process.env.TMDB_API_KEY;

  const defaultFetchFn = async (url: string, init?: RequestInit) => {
    const res = await fetch(url, init);
    if (!res.ok) {
      if (res.status === 429) {
        log("TMDB rate limit hit. Retrying in 2000ms...");
        await sleepFn(2000);
        return defaultFetchFn(url, init);
      }
      throw new TmdbFetchError(
        `TMDB API Error: ${res.status} ${res.statusText}`,
        res.status,
      );
    }
    return res.json();
  };

  const fetchFn = options.fetchFn ?? defaultFetchFn;
  const headers: Record<string, string> = {
    accept: "application/json",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (type === "movie") {
    const movieUrl = `https://api.themoviedb.org/3/movie/${tmdbId}`;
    const movieData: TmdbSeriesDetailsResponse = await fetchFn(movieUrl, {
      headers,
    });

    const title = movieData.title || movieData.name || `Movie ${tmdbId}`;
    const posterPath = movieData.poster_path
      ? `https://image.tmdb.org/t/p/w500${movieData.poster_path}`
      : null;
    const backdropPath = movieData.backdrop_path
      ? `https://image.tmdb.org/t/p/original${movieData.backdrop_path}`
      : null;
    const releaseDate =
      movieData.release_date || movieData.first_air_date || null;
    const overview = movieData.overview ?? null;
    const imagesUrl = `https://api.themoviedb.org/3/movie/${tmdbId}/images?include_image_language=en-US,en,null`;
    const imagesData: TmdbImagesResponse = await fetchFn(imagesUrl, {
      headers,
    }).catch(() => ({ logos: [] }));
    const logoUrl = selectBestTmdbLogo(imagesData.logos);

    const artificialSeason: TmdbSeasonFullData = {
      seasonNumber: 1,
      name: title,
      overview,
      posterPath,
      airDate: releaseDate,
      episodes: [
        {
          id: movieData.id,
          episode_number: 1,
          name: title,
          overview,
          runtime: movieData.runtime ?? null,
          still_path: movieData.poster_path || movieData.backdrop_path || null,
          vote_average: movieData.vote_average ?? null,
          air_date: releaseDate,
        },
      ],
    };

    return {
      tmdbId: movieData.id ?? tmdbId,
      type: "movie",
      title,
      description: overview,
      posterPath,
      backdropPath,
      logoUrl,
      firstAirDate: releaseDate,
      voteAverage: movieData.vote_average ?? null,
      genres: (movieData.genres || []).map((g) => g.name),
      seasons: [artificialSeason],
    };
  } else {
    const seriesUrl = `https://api.themoviedb.org/3/tv/${tmdbId}`;
    const seriesData: TmdbSeriesDetailsResponse = await fetchFn(seriesUrl, {
      headers,
    });

    const tvImagesUrl = `https://api.themoviedb.org/3/tv/${tmdbId}/images?include_image_language=en-US,en,null`;
    const tvImagesData: TmdbImagesResponse = await fetchFn(tvImagesUrl, {
      headers,
    }).catch(() => ({ logos: [] }));
    const logoUrl = selectBestTmdbLogo(tvImagesData.logos);

    const includeSpecials = options.includeSpecials ?? false;
    const rawSeasons = Array.isArray(seriesData.seasons)
      ? seriesData.seasons
      : [];
    const targetSeasons = rawSeasons.filter((s) =>
      includeSpecials ? s.season_number >= 0 : s.season_number > 0,
    );

    const seasonsFullData: TmdbSeasonFullData[] = await Promise.all(
      targetSeasons.map(async (sMeta) => {
        const seasonUrl = `https://api.themoviedb.org/3/tv/${tmdbId}/season/${sMeta.season_number}`;
        const seasonData: TmdbSeasonDetailsResponse = await fetchFn(seasonUrl, {
          headers,
        });

        return {
          seasonNumber: sMeta.season_number,
          name:
            seasonData.name ?? sMeta.name ?? `Season ${sMeta.season_number}`,
          overview: seasonData.overview ?? sMeta.overview ?? null,
          posterPath: seasonData.poster_path
            ? `https://image.tmdb.org/t/p/w500${seasonData.poster_path}`
            : sMeta.poster_path
              ? `https://image.tmdb.org/t/p/w500${sMeta.poster_path}`
              : null,
          airDate: seasonData.air_date ?? sMeta.air_date ?? null,
          episodes: Array.isArray(seasonData.episodes)
            ? seasonData.episodes
            : [],
        };
      }),
    );

    return {
      tmdbId: seriesData.id ?? tmdbId,
      type: "tv",
      title: seriesData.name || seriesData.title || `Series ${tmdbId}`,
      description: seriesData.overview ?? null,
      posterPath: seriesData.poster_path
        ? `https://image.tmdb.org/t/p/w500${seriesData.poster_path}`
        : null,
      backdropPath: seriesData.backdrop_path
        ? `https://image.tmdb.org/t/p/original${seriesData.backdrop_path}`
        : null,
      logoUrl,
      firstAirDate: seriesData.first_air_date ?? null,
      voteAverage: seriesData.vote_average ?? null,
      genres: (seriesData.genres || []).map((g) => g.name),
      seasons: seasonsFullData,
    };
  }
}

export async function saveTmdbSeries(
  db: any,
  data: TmdbSeriesFullData,
): Promise<SeriesWithSeasons> {
  let createdSeriesRow: any = null;

  await db.transaction(async (tx: any) => {
    // 1. Upsert Series
    const [seriesRow] = await tx
      .insert(series)
      .values({
        id: randomUUID(),
        title: data.title,
        description: data.description,
        posterUrl: data.posterPath,
        backdropUrl: data.backdropPath,
        logoUrl: data.logoUrl,
        rating: data.voteAverage ? String(data.voteAverage) : null,
        tmdbId: data.tmdbId,
        type: data.type ?? "tv",
        createdAt: new Date(),
        updatedAt: new Date(),
        tmdbSyncStatus: "SYNCED",
      })
      .onConflictDoUpdate({
        target: series.tmdbId,
        set: {
          title: data.title,
          description: data.description,
          type: data.type ?? "tv",
          posterUrl: data.posterPath,
          backdropUrl: data.backdropPath,
          logoUrl: data.logoUrl,
          rating: data.voteAverage ? String(data.voteAverage) : null,
          updatedAt: new Date(),
          tmdbSyncStatus: "SYNCED",
        },
      })
      .returning();

    createdSeriesRow = seriesRow;

    // 2. Wipe existing series-to-genre mappings for this series
    await tx
      .delete(seriesToGenres)
      .where(eq(seriesToGenres.seriesId, seriesRow.id));

    // 3. Upsert Genres and Create Series-to-Genre Relations
    const rawGenres = data.genres || [];
    const genreNames = Array.from(
      new Set(rawGenres.map((g) => g.trim()).filter(Boolean)),
    );

    if (genreNames.length > 0) {
      const genreValues = genreNames.map((name) => ({
        id: randomUUID(),
        name,
        slug: slugifyGenre(name),
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const genreRows = await tx
        .insert(genres)
        .values(genreValues)
        .onConflictDoUpdate({
          target: genres.name,
          set: {
            updatedAt: new Date(),
          },
        })
        .returning({ id: genres.id });

      const seriesToGenreRows = (genreRows || []).map((g: any) => ({
        seriesId: seriesRow.id,
        genreId: g.id,
      }));

      if (seriesToGenreRows.length > 0) {
        await tx
          .insert(seriesToGenres)
          .values(seriesToGenreRows)
          .onConflictDoNothing();
      }
    }

    // 4. Upsert Seasons and Episodes
    for (const season of data.seasons) {
      const [seasonRow] = await tx
        .insert(seasons)
        .values({
          id: randomUUID(),
          seriesId: seriesRow.id,
          seasonNumber: season.seasonNumber,
          title: season.name,
          description: season.overview,
          posterUrl: season.posterPath,
          createdAt: new Date(),
          updatedAt: new Date(),
          tmdbSyncStatus: "SYNCED",
        })
        .onConflictDoUpdate({
          target: [seasons.seriesId, seasons.seasonNumber],
          set: {
            title: season.name,
            description: season.overview,
            posterUrl: season.posterPath,
            updatedAt: new Date(),
            tmdbSyncStatus: "SYNCED",
          },
        })
        .returning();

      const preservedAirDateOrders = new Set<number>();
      if (typeof tx.select === "function" && seasonRow?.id) {
        const existingSeasonEpisodes: Array<{
          id: string;
          order: number;
          airDate: Date | null;
        }> = await tx
          .select({
            id: episodes.id,
            order: episodes.order,
            airDate: episodes.airDate,
          })
          .from(episodes)
          .where(eq(episodes.seasonId, seasonRow.id));

        const episodeIds = existingSeasonEpisodes.map((ep) => ep.id);
        if (episodeIds.length > 0) {
          const existingSources: Array<{ episodeId: string }> = await tx
            .select({ episodeId: videoSources.episodeId })
            .from(videoSources)
            .where(inArray(videoSources.episodeId, episodeIds));

          const episodeIdsWithSources = new Set(
            existingSources.map((s) => s.episodeId),
          );
          for (const ep of existingSeasonEpisodes) {
            if (ep.airDate != null && episodeIdsWithSources.has(ep.id)) {
              preservedAirDateOrders.add(ep.order);
            }
          }
        }
      }

      for (const episode of season.episodes) {
        const thumbnailUrl = episode.still_path
          ? episode.still_path.startsWith("http")
            ? episode.still_path
            : `https://image.tmdb.org/t/p/w500${episode.still_path}`
          : null;
        const incomingAirDate = episode.air_date
          ? new Date(episode.air_date)
          : null;
        const preserveAirDate = preservedAirDateOrders.has(
          episode.episode_number,
        );

        await tx
          .insert(episodes)
          .values({
            id: randomUUID(),
            seasonId: seasonRow.id,
            order: episode.episode_number,
            title: episode.name || `Episode ${episode.episode_number}`,
            description: episode.overview,
            thumbnailUrl,
            rating: episode.vote_average ? String(episode.vote_average) : null,
            airDate: incomingAirDate,
            duration: episode.runtime || null,
            tmdbSeasonNumber: season.seasonNumber,
            tmdbEpisodeNumber: episode.episode_number,
            isUnassigned: false,
            createdAt: new Date(),
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [episodes.seasonId, episodes.order],
            set: {
              title: episode.name || `Episode ${episode.episode_number}`,
              description: episode.overview,
              thumbnailUrl,
              rating: episode.vote_average
                ? String(episode.vote_average)
                : null,
              ...(preserveAirDate ? {} : { airDate: incomingAirDate }),
              duration: episode.runtime || null,
              tmdbSeasonNumber: season.seasonNumber,
              tmdbEpisodeNumber: episode.episode_number,
              updatedAt: new Date(),
            },
          });
      }
    }
  });

  const hasSelect = typeof db.select === "function";
  const seriesRepository = hasSelect
    ? createSeriesRepositoryInternal(db)
    : null;
  const foundSeries =
    seriesRepository && createdSeriesRow
      ? await seriesRepository.findById(createdSeriesRow.id).catch(() => null)
      : null;
  const childSeasons =
    hasSelect && createdSeriesRow
      ? await db
          .select()
          .from(seasons)
          .where(eq(seasons.seriesId, createdSeriesRow.id))
          .orderBy(asc(seasons.createdAt))
          .catch(() => [])
      : [];

  return {
    ...(foundSeries ?? createdSeriesRow ?? {}),
    seasons: childSeasons ?? [],
  };
}
