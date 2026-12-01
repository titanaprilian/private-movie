import { describe, expect, it } from 'vitest';
import { renderWithProviders, screen } from '../../utils';
import { SyncSeasonDiffList } from '@/modules/videos/internal/ingestion/sync/components/SyncSeasonDiffList';
import type { SeasonDiffItem } from '@/modules/videos/internal/ingestion';

describe('SyncSeasonDiffList', () => {
  it('renders split-season synced badge without misleading +14 new eps warning', () => {
    const seasonDiffs: SeasonDiffItem[] = [
      {
        seasonNumber: 1,
        name: 'Season 1',
        incomingEpisodeCount: 28,
        localEpisodeCount: 28,
        diff: 0,
        isNewSeason: false,
        badgeText: 'Synced (28 eps across 2 seasons)',
        badgeType: 'existing',
        matchedSeasonCount: 2,
      },
    ];

    renderWithProviders(
      <SyncSeasonDiffList
        seriesType="tv"
        seasonDiffs={seasonDiffs}
        totalNewEpisodes={0}
        totalNewSeasons={0}
      />
    );

    expect(screen.getByText('+0 new episodes')).toBeInTheDocument();
    expect(screen.getByText('+0 new seasons')).toBeInTheDocument();
    expect(
      screen.getByText('Synced (28 eps across 2 seasons)')
    ).toBeInTheDocument();
    expect(screen.queryByText(/\+14 new eps/)).not.toBeInTheDocument();
  });

  it('renders target season routing badge when new episodes route to an ongoing season', () => {
    const seasonDiffs: SeasonDiffItem[] = [
      {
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
      },
    ];

    renderWithProviders(
      <SyncSeasonDiffList
        seriesType="tv"
        seasonDiffs={seasonDiffs}
        totalNewEpisodes={1}
        totalNewSeasons={0}
      />
    );

    expect(screen.getByText('+1 new episode')).toBeInTheDocument();
    expect(screen.getByText('+1 new ep → Season 2')).toBeInTheDocument();
  });
});
