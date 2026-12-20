import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useInputMode } from '@/hooks/useInputMode';
import { PublicFooter, PublicNavbar } from '@/modules/navigation';
import {
  FeaturedHeroSlider,
  HeroSliderSkeleton,
  mapHeroToHeroItem,
  mapSeriesToHeroItem,
} from '@/modules/videos';
import { useHomeFeedNav } from './hooks/useHomeFeedNav';
import { homeFeedQueryOptions, type MediaRecentlyAddedEpisode } from './api';
import type { SeriesItem, CarouselRowData } from './types';
import { HomeFeedRowSkeleton } from './components/HomeFeedSkeletons';
import { HomeFeedErrorState } from './components/HomeFeedErrorState';
import { HomeCarouselRow } from './components/HomeCarouselRow';
import { RecentlyAddedEpisodesRow } from './components/RecentlyAddedEpisodesRow';
import { HomeHeroEmpty } from './components/HomeHeroEmpty';

export function CinematicHome({ genreSlug }: { genreSlug?: string } = {}) {
  const navigate = useNavigate();
  const { isSpatialMode } = useInputMode();

  const { data, isLoading, isError, refetch } = useQuery(
    homeFeedQueryOptions(genreSlug)
  );

  const heroesList: SeriesItem[] =
    data?.heroes && data.heroes.length > 0
      ? data.heroes.map(mapHeroToHeroItem)
      : data?.hero
        ? [mapHeroToHeroItem(data.hero)]
        : [];

  const [currentHero, setCurrentHero] = useState<SeriesItem | null>(null);

  const carouselRows: CarouselRowData[] =
    data?.rows
      .filter((r) => r.title.trim().toLowerCase() !== 'recently added')
      .map((r, idx) => ({
        id: `row-${idx}-${r.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        title: r.title,
        genreSlug: r.genreSlug,
        filter: r.filter,
        items: r.items.map(mapSeriesToHeroItem),
      })) ?? [];

  const recentlyAddedEpisodes: MediaRecentlyAddedEpisode[] =
    data?.recentlyAddedEpisodes ?? [];

  const { focusedRow, focusedItem } = useHomeFeedNav({
    heroSeriesId: currentHero?.id,
    rows: carouselRows,
    onSelectSeries: (seriesId) =>
      navigate({ to: '/watch/$seriesId', params: { seriesId } }),
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)] overflow-x-clip font-sans">
        <PublicNavbar />
        <div className="flex-1">
          <HeroSliderSkeleton />
          <div className="relative z-30 pb-20 -mt-10 space-y-4">
            <HomeFeedRowSkeleton />
            <HomeFeedRowSkeleton />
            <HomeFeedRowSkeleton />
          </div>
        </div>
        <PublicFooter />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)] overflow-x-clip font-sans">
        <PublicNavbar />
        <div className="flex-1">
          <HomeFeedErrorState onRetry={() => refetch()} />
        </div>
        <PublicFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)] overflow-x-clip font-sans selection:bg-red-600 selection:text-white">
      <PublicNavbar />
      <div className="flex-1">
        {/* Hero Banner / Slider Section */}
        <FeaturedHeroSlider
          heroes={heroesList}
          isSpatialMode={isSpatialMode}
          focusedRow={focusedRow}
          focusedItem={focusedItem}
          onActiveHeroChange={setCurrentHero}
          emptyFallback={<HomeHeroEmpty />}
          onPlay={(seriesId) =>
            navigate({ to: '/watch/$seriesId', params: { seriesId } })
          }
        />

        {/* Content Carousel Rows */}
        <div className="relative z-30 pb-20 -mt-10 space-y-4">
          {carouselRows.map((row, idx) => (
            <HomeCarouselRow
              key={row.id}
              row={row}
              rowIndex={idx + 1}
              focusedRow={focusedRow}
              focusedItem={focusedItem}
              isSpatialMode={isSpatialMode}
            />
          ))}
          {recentlyAddedEpisodes.length > 0 && (
            <RecentlyAddedEpisodesRow episodes={recentlyAddedEpisodes} />
          )}
        </div>
      </div>

      <PublicFooter />
    </div>
  );
}
