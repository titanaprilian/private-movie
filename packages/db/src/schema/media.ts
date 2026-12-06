import {
  boolean,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { storageProviders } from "./storage";

export const genres = pgTable("genres", {
  id: text("id").primaryKey(),
  name: text("name").notNull().unique(),
  slug: text("slug").notNull().unique(),
  isBigGenre: boolean("is_big_genre").notNull().default(false),
  displayOrder: integer("display_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type GenreRow = typeof genres.$inferSelect;
export type NewGenreRow = typeof genres.$inferInsert;

export function slugifyGenre(name: string): string {
  return name
    .replace(/&/g, "and")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const series = pgTable(
  "series",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    type: text("type").notNull().default("tv"),
    posterUrl: text("poster_url"),
    backdropUrl: text("backdrop_url"),
    logoUrl: text("logo_url"),
    rating: text("rating"),
    tmdbId: integer("tmdb_id").unique(),
    tmdbSyncStatus: text("tmdb_sync_status").notNull().default("PENDING"),
    isFeatured: boolean("is_featured").notNull().default(false),
    isOngoingHighlighted: boolean("is_ongoing_highlighted")
      .notNull()
      .default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("series_title_trgm_idx").using("gin", table.title.op("gin_trgm_ops")),
  ],
);

export type SeriesRow = typeof series.$inferSelect;
export type NewSeriesRow = typeof series.$inferInsert;

export const seriesToGenres = pgTable(
  "series_to_genres",
  {
    seriesId: text("series_id")
      .notNull()
      .references(() => series.id, { onDelete: "cascade" }),
    genreId: text("genre_id")
      .notNull()
      .references(() => genres.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.seriesId, table.genreId] })],
);

export type SeriesToGenreRow = typeof seriesToGenres.$inferSelect;
export type NewSeriesToGenreRow = typeof seriesToGenres.$inferInsert;

export const seasons = pgTable(
  "seasons",
  {
    id: text("id").primaryKey(),
    seriesId: text("series_id")
      .notNull()
      .references(() => series.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    posterUrl: text("poster_url"),
    seasonNumber: integer("season_number"),
    status: text("status").notNull().default("completed"),
    scraperUrl: text("scraper_url"),
    source: text("source"),
    episodeOffset: integer("episode_offset").notNull().default(0),
    lastScrapedAt: timestamp("last_scraped_at", { withTimezone: true }),
    lastScrapeError: text("last_scrape_error"),
    tmdbSyncStatus: text("tmdb_sync_status").notNull().default("PENDING"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    unique("seasons_series_id_season_number_unique").on(
      table.seriesId,
      table.seasonNumber,
    ),
    index("seasons_series_id_idx").on(table.seriesId),
    index("seasons_status_idx").on(table.status),
  ],
);

export type SeasonRow = typeof seasons.$inferSelect;
export type NewSeasonRow = typeof seasons.$inferInsert;

export const episodes = pgTable(
  "episodes",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    order: integer("order").notNull().default(1),
    description: text("description"),
    duration: integer("duration"),
    seasonId: text("season_id")
      .notNull()
      .references(() => seasons.id),
    thumbnailUrl: text("thumbnail_url"),
    rating: text("rating"),
    airDate: timestamp("air_date", { withTimezone: true }),
    tmdbSeasonNumber: integer("tmdb_season_number"),
    tmdbEpisodeNumber: integer("tmdb_episode_number"),
    isUnassigned: boolean("is_unassigned").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    unique("episodes_season_id_order_unique").on(table.seasonId, table.order),
    index("episodes_season_id_idx").on(table.seasonId),
  ],
);

export type EpisodeRow = typeof episodes.$inferSelect;
export type NewEpisodeRow = typeof episodes.$inferInsert;

export const videoSources = pgTable(
  "video_sources",
  {
    id: text("id").primaryKey(),
    episodeId: text("episode_id")
      .notNull()
      .references(() => episodes.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    url: text("url").notNull(),
    label: text("label").notNull(),
    quality: text("quality"),
    storageProviderId: text("storage_provider_id").references(
      () => storageProviders.id,
      { onDelete: "restrict" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    unique("video_sources_episode_id_url_unique").on(
      table.episodeId,
      table.url,
    ),
  ],
);

export type VideoSourceRow = typeof videoSources.$inferSelect;
export type NewVideoSourceRow = typeof videoSources.$inferInsert;
