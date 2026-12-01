import {
  renderWithProviders,
  screen,
  waitFor,
  fireEvent,
  within,
} from '../../utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createRouter,
  createMemoryHistory,
  RouterProvider,
} from '@tanstack/react-router';
import { routeTree } from '@/routeTree.gen';
import { PublicFooter } from '@/modules/navigation';
import { useUIStore } from '@/store/uiStore';
import { useAuthStore } from '@/modules/auth/internal/store';
import { queryClient } from '@/lib/queryClient';

const mockGenres = [
  {
    id: 'g-1',
    name: 'Animation',
    slug: 'animation',
    isBigGenre: true,
    displayOrder: 1,
  },
];

const mockSeriesDetail = {
  id: 's-1',
  title: 'Solo Leveling',
  slug: 'solo-leveling',
  type: 'tv',
  description: 'A test series',
  posterUrl: null,
  backdropUrl: null,
  rating: '8.5',
  genres: ['Animation'],
  seasons: [],
  episodes: [],
};

function setupRouteFetchMock() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    if (url.includes('/auth/me')) {
      return new Response(
        JSON.stringify({ error: { message: 'Unauthorized' } }),
        {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    if (url.includes('/genres')) {
      return new Response(JSON.stringify({ data: mockGenres }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/series/home-feed')) {
      return new Response(
        JSON.stringify({
          data: { hero: null, heroes: [], rows: [], recentlyAddedEpisodes: [] },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (/\/series\/[^/?]+/.test(url)) {
      return new Response(JSON.stringify({ data: mockSeriesDetail }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/series')) {
      return new Response(
        JSON.stringify({
          data: {
            series: [],
            meta: { total: 0, page: 1, limit: 24 },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ data: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

describe('PublicFooter component', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    queryClient.clear();
    useUIStore.setState({ theme: 'dark' });
    useAuthStore.setState({
      isAuthenticated: false,
      user: null,
      error: null,
    });
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('scrolls smoothly to top when logo button is clicked and uses auto when reduced motion is preferred', () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    renderWithProviders(<PublicFooter />);

    const scrollBtn = screen.getByRole('button', { name: 'Scroll to top' });
    expect(scrollBtn).toHaveAttribute('type', 'button');

    fireEvent.click(scrollBtn);
    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 0,
      behavior: 'smooth',
    });

    // Switch to prefers-reduced-motion: reduce
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    fireEvent.click(scrollBtn);
    expect(window.scrollTo).toHaveBeenLastCalledWith({
      top: 0,
      behavior: 'auto',
    });
  });

  it('renders theme-aware logo via useUIStore (dark vs light)', () => {
    useUIStore.setState({ theme: 'dark' });
    const { rerender } = renderWithProviders(<PublicFooter />);

    const footer = screen.getByTestId('public-footer');
    const logo = within(footer).getByRole('img');
    expect(logo.getAttribute('src')).toContain('/assets/logo-full.png');
    expect(logo.className).toContain('h-7');
    expect(logo.className).toContain('sm:h-8');
    expect(logo.className).toContain('w-auto');

    useUIStore.setState({ theme: 'light' });
    rerender(<PublicFooter />);

    expect(within(footer).getByRole('img').getAttribute('src')).toContain(
      '/assets/logo-full-dark.png'
    );
  });

  it('renders the open-source notice and responsive layout classes', () => {
    renderWithProviders(<PublicFooter />);

    const footer = screen.getByTestId('public-footer');
    expect(footer.tagName).toBe('FOOTER');
    expect(footer.className).toContain('w-full');
    expect(footer.className).toContain('border-t-2');
    expect(footer.className).toContain('border-[var(--border)]');
    expect(footer.className).toContain('bg-[var(--surface)]');

    const notice = screen.getByText(
      'Fully open source — explore the code and contribute anytime.'
    );
    expect(notice.tagName).toBe('P');
    expect(notice.className).toContain('font-sans');
    expect(notice.className).toContain('text-xs');
    expect(notice.className).toContain('sm:text-sm');
    expect(notice.className).toContain('text-[var(--muted)]');
    expect(notice.className).toContain('text-center');
    expect(notice.className).toContain('order-3');
    expect(notice.className).toContain('sm:order-2');
    expect(notice.className).toContain('basis-full');
    expect(notice.className).toContain('sm:basis-auto');
  });

  it('renders tactile Adblock Guide and GitHub links with expected attributes', () => {
    renderWithProviders(<PublicFooter />);

    const adblockLink = screen.getByRole('link', { name: /adblock/i });
    expect(adblockLink).toHaveAttribute('href', '/guide/adblock');
    expect(adblockLink.className).toContain('rounded-2xl');
    expect(adblockLink.className).toContain('border-2');
    expect(adblockLink.className).toContain('border-b-4');
    expect(adblockLink.className).toContain('active:translate-y-[2px]');
    expect(adblockLink.className).toContain('active:border-b-2');
    expect(adblockLink.className).toContain('min-h-[44px]');

    const shortLabel = within(adblockLink).getByText('Adblock');
    const fullLabel = within(adblockLink).getByText('Adblock Guide');
    expect(shortLabel.className).toContain('sm:hidden');
    expect(fullLabel.className).toContain('hidden');
    expect(fullLabel.className).toContain('sm:inline');

    const githubLink = screen.getByRole('link', {
      name: 'View source on GitHub',
    });
    expect(githubLink).toHaveAttribute(
      'href',
      'https://github.com/titanaprilian/private-movie'
    );
    expect(githubLink).toHaveAttribute('target', '_blank');
    expect(githubLink).toHaveAttribute('rel', 'noopener noreferrer');
    expect(githubLink.className).toContain('w-[44px]');
    expect(githubLink.className).toContain('h-[44px]');
    expect(githubLink.className).toContain('rounded-2xl');
    expect(githubLink.className).toContain('border-2');
    expect(githubLink.className).toContain('border-b-4');
    expect(githubLink.className).toContain('active:translate-y-[2px]');
    expect(githubLink.className).toContain('active:border-b-2');
  });

  it('uses ChunkyTooltip triggers instead of native title attributes', async () => {
    const { user } = renderWithProviders(<PublicFooter />);

    const footer = screen.getByTestId('public-footer');
    expect(footer.querySelectorAll('[title]')).toHaveLength(0);

    const scrollBtn = screen.getByRole('button', { name: 'Scroll to top' });
    const githubLink = screen.getByRole('link', {
      name: 'View source on GitHub',
    });

    // Radix TooltipTrigger attaches data-state to its asChild element
    expect(scrollBtn).toHaveAttribute('data-state');
    expect(githubLink).toHaveAttribute('data-state');

    await user.hover(scrollBtn);
    await waitFor(() => {
      expect(screen.getByRole('tooltip')).toHaveTextContent('Back to top');
    });

    await user.unhover(scrollBtn);
    await user.hover(githubLink);
    await waitFor(() => {
      expect(screen.getByRole('tooltip')).toHaveTextContent('View on GitHub');
    });
  });

  it.each([
    { path: '/', readyTestId: 'public-navbar' },
    { path: '/genres/animation', readyTestId: 'public-navbar' },
    { path: '/watch/s-1', readyTestId: 'watch-view' },
    { path: '/guide/adblock', readyText: 'Adblock Setup Guide' },
  ])(
    'renders PublicFooter on public route $path',
    async ({ path, readyTestId, readyText }) => {
      setupRouteFetchMock();
      const history = createMemoryHistory({ initialEntries: [path] });
      const router = createRouter({ routeTree, history });

      renderWithProviders(<RouterProvider router={router} />);

      if (readyTestId) {
        await screen.findByTestId(readyTestId);
      } else if (readyText) {
        await screen.findByText(readyText);
      }

      expect(await screen.findByTestId('public-footer')).toBeInTheDocument();
    }
  );

  it.each([
    { path: '/login', readyTestId: 'viewer-login-page' },
    { path: '/register', readyText: 'Create an account' },
    { path: '/admin/login', readyTestId: 'admin-login-page' },
  ])(
    'does NOT render PublicFooter on non-public route $path',
    async ({ path, readyTestId, readyText }) => {
      setupRouteFetchMock();
      const history = createMemoryHistory({ initialEntries: [path] });
      const router = createRouter({ routeTree, history });

      renderWithProviders(<RouterProvider router={router} />);

      if (readyTestId) {
        await screen.findByTestId(readyTestId);
      } else if (readyText) {
        await screen.findByText(readyText);
      }

      expect(screen.queryByTestId('public-footer')).not.toBeInTheDocument();
    }
  );
});
