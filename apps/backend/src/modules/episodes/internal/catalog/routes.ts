import { Elysia } from "elysia";
import {
  createStorageProviderRegistry,
  createVideoSourceRepositoryInternal,
} from "@repo/media-service";
import { EpisodeNotFoundError, VideoSourceNotFoundError } from "../errors";
import { adminGuard } from "../../../../lib/auth";
import { successResponse } from "../../../../lib/response";
import { createEpisodeRepository } from "./repository";
import {
  addVideoSourcesBodySchema,
  episodeIdParamsSchema,
  episodeUuidParamsSchema,
  listEpisodesQuerySchema,
  recentEpisodesQuerySchema,
  updateEpisodeBodySchema,
  updateVideoSourceBodySchema,
  videoSourceParamsSchema,
  type EpisodeRoutesOptions,
} from "../../schemas";

function parseSourceTypesParam(input: unknown): string[] | undefined {
  if (input === undefined || input === null) {
    return undefined;
  }
  const rawList = Array.isArray(input) ? input : [input];
  const out: string[] = [];
  for (const item of rawList) {
    if (typeof item !== "string") {
      continue;
    }
    for (const part of item.split(",")) {
      const trimmed = part.trim();
      if (trimmed.length > 0) {
        out.push(trimmed);
      }
    }
  }
  return out.length > 0 ? out : undefined;
}

export const catalogRoutes = (options: EpisodeRoutesOptions) => {
  const storageRegistry =
    options.storageProviderRegistry ??
    createStorageProviderRegistry(options.db);
  const episodeRepo = createEpisodeRepository(options.db, {
    s3StorageService: options.s3StorageService,
    storageProviderRegistry: storageRegistry,
  });
  const videoSourceRepo = createVideoSourceRepositoryInternal(options.db, {
    s3StorageService: options.s3StorageService,
    storageProviderRegistry: storageRegistry,
  });

  return new Elysia({ name: "episode-catalog-routes" })
    .get(
      "/episodes",
      async ({ query }) => {
        const page = query.page ?? 1;
        const limit = query.limit ?? 20;
        const { seasonId } = query;
        const result = await episodeRepo.list({
          page,
          limit,
          seasonId,
        });
        return successResponse({
          episodes: result.episodes,
          meta: {
            total: result.total,
            page,
            limit,
          },
        });
      },
      {
        query: listEpisodesQuerySchema,
        detail: {
          tags: ["Episodes"],
          summary: "List episodes",
          description:
            "Returns a paginated list of episodes, optionally filtered by seasonId.",
        },
      },
    )
    .get(
      "/episodes/recent",
      async ({ query }) => {
        const page = query.page ?? 1;
        const limit = query.limit ?? 20;
        const genre = query.genre;
        const sourceTypes = parseSourceTypesParam(query.sourceTypes);
        const result = await episodeRepo.listRecentEpisodes({
          page,
          limit,
          genre,
          sourceTypes,
        });
        return successResponse({
          episodes: result.episodes,
          meta: {
            total: result.total,
            page,
            limit,
          },
        });
      },
      {
        query: recentEpisodesQuerySchema,
        detail: {
          tags: ["Episodes"],
          summary: "List recent episodes",
          description:
            "Returns a paginated list of playable episodes ordered by air_date DESC NULLS LAST, MAX(video_sources.created_at) DESC, episodes.id DESC, optionally filtered by genre slug and sourceTypes.",
        },
      },
    )
    .get(
      "/episodes/:id",
      async ({ params }) => {
        const episode = await episodeRepo.findById(params.id);
        if (!episode) {
          throw new EpisodeNotFoundError(
            `Episode with id ${params.id} not found`,
          );
        }
        return successResponse(episode);
      },
      {
        params: episodeIdParamsSchema,
        detail: {
          tags: ["Episodes"],
          summary: "Get episode by id",
          description: "Returns a single episode by id.",
        },
      },
    )
    .group("", (adminApp) =>
      adminApp
        .use(adminGuard({ db: options.db, authService: options.authService }))
        .post(
          "/episodes/:id/sources",
          async ({ params, body }) => {
            const episode = await episodeRepo.findById(params.id);
            if (!episode) {
              throw new EpisodeNotFoundError(
                `Episode with id ${params.id} not found`,
              );
            }

            for (const source of body.videoSources) {
              await videoSourceRepo.upsert({
                episodeId: params.id,
                type: source.type,
                url: source.url,
                label: source.label,
                quality: source.quality ?? null,
                storageProviderId: source.storageProviderId ?? null,
              });
            }

            const updated = await episodeRepo.findById(params.id);
            return successResponse(updated);
          },
          {
            params: episodeUuidParamsSchema,
            body: addVideoSourcesBodySchema,
            detail: {
              tags: ["Episodes"],
              summary: "Add video sources",
              description:
                "Adds video sources to an episode. Requires authentication.",
            },
          },
        )
        .patch(
          "/episodes/:id/sources/:sourceId",
          async ({ params, body }) => {
            const episode = await episodeRepo.findById(params.id);
            if (!episode) {
              throw new EpisodeNotFoundError(
                `Episode with id ${params.id} not found`,
              );
            }

            const source = await videoSourceRepo.findById(params.sourceId);
            if (!source || source.episodeId !== params.id) {
              throw new VideoSourceNotFoundError(
                `Video source with id ${params.sourceId} not found`,
              );
            }

            await videoSourceRepo.update(params.sourceId, body);
            const updatedEpisode = await episodeRepo.findById(params.id);
            return successResponse(updatedEpisode);
          },
          {
            params: videoSourceParamsSchema,
            body: updateVideoSourceBodySchema,
            detail: {
              tags: ["Episodes"],
              summary: "Update video source",
              description:
                "Updates a video source belonging to an episode. Requires authentication.",
            },
          },
        )
        .delete(
          "/episodes/:id/sources/:sourceId",
          async ({ params }) => {
            const episode = await episodeRepo.findById(params.id);
            if (!episode) {
              throw new EpisodeNotFoundError(
                `Episode with id ${params.id} not found`,
              );
            }

            const source = await videoSourceRepo.findById(params.sourceId);
            if (!source || source.episodeId !== params.id) {
              throw new VideoSourceNotFoundError(
                `Video source with id ${params.sourceId} not found`,
              );
            }

            await videoSourceRepo.delete(params.sourceId);
            const updatedEpisode = await episodeRepo.findById(params.id);
            return successResponse(updatedEpisode);
          },
          {
            params: videoSourceParamsSchema,
            detail: {
              tags: ["Episodes"],
              summary: "Delete video source",
              description:
                "Deletes a video source belonging to an episode. Requires authentication.",
            },
          },
        )
        .patch(
          "/episodes/:id",
          async ({ params, body }) => {
            const updated = await episodeRepo.updateEpisode(params.id, body);
            return successResponse(updated);
          },
          {
            params: episodeUuidParamsSchema,
            body: updateEpisodeBodySchema,
            detail: {
              tags: ["Episodes"],
              summary: "Update episode",
              description:
                "Updates an episode's title and description. Requires authentication.",
            },
          },
        )
        .delete(
          "/episodes/:id",
          async ({ params }) => {
            const deleted = await episodeRepo.deleteEpisode(params.id);
            return successResponse(deleted);
          },
          {
            params: episodeUuidParamsSchema,
            detail: {
              tags: ["Episodes"],
              summary: "Delete episode",
              description: "Deletes an episode by id. Requires authentication.",
            },
          },
        ),
    );
};
