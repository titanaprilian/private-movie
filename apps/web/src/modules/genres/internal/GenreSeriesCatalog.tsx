import { useCallback, useEffect, useRef, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from '@tanstack/react-router';
import {
  episodeBadge,
  FeaturedHeroSlider,
  featuredSeriesQueryOptions,
  fetchRecentEpisodes,
  fetchSeries,
  HeroSliderSkeleton,
  mapHeroToHeroItem,
  RecentEpisodeCard,
  resolveEpisodeThumbnail,
  SeriesPosterCard,
  type MediaRecentEpisodeItem,
  type SeriesItem,
} from '@/modules/videos';
import { PublicFooter, PublicNavbar } from '@/modules/navigation';
import { ChunkyButton } from '@/components/ui/chunky-button';
import { formatSlugFallback } from '@/lib/utils';
import { ChunkyCard } from '@/components/ui/chunky-card';
import { ChunkySkeleton } from '@/components/ui/chunky-skeleton';
import {
  ChunkyTabs,
  ChunkyTabsList,
  ChunkyTabsTrigger,
} from '@/components/ui/chunky-tabs';
import { genresQueryOptions } from './api';
import {
  GENRE_CATALOG_PAGE_LIMIT,
  type GenreCatalogFilter,
  type GenreSeriesCatalogProps,
} from './types';

export { GENRE_CATALOG_PAGE_LIMIT };

type CatalogSeriesItem = SeriesItem & { rating?: string | null };

const airDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

function formatRating(rating?: string | null): string | undefined {
  if (rating == null || rating === '') return undefined;
  const parsed = Number(rating);
  if (!Number.isFinite(parsed)) return rating;
  return parsed.toFixed(1);
}

function formatAirDate(airDate?: string | null): string | undefined {
  if (!airDate) return undefined;
  const date = new Date(airDate);
  if (Number.isNaN(date.getTime())) return undefined;
  return airDateFormatter.format(date);
}

function getSubtitle(filter: GenreCatalogFilter, hasGenre: boolean): string {
  if (hasGenre) {
    if (filter === 'ongoing') return 'Currently airing series in this genre.';
    if (filter === 'recent') return 'Recently added episodes in this genre.';
    return 'Browse every series in this genre.';
  }
  if (filter === 'ongoing') return 'Currently airing series.';
  if (filter === 'recent') return 'Recently added episodes.';
  return 'Browse every series in the catalog.';
}

function getEmptyMessage(
  filter: GenreCatalogFilter,
  genreName?: string
): string {
  if (genreName) {
    if (filter === 'ongoing') return `No ongoing series found in ${genreName}.`;
    if (filter === 'recent') return `No recent episodes found in ${genreName}.`;
    return `No series found in ${genreName}.`;
  }
  if (filter === 'ongoing') return 'No ongoing series found.';
  if (filter === 'recent') return 'No recent episodes found.';
  return 'No series found.';
}

function CatalogGridSkeleton({
  isRecent,
  count,
  compact = false,
  className = 'mt-6',
}: {
  isRecent: boolean;
  count: number;
  compact?: boolean;
  className?: string;
}) {
  if (isRecent) {
    return (
      <div
        className={`${className} grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4`}
      >
        {Array.from({ length: count }).map((_, index) => (
          <div
            key={index}
            data-testid="episode-card-skeleton"
            className="overflow-hidden rounded-2xl border-2 border-b-4 border-[var(--border)] bg-[var(--surface)]"
          >
            <ChunkySkeleton className="aspect-video w-full rounded-2xl border-0" />
            <div className={compact ? 'p-3' : 'space-y-2 p-3'}>
              <ChunkySkeleton className="h-4 w-3/4 rounded-2xl" />
              {!compact && <ChunkySkeleton className="h-3 w-1/2 rounded-2xl" />}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      className={`${className} grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8 gap-4`}
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          data-testid="series-card-skeleton"
          className="overflow-hidden rounded-2xl border-2 border-b-4 border-[var(--border)] bg-[var(--surface)]"
        >
          <ChunkySkeleton className="aspect-[2/3] w-full rounded-2xl border-0" />
          <div className={compact ? 'p-3' : 'space-y-2 p-3'}>
            <ChunkySkeleton className="h-4 w-3/4 rounded-2xl" />
            {!compact && <ChunkySkeleton className="h-3 w-1/2 rounded-2xl" />}
          </div>
        </div>
      ))}
    </div>
  );
}

function RecentEpisodesGrid({
  items,
  onSelect,
}: {
  items: MediaRecentEpisodeItem[];
  onSelect: (args: { episodeId: string; seriesId: string }) => void;
}) {
  return (
    <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
      {items.map((ep) => (
        <RecentEpisodeCard
          key={ep.id}
          episodeId={ep.id}
          seriesId={ep.series.id}
          title={ep.title}
          seriesTitle={ep.series.title}
          thumbnailUrl={resolveEpisodeThumbnail(ep)}
          badgeLabel={episodeBadge(ep.season.seasonNumber, ep.order)}
          airDateLabel={formatAirDate(ep.airDate)}
          className="w-full"
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

function SeriesCatalogGrid({
  items,
  onSelect,
}: {
  items: CatalogSeriesItem[];
  onSelect: (seriesId: string) => void;
}) {
  return (
    <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8 gap-4">
      {items.map((item) => (
        <div
          key={item.id}
          className="min-w-0 [&>[data-testid='series-card']]:w-full"
        >
          <SeriesPosterCard
            seriesId={item.id}
            title={item.title}
            posterUrl={
              item.posterUrl ||
              'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?q=80&w=800&auto=format&fit=crop'
            }
            type={item.type ?? 'tv'}
            seasonsCount={
              typeof (item as { seasonsCount?: number | null }).seasonsCount ===
              'number'
                ? (item as { seasonsCount?: number | null }).seasonsCount
                : undefined
            }
            rating={formatRating(item.rating)}
            onSelect={onSelect}
          />
        </div>
      ))}
    </div>
  );
}

function getErrorMessage(isRecent: boolean): string {
  return isRecent
    ? 'Failed to load recent episodes. Please try again.'
    : 'Failed to load series. Please try again.';
}

function useGenreFeaturedHero(slug?: string) {
  const hasGenre = Boolean(slug);
  const featuredQuery = useQuery({
    ...featuredSeriesQueryOptions(slug),
    enabled: hasGenre,
  });
  const heroes = hasGenre
    ? (featuredQuery.data ?? []).map(mapHeroToHeroItem)
    : [];
  const hasHeroArea =
    hasGenre &&
    (featuredQuery.isPending || (!featuredQuery.isError && heroes.length > 0));
  return {
    isPending: hasGenre && featuredQuery.isPending,
    isError: hasGenre && featuredQuery.isError,
    heroes,
    contentClassName: hasHeroArea
      ? 'flex-1 w-full px-8 md:px-16 py-8'
      : 'flex-1 w-full px-8 md:px-16 py-8 pt-24',
  };
}

function GenreFeaturedHero({
  slug,
  isPending,
  isError,
  heroes,
  onPlay,
}: {
  slug: string;
  isPending: boolean;
  isError: boolean;
  heroes: ReturnType<typeof mapHeroToHeroItem>[];
  onPlay: (seriesId: string) => void;
}) {
  if (isPending) {
    return <HeroSliderSkeleton />;
  }
  if (isError || heroes.length === 0) {
    return null;
  }
  return <FeaturedHeroSlider key={slug} heroes={heroes} onPlay={onPlay} />;
}

function getNextPageParam(lastPage: {
  meta: { page: number; limit: number; total: number };
}) {
  return lastPage.meta.page * lastPage.meta.limit < lastPage.meta.total
    ? lastPage.meta.page + 1
    : undefined;
}

function useCatalogInfiniteScroll({
  slug,
  filter,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
}: {
  slug?: string;
  filter: GenreCatalogFilter;
  fetchNextPage: () => Promise<{ isError: boolean }>;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
}) {
  const [isNextPageError, setIsNextPageError] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsNextPageError(false);
  }, [slug, filter]);

  const handleFetchNextPage = useCallback(() => {
    setIsNextPageError(false);
    void fetchNextPage().then(
      (result) => {
        if (result.isError) {
          setIsNextPageError(true);
        }
      },
      () => {
        setIsNextPageError(true);
      }
    );
  }, [fetchNextPage]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasNextPage || isFetchingNextPage || isNextPageError) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          handleFetchNextPage();
        }
      },
      { rootMargin: '400px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, isNextPageError, handleFetchNextPage]);

  return { sentinelRef, isNextPageError, handleFetchNextPage };
}

function useTabTransitionSkeleton(
  transitionKey: string,
  {
    isPending,
    isFetching,
    isFetchingNextPage,
  }: {
    isPending: boolean;
    isFetching: boolean;
    isFetchingNextPage: boolean;
  }
): boolean {
  const [prevTransitionKey, setPrevTransitionKey] = useState(transitionKey);
  const [isTabRefetching, setIsTabRefetching] = useState(false);

  if (transitionKey !== prevTransitionKey) {
    setPrevTransitionKey(transitionKey);
    setIsTabRefetching(true);
  }

  useEffect(() => {
    if (isTabRefetching && !isFetching) {
      setIsTabRefetching(false);
    }
  }, [isTabRefetching, isFetching]);

  return isPending || (isTabRefetching && isFetching && !isFetchingNextPage);
}

function useCatalogQueries(
  slug: string | undefined,
  filter: GenreCatalogFilter
) {
  const isRecentTab = filter === 'recent';
  const genreParam = slug ? { genre: slug } : {};

  const seriesQuery = useInfiniteQuery({
    queryKey: slug
      ? ['series', 'infinite', { genre: slug, filter }]
      : ['series', 'infinite', { filter }],
    queryFn: ({ pageParam = 1 }) =>
      fetchSeries({
        ...genreParam,
        filter: filter === 'ongoing' ? 'ongoing' : 'all',
        page: pageParam,
        limit: GENRE_CATALOG_PAGE_LIMIT,
      }),
    initialPageParam: 1,
    getNextPageParam,
    enabled: !isRecentTab,
  });

  const recentQuery = useInfiniteQuery({
    queryKey: slug
      ? ['episodes', 'recent', 'infinite', { genre: slug }]
      : ['episodes', 'recent', 'infinite'],
    queryFn: ({ pageParam = 1 }) =>
      fetchRecentEpisodes({
        ...genreParam,
        page: pageParam,
        limit: GENRE_CATALOG_PAGE_LIMIT,
      }),
    initialPageParam: 1,
    getNextPageParam,
    enabled: isRecentTab,
  });

  const seriesPages = seriesQuery.data?.pages ?? [];
  const seriesItems = seriesPages.flatMap(
    (page) => page.series as CatalogSeriesItem[]
  );
  const recentPages = recentQuery.data?.pages ?? [];
  const recentItems = recentPages.flatMap(
    (page) => page.episodes as MediaRecentEpisodeItem[]
  );
  const total = isRecentTab
    ? (recentPages[0]?.meta.total ?? 0)
    : (seriesPages[0]?.meta.total ?? 0);
  const hasLoadedPages = isRecentTab
    ? recentItems.length > 0
    : seriesItems.length > 0;

  return {
    isRecentTab,
    activeQuery: isRecentTab ? recentQuery : seriesQuery,
    seriesItems,
    recentItems,
    total,
    hasLoadedPages,
  };
}

const CATALOG_ANCHOR_ID = 'catalog';

function useScrollToCatalogAnchor(isHeroPending: boolean) {
  const hash = useLocation({ select: (location) => location.hash });
  useEffect(() => {
    if (hash !== CATALOG_ANCHOR_ID || isHeroPending) return;
    document
      .getElementById(CATALOG_ANCHOR_ID)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash, isHeroPending]);
}

export function GenreSeriesCatalog({
  slug,
  filter,
  onFilterChange,
}: GenreSeriesCatalogProps) {
  const navigate = useNavigate();
  const hasGenre = Boolean(slug);
  const { data: genres = [] } = useQuery({
    ...genresQueryOptions(),
    enabled: hasGenre,
  });
  const genreName = slug
    ? (genres.find((genre) => genre.slug === slug)?.name ??
      formatSlugFallback(slug))
    : undefined;
  const heading = genreName ?? 'Browse Catalog';

  const featuredHero = useGenreFeaturedHero(slug);
  useScrollToCatalogAnchor(Boolean(slug) && featuredHero.isPending);

  const {
    isRecentTab,
    activeQuery,
    seriesItems,
    recentItems,
    total,
    hasLoadedPages,
  } = useCatalogQueries(slug, filter);

  const {
    isPending,
    isFetching,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = activeQuery;

  const showSkeleton = useTabTransitionSkeleton(
    `${slug ?? 'browse'}:${filter}`,
    {
      isPending,
      isFetching,
      isFetchingNextPage,
    }
  );

  const { sentinelRef, isNextPageError, handleFetchNextPage } =
    useCatalogInfiniteScroll({
      slug,
      filter,
      fetchNextPage,
      hasNextPage,
      isFetchingNextPage,
    });

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      <PublicNavbar />
      {slug && (
        <GenreFeaturedHero
          slug={slug}
          isPending={featuredHero.isPending}
          isError={featuredHero.isError}
          heroes={featuredHero.heroes}
          onPlay={(seriesId) =>
            navigate({ to: '/watch/$seriesId', params: { seriesId } })
          }
        />
      )}
      <div
        id={CATALOG_ANCHOR_ID}
        className={`scroll-mt-20 ${featuredHero.contentClassName}`}
      >
        <h1 className="text-2xl md:text-3xl font-display font-extrabold">
          {heading}
        </h1>
        <p className="mt-1 text-sm font-sans font-semibold text-[var(--muted)]">
          {getSubtitle(filter, hasGenre)}
        </p>

        <ChunkyTabs
          value={filter}
          onValueChange={(value) => {
            if (value !== filter) {
              onFilterChange(value as GenreCatalogFilter);
            }
          }}
          className="mt-5"
        >
          <ChunkyTabsList aria-label="Filter series by status">
            <ChunkyTabsTrigger value="all">All Series</ChunkyTabsTrigger>
            <ChunkyTabsTrigger value="ongoing">Ongoing</ChunkyTabsTrigger>
            <ChunkyTabsTrigger value="recent">Recently Added</ChunkyTabsTrigger>
          </ChunkyTabsList>
        </ChunkyTabs>

        <div className="min-h-[60vh]">
          {showSkeleton ? (
            <CatalogGridSkeleton
              isRecent={isRecentTab}
              count={isRecentTab ? 10 : 12}
            />
          ) : isError && !hasLoadedPages ? (
            <ChunkyCard className="mt-6 p-8 text-center">
              <p className="text-sm text-[var(--muted)]">
                {getErrorMessage(isRecentTab)}
              </p>
              <ChunkyButton
                type="button"
                onClick={() => void refetch()}
                className="mt-4"
              >
                Retry
              </ChunkyButton>
            </ChunkyCard>
          ) : total === 0 ? (
            <ChunkyCard className="mt-6 p-8 text-center">
              <p className="text-sm text-[var(--muted)]">
                {getEmptyMessage(filter, genreName)}
              </p>
              {filter !== 'all' && (
                <ChunkyButton
                  type="button"
                  onClick={() => onFilterChange('all')}
                  className="mt-4"
                >
                  Show All Series
                </ChunkyButton>
              )}
            </ChunkyCard>
          ) : (
            <>
              {isRecentTab ? (
                <RecentEpisodesGrid
                  items={recentItems}
                  onSelect={({ episodeId, seriesId }) =>
                    navigate({
                      to: '/watch/$seriesId',
                      params: { seriesId },
                      search: { ep: episodeId },
                    })
                  }
                />
              ) : (
                <SeriesCatalogGrid
                  items={seriesItems}
                  onSelect={(seriesId) =>
                    navigate({ to: '/watch/$seriesId', params: { seriesId } })
                  }
                />
              )}

              <div
                ref={sentinelRef}
                data-testid="infinite-sentinel"
                className="h-4 w-full"
              />

              {isFetchingNextPage && (
                <CatalogGridSkeleton
                  isRecent={isRecentTab}
                  count={isRecentTab ? 5 : 6}
                  compact
                  className="mt-2"
                />
              )}

              {isNextPageError && (
                <div className="mt-4 text-center">
                  <ChunkyButton
                    type="button"
                    variant="outline"
                    onClick={handleFetchNextPage}
                  >
                    Retry
                  </ChunkyButton>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      <PublicFooter />
    </div>
  );
}
