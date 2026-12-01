import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent } from '../../utils';

const navigateMock = vi.fn();
const historyBackMock = vi.fn();
const canGoBackMock = vi.fn(() => true);

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    className,
    'aria-label': ariaLabel,
  }: {
    children: React.ReactNode;
    to: string;
    className?: string;
    'aria-label'?: string;
  }) => (
    <a href={to} className={className} aria-label={ariaLabel}>
      {children}
    </a>
  ),
  useNavigate: () => navigateMock,
  useRouter: () => ({
    history: {
      canGoBack: () => canGoBackMock(),
      back: () => historyBackMock(),
    },
  }),
  useSearch: () => ({}),
  useParams: () => ({ seriesId: 'series-1' }),
}));

import { renderWithProviders } from '../../utils';
import { SeriesWatchView, type WatchSeriesDetails } from '@/modules/watch';

const mockSeries: WatchSeriesDetails = {
  id: 'series-1',
  title: 'Test Series',
  description: 'Series description',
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
          id: 'ep-1',
          title: 'Episode One',
          order: 1,
          seasonId: 'season-1',
          description: null,
          thumbnailUrl: null,
          duration: null,
          rating: '8.8',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          videoSources: [
            {
              id: 'src-1',
              episodeId: 'ep-1',
              type: 'embed',
              url: 'https://embed.com/1',
              label: 'Server A',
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

describe('SeriesWatchView navigation with PublicNavbar and series-tag-pill', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    canGoBackMock.mockReturnValue(true);
    localStorage.setItem('adblock_warning_dismissed', 'true');
  });

  afterEach(() => {
    localStorage.removeItem('adblock_warning_dismissed');
  });

  it('renders PublicNavbar and omits WatchTopNav in Overview mode', () => {
    renderWithProviders(<SeriesWatchView series={mockSeries} />);

    expect(screen.getByTestId('public-navbar')).toBeInTheDocument();
    expect(screen.queryByTestId('watch-top-nav')).not.toBeInTheDocument();
  });

  it('renders PublicNavbar and omits WatchTopNav in Player mode', () => {
    renderWithProviders(
      <SeriesWatchView series={mockSeries} initialEpisodeId="ep-1" />
    );

    expect(screen.getByTestId('public-navbar')).toBeInTheDocument();
    expect(screen.queryByTestId('watch-top-nav')).not.toBeInTheDocument();
    expect(screen.getByTestId('series-tag-pill')).toHaveTextContent(
      'Test Series'
    );
  });

  it('navigates to series overview when clicking series-tag-pill in Player mode', () => {
    renderWithProviders(
      <SeriesWatchView series={mockSeries} initialEpisodeId="ep-1" />
    );

    const seriesTag = screen.getByTestId('series-tag-pill');
    expect(seriesTag).toBeInTheDocument();
    expect(seriesTag).toHaveTextContent('Test Series');

    fireEvent.click(seriesTag);

    expect(
      screen.queryByTestId('active-episode-overview')
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('series-hero-banner')).toBeInTheDocument();
    expect(screen.getByTestId('public-navbar')).toBeInTheDocument();
    expect(screen.queryByTestId('watch-top-nav')).not.toBeInTheDocument();
  });

  it('uses replace navigation to overview when entering directly into player mode via initialEpisodeId', () => {
    renderWithProviders(
      <SeriesWatchView series={mockSeries} initialEpisodeId="ep-1" />
    );

    fireEvent.click(screen.getByTestId('series-tag-pill'));

    expect(historyBackMock).not.toHaveBeenCalled();
    expect(navigateMock).toHaveBeenCalledWith({
      to: '/watch/$seriesId',
      params: { seriesId: 'series-1' },
      search: {},
      replace: true,
    });
    expect(screen.getByTestId('series-hero-banner')).toBeInTheDocument();
  });

  it('uses router.history.back() when clicking series-tag-pill after entering overview first then playing', () => {
    renderWithProviders(<SeriesWatchView series={mockSeries} />);

    // Overview -> player is a history push (Play first episode).
    fireEvent.click(screen.getByTestId('hero-play'));

    const seriesTag = screen.getByTestId('series-tag-pill');
    expect(seriesTag).toBeInTheDocument();

    fireEvent.click(seriesTag);

    expect(historyBackMock).toHaveBeenCalledTimes(1);
    expect(navigateMock).not.toHaveBeenCalledWith(
      expect.objectContaining({ replace: true })
    );
    expect(screen.getByTestId('series-hero-banner')).toBeInTheDocument();
  });
});
