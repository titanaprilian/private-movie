import { renderWithProviders, screen, waitFor, within } from '../../utils';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import {
  createRouter,
  createMemoryHistory,
  RouterProvider,
} from '@tanstack/react-router';
import { act } from '@testing-library/react';
import { focusManager } from '@tanstack/react-query';
import { routeTree } from '@/routeTree.gen';
import { setAccessToken } from '@/lib/api';

function makeSeries(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    sourceUrl: 'https://example.com/source',
    source: 'otakudesu',
    title: `Series ${id}`,
    type: 'tv',
    description: `Description for ${id}`,
    posterUrl: `https://example.com/poster-${id}.jpg`,
    rating: '8.5',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeRecentEpisode(
  id: string,
  overrides: Record<string, unknown> = {}
) {
  return {
    id,
    title: `Episode ${id}`,
    order: 3,
    thumbnailUrl: `https://example.com/thumb-${id}.jpg`,
    airDate: '2026-12-08T00:00:00.000Z',
    createdAt: '2026-12-08T00:00:00.000Z',
    season: {
      id: `season-${id}`,
      seasonNumber: 1,
      title: 'Season 1',
    },
    series: {
      id: `series-${id}`,
      title: `Series for ${id}`,
      posterUrl: `https://example.com/poster-${id}.jpg`,
      backdropUrl: `https://example.com/backdrop-${id}.jpg`,
      type: 'tv',
      rating: '8.5',
    },
    videoSources: [],
    ...overrides,
  };
}

function makePage(
  items: unknown[],
  page: number,
  limit: number,
  total: number
) {
  return { data: { series: items, meta: { total, page, limit } } };
}

function makeRecentPage(
  items: unknown[],
  page: number,
  limit: number,
  total: number
) {
  return { data: { episodes: items, meta: { total, page, limit } } };
}

const genresPayload = {
  data: [
    { id: 'g-1', name: 'Korean Drama', slug: 'korean-drama' },
    { id: 'g-2', name: 'Anime', slug: 'anime' },
  ],
};

function makeFeaturedHero(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    title: `Featured ${id}`,
    description: `Synopsis for ${id}`,
    posterUrl: `https://example.com/poster-${id}.jpg`,
    backdropUrl: `https://example.com/backdrop-${id}.jpg`,
    logoUrl: null,
    type: 'tv',
    rating: '9.1',
    seasonsCount: 2,
    episodesCount: 16,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    genres: [{ id: 'g-1', name: 'Korean Drama', slug: 'korean-drama' }],
    tags: ['Drama', 'Romance'],
    ...overrides,
  };
}

interface CapturedSeriesRequest {
  genre: string | null;
  filter: string | null;
  page: string | null;
  limit: string | null;
}

interface CapturedFeaturedRequest {
  genre: string | null;
}

interface CapturedRecentRequest {
  genre: string | null;
  page: string | null;
  limit: string | null;
}

function installFetchMock(
  handleSeries: (req: CapturedSeriesRequest) => unknown,
  handleRecent?: (
    req: CapturedRecentRequest
  ) => { status?: number; body: unknown } | unknown,
  handleFeatured?: (
    req: CapturedFeaturedRequest
  ) =>
    | Promise<{ status?: number; body: unknown } | unknown>
    | { status?: number; body: unknown }
    | unknown
) {
  const requests: CapturedSeriesRequest[] = [];
  const featuredRequests: CapturedFeaturedRequest[] = [];
  const recentRequests: CapturedRecentRequest[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    if (url.includes('/api/genres')) {
      return new Response(JSON.stringify(genresPayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/api/episodes/recent')) {
      const parsed = new URL(url, 'http://localhost');
      const captured: CapturedRecentRequest = {
        genre: parsed.searchParams.get('genre'),
        page: parsed.searchParams.get('page'),
        limit: parsed.searchParams.get('limit'),
      };
      recentRequests.push(captured);
      if (handleRecent) {
        const result = handleRecent(captured);
        if (
          result &&
          typeof result === 'object' &&
          'body' in result &&
          'status' in result
        ) {
          const typed = result as { status: number; body: unknown };
          return new Response(JSON.stringify(typed.body), {
            status: typed.status,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(JSON.stringify(result), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(makeRecentPage([], 1, 20, 0)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/api/series/featured')) {
      const parsed = new URL(url, 'http://localhost');
      const captured: CapturedFeaturedRequest = {
        genre: parsed.searchParams.get('genre'),
      };
      featuredRequests.push(captured);
      if (handleFeatured) {
        const result = await handleFeatured(captured);
        if (
          result &&
          typeof result === 'object' &&
          'body' in result &&
          'status' in result
        ) {
          const typed = result as { status: number; body: unknown };
          return new Response(JSON.stringify(typed.body), {
            status: typed.status,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(JSON.stringify(result), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ data: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/api/series')) {
      const parsed = new URL(url, 'http://localhost');
      const captured: CapturedSeriesRequest = {
        genre: parsed.searchParams.get('genre'),
        filter: parsed.searchParams.get('filter'),
        page: parsed.searchParams.get('page'),
        limit: parsed.searchParams.get('limit'),
      };
      requests.push(captured);
      return new Response(JSON.stringify(handleSeries(captured)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ data: null }), { status: 200 });
  });
  return { requests, featuredRequests, recentRequests };
}

function buildRouter(initialEntry: string | string[]) {
  const initialEntries = Array.isArray(initialEntry)
    ? initialEntry
    : [initialEntry];
  const history = createMemoryHistory({ initialEntries });
  return createRouter({ routeTree, history });
}

describe('Genre catalog route (/genres/$slug)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setAccessToken('mock-access-token');
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the dedicated catalog instead of CinematicHome, with genre header, tabs, and series grid', async () => {
    installFetchMock(() =>
      makePage([makeSeries('s-1', { title: 'Queen of Tears' })], 1, 20, 1)
    );
    const router = buildRouter('/genres/korean-drama');

    renderWithProviders(<RouterProvider router={router} />);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Korean Drama' })
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'All Series' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByRole('tab', { name: 'Ongoing' })).toHaveAttribute(
      'aria-selected',
      'false'
    );
    expect(screen.getByRole('tab', { name: 'Recently Added' })).toHaveAttribute(
      'aria-selected',
      'false'
    );
    expect(await screen.findByText('Queen of Tears')).toBeInTheDocument();

    // No homepage hero slider, carousels, or recently added episodes row.
    expect(screen.queryByText('Top Rated')).not.toBeInTheDocument();
    expect(
      screen.queryByText(/recently added episodes/i)
    ).not.toBeInTheDocument();
  });

  it('syncs the Ongoing tab to search params and refetches with filter=ongoing', async () => {
    const { requests } = installFetchMock((req) =>
      req.filter === 'ongoing'
        ? makePage(
            [makeSeries('s-ongoing', { title: 'Ongoing Hit' })],
            1,
            20,
            1
          )
        : makePage([makeSeries('s-1', { title: 'Catalog Hit' })], 1, 20, 1)
    );
    const router = buildRouter('/genres/korean-drama');
    const { user } = renderWithProviders(<RouterProvider router={router} />);

    await screen.findByText('Catalog Hit');
    await user.click(screen.getByRole('tab', { name: 'Ongoing' }));

    await waitFor(() => {
      expect(router.state.location.search).toMatchObject({ filter: 'ongoing' });
    });
    expect(screen.getByRole('tab', { name: 'Ongoing' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(await screen.findByText('Ongoing Hit')).toBeInTheDocument();
    expect(
      requests.some((r) => r.filter === 'ongoing' && r.genre === 'korean-drama')
    ).toBe(true);
  });

  it('restores the Ongoing filter from a shareable URL on direct navigation', async () => {
    installFetchMock(() =>
      makePage([makeSeries('s-ongoing', { title: 'Ongoing Hit' })], 1, 20, 1)
    );
    const router = buildRouter('/genres/korean-drama?filter=ongoing');

    renderWithProviders(<RouterProvider router={router} />);

    expect(await screen.findByText('Ongoing Hit')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Ongoing' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });

  it('links series cards to the watch page', async () => {
    installFetchMock(() =>
      makePage([makeSeries('s-1', { title: 'Queen of Tears' })], 1, 20, 1)
    );
    const router = buildRouter('/genres/korean-drama');

    renderWithProviders(<RouterProvider router={router} />);

    const card = await screen.findByTestId('series-card');
    expect(card).toHaveAttribute('data-series-id', 's-1');
    expect(
      within(card as HTMLElement).getByText('Queen of Tears')
    ).toBeInTheDocument();
  });

  it('shows an empty state with a Show All Series action that resets the filter', async () => {
    installFetchMock((req) =>
      req.filter === 'ongoing'
        ? makePage([], 1, 20, 0)
        : makePage([makeSeries('s-1', { title: 'Catalog Hit' })], 1, 20, 1)
    );
    const router = buildRouter('/genres/korean-drama?filter=ongoing');
    const { user } = renderWithProviders(<RouterProvider router={router} />);

    expect(
      await screen.findByText(/no ongoing series found/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Show All Series' }));

    await waitFor(() => {
      expect(router.state.location.search).toMatchObject({ filter: 'all' });
    });
    expect(await screen.findByText('Catalog Hit')).toBeInTheDocument();
  });

  it('keeps browser history entries when switching filters', async () => {
    installFetchMock(() =>
      makePage([makeSeries('s-1', { title: 'Catalog Hit' })], 1, 20, 1)
    );
    const router = buildRouter(['/', '/genres/korean-drama']);
    const { user } = renderWithProviders(<RouterProvider router={router} />);
    await screen.findByText('Catalog Hit');

    // Filter switches use replace navigation so back returns to the previous page, not a filter step.
    await user.click(screen.getByRole('tab', { name: 'Ongoing' }));
    await waitFor(() => {
      expect(router.state.location.search).toMatchObject({ filter: 'ongoing' });
    });

    await act(async () => {
      router.history.back();
    });
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/');
    });
  });

  it('switches to Recently Added tab, syncs ?filter=recent, and formats airDate', async () => {
    const { recentRequests } = installFetchMock(
      () => makePage([makeSeries('s-1', { title: 'Catalog Hit' })], 1, 20, 1),
      () =>
        makeRecentPage(
          [
            makeRecentEpisode('ep-1', {
              title: 'Pilot Episode',
              airDate: '2026-12-08T00:00:00.000Z',
              season: { id: 'se-1', seasonNumber: 2, title: 'Season 2' },
              order: 5,
            }),
            makeRecentEpisode('ep-2', {
              title: 'No Date Episode',
              airDate: null,
              season: { id: 'se-2', seasonNumber: null, title: null },
              order: 7,
            }),
          ],
          1,
          20,
          2
        )
    );

    const router = buildRouter('/genres/korean-drama');
    const { user } = renderWithProviders(<RouterProvider router={router} />);

    await screen.findByText('Catalog Hit');
    await user.click(screen.getByRole('tab', { name: 'Recently Added' }));

    await waitFor(() => {
      expect(router.state.location.search).toMatchObject({ filter: 'recent' });
    });

    expect(await screen.findByText('Pilot Episode')).toBeInTheDocument();
    expect(screen.getByText('S2 E5')).toBeInTheDocument();
    expect(screen.getByText('Dec 8, 2026')).toBeInTheDocument();
    expect(screen.getByText('No Date Episode')).toBeInTheDocument();
    expect(screen.getByText('EP 7')).toBeInTheDocument();
    expect(
      recentRequests.some(
        (r) => r.genre === 'korean-drama' && r.page === '1' && r.limit === '20'
      )
    ).toBe(true);
  });

  it('loads the next page of recent episodes on infinite scroll and retries failed next page', async () => {
    let intersectionCallback: IntersectionObserverCallback | null = null;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: IntersectionObserverCallback) {
          intersectionCallback = callback;
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );

    let page2Attempts = 0;
    const { recentRequests } = installFetchMock(
      () => makePage([], 1, 20, 0),
      (req) => {
        if (req.page === '2') {
          page2Attempts++;
          if (page2Attempts === 1) {
            return {
              status: 500,
              body: { error: { message: 'Temporary error' } },
            };
          }
          return makeRecentPage(
            [makeRecentEpisode('ep-21', { title: 'Page 2 Episode' })],
            2,
            20,
            21
          );
        }
        return makeRecentPage(
          [makeRecentEpisode('ep-1', { title: 'Page 1 Episode' })],
          1,
          20,
          21
        );
      }
    );

    const router = buildRouter('/genres/korean-drama?filter=recent');
    const { user } = renderWithProviders(<RouterProvider router={router} />);

    expect(await screen.findByText('Page 1 Episode')).toBeInTheDocument();

    act(() => {
      intersectionCallback?.(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver
      );
    });

    const retryButton = await screen.findByRole('button', { name: 'Retry' });
    await user.click(retryButton);

    expect(await screen.findByText('Page 2 Episode')).toBeInTheDocument();
    expect(
      recentRequests.some(
        (r) => r.genre === 'korean-drama' && r.page === '2' && r.limit === '20'
      )
    ).toBe(true);
  });

  it('shows empty state on recent tab and resets to All Series', async () => {
    installFetchMock(
      () => makePage([makeSeries('s-1', { title: 'Catalog Hit' })], 1, 20, 1),
      () => makeRecentPage([], 1, 20, 0)
    );
    const router = buildRouter('/genres/korean-drama?filter=recent');
    const { user } = renderWithProviders(<RouterProvider router={router} />);

    expect(
      await screen.findByText(/no recent episodes found/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Show All Series' }));
    await waitFor(() => {
      expect(router.state.location.search).toMatchObject({ filter: 'all' });
    });
    expect(await screen.findByText('Catalog Hit')).toBeInTheDocument();
  });

  it('shows error state with retry on initial recent episodes failure', async () => {
    let attempts = 0;
    installFetchMock(
      () => makePage([], 1, 20, 0),
      () => {
        attempts++;
        if (attempts === 1) {
          return {
            status: 500,
            body: { error: { message: 'Server exploded' } },
          };
        }
        return makeRecentPage(
          [makeRecentEpisode('ep-ok', { title: 'Recovered Episode' })],
          1,
          20,
          1
        );
      }
    );

    const router = buildRouter('/genres/korean-drama?filter=recent');
    const { user } = renderWithProviders(<RouterProvider router={router} />);

    expect(
      await screen.findByText(/failed to load recent episodes/i)
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Recovered Episode')).toBeInTheDocument();
  });

  it('navigates to /watch/$seriesId?ep=<episodeId> when clicking a recent episode card', async () => {
    installFetchMock(
      () => makePage([], 1, 20, 0),
      () =>
        makeRecentPage(
          [
            makeRecentEpisode('ep-42', {
              title: 'Watch Me',
              series: {
                id: 'series-99',
                title: 'Awesome Show',
                posterUrl: null,
                backdropUrl: null,
                type: 'tv',
                rating: '9.0',
              },
            }),
          ],
          1,
          20,
          1
        )
    );

    const router = buildRouter('/genres/korean-drama?filter=recent');
    const { user } = renderWithProviders(<RouterProvider router={router} />);

    const card = await screen.findByTestId('episode-card');
    await user.click(card);

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/watch/series-99');
      expect(router.state.location.search).toMatchObject({ ep: 'ep-42' });
    });
  });

  it('renders the shared FeaturedHeroSlider above the genre header and navigates to watch on Play', async () => {
    const { featuredRequests } = installFetchMock(
      () => makePage([makeSeries('s-1', { title: 'Catalog Hit' })], 1, 20, 1),
      undefined,
      () => ({
        data: [
          makeFeaturedHero('hero-1', { title: 'Crash Landing on You' }),
          makeFeaturedHero('hero-2', { title: 'Goblin' }),
        ],
      })
    );

    const router = buildRouter('/genres/korean-drama');
    const { user } = renderWithProviders(<RouterProvider router={router} />);

    const slider = await screen.findByTestId('hero-slider');
    const heading = await screen.findByRole('heading', {
      level: 1,
      name: 'Korean Drama',
    });
    expect(
      slider.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(screen.getByTestId('hero-title-text')).toHaveTextContent(
      'Crash Landing on You'
    );
    expect(featuredRequests).toEqual([{ genre: 'korean-drama' }]);
    expect(await screen.findByText('Catalog Hit')).toBeInTheDocument();

    await user.click(screen.getByTestId('hero-play'));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/watch/hero-1');
    });
  });

  it('does not refetch or reset the featured hero when switching between All Series and Ongoing tabs', async () => {
    const { featuredRequests } = installFetchMock(
      (req) =>
        req.filter === 'ongoing'
          ? makePage(
              [makeSeries('s-ongoing', { title: 'Ongoing Hit' })],
              1,
              20,
              1
            )
          : makePage([makeSeries('s-1', { title: 'Catalog Hit' })], 1, 20, 1),
      undefined,
      () => ({
        data: [
          makeFeaturedHero('hero-1', { title: 'First Hero' }),
          makeFeaturedHero('hero-2', { title: 'Second Hero' }),
        ],
      })
    );

    const router = buildRouter('/genres/korean-drama');
    const { user } = renderWithProviders(<RouterProvider router={router} />);

    await screen.findByTestId('hero-slider');
    const desktopDots = screen.getByTestId('hero-pagination-desktop');
    await user.click(
      within(desktopDots).getByRole('button', { name: 'Go to slide 2' })
    );
    expect(screen.getByTestId('hero-title-text')).toHaveTextContent(
      'Second Hero'
    );
    expect(featuredRequests).toHaveLength(1);

    await user.click(screen.getByRole('tab', { name: 'Ongoing' }));
    expect(await screen.findByText('Ongoing Hit')).toBeInTheDocument();
    expect(featuredRequests).toHaveLength(1);
    expect(screen.getByTestId('hero-title-text')).toHaveTextContent(
      'Second Hero'
    );

    await user.click(screen.getByRole('tab', { name: 'All Series' }));
    expect(await screen.findByText('Catalog Hit')).toBeInTheDocument();
    expect(featuredRequests).toHaveLength(1);
    expect(screen.getByTestId('hero-title-text')).toHaveTextContent(
      'Second Hero'
    );
  });

  it('resets hero activeIndex to 0 when navigating to a different genre slug', async () => {
    const { featuredRequests } = installFetchMock(
      () => makePage([makeSeries('s-1', { title: 'Catalog Hit' })], 1, 20, 1),
      undefined,
      (req) =>
        req.genre === 'anime'
          ? {
              data: [
                makeFeaturedHero('shared-1', { title: 'Shared Hero One' }),
                makeFeaturedHero('shared-2', { title: 'Shared Hero Two' }),
              ],
            }
          : {
              data: [
                makeFeaturedHero('shared-1', { title: 'Shared Hero One' }),
                makeFeaturedHero('shared-2', { title: 'Shared Hero Two' }),
              ],
            }
    );

    const router = buildRouter('/genres/korean-drama');
    const { user } = renderWithProviders(<RouterProvider router={router} />);

    await screen.findByTestId('hero-slider');
    const desktopDots = screen.getByTestId('hero-pagination-desktop');
    await user.click(
      within(desktopDots).getByRole('button', { name: 'Go to slide 2' })
    );
    expect(screen.getByTestId('hero-title-text')).toHaveTextContent(
      'Shared Hero Two'
    );

    await act(async () => {
      await router.navigate({
        to: '/genres/$slug',
        params: { slug: 'anime' },
        search: { filter: 'all' },
      });
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Anime' })
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(featuredRequests.some((r) => r.genre === 'anime')).toBe(true);
      expect(screen.getByTestId('hero-title-text')).toHaveTextContent(
        'Shared Hero One'
      );
    });
  });

  it('renders HeroSliderSkeleton while the featured query is pending', async () => {
    let resolveFeatured: ((value: unknown) => void) | undefined;
    const featuredPromise = new Promise((resolve) => {
      resolveFeatured = resolve;
    });

    installFetchMock(
      () => makePage([makeSeries('s-1', { title: 'Catalog Hit' })], 1, 20, 1),
      undefined,
      () => featuredPromise
    );

    const router = buildRouter('/genres/korean-drama');
    renderWithProviders(<RouterProvider router={router} />);

    expect(await screen.findByTestId('hero-skeleton')).toBeInTheDocument();
    expect(screen.queryByTestId('hero-slider')).not.toBeInTheDocument();
    expect(await screen.findByText('Catalog Hit')).toBeInTheDocument();

    resolveFeatured?.({
      data: [makeFeaturedHero('hero-1', { title: 'Loaded Hero' })],
    });

    expect(await screen.findByTestId('hero-slider')).toBeInTheDocument();
    expect(screen.queryByTestId('hero-skeleton')).not.toBeInTheDocument();
    expect(screen.getByTestId('hero-title-text')).toHaveTextContent(
      'Loaded Hero'
    );
  });

  it('hides the hero cleanly and preserves top spacing when featured returns empty array', async () => {
    installFetchMock(
      () => makePage([makeSeries('s-1', { title: 'Catalog Hit' })], 1, 20, 1),
      undefined,
      () => ({ data: [] })
    );

    const router = buildRouter('/genres/korean-drama');
    renderWithProviders(<RouterProvider router={router} />);

    const heading = await screen.findByRole('heading', {
      level: 1,
      name: 'Korean Drama',
    });
    expect(await screen.findByText('Catalog Hit')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByTestId('hero-skeleton')).not.toBeInTheDocument();
      expect(screen.queryByTestId('hero-slider')).not.toBeInTheDocument();
    });
    expect(heading.parentElement).toHaveClass('pt-24');
  });

  it('hides the hero cleanly and preserves top spacing when featured request fails', async () => {
    installFetchMock(
      () => makePage([makeSeries('s-1', { title: 'Catalog Hit' })], 1, 20, 1),
      undefined,
      () => ({
        status: 500,
        body: { error: { message: 'Featured endpoint failed' } },
      })
    );

    const router = buildRouter('/genres/korean-drama');
    renderWithProviders(<RouterProvider router={router} />);

    const heading = await screen.findByRole('heading', {
      level: 1,
      name: 'Korean Drama',
    });
    expect(await screen.findByText('Catalog Hit')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByTestId('hero-skeleton')).not.toBeInTheDocument();
      expect(screen.queryByTestId('hero-slider')).not.toBeInTheDocument();
    });
    expect(heading.parentElement).toHaveClass('pt-24');
  });

  it('navigates with resetScroll: false when switching filter tabs', async () => {
    installFetchMock(
      (req) =>
        req.filter === 'ongoing'
          ? makePage(
              [makeSeries('s-ongoing', { title: 'Ongoing Hit' })],
              1,
              20,
              1
            )
          : makePage([makeSeries('s-1', { title: 'Catalog Hit' })], 1, 20, 1),
      () =>
        makeRecentPage(
          [makeRecentEpisode('ep-1', { title: 'Recent Hit' })],
          1,
          20,
          1
        )
    );
    const router = buildRouter('/genres/korean-drama');
    const navigateSpy = vi.spyOn(router, 'navigate');
    const { user } = renderWithProviders(<RouterProvider router={router} />);

    await screen.findByText('Catalog Hit');
    navigateSpy.mockClear();

    await user.click(screen.getByRole('tab', { name: 'Ongoing' }));
    await waitFor(() => {
      expect(navigateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          search: { filter: 'ongoing' },
          replace: true,
          resetScroll: false,
        })
      );
    });

    navigateSpy.mockClear();
    await user.click(screen.getByRole('tab', { name: 'Recently Added' }));
    await waitFor(() => {
      expect(navigateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          search: { filter: 'recent' },
          replace: true,
          resetScroll: false,
        })
      );
    });

    navigateSpy.mockClear();
    await user.click(screen.getByRole('tab', { name: 'All Series' }));
    await waitFor(() => {
      expect(navigateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          search: { filter: 'all' },
          replace: true,
          resetScroll: false,
        })
      );
    });
  });

  it('shows CatalogGridSkeleton when switching back to a cached tab while refetching and keeps min-h-[60vh] on results', async () => {
    let allCalls = 0;
    let resolveRefetch: ((value: Response) => void) | undefined;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;

      if (url.includes('/api/genres')) {
        return new Response(JSON.stringify(genresPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/api/series/featured')) {
        return new Response(JSON.stringify({ data: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/api/series')) {
        const parsed = new URL(url, 'http://localhost');
        const filter = parsed.searchParams.get('filter');
        if (filter === 'ongoing') {
          return new Response(
            JSON.stringify(
              makePage(
                [makeSeries('s-ongoing', { title: 'Ongoing Hit' })],
                1,
                20,
                1
              )
            ),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        allCalls += 1;
        if (allCalls === 1) {
          return new Response(
            JSON.stringify(
              makePage([makeSeries('s-1', { title: 'All Hit' })], 1, 20, 1)
            ),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Promise<Response>((resolve) => {
          resolveRefetch = resolve;
        });
      }
      return new Response(JSON.stringify({ data: null }), { status: 200 });
    });

    const router = buildRouter('/genres/korean-drama');
    const { user } = renderWithProviders(<RouterProvider router={router} />);

    const initialCard = await screen.findByText('All Hit');
    expect(initialCard.closest('.min-h-\\[60vh\\]')).not.toBeNull();

    await user.click(screen.getByRole('tab', { name: 'Ongoing' }));
    expect(await screen.findByText('Ongoing Hit')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'All Series' }));

    expect(
      await screen.findAllByTestId('series-card-skeleton')
    ).not.toHaveLength(0);
    expect(screen.queryByText('All Hit')).not.toBeInTheDocument();

    await act(async () => {
      resolveRefetch?.(
        new Response(
          JSON.stringify(
            makePage(
              [makeSeries('s-1', { title: 'Refreshed All Hit' })],
              1,
              20,
              1
            )
          ),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    });

    expect(await screen.findByText('Refreshed All Hit')).toBeInTheDocument();
    expect(
      screen.queryByTestId('series-card-skeleton')
    ).not.toBeInTheDocument();
  });

  it('does not flash CatalogGridSkeleton on window-focus refetch', async () => {
    let seriesCalls = 0;
    let resolveFocusRefetch: ((value: Response) => void) | undefined;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;

      if (url.includes('/api/genres')) {
        return new Response(JSON.stringify(genresPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/api/series/featured')) {
        return new Response(JSON.stringify({ data: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/api/series')) {
        seriesCalls += 1;
        if (seriesCalls === 1) {
          return new Response(
            JSON.stringify(
              makePage([makeSeries('s-1', { title: 'Stable Hit' })], 1, 20, 1)
            ),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Promise<Response>((resolve) => {
          resolveFocusRefetch = resolve;
        });
      }
      return new Response(JSON.stringify({ data: null }), { status: 200 });
    });

    const router = buildRouter('/genres/korean-drama');
    renderWithProviders(<RouterProvider router={router} />);

    expect(await screen.findByText('Stable Hit')).toBeInTheDocument();

    act(() => {
      focusManager.setFocused(true);
    });

    await waitFor(() => {
      expect(seriesCalls).toBe(2);
    });

    expect(screen.getByText('Stable Hit')).toBeInTheDocument();
    expect(
      screen.queryByTestId('series-card-skeleton')
    ).not.toBeInTheDocument();

    await act(async () => {
      resolveFocusRefetch?.(
        new Response(
          JSON.stringify(
            makePage([makeSeries('s-1', { title: 'Stable Hit' })], 1, 20, 1)
          ),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    });
  });

  it('smooth-scrolls to the catalog anchor only when arriving with #catalog', async () => {
    installFetchMock(() =>
      makePage([makeSeries('s-1', { title: 'Queen of Tears' })], 1, 20, 1)
    );
    const scrollSpy = vi.fn();
    Element.prototype.scrollIntoView = scrollSpy;

    const withHash = buildRouter('/genres/korean-drama?filter=all#catalog');
    const first = renderWithProviders(<RouterProvider router={withHash} />);
    await screen.findByText('Queen of Tears');
    await waitFor(() =>
      expect(scrollSpy).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'start',
      })
    );
    expect(scrollSpy.mock.contexts[0]).toHaveProperty('id', 'catalog');
    first.unmount();

    scrollSpy.mockClear();
    const noHash = buildRouter('/genres/korean-drama');
    renderWithProviders(<RouterProvider router={noHash} />);
    await screen.findByText('Queen of Tears');
    expect(scrollSpy).not.toHaveBeenCalled();
  });
});
