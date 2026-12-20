import { renderWithProviders, screen, waitFor } from '../../utils';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import {
  createRouter,
  createMemoryHistory,
  RouterProvider,
} from '@tanstack/react-router';
import { act } from '@testing-library/react';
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

interface CapturedSeriesRequest {
  hasGenre: boolean;
  genre: string | null;
  filter: string | null;
  page: string | null;
  limit: string | null;
}

interface CapturedRecentRequest {
  hasGenre: boolean;
  genre: string | null;
  page: string | null;
  limit: string | null;
}

function installFetchMock(
  handleSeries: (req: CapturedSeriesRequest) => unknown,
  handleRecent?: (req: CapturedRecentRequest) => unknown
) {
  const seriesRequests: CapturedSeriesRequest[] = [];
  const recentRequests: CapturedRecentRequest[] = [];
  const featuredRequests: string[] = [];

  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    if (url.includes('/api/genres')) {
      return new Response(
        JSON.stringify({
          data: [{ id: 'g-1', name: 'Korean Drama', slug: 'korean-drama' }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/api/series/featured')) {
      featuredRequests.push(url);
      return new Response(JSON.stringify({ data: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/api/episodes/recent')) {
      const parsed = new URL(url, 'http://localhost');
      const captured: CapturedRecentRequest = {
        hasGenre: parsed.searchParams.has('genre'),
        genre: parsed.searchParams.get('genre'),
        page: parsed.searchParams.get('page'),
        limit: parsed.searchParams.get('limit'),
      };
      recentRequests.push(captured);
      const body = handleRecent
        ? handleRecent(captured)
        : makeRecentPage([], 1, 20, 0);
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/api/series')) {
      const parsed = new URL(url, 'http://localhost');
      const captured: CapturedSeriesRequest = {
        hasGenre: parsed.searchParams.has('genre'),
        genre: parsed.searchParams.get('genre'),
        filter: parsed.searchParams.get('filter'),
        page: parsed.searchParams.get('page'),
        limit: parsed.searchParams.get('limit'),
      };
      seriesRequests.push(captured);
      return new Response(JSON.stringify(handleSeries(captured)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ data: null }), { status: 200 });
  });

  return { seriesRequests, recentRequests, featuredRequests };
}

function buildRouter(initialEntry: string) {
  const history = createMemoryHistory({ initialEntries: [initialEntry] });
  return createRouter({ routeTree, history });
}

describe('Cross-genre catalog route (/browse)', () => {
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

  it('renders Browse Catalog with pt-24, no hero slider, and omits genre param on default /browse', async () => {
    const { seriesRequests, featuredRequests } = installFetchMock(() =>
      makePage([makeSeries('s-1', { title: 'All Catalog Show' })], 1, 20, 1)
    );
    const router = buildRouter('/browse');

    renderWithProviders(<RouterProvider router={router} />);

    const heading = await screen.findByRole('heading', {
      level: 1,
      name: 'Browse Catalog',
    });
    expect(heading.parentElement).toHaveClass('pt-24');
    expect(
      screen.getByText('Browse every series in the catalog.')
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'All Series' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(await screen.findByText('All Catalog Show')).toBeInTheDocument();

    expect(screen.queryByTestId('hero-slider')).not.toBeInTheDocument();
    expect(screen.queryByTestId('hero-skeleton')).not.toBeInTheDocument();
    expect(featuredRequests).toHaveLength(0);
    expect(seriesRequests).toHaveLength(1);
    expect(seriesRequests[0]).toMatchObject({
      hasGenre: false,
      genre: null,
      page: '1',
      limit: '20',
    });
  });

  it('loads ongoing series without genre param on /browse?filter=ongoing', async () => {
    const { seriesRequests, featuredRequests } = installFetchMock(() =>
      makePage([makeSeries('s-on', { title: 'Ongoing Show' })], 1, 20, 1)
    );
    const router = buildRouter('/browse?filter=ongoing');

    renderWithProviders(<RouterProvider router={router} />);

    expect(await screen.findByText('Ongoing Show')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Ongoing' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByText('Currently airing series.')).toBeInTheDocument();
    expect(featuredRequests).toHaveLength(0);
    expect(seriesRequests[0]).toMatchObject({
      hasGenre: false,
      genre: null,
      filter: 'ongoing',
      page: '1',
      limit: '20',
    });
  });

  it('loads cross-genre recent episodes without genre param or hero slider on /browse?filter=recent', async () => {
    const { recentRequests, featuredRequests } = installFetchMock(
      () => makePage([], 1, 20, 0),
      () =>
        makeRecentPage(
          [makeRecentEpisode('ep-1', { title: 'Cross-Genre Episode' })],
          1,
          20,
          1
        )
    );
    const router = buildRouter('/browse?filter=recent');

    renderWithProviders(<RouterProvider router={router} />);

    expect(await screen.findByText('Cross-Genre Episode')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Recently Added' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByText('Recently added episodes.')).toBeInTheDocument();
    expect(screen.queryByTestId('hero-slider')).not.toBeInTheDocument();
    expect(screen.queryByTestId('hero-skeleton')).not.toBeInTheDocument();
    expect(featuredRequests).toHaveLength(0);
    expect(recentRequests).toHaveLength(1);
    expect(recentRequests[0]).toMatchObject({
      hasGenre: false,
      genre: null,
      page: '1',
      limit: '20',
    });
  });

  it('shows cross-genre empty state copy on recent tab without referencing a genre', async () => {
    installFetchMock(
      () => makePage([], 1, 20, 0),
      () => makeRecentPage([], 1, 20, 0)
    );
    const router = buildRouter('/browse?filter=recent');

    renderWithProviders(<RouterProvider router={router} />);

    expect(
      await screen.findByText('No recent episodes found.')
    ).toBeInTheDocument();
  });

  it('uses resetScroll: false and replace: true when switching tabs on /browse', async () => {
    installFetchMock(
      (req) =>
        req.filter === 'ongoing'
          ? makePage([makeSeries('s-on', { title: 'Ongoing Show' })], 1, 20, 1)
          : makePage([makeSeries('s-1', { title: 'All Show' })], 1, 20, 1),
      () =>
        makeRecentPage(
          [makeRecentEpisode('ep-1', { title: 'Recent Ep' })],
          1,
          20,
          1
        )
    );
    const router = buildRouter('/browse');
    const navigateSpy = vi.spyOn(router, 'navigate');
    const { user } = renderWithProviders(<RouterProvider router={router} />);

    await screen.findByText('All Show');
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

  it('shows CatalogGridSkeleton when switching back to a cached tab while refetching', async () => {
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

    const router = buildRouter('/browse');
    const { user } = renderWithProviders(<RouterProvider router={router} />);

    await screen.findByText('All Hit');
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
  });
});
