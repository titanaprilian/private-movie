import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
  act,
  fireEvent,
  renderHook,
  screen,
  within,
} from '@testing-library/react';
import { renderWithProviders } from '../../utils';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
  useNavigate: () => vi.fn(),
  useRouter: () => ({ history: { canGoBack: () => false, back: () => {} } }),
  useSearch: () => ({}),
  useParams: () => ({ seriesId: 'series-1' }),
}));

import {
  SeriesWatchView,
  useWatchFloating,
  type WatchSeriesDetails,
} from '@/modules/watch';

interface MockObserverRecord {
  callback: IntersectionObserverCallback;
  options?: IntersectionObserverInit;
  observed: Element[];
  disconnect: () => void;
}

function setupIntersectionObserverMock() {
  const records: MockObserverRecord[] = [];

  class MockIntersectionObserver implements IntersectionObserver {
    readonly root: Element | Document | null;
    readonly rootMargin: string;
    readonly thresholds: ReadonlyArray<number>;
    private record: MockObserverRecord;

    constructor(
      callback: IntersectionObserverCallback,
      options?: IntersectionObserverInit
    ) {
      this.root = options?.root ?? null;
      this.rootMargin = options?.rootMargin ?? '0px';
      const t = options?.threshold ?? 0;
      this.thresholds = Array.isArray(t) ? t : [t];
      this.record = {
        callback,
        options,
        observed: [],
        disconnect: vi.fn(),
      };
      records.push(this.record);
    }

    observe(target: Element) {
      this.record.observed.push(target);
    }

    unobserve() {}

    disconnect() {
      this.record.disconnect();
    }

    takeRecords(): IntersectionObserverEntry[] {
      return [];
    }
  }

  vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);

  const trigger = (
    target: Element,
    isIntersecting: boolean,
    intersectionRatio: number
  ) => {
    act(() => {
      for (const rec of records) {
        if (rec.observed.includes(target)) {
          rec.callback(
            [
              {
                target,
                isIntersecting,
                intersectionRatio,
                boundingClientRect: target.getBoundingClientRect(),
                intersectionRect: target.getBoundingClientRect(),
                rootBounds: null,
                time: Date.now(),
              } as IntersectionObserverEntry,
            ],
            {} as IntersectionObserver
          );
        }
      }
    });
  };

  return { records, trigger };
}

const mixedSourcesSeries: WatchSeriesDetails = {
  id: 'series-1',
  title: 'Test Series',
  description: 'desc',
  type: 'tv',
  backdropUrl: null,
  posterUrl: null,
  logoUrl: null,
  isFeatured: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  rating: '8.8',
  genres: [],
  seasons: [
    {
      id: 'season-1',
      seriesId: 'series-1',
      title: 'Season 1',
      description: null,
      posterUrl: null,
      seasonNumber: 1,
      status: 'completed',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      episodes: [
        {
          id: 'ep-embed',
          title: 'Embed Episode',
          order: 1,
          seasonId: 'season-1',
          description: null,
          thumbnailUrl: 'https://images.unsplash.com/thumb-1',
          duration: '24m',
          rating: '8.8',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          videoSources: [
            {
              id: 'src-embed',
              episodeId: 'ep-embed',
              type: 'embed',
              url: 'https://embed.com/1',
              label: 'Embed Server',
              quality: '1080p',
              createdAt: '2026-01-01T00:00:00.000Z',
              updatedAt: '2026-01-01T00:00:00.000Z',
            },
          ],
        },
        {
          id: 'ep-direct',
          title: 'Direct Episode',
          order: 2,
          seasonId: 'season-1',
          description: null,
          thumbnailUrl: null,
          duration: '24m',
          rating: '8.8',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          videoSources: [
            {
              id: 'src-direct',
              episodeId: 'ep-direct',
              type: 'direct',
              url: 'https://cdn.com/stream.mp4',
              label: 'Direct Server',
              quality: '1080p',
              createdAt: '2026-01-01T00:00:00.000Z',
              updatedAt: '2026-01-01T00:00:00.000Z',
            },
          ],
        },
      ],
    },
  ],
  episodes: [],
};

describe('useWatchFloating', () => {
  beforeEach(() => {
    localStorage.removeItem('watch_player_floating');
  });

  afterEach(() => {
    localStorage.removeItem('watch_player_floating');
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('defaults to enabled (true) when localStorage key is absent', () => {
    const { result } = renderHook(() => useWatchFloating());
    expect(result.current.isFloatingEnabled).toBe(true);
  });

  it('reads persisted false preference from localStorage on mount', () => {
    localStorage.setItem('watch_player_floating', 'false');
    const { result } = renderHook(() => useWatchFloating());
    expect(result.current.isFloatingEnabled).toBe(false);
  });

  it('persists toggleFloating and disableFloating transitions to localStorage', () => {
    const { result } = renderHook(() => useWatchFloating());
    expect(result.current.isFloatingEnabled).toBe(true);

    act(() => {
      result.current.toggleFloating();
    });
    expect(result.current.isFloatingEnabled).toBe(false);
    expect(localStorage.getItem('watch_player_floating')).toBe('false');

    act(() => {
      result.current.toggleFloating();
    });
    expect(result.current.isFloatingEnabled).toBe(true);
    expect(localStorage.getItem('watch_player_floating')).toBe('true');

    act(() => {
      result.current.disableFloating();
    });
    expect(result.current.isFloatingEnabled).toBe(false);
    expect(localStorage.getItem('watch_player_floating')).toBe('false');
  });

  it('handles localStorage errors gracefully without throwing', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage disabled');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded');
    });

    const { result } = renderHook(() => useWatchFloating());
    expect(result.current.isFloatingEnabled).toBe(true);

    act(() => {
      result.current.disableFloating();
    });
    expect(result.current.isFloatingEnabled).toBe(false);
  });
});

describe('Watch floating PiP mini-player and toolbar integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('adblock_warning_dismissed', 'true');
    localStorage.removeItem('watch_player_floating');
  });

  afterEach(() => {
    fireEvent.mouseMove(window);
    localStorage.removeItem('adblock_warning_dismissed');
    localStorage.removeItem('watch_player_floating');
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('observes player container with threshold 0.25 and rootMargin -57px and docks/undocks without remounting iframe', () => {
    const { records, trigger } = setupIntersectionObserverMock();

    renderWithProviders(
      <SeriesWatchView
        series={mixedSourcesSeries}
        initialEpisodeId="ep-embed"
      />
    );

    const container = screen.getByTestId('watch-player-container');
    expect(container).toHaveClass('relative', 'aspect-video');
    expect(container).not.toHaveClass('sticky');

    expect(records.length).toBeGreaterThan(0);
    expect(records[0]?.options).toEqual({
      threshold: 0.25,
      rootMargin: '-57px 0px 0px 0px',
    });

    const frame = screen.getByTestId('watch-player-frame');
    const iframeBefore = screen.getByTestId('watch-player');
    expect(frame).toHaveAttribute('data-docked', 'false');
    expect(frame).toHaveClass('w-full', 'h-full');
    expect(screen.queryByTestId('watch-player-unpin')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Playing in mini-player')
    ).not.toBeInTheDocument();

    // Scroll past threshold (< 0.25) -> docks in corner
    trigger(container, true, 0.2);

    expect(frame).toHaveAttribute('data-docked', 'true');
    expect(frame).toHaveClass('fixed', 'bottom-4', 'right-4', 'z-30');
    expect(screen.getByText('Playing in mini-player')).toBeInTheDocument();
    expect(screen.getByTestId('watch-player-unpin')).toBeInTheDocument();
    expect(screen.getByTestId('watch-player')).toBe(iframeBefore);

    // Scroll back up -> undocks without remounting iframe
    trigger(container, true, 0.8);

    expect(frame).toHaveAttribute('data-docked', 'false');
    expect(
      screen.queryByText('Playing in mini-player')
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId('watch-player-unpin')).not.toBeInTheDocument();
    expect(screen.getByTestId('watch-player')).toBe(iframeBefore);
  });

  it('quick-unpin button disables floating, persists false, undocks immediately, and stops propagation', async () => {
    const { trigger } = setupIntersectionObserverMock();
    const parentClickSpy = vi.fn();

    const { user } = renderWithProviders(
      <div onClick={parentClickSpy}>
        <SeriesWatchView
          series={mixedSourcesSeries}
          initialEpisodeId="ep-embed"
        />
      </div>
    );

    const container = screen.getByTestId('watch-player-container');
    trigger(container, false, 0);

    const unpinBtn = screen.getByTestId('watch-player-unpin');
    expect(unpinBtn).toHaveAttribute(
      'aria-label',
      'Disable floating mini-player'
    );
    await user.click(unpinBtn);

    expect(parentClickSpy).not.toHaveBeenCalled();
    expect(localStorage.getItem('watch_player_floating')).toBe('false');
    expect(screen.getByTestId('watch-player-frame')).toHaveAttribute(
      'data-docked',
      'false'
    );
    expect(screen.getByTestId('float-toggle-button')).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });

  it('renders Float toggle button in controls-utility-group for both embed and direct sources and toggles persistence', async () => {
    const { trigger } = setupIntersectionObserverMock();

    const { user } = renderWithProviders(
      <SeriesWatchView
        series={mixedSourcesSeries}
        initialEpisodeId="ep-direct"
      />
    );

    // Direct source: utility group renders with Float button, Reload/Open Tab hidden
    const utilityGroup = screen.getByTestId('controls-utility-group');
    const floatBtn = within(utilityGroup).getByTestId('float-toggle-button');
    expect(floatBtn).toHaveAttribute(
      'aria-label',
      'Toggle floating mini-player'
    );
    expect(floatBtn).toHaveAttribute('aria-pressed', 'true');
    expect(within(floatBtn).getByText('Float')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /reload player/i })
    ).not.toBeInTheDocument();

    // Dock direct player when scrolled out of view
    const container = screen.getByTestId('watch-player-container');
    const videoBefore = screen.getByTestId('custom-video-element');
    trigger(container, false, 0);
    expect(screen.getByTestId('watch-player-frame')).toHaveAttribute(
      'data-docked',
      'true'
    );
    expect(screen.getByTestId('custom-video-element')).toBe(videoBefore);

    // Toggle Float off via toolbar button
    await user.click(floatBtn);
    expect(floatBtn).toHaveAttribute('aria-pressed', 'false');
    expect(localStorage.getItem('watch_player_floating')).toBe('false');
    expect(screen.getByTestId('watch-player-frame')).toHaveAttribute(
      'data-docked',
      'false'
    );

    // Toggle Float back on -> re-docks while still scrolled out of view
    await user.click(floatBtn);
    expect(floatBtn).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem('watch_player_floating')).toBe('true');
    expect(screen.getByTestId('watch-player-frame')).toHaveAttribute(
      'data-docked',
      'true'
    );
  });

  it('wires spatial navigation control indices for embed (6 controls) and direct (4 controls)', () => {
    setupIntersectionObserverMock();

    // Press ArrowRight per event tick so useWatchNav flushes focusIndexRef between keys
    const pressRight = () =>
      act(() => {
        fireEvent.keyDown(window, { key: 'ArrowRight' });
      });

    // 1. Direct source: Prev(0), Next(1), Float(2), Server(3) -> 4 controls
    const { unmount } = renderWithProviders(
      <SeriesWatchView
        series={mixedSourcesSeries}
        initialEpisodeId="ep-direct"
      />
    );

    pressRight(); // idx 1 (Next)
    pressRight(); // idx 2 (Float)
    expect(screen.getByTestId('float-toggle-button').className).toMatch(
      /ring-2 ring-white/
    );

    pressRight(); // idx 3 (Server)
    expect(screen.getByTestId('server-selector').className).toMatch(
      /ring-2 ring-white/
    );

    unmount();

    // 2. Embed source: Prev(0), Next(1), Reload(2), Open Tab(3), Float(4), Server(5) -> 6 controls
    renderWithProviders(
      <SeriesWatchView
        series={mixedSourcesSeries}
        initialEpisodeId="ep-embed"
      />
    );

    pressRight(); // 1: Next
    pressRight(); // 2: Reload
    pressRight(); // 3: Open Tab
    pressRight(); // 4: Float
    expect(screen.getByTestId('float-toggle-button').className).toMatch(
      /ring-2 ring-white/
    );

    pressRight(); // 5: Server
    expect(screen.getByTestId('server-selector').className).toMatch(
      /ring-2 ring-white/
    );
  });

  it('clamps spatial focus index from 5 to 3 (Server) when switching from embed to direct source', async () => {
    setupIntersectionObserverMock();

    const mixedEpisodeSeries: WatchSeriesDetails = {
      ...mixedSourcesSeries,
      seasons: [
        {
          ...mixedSourcesSeries.seasons![0]!,
          episodes: [
            {
              ...mixedSourcesSeries.seasons![0]!.episodes![0]!,
              videoSources: [
                mixedSourcesSeries.seasons![0]!.episodes![0]!.videoSources![0]!,
                {
                  ...mixedSourcesSeries.seasons![0]!.episodes![1]!
                    .videoSources![0]!,
                  episodeId: 'ep-embed',
                },
              ],
            },
          ],
        },
      ],
    };

    const { user } = renderWithProviders(
      <SeriesWatchView
        series={mixedEpisodeSeries}
        initialEpisodeId="ep-embed"
        initialSourceIndex={0}
      />
    );

    const pressRight = () =>
      act(() => {
        fireEvent.keyDown(window, { key: 'ArrowRight' });
      });

    pressRight(); // 1: Next
    pressRight(); // 2: Reload
    pressRight(); // 3: Open Tab
    pressRight(); // 4: Float
    pressRight(); // 5: Server (embed)
    expect(screen.getByTestId('server-selector').className).toMatch(
      /ring-2 ring-white/
    );

    // Switch to direct source -> controlsCount drops from 6 to 4, focusIndex clamps from 5 to 3 (Server)
    await user.click(screen.getByTestId('server-selector'));
    await user.click(
      await screen.findByRole('option', { name: /direct server/i })
    );

    // Re-enter spatial mode via ArrowLeft: from clamped index 3 (Server), ArrowLeft lands on index 2 (Float)
    act(() => {
      fireEvent.keyDown(window, { key: 'ArrowLeft' });
    });
    expect(screen.getByTestId('float-toggle-button').className).toMatch(
      /ring-2 ring-white/
    );

    pressRight(); // Back to 3: Server
    expect(screen.getByTestId('server-selector').className).toMatch(
      /ring-2 ring-white/
    );
  });

  it('renders cleanly when IntersectionObserver is unavailable', () => {
    vi.stubGlobal('IntersectionObserver', undefined);

    renderWithProviders(
      <SeriesWatchView
        series={mixedSourcesSeries}
        initialEpisodeId="ep-embed"
      />
    );

    expect(screen.getByTestId('watch-player-frame')).toHaveAttribute(
      'data-docked',
      'false'
    );
  });
});
