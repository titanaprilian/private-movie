import { randomUUID } from "node:crypto";
import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNull,
  max,
  sql,
} from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import {
  episodes,
  genres,
  seasons,
  series,
  seriesToGenres,
  videoSources,
  type EpisodeRow,
  type VideoSourceRow,
} from "@repo/db";
import {
  normalizeVideoSourceSync,
  normalizeVideoSources,
  sortVideoSources,
} from "../playback/normalization";
import type { ParsedMetadata } from "@repo/media-scraper";
import { extractS3Key, type S3StorageService } from "../s3/s3-storage-service";
import type { StorageProviderRegistry } from "../s3/registry";

export interface EpisodeRepositoryOptions {
  s3StorageService?: S3StorageService;
  storageProviderRegistry?: StorageProviderRegistry;
}

export class EpisodeNotFoundError extends Error {
  constructor(message = "Episode not found") {
    super(message);
    this.name = "EpisodeNotFoundError";
  }
}

const DEFAULT_LIST_LIMIT = 20;
const MAX_LIST_LIMIT = 100;

export type EpisodeWithVideoSources = EpisodeRow & {
  videoSources: VideoSourceRow[];
};

export interface UpdateEpisodeInput {
  title?: string;
  description?: string | null;
}

export interface EpisodeOrderUpdateInput {
  id: string;
  order: number;
  seasonId?: string;
}

export interface EpisodeUpsertInput {
  seasonId?: string | null;
  seriesId?: string | null;
  title: string;
  order?: number;
  description?: string | null;
  duration?: number | null;
  tmdbId?: number | null;
  tmdbSeasonNumber?: number | null;
  tmdbEpisodeNumber?: number | null;
  isUnassigned?: boolean;
  thumbnailUrl?: string | null;
  rating?: string | null;
  airDate?: Date | null;
}

export interface EpisodeListParams {
  page: number;
  limit?: number;
  seasonId?: string;
}

export interface EpisodeListResult {
  episodes: EpisodeWithVideoSources[];
  total: number;
}

export interface RecentEpisodeItem {
  id: string;
  title: string;
  order: number;
  thumbnailUrl: string | null;
  duration: number | null;
  rating: string | null;
  airDate: string | null;
  createdAt: string;
  series: {
    id: string;
    title: string;
    posterUrl: string | null;
    backdropUrl: string | null;
  };
  season: {
    id: string;
    seasonNumber: number | null;
    title: string;
  };
  videoSources: VideoSourceRow[];
}

export interface RecentEpisodesParams {
  page: number;
  limit?: number;
  genre?: string;
  sourceTypes?: string[];
}

export interface RecentEpisodesResult {
  episodes: RecentEpisodeItem[];
  total: number;
}

export interface EpisodeRepository {
  upsert(input: EpisodeUpsertInput): Promise<EpisodeRow>;
  findBySeasonIdAndOrder(
    seasonId: string,
    order: number,
  ): Promise<EpisodeRow | null>;
  findById(id: string): Promise<EpisodeWithVideoSources | null>;
  getMaxOrder(seasonId: string | null): Promise<number>;
  list(params: EpisodeListParams): Promise<EpisodeListResult>;
  listRecentEpisodes(
    params: RecentEpisodesParams,
  ): Promise<RecentEpisodesResult>;
  updateEpisode(
    id: string,
    input: Partial<UpdateEpisodeInput> & { airDate?: Date | null },
  ): Promise<EpisodeWithVideoSources>;
  updateOrders(items: EpisodeOrderUpdateInput[]): Promise<void>;
  deleteEpisode(id: string): Promise<EpisodeRow>;
}

export function createEpisodeRepositoryInternal<
  THKT extends PgQueryResultHKT,
  TSchema extends Record<string, unknown>,
>(db: PgDatabase<THKT, TSchema>, options?: EpisodeRepositoryOptions) {
  return {
    async upsert(input: EpisodeUpsertInput): Promise<EpisodeRow> {
      const now = new Date();
      const seasonId = input.seasonId ?? input.seriesId;
      if (!seasonId) {
        throw new Error("seasonId is required for episode upsert");
      }
      const order = input.order ?? 1;

      const [row] = await db
        .insert(episodes)
        .values({
          id: randomUUID(),
          title: input.title,
          order,
          description: input.description ?? null,
          duration: input.duration ?? null,
          seasonId,
          thumbnailUrl: input.thumbnailUrl ?? null,
          rating: input.rating ?? null,
          airDate: input.airDate ?? null,
          ...(input.tmdbSeasonNumber !== undefined
            ? { tmdbSeasonNumber: input.tmdbSeasonNumber }
            : {}),
          ...(input.tmdbEpisodeNumber !== undefined
            ? { tmdbEpisodeNumber: input.tmdbEpisodeNumber }
            : {}),
          ...(input.isUnassigned !== undefined
            ? { isUnassigned: input.isUnassigned }
            : {}),
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [episodes.seasonId, episodes.order],
          set: {
            title: input.title,
            ...(input.description !== undefined
              ? { description: input.description }
              : {}),
            ...(input.duration !== undefined
              ? { duration: input.duration }
              : {}),
            ...(input.thumbnailUrl !== undefined
              ? { thumbnailUrl: input.thumbnailUrl }
              : {}),
            ...(input.rating !== undefined ? { rating: input.rating } : {}),
            ...(input.airDate !== undefined ? { airDate: input.airDate } : {}),
            updatedAt: now,
          },
        })
        .returning();
      return row;
    },

    async findBySeasonIdAndOrder(
      seasonId: string,
      order: number,
    ): Promise<EpisodeRow | null> {
      const [row] = await db
        .select()
        .from(episodes)
        .where(and(eq(episodes.seasonId, seasonId), eq(episodes.order, order)));
      return row ?? null;
    },

    async findById(id: string): Promise<EpisodeWithVideoSources | null> {
      const [row] = await db.select().from(episodes).where(eq(episodes.id, id));
      if (!row) return null;

      const sources = await db
        .select()
        .from(videoSources)
        .where(eq(videoSources.episodeId, id))
        .orderBy(asc(videoSources.createdAt));

      const normalizedSources = await normalizeVideoSources(sources, {
        s3StorageService: options?.s3StorageService,
      });

      return {
        ...row,
        videoSources: sortVideoSources(normalizedSources),
      };
    },

    async getMaxOrder(seasonId: string | null): Promise<number> {
      const whereClause = seasonId
        ? eq(episodes.seasonId, seasonId)
        : isNull(episodes.seasonId);
      const [result] = await db
        .select({ maxOrder: max(episodes.order) })
        .from(episodes)
        .where(whereClause);
      return result?.maxOrder ?? 0;
    },

    async list(params: EpisodeListParams): Promise<EpisodeListResult> {
      const limit = Math.max(
        1,
        Math.min(params.limit ?? DEFAULT_LIST_LIMIT, MAX_LIST_LIMIT),
      );
      const page = Math.max(1, params.page);
      const offset = (page - 1) * limit;

      const where = params.seasonId
        ? eq(episodes.seasonId, params.seasonId)
        : undefined;

      const [rows, totalRows] = await Promise.all([
        db
          .select()
          .from(episodes)
          .where(where)
          .orderBy(asc(episodes.order), asc(episodes.createdAt))
          .limit(limit)
          .offset(offset),
        db.select({ value: count() }).from(episodes).where(where),
      ]);

      const episodeIds = rows.map((r) => r.id);
      const sourcesMap = new Map<string, VideoSourceRow[]>();

      if (episodeIds.length > 0) {
        const sources = await db
          .select()
          .from(videoSources)
          .where(inArray(videoSources.episodeId, episodeIds))
          .orderBy(asc(videoSources.createdAt));

        const normalizedSources = await normalizeVideoSources(sources, {
          s3StorageService: options?.s3StorageService,
          storageProviderRegistry: options?.storageProviderRegistry,
        });

        for (const s of normalizedSources) {
          const list = sourcesMap.get(s.episodeId) ?? [];
          list.push(s);
          sourcesMap.set(s.episodeId, list);
        }
      }

      const episodesWithSources = rows.map((ep) => ({
        ...ep,
        videoSources: sortVideoSources(sourcesMap.get(ep.id) ?? []),
      }));

      return {
        episodes: episodesWithSources,
        total: totalRows[0]?.value ?? 0,
      };
    },

    async listRecentEpisodes(
      params: RecentEpisodesParams,
    ): Promise<RecentEpisodesResult> {
      const limit = Math.max(
        1,
        Math.min(params.limit ?? DEFAULT_LIST_LIMIT, MAX_LIST_LIMIT),
      );
      const page = Math.max(1, params.page);
      const offset = (page - 1) * limit;

      const normalizedTypes = (params.sourceTypes ?? [])
        .map((t) => t.trim())
        .filter((t) => t.length > 0);
      const hasTypeFilter = normalizedTypes.length > 0;
      const genreSlug = params.genre?.trim() || undefined;

      const conditions = [];
      if (hasTypeFilter) {
        conditions.push(inArray(videoSources.type, normalizedTypes));
      }
      if (genreSlug) {
        conditions.push(sql`EXISTS (
          SELECT 1
          FROM ${seriesToGenres}
          INNER JOIN ${genres} ON ${seriesToGenres.genreId} = ${genres.id}
          WHERE ${seriesToGenres.seriesId} = ${series.id}
            AND ${genres.slug} = ${genreSlug}
        )`);
      }

      const whereClause =
        conditions.length > 0 ? and(...conditions) : undefined;

      const [rows, totalRows] = await Promise.all([
        db
          .select({
            episode: episodes,
            season: seasons,
            serie: series,
            latestSourceAt: sql<Date>`MAX(${videoSources.createdAt})`,
          })
          .from(episodes)
          .innerJoin(videoSources, eq(videoSources.episodeId, episodes.id))
          .innerJoin(seasons, eq(episodes.seasonId, seasons.id))
          .innerJoin(series, eq(seasons.seriesId, series.id))
          .where(whereClause)
          .groupBy(episodes.id, seasons.id, series.id)
          .orderBy(
            sql`${episodes.airDate} DESC NULLS LAST`,
            sql`MAX(${videoSources.createdAt}) DESC`,
            desc(episodes.id),
          )
          .limit(limit)
          .offset(offset),
        db
          .select({ value: sql<number>`COUNT(DISTINCT ${episodes.id})::int` })
          .from(episodes)
          .innerJoin(videoSources, eq(videoSources.episodeId, episodes.id))
          .innerJoin(seasons, eq(episodes.seasonId, seasons.id))
          .innerJoin(series, eq(seasons.seriesId, series.id))
          .where(whereClause),
      ]);

      const total = Number(totalRows[0]?.value ?? 0);
      if (rows.length === 0) {
        return { episodes: [], total };
      }

      const episodeIds = rows.map((r) => r.episode.id);
      const sourceConditions = [inArray(videoSources.episodeId, episodeIds)];
      if (hasTypeFilter) {
        sourceConditions.push(inArray(videoSources.type, normalizedTypes));
      }

      const allSources = await db
        .select()
        .from(videoSources)
        .where(and(...sourceConditions))
        .orderBy(asc(videoSources.createdAt));

      const normalizedSources = await normalizeVideoSources(allSources, {
        s3StorageService: options?.s3StorageService,
        storageProviderRegistry: options?.storageProviderRegistry,
      });

      const sourcesByEpisode = new Map<string, VideoSourceRow[]>();
      for (const s of normalizedSources) {
        const list = sourcesByEpisode.get(s.episodeId) ?? [];
        list.push(s);
        sourcesByEpisode.set(s.episodeId, list);
      }

      const recentEpisodes: RecentEpisodeItem[] = rows.map((row) => ({
        id: row.episode.id,
        title: row.episode.title,
        order: row.episode.order,
        thumbnailUrl: row.episode.thumbnailUrl,
        duration: row.episode.duration,
        rating: row.episode.rating,
        airDate:
          row.episode.airDate instanceof Date
            ? row.episode.airDate.toISOString()
            : row.episode.airDate
              ? String(row.episode.airDate)
              : null,
        createdAt:
          row.episode.createdAt instanceof Date
            ? row.episode.createdAt.toISOString()
            : String(row.episode.createdAt),
        series: {
          id: row.serie.id,
          title: row.serie.title,
          posterUrl: row.serie.posterUrl,
          backdropUrl: row.serie.backdropUrl,
        },
        season: {
          id: row.season.id,
          seasonNumber: row.season.seasonNumber,
          title: row.season.title,
        },
        videoSources: sortVideoSources(
          sourcesByEpisode.get(row.episode.id) ?? [],
        ),
      }));

      return {
        episodes: recentEpisodes,
        total,
      };
    },

    async updateEpisode(
      id: string,
      input: Partial<UpdateEpisodeInput> & { airDate?: Date | null },
    ): Promise<EpisodeWithVideoSources> {
      const now = new Date();
      const updateData: Record<string, unknown> = {
        updatedAt: now,
      };

      if (input.title !== undefined) updateData.title = input.title;
      if (input.description !== undefined)
        updateData.description = input.description;
      if (input.airDate !== undefined) updateData.airDate = input.airDate;

      const [row] = await db
        .update(episodes)
        .set(updateData)
        .where(eq(episodes.id, id))
        .returning();

      if (!row) {
        throw new EpisodeNotFoundError(`Episode with id ${id} not found`);
      }

      const sources = await db
        .select()
        .from(videoSources)
        .where(eq(videoSources.episodeId, id))
        .orderBy(asc(videoSources.createdAt));

      const normalizedSources = await normalizeVideoSources(sources, {
        s3StorageService: options?.s3StorageService,
      });

      return {
        ...row,
        videoSources: sortVideoSources(normalizedSources),
      };
    },

    async updateOrders(items: EpisodeOrderUpdateInput[]): Promise<void> {
      await db.transaction(async (tx) => {
        const now = new Date();

        // Phase 1: park every moved row on a unique negative order so any
        // combination of final positions can be applied without tripping the
        // (season_id, order) unique constraint mid-transaction.
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          const [updated] = await tx
            .update(episodes)
            .set({
              order: -(i + 100000),
              updatedAt: now,
            })
            .where(eq(episodes.id, item.id))
            .returning({ id: episodes.id });

          if (!updated) {
            throw new EpisodeNotFoundError(
              `Episode with id ${item.id} not found`,
            );
          }
        }

        // Phase 2: re-parent rows across seasons while they still hold their
        // negative parking orders — occupants of the target season all have
        // positive orders, so no collision is possible at this point.
        for (const item of items) {
          if (item.seasonId === undefined) continue;
          await tx
            .update(episodes)
            .set({
              seasonId: item.seasonId,
              updatedAt: now,
            })
            .where(eq(episodes.id, item.id));
        }

        // Phase 3: commit the final absolute positions.
        for (const item of items) {
          await tx
            .update(episodes)
            .set({
              order: item.order,
              updatedAt: now,
            })
            .where(eq(episodes.id, item.id));
        }
      });
    },

    async deleteEpisode(id: string): Promise<EpisodeRow> {
      // Collect raw S3 sources before the DB delete cascades video_sources rows.
      // Must read the raw table (not findById) so presigned-URL normalization
      // does not rewrite the stored object keys.
      type S3DeleteTarget = { key: string; storageProviderId: string | null };
      let s3Targets: S3DeleteTarget[] = [];
      try {
        const existing = await db
          .select()
          .from(videoSources)
          .where(eq(videoSources.episodeId, id));
        s3Targets = existing
          .filter((src) => src.type === "s3")
          .map((src) => ({
            key: extractS3Key(src.url),
            storageProviderId: src.storageProviderId ?? null,
          }))
          .filter((t) => Boolean(t.key));
      } catch {
        s3Targets = [];
      }

      const [row] = await db
        .delete(episodes)
        .where(eq(episodes.id, id))
        .returning();

      if (!row) {
        throw new EpisodeNotFoundError(`Episode with id ${id} not found`);
      }

      // Best-effort S3 object cleanup per provider: DB deletion must succeed even if
      // remote deletes fail (logged as a warning instead).
      if (s3Targets.length > 0) {
        // Group keys by storageProviderId
        const targetsByProvider = new Map<string | null, string[]>();
        for (const target of s3Targets) {
          const list = targetsByProvider.get(target.storageProviderId) ?? [];
          list.push(target.key);
          targetsByProvider.set(target.storageProviderId, list);
        }

        for (const [providerId, keys] of targetsByProvider) {
          let s3 = options?.s3StorageService;
          if (options?.storageProviderRegistry) {
            const regS3 =
              await options.storageProviderRegistry.getService(providerId);
            if (regS3) s3 = regS3;
          }

          if (s3?.isConfigured()) {
            try {
              await s3.deleteObjects(keys);
            } catch (err) {
              console.warn(
                `[media-service] Failed to delete ${keys.length} S3 object(s) for episode ${id} (provider: ${providerId}):`,
                err instanceof Error ? err.message : err,
              );
            }
          }
        }
      }

      return row;
    },
  };
}
