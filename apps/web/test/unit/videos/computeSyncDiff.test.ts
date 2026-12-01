import { describe, expect, it } from 'vitest';
import { computeSyncDiff } from '@/modules/videos/internal/ingestion';
import type {
  Episode,
  SeriesDetails,
  TmdbPreviewResult,
} from '@/modules/videos/internal/api';

function makeEpisode(
  id: string,
  seasonId: string,
  order: number,
  tmdbSeasonNumber?: number,
  tmdbEpisodeNumber?: number
): Episode {
  return {
    id,
    seasonId,
    title: `Episode ${order}`,
    order,
    tmdbSeasonNumber: tmdbSeasonNumber ?? null,
    tmdbEpisodeNumber: tmdbEpisodeNumber ?? null,
    videoSources: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

function makeSplitSeries(
  season2Status: 'ongoing' | 'completed' = 'ongoing'
): SeriesDetails {
  const s1Episodes = Array.from({ length: 14 }, (_, i) =>
    makeEpisode(`s1-ep-${i + 1}`, 'season-1', i + 1, 1, i + 1)
  );
  const s2Episodes = Array.from({ length: 14 }, (_, i) =>
    makeEpisode(`s2-ep-${i + 1}`, 'season-2', i + 1, 1, i + 15)
  );

  return {
    id: 'series-ramparts',
    sourceUrl: 'https://themoviedb.org/tv/283428',
    source: 'tmdb',
    title: 'The Ramparts of Ice',
    type: 'tv',
    tmdbId: 283428,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    seasons: [
      {
        id: 'season-1',
        seriesId: 'series-ramparts',
        sourceUrl: '',
        source: 'tmdb',
        title: 'Season 1',
        status: 'completed',
        tmdbSeason: 1,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        episodes: s1Episodes,
      },
      {
        id: 'season-2',
        seriesId: 'series-ramparts',
        sourceUrl: '',
        source: 'tmdb',
        title: 'Season 2',
        status: season2Status,
        episodeOffset: 14,
        tmdbSeason: null,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        episodes: s2Episodes,
      },
    ],
    episodes: [...s1Episodes, ...s2Episodes],
  };
}

describe('computeSyncDiff split-season matching', () => {
  it('returns totalNewEpisodes === 0 and split-season badge when all 28 TMDB S1 episodes are split across S1 and S2 via TMDB passports', () => {
    const series = makeSplitSeries('ongoing');
    const tmdbPreview: TmdbPreviewResult = {
      title: 'The Ramparts of Ice',
      overview: 'Split-season anime',
      posterUrl: null,
      totalSeasons: 1,
      totalEpisodes: 28,
      seasons: [
        {
          seasonNumber: 1,
          name: 'Season 1',
          episodeCount: 28,
          posterUrl: null,
        },
      ],
    };

    const diff = computeSyncDiff(series, tmdbPreview);

    expect(diff.totalNewEpisodes).toBe(0);
    expect(diff.totalNewSeasons).toBe(0);
    expect(diff.seasonDiffs).toHaveLength(1);
    expect(diff.seasonDiffs[0]).toEqual({
      seasonNumber: 1,
      name: 'Season 1',
      incomingEpisodeCount: 28,
      localEpisodeCount: 28,
      diff: 0,
      isNewSeason: false,
      badgeText: 'Synced (28 eps across 2 seasons)',
      badgeType: 'existing',
      matchedSeasonCount: 2,
    });
  });

  it('routes genuinely new episodes to the ongoing season when an ongoing season is active', () => {
    const series = makeSplitSeries('ongoing');
    const tmdbPreview: TmdbPreviewResult = {
      title: 'The Ramparts of Ice',
      overview: 'Split-season anime',
      posterUrl: null,
      totalSeasons: 1,
      totalEpisodes: 29,
      seasons: [
        {
          seasonNumber: 1,
          name: 'Season 1',
          episodeCount: 29,
          posterUrl: null,
        },
      ],
    };

    const diff = computeSyncDiff(series, tmdbPreview);

    expect(diff.totalNewEpisodes).toBe(1);
    expect(diff.totalNewSeasons).toBe(0);
    expect(diff.seasonDiffs).toHaveLength(1);
    expect(diff.seasonDiffs[0]).toEqual({
      seasonNumber: 1,
      name: 'Season 1',
      incomingEpisodeCount: 29,
      localEpisodeCount: 28,
      diff: 1,
      isNewSeason: false,
      badgeText: '+1 new ep → Season 2',
      badgeType: 'new-eps',
      matchedSeasonCount: 2,
      targetSeasonTitle: 'Season 2',
    });
  });

  it('uses count transition copy when new episodes are added without an ongoing season', () => {
    const series = makeSplitSeries('completed');
    const tmdbPreview: TmdbPreviewResult = {
      title: 'The Ramparts of Ice',
      overview: 'Split-season anime',
      posterUrl: null,
      totalSeasons: 1,
      totalEpisodes: 30,
      seasons: [
        {
          seasonNumber: 1,
          name: 'Season 1',
          episodeCount: 30,
          posterUrl: null,
        },
      ],
    };

    const diff = computeSyncDiff(series, tmdbPreview);

    expect(diff.totalNewEpisodes).toBe(2);
    expect(diff.seasonDiffs[0]).toMatchObject({
      diff: 2,
      localEpisodeCount: 28,
      badgeText: '+2 new eps (28 → 30)',
      badgeType: 'new-eps',
      matchedSeasonCount: 2,
    });
  });
});
