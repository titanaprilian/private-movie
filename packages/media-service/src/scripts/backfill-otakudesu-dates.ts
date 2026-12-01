/**
 * Temporary one-time CLI to backfill `episodes.airDate` for existing Otakudesu
 * seasons from each season's `scraperUrl`.
 *
 * Remove this script once the production backfill completes.
 *
 * Usage:
 *   bun run packages/media-service/src/scripts/backfill-otakudesu-dates.ts [--dry-run] [--season-id=<id>] [--delay-ms=500]
 */
import { and, eq, isNotNull } from "drizzle-orm";
import { createDbClient, seasons } from "@repo/db";
import {
  OtakudesuProvider,
  parseScrapedDate,
  type FetchFn,
} from "@repo/media-scraper";
import { parseBulkScrapedEpisodeNumber } from "../internal/bulk/episode-number";
import { createEpisodeRepositoryInternal } from "../internal/episodes/repository";

const DEFAULT_DELAY_MS = 500;

export interface BackfillSeasonRecord {
  id: string;
  title: string;
  scraperUrl: string | null;
  episodeOffset: number | null;
}

export interface BackfillEpisodeRepository {
  findBySeasonIdAndOrder(
    seasonId: string,
    order: number,
  ): Promise<{ id: string; title: string; airDate: Date | null } | null>;
  updateEpisode(id: string, input: { airDate?: Date | null }): Promise<unknown>;
}

export interface BackfillOtakudesuDatesOptions {
  dryRun: boolean;
  seasonId?: string;
  delayMs?: number;
}

export interface BackfillOtakudesuDatesDeps {
  listSeasons(seasonId?: string): Promise<BackfillSeasonRecord[]>;
  episodeRepository: BackfillEpisodeRepository;
  provider: Pick<OtakudesuProvider, "parseSeries">;
  fetchHtml: FetchFn;
  sleep?: (ms: number) => Promise<void>;
  log?: (msg: string) => void;
  warn?: (msg: string) => void;
}

interface BackfillSeasonError {
  seasonId: string;
  scraperUrl: string;
  error: string;
}

export interface BackfillOtakudesuDatesSummary {
  seasonsProcessed: number;
  episodesUpdated: number;
  episodesSkipped: number;
  errors: BackfillSeasonError[];
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseDelayMs(raw: string): number {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`Invalid --delay-ms value: "${raw}"`);
  }
  return parsed;
}

export function parseCliArgs(argv: string[]): {
  dryRun: boolean;
  seasonId?: string;
  delayMs: number;
} {
  let dryRun = false;
  let seasonId: string | undefined;
  let delayMs = DEFAULT_DELAY_MS;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg.startsWith("--season-id=")) {
      const value = arg.slice("--season-id=".length);
      if (!value) {
        throw new Error("--season-id requires a non-empty value");
      }
      seasonId = value;
    } else if (arg === "--season-id") {
      const value = argv[++i];
      if (!value || value.startsWith("--")) {
        throw new Error("--season-id requires a value");
      }
      seasonId = value;
    } else if (arg.startsWith("--delay-ms=")) {
      delayMs = parseDelayMs(arg.slice("--delay-ms=".length));
    } else if (arg === "--delay-ms") {
      const value = argv[++i];
      if (value === undefined) {
        throw new Error("--delay-ms requires a value");
      }
      delayMs = parseDelayMs(value);
    }
  }

  return { dryRun, seasonId, delayMs };
}

export async function runBackfillOtakudesuDates(
  deps: BackfillOtakudesuDatesDeps,
  options: BackfillOtakudesuDatesOptions,
): Promise<BackfillOtakudesuDatesSummary> {
  const sleep = deps.sleep ?? defaultSleep;
  const log = deps.log ?? console.log;
  const warn = deps.warn ?? console.warn;
  const delayMs = options.delayMs ?? 0;

  const targetSeasons = await deps.listSeasons(options.seasonId);
  const summary: BackfillOtakudesuDatesSummary = {
    seasonsProcessed: 0,
    episodesUpdated: 0,
    episodesSkipped: 0,
    errors: [],
  };

  for (let i = 0; i < targetSeasons.length; i++) {
    const season = targetSeasons[i];
    if (i > 0 && delayMs > 0) {
      await sleep(delayMs);
    }

    if (!season.scraperUrl) {
      continue;
    }

    let parsedSeries;
    try {
      parsedSeries = await deps.provider.parseSeries(
        season.scraperUrl,
        deps.fetchHtml,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      summary.errors.push({
        seasonId: season.id,
        scraperUrl: season.scraperUrl,
        error: message,
      });
      warn(
        `[backfill-otakudesu-dates] Failed season ${season.id} (${season.scraperUrl}): ${message}`,
      );
      continue;
    }

    summary.seasonsProcessed++;
    const offset = season.episodeOffset ?? 0;

    for (const scrapedEp of parsedSeries.episodes) {
      const epNum = parseBulkScrapedEpisodeNumber(scrapedEp.title);
      if (epNum === null || !Number.isInteger(epNum)) {
        summary.episodesSkipped++;
        continue;
      }

      const targetOrder = epNum + offset;
      const localEp = await deps.episodeRepository.findBySeasonIdAndOrder(
        season.id,
        targetOrder,
      );
      if (!localEp) {
        summary.episodesSkipped++;
        continue;
      }

      const parsedDate = parseScrapedDate(scrapedEp.date);
      if (parsedDate === null) {
        summary.episodesSkipped++;
        continue;
      }

      if (
        localEp.airDate &&
        localEp.airDate.getTime() === parsedDate.getTime()
      ) {
        summary.episodesSkipped++;
        continue;
      }

      const modeTag = options.dryRun ? "[DRY-RUN]" : "[UPDATE]";
      const previousIso = localEp.airDate
        ? localEp.airDate.toISOString()
        : "null";
      log(
        `${modeTag} season=${season.id} episode=${localEp.id} (order=${targetOrder}, "${localEp.title}") airDate: ${previousIso} -> ${parsedDate.toISOString()}`,
      );

      if (!options.dryRun) {
        await deps.episodeRepository.updateEpisode(localEp.id, {
          airDate: parsedDate,
        });
      }
      summary.episodesUpdated++;
    }
  }

  log(
    `[backfill-otakudesu-dates] Done: seasonsProcessed=${summary.seasonsProcessed} episodesUpdated=${summary.episodesUpdated} episodesSkipped=${summary.episodesSkipped} errors=${summary.errors.length}`,
  );

  return summary;
}

function createFetchHtmlAdapter(): FetchFn {
  return {
    async get(url, options) {
      const headers =
        options && "headers" in options && options.headers
          ? (options.headers as Record<string, string>)
          : undefined;
      const response = await fetch(url, headers ? { headers } : undefined);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      return response.text();
    },
    async post(url, body, options) {
      const extraHeaders =
        options && "headers" in options && options.headers
          ? (options.headers as Record<string, string>)
          : {};
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          ...extraHeaders,
        },
        body,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      return response.text();
    },
  };
}

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2));
  const db = createDbClient();

  try {
    await runBackfillOtakudesuDates(
      {
        async listSeasons(seasonId) {
          return db
            .select({
              id: seasons.id,
              title: seasons.title,
              scraperUrl: seasons.scraperUrl,
              episodeOffset: seasons.episodeOffset,
            })
            .from(seasons)
            .where(
              and(
                eq(seasons.source, "otakudesu"),
                isNotNull(seasons.scraperUrl),
                ...(seasonId ? [eq(seasons.id, seasonId)] : []),
              ),
            );
        },
        episodeRepository: createEpisodeRepositoryInternal(db),
        provider: new OtakudesuProvider(),
        fetchHtml: createFetchHtmlAdapter(),
      },
      args,
    );
  } finally {
    await db.$client.end();
  }
}

if (import.meta.main) {
  main().catch((err) => {
    console.error("[backfill-otakudesu-dates] Fatal error:", err);
    process.exitCode = 1;
  });
}
