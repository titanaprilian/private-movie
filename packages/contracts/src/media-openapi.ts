/**
 * MVP public media OpenAPI contract.
 *
 * Single source of truth for the client-agnostic backend contract covering:
 * - `GET /api/series/home-feed` (public home feed)
 * - `GET /api/series/{id}` (public series details with episodes)
 * - `GET /api/episodes/recent` (public paginated recent episodes)
 * - the shared success (`{ data }`) and error (`{ error: { code, message } }`)
 *   envelope shapes.
 *
 * The backend serves this exact object at `GET /api/openapi.json` and the
 * committed `openapi/mvp-media.openapi.json` artifact (produced by
 * `bun run openapi:generate`) is what native clients generate DTOs from, so
 * both stay aligned by construction.
 */

export const MVP_MEDIA_OPENAPI_VERSION = "1.0.0";

export const MVP_MEDIA_PUBLIC_PATHS = [
  "/api/series/home-feed",
  "/api/series/featured",
  "/api/series/{id}",
  "/api/episodes/recent",
] as const;

export const MVP_MEDIA_OPENAPI = {
  openapi: "3.1.0",
  info: {
    title: "Private Movie MVP Public Media API",
    version: MVP_MEDIA_OPENAPI_VERSION,
    description:
      "MVP public media contract for native clients. Covers the public home feed, public series details with episodes, and the shared success/error envelopes.",
  },
  paths: {
    "/api/series/home-feed": {
      get: {
        operationId: "getHomeFeed",
        summary: "Get public home feed",
        description:
          "Returns the featured hero series (when present) and the Ongoing, Korean Drama, and Recently Added rows backed by series that have video sources. When `sourceTypes` is supplied (e.g. `direct,s3`), only series with at least one episode containing a matching video source type are included.",
        parameters: [
          {
            name: "sourceTypes",
            in: "query",
            required: false,
            description:
              "Optional comma-separated list of video source types to filter by (e.g. `direct,s3`). When omitted, all series with video sources are returned.",
            schema: { type: "string", examples: ["direct,s3"] },
          },
        ],
        responses: {
          "200": {
            description: "Home feed wrapped in the shared success envelope.",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/HomeFeedSuccessResponse",
                },
              },
            },
          },
        },
      },
    },
    "/api/series/featured": {
      get: {
        operationId: "getFeaturedSeries",
        summary: "Get featured playable series heroes",
        description:
          "Returns up to 10 featured playable series heroes enriched with genres, season/episode counts, and tags. Optionally filtered by genre slug and video source types. Falls back to up to 10 most recently updated playable series in that scope when none are featured.",
        parameters: [
          {
            name: "genre",
            in: "query",
            required: false,
            description: "Optional genre slug to restrict hero selection to.",
            schema: { type: "string", examples: ["korean-drama"] },
          },
          {
            name: "sourceTypes",
            in: "query",
            required: false,
            description:
              "Optional comma-separated list of video source types to filter by (e.g. `direct,s3`). When omitted, all series with video sources are returned.",
            schema: { type: "string", examples: ["direct,s3"] },
          },
        ],
        responses: {
          "200": {
            description:
              "Featured hero series list wrapped in the shared success envelope.",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/FeaturedSeriesSuccessResponse",
                },
              },
            },
          },
        },
      },
    },
    "/api/series/{id}": {
      get: {
        operationId: "getSeriesById",
        summary: "Get public series details with episodes",
        description:
          "Returns a series with its nested seasons, episodes, video sources, and genres. When `sourceTypes` is supplied (e.g. `direct,s3`), episodes only include video sources with matching types.",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: "Series identifier.",
            schema: { type: "string" },
          },
          {
            name: "sourceTypes",
            in: "query",
            required: false,
            description:
              "Optional comma-separated list of video source types to filter episode video sources by (e.g. `direct,s3`). When omitted, all video sources are returned.",
            schema: { type: "string", examples: ["direct,s3"] },
          },
        ],
        responses: {
          "200": {
            description:
              "Series details wrapped in the shared success envelope.",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/SeriesDetailsSuccessResponse",
                },
              },
            },
          },
          "404": {
            description:
              "Series not found, wrapped in the shared error envelope.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/episodes/recent": {
      get: {
        operationId: "getRecentEpisodes",
        summary: "Get paginated recent episodes",
        description:
          "Returns all playable episodes (without per-series deduplication) ordered deterministically by air_date DESC NULLS LAST, MAX(video_sources.created_at) DESC, episodes.id DESC. Optionally filtered by genre slug and sourceTypes.",
        parameters: [
          {
            name: "genre",
            in: "query",
            required: false,
            description: "Optional genre slug to filter episodes by.",
            schema: { type: "string" },
          },
          {
            name: "page",
            in: "query",
            required: false,
            description: "Page number (1-indexed). Defaults to 1.",
            schema: { type: "integer", minimum: 1, default: 1 },
          },
          {
            name: "limit",
            in: "query",
            required: false,
            description: "Page size (1-100). Defaults to 20.",
            schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
          },
          {
            name: "sourceTypes",
            in: "query",
            required: false,
            description:
              "Optional comma-separated or repeated list of video source types to filter by (e.g. `direct,s3`).",
            schema: { type: "string", examples: ["direct,s3"] },
          },
        ],
        responses: {
          "200": {
            description:
              "Paginated recent episodes wrapped in the shared success envelope.",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/RecentEpisodesSuccessResponse",
                },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      SuccessEnvelope: {
        title: "SuccessEnvelope",
        description:
          "Shared success envelope. Every 2xx media response is `{ data: T }`.",
        type: "object",
        required: ["data"],
        properties: {
          data: {
            description: "Endpoint-specific payload.",
          },
        },
      },
      ErrorEnvelope: {
        title: "ErrorEnvelope",
        description:
          "Shared error envelope. Every 4xx/5xx media response is `{ error: { code, message } }`.",
        type: "object",
        required: ["error"],
        properties: {
          error: { $ref: "#/components/schemas/ErrorObject" },
        },
      },
      ErrorObject: {
        title: "ErrorObject",
        type: "object",
        required: ["code", "message"],
        properties: {
          code: {
            type: "string",
            description:
              "Machine-readable code derived from the backend error class name (e.g. SERIES_NOT_FOUND).",
            examples: ["SERIES_NOT_FOUND", "VALIDATION"],
          },
          message: { type: "string" },
        },
      },
      ErrorResponse: {
        title: "ErrorResponse",
        allOf: [{ $ref: "#/components/schemas/ErrorEnvelope" }],
      },
      Genre: {
        title: "Genre",
        type: "object",
        required: ["id", "name", "slug"],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          slug: { type: "string" },
        },
      },
      SeriesMetadata: {
        title: "SeriesMetadata",
        type: "object",
        required: [
          "id",
          "title",
          "type",
          "isFeatured",
          "createdAt",
          "updatedAt",
          "genres",
          "seasonsCount",
          "episodesCount",
        ],
        properties: {
          id: { type: "string" },
          title: { type: "string" },
          description: { type: ["string", "null"] },
          type: { type: "string" },
          posterUrl: { type: ["string", "null"] },
          backdropUrl: { type: ["string", "null"] },
          logoUrl: { type: ["string", "null"] },
          rating: { type: ["string", "null"] },
          isFeatured: { type: "boolean" },
          isOngoingHighlighted: { type: "boolean" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
          genres: {
            type: "array",
            items: { $ref: "#/components/schemas/Genre" },
          },
          seasonsCount: { type: "integer", minimum: 0 },
          episodesCount: { type: "integer", minimum: 0 },
        },
      },
      HomeFeedHero: {
        title: "HomeFeedHero",
        allOf: [
          { $ref: "#/components/schemas/SeriesMetadata" },
          {
            type: "object",
            required: ["tags"],
            properties: {
              tags: {
                type: "array",
                items: { type: "string" },
                examples: [["TV Series", "Action"]],
              },
            },
          },
        ],
      },
      HomeFeedRow: {
        title: "HomeFeedRow",
        type: "object",
        required: ["title", "items"],
        properties: {
          title: { type: "string" },
          genreSlug: {
            type: "string",
            description:
              "Optional genre slug backing the row for linking to genre views.",
          },
          filter: {
            type: "string",
            enum: ["all", "ongoing"],
            description:
              "Optional status filter backing the row ('all' or 'ongoing').",
          },
          items: {
            type: "array",
            items: { $ref: "#/components/schemas/SeriesMetadata" },
          },
        },
      },
      HomeFeed: {
        title: "HomeFeed",
        type: "object",
        required: ["rows"],
        properties: {
          hero: {
            anyOf: [
              { $ref: "#/components/schemas/HomeFeedHero" },
              { type: "null" },
            ],
          },
          heroes: {
            type: ["array", "null"],
            items: { $ref: "#/components/schemas/HomeFeedHero" },
          },
          rows: {
            type: "array",
            items: { $ref: "#/components/schemas/HomeFeedRow" },
          },
        },
      },
      HomeFeedSuccessResponse: {
        title: "HomeFeedSuccessResponse",
        type: "object",
        required: ["data"],
        properties: {
          data: { $ref: "#/components/schemas/HomeFeed" },
        },
      },
      FeaturedSeriesSuccessResponse: {
        title: "FeaturedSeriesSuccessResponse",
        type: "object",
        required: ["data"],
        properties: {
          data: {
            type: "array",
            items: { $ref: "#/components/schemas/HomeFeedHero" },
          },
        },
      },
      VideoSource: {
        title: "VideoSource",
        type: "object",
        required: [
          "id",
          "episodeId",
          "type",
          "url",
          "label",
          "createdAt",
          "updatedAt",
        ],
        properties: {
          id: { type: "string" },
          episodeId: { type: "string" },
          type: {
            type: "string",
            description:
              "Client-consumable playback target kind ('embed' for WebView playback, 'direct' for native player, 's3' for S3 object storage).",
            enum: ["embed", "direct", "s3"],
          },
          url: {
            type: "string",
            description:
              "Normalized client-consumable playback target URL (e.g. /embed/{hash} for videobello embeds or direct video stream URL).",
          },
          label: { type: "string" },
          quality: { type: ["string", "null"] },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      EpisodeWithSources: {
        title: "EpisodeWithSources",
        type: "object",
        required: [
          "id",
          "title",
          "order",
          "createdAt",
          "updatedAt",
          "videoSources",
        ],
        properties: {
          id: { type: "string" },
          title: { type: "string" },
          order: { type: "integer" },
          description: { type: ["string", "null"] },
          seasonId: { type: ["string", "null"] },
          thumbnailUrl: { type: ["string", "null"] },
          rating: { type: ["string", "null"] },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
          videoSources: {
            type: "array",
            items: { $ref: "#/components/schemas/VideoSource" },
          },
        },
      },
      SeasonWithEpisodes: {
        title: "SeasonWithEpisodes",
        type: "object",
        required: [
          "id",
          "seriesId",
          "title",
          "status",
          "createdAt",
          "updatedAt",
          "episodes",
        ],
        properties: {
          id: { type: "string" },
          seriesId: { type: "string" },
          title: { type: "string" },
          description: { type: ["string", "null"] },
          posterUrl: { type: ["string", "null"] },
          seasonNumber: { type: ["integer", "null"] },
          status: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
          episodes: {
            type: "array",
            items: { $ref: "#/components/schemas/EpisodeWithSources" },
          },
        },
      },
      SeriesDetails: {
        title: "SeriesDetails",
        type: "object",
        required: [
          "id",
          "title",
          "type",
          "isFeatured",
          "createdAt",
          "updatedAt",
          "seasons",
          "episodes",
          "genres",
        ],
        properties: {
          id: { type: "string" },
          title: { type: "string" },
          description: { type: ["string", "null"] },
          type: { type: "string" },
          posterUrl: { type: ["string", "null"] },
          backdropUrl: { type: ["string", "null"] },
          logoUrl: { type: ["string", "null"] },
          rating: { type: ["string", "null"] },
          isFeatured: { type: "boolean" },
          isOngoingHighlighted: { type: "boolean" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
          seasons: {
            type: "array",
            items: { $ref: "#/components/schemas/SeasonWithEpisodes" },
          },
          episodes: {
            type: "array",
            items: { $ref: "#/components/schemas/EpisodeWithSources" },
          },
          genres: {
            type: "array",
            items: { $ref: "#/components/schemas/Genre" },
          },
        },
      },
      SeriesDetailsSuccessResponse: {
        title: "SeriesDetailsSuccessResponse",
        type: "object",
        required: ["data"],
        properties: {
          data: { $ref: "#/components/schemas/SeriesDetails" },
        },
      },
      RecentEpisodeItem: {
        title: "RecentEpisodeItem",
        type: "object",
        required: [
          "id",
          "title",
          "order",
          "airDate",
          "createdAt",
          "series",
          "season",
          "videoSources",
        ],
        properties: {
          id: { type: "string" },
          title: { type: "string" },
          order: { type: "integer" },
          thumbnailUrl: { type: ["string", "null"] },
          duration: { type: ["integer", "null"] },
          rating: { type: ["string", "null"] },
          airDate: { type: ["string", "null"], format: "date-time" },
          createdAt: { type: "string", format: "date-time" },
          series: {
            type: "object",
            required: ["id", "title", "posterUrl", "backdropUrl"],
            properties: {
              id: { type: "string" },
              title: { type: "string" },
              posterUrl: { type: ["string", "null"] },
              backdropUrl: { type: ["string", "null"] },
            },
          },
          season: {
            type: "object",
            required: ["id", "seasonNumber", "title"],
            properties: {
              id: { type: "string" },
              seasonNumber: { type: ["integer", "null"] },
              title: { type: "string" },
            },
          },
          videoSources: {
            type: "array",
            items: { $ref: "#/components/schemas/VideoSource" },
          },
        },
      },
      RecentEpisodesMeta: {
        title: "RecentEpisodesMeta",
        type: "object",
        required: ["total", "page", "limit"],
        properties: {
          total: { type: "integer", minimum: 0 },
          page: { type: "integer", minimum: 1 },
          limit: { type: "integer", minimum: 1 },
        },
      },
      RecentEpisodesData: {
        title: "RecentEpisodesData",
        type: "object",
        required: ["episodes", "meta"],
        properties: {
          episodes: {
            type: "array",
            items: { $ref: "#/components/schemas/RecentEpisodeItem" },
          },
          meta: { $ref: "#/components/schemas/RecentEpisodesMeta" },
        },
      },
      RecentEpisodesSuccessResponse: {
        title: "RecentEpisodesSuccessResponse",
        type: "object",
        required: ["data"],
        properties: {
          data: { $ref: "#/components/schemas/RecentEpisodesData" },
        },
      },
    },
  },
} as const;

export type MvpMediaOpenApiDocument = typeof MVP_MEDIA_OPENAPI;
