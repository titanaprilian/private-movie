import type {
  Episode,
  SeasonDetails,
  SeriesDetails,
  TmdbPreviewResult,
  TmdbPreviewSeason,
} from '../../../api';
import type { SeasonDiffItem } from '../../types';

export type { SeasonDiffItem } from '../../types';

function collectLocalEpisodes(
  localSeasons: SeasonDetails[],
  seriesEpisodes: Episode[]
): Episode[] {
  const byId = new Map<string, Episode>();
  for (const ep of seriesEpisodes) {
    byId.set(ep.id, ep);
  }
  for (const season of localSeasons) {
    for (const ep of season.episodes ?? []) {
      if (!byId.has(ep.id)) {
        byId.set(ep.id, { ...ep, seasonId: ep.seasonId ?? season.id });
      }
    }
  }
  return Array.from(byId.values());
}

function matchSeasonEpisodesByPassport(
  localEpisodes: Episode[],
  tmdbSeasonNumber: number
): { matchedCount: number; matchedSeasonIds: Set<string> } {
  const seenEpisodeNumbers = new Set<number>();
  const matchedSeasonIds = new Set<string>();
  let matchedCount = 0;

  for (const ep of localEpisodes) {
    if (ep.tmdbSeasonNumber !== tmdbSeasonNumber) continue;
    if (ep.tmdbEpisodeNumber != null) {
      if (seenEpisodeNumbers.has(ep.tmdbEpisodeNumber)) continue;
      seenEpisodeNumbers.add(ep.tmdbEpisodeNumber);
    }
    matchedCount++;
    if (ep.seasonId) {
      matchedSeasonIds.add(ep.seasonId);
    }
  }

  return { matchedCount, matchedSeasonIds };
}

export function computeSyncDiff(
  series: SeriesDetails,
  tmdbPreview: TmdbPreviewResult | null
): {
  seasonDiffs: SeasonDiffItem[];
  totalNewEpisodes: number;
  totalNewSeasons: number;
} {
  if (!tmdbPreview) {
    return {
      seasonDiffs: [],
      totalNewEpisodes: 0,
      totalNewSeasons: 0,
    };
  }

  const isMovie = (series.type ?? 'tv') === 'movie';

  if (isMovie) {
    const localEpisodeCount = series.episodes?.length ?? 0;
    const incomingEpisodeCount = 1;
    const diff = Math.max(0, incomingEpisodeCount - localEpisodeCount);
    const isNew = localEpisodeCount === 0;

    const badgeText = isNew
      ? `New (${incomingEpisodeCount} ep)`
      : `Existing (${localEpisodeCount} eps)`;
    const badgeType: SeasonDiffItem['badgeType'] = isNew
      ? 'new-season'
      : 'existing';

    return {
      seasonDiffs: [
        {
          seasonNumber: 1,
          name: tmdbPreview.title || 'Movie',
          incomingEpisodeCount,
          localEpisodeCount,
          diff,
          isNewSeason: isNew,
          badgeText,
          badgeType,
        },
      ],
      totalNewEpisodes: diff,
      totalNewSeasons: 0,
    };
  }

  const incomingSeasons: TmdbPreviewSeason[] = tmdbPreview.seasons ?? [];
  const localSeasons = series.seasons ?? [];
  const allLocalEpisodes = collectLocalEpisodes(
    localSeasons,
    series.episodes ?? []
  );
  const ongoingSeason =
    localSeasons.find((s) => s.status === 'ongoing') ?? null;

  const seasonDiffs: SeasonDiffItem[] = incomingSeasons.map((season) => {
    const { matchedCount, matchedSeasonIds } = matchSeasonEpisodesByPassport(
      allLocalEpisodes,
      season.seasonNumber
    );

    let localSeason = localSeasons.find(
      (s) => s.tmdbSeason === season.seasonNumber
    );

    if (!localSeason) {
      localSeason = localSeasons.find(
        (s) =>
          s.tmdbSeason == null &&
          (s.title?.toLowerCase() === season.name?.toLowerCase() ||
            s.title?.toLowerCase() ===
              `season ${season.seasonNumber}`.toLowerCase())
      );
    }

    const isLegacyFlatSeries =
      localSeasons.length === 0 &&
      season.seasonNumber === 1 &&
      allLocalEpisodes.length > 0;

    let localEpisodeCount = 0;
    let isNewSeason = false;
    let matchedSeasonCount = matchedSeasonIds.size;

    if (matchedCount > 0) {
      localEpisodeCount = matchedCount;
    } else if (localSeason) {
      localEpisodeCount =
        localSeason.episodes?.length ??
        allLocalEpisodes.filter((e) => e.seasonId === localSeason.id).length;
      if (localEpisodeCount > 0) {
        matchedSeasonCount = 1;
      }
    } else if (isLegacyFlatSeries) {
      localEpisodeCount = allLocalEpisodes.length;
    } else {
      isNewSeason = true;
    }

    const diff = isNewSeason
      ? season.episodeCount
      : Math.max(0, season.episodeCount - localEpisodeCount);

    let badgeText = '';
    let badgeType: SeasonDiffItem['badgeType'] = 'existing';
    let targetSeasonTitle: string | undefined;

    if (isNewSeason) {
      badgeText = `New Season (${season.episodeCount} ${
        season.episodeCount === 1 ? 'ep' : 'eps'
      })`;
      badgeType = 'new-season';
    } else if (diff > 0) {
      if (ongoingSeason) {
        const targetTitle = ongoingSeason.title || 'Ongoing Season';
        badgeText = `+${diff} new ${diff === 1 ? 'ep' : 'eps'} → ${targetTitle}`;
        targetSeasonTitle = targetTitle;
      } else {
        badgeText = `+${diff} new ${diff === 1 ? 'ep' : 'eps'} (${localEpisodeCount} → ${season.episodeCount})`;
      }
      badgeType = 'new-eps';
    } else {
      badgeText =
        matchedSeasonCount > 1
          ? `Synced (${localEpisodeCount} ${localEpisodeCount === 1 ? 'ep' : 'eps'} across ${matchedSeasonCount} seasons)`
          : `Existing (${localEpisodeCount} ${
              localEpisodeCount === 1 ? 'ep' : 'eps'
            })`;
      badgeType = 'existing';
    }

    return {
      seasonNumber: season.seasonNumber,
      name: season.name || `Season ${season.seasonNumber}`,
      incomingEpisodeCount: season.episodeCount,
      localEpisodeCount,
      diff,
      isNewSeason,
      badgeText,
      badgeType,
      ...(matchedSeasonCount > 1 ? { matchedSeasonCount } : {}),
      ...(targetSeasonTitle !== undefined ? { targetSeasonTitle } : {}),
    };
  });

  const totalNewEpisodes = seasonDiffs.reduce(
    (acc, item) => acc + item.diff,
    0
  );
  const totalNewSeasons = seasonDiffs.filter((item) => item.isNewSeason).length;

  return {
    seasonDiffs,
    totalNewEpisodes,
    totalNewSeasons,
  };
}
