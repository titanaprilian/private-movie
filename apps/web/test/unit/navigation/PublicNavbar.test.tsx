import { renderWithProviders, screen, waitFor, fireEvent } from '../../utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createRouter,
  createMemoryHistory,
  RouterProvider,
} from '@tanstack/react-router';
import { routeTree } from '@/routeTree.gen';
import { setAccessToken } from '@/lib/api';
import { useUIStore } from '@/store/uiStore';

const mockGenres = [
  {
    id: 'g-1',
    name: 'Action & Adventure',
    slug: 'action-and-adventure',
    isBigGenre: false,
    displayOrder: 0,
  },
  {
    id: 'g-2',
    name: 'Animation',
    slug: 'animation',
    isBigGenre: true,
    displayOrder: 1,
  },
  {
    id: 'g-3',
    name: 'Korean Drama',
    slug: 'korean-drama',
    isBigGenre: true,
    displayOrder: 2,
  },
  {
    id: 'g-4',
    name: 'Chinese Drama',
    slug: 'chinese-drama',
    isBigGenre: true,
    displayOrder: 3,
  },
];

const mockSeriesList = [
  {
    id: 's-1',
    title: 'Solo Leveling',
    slug: 'solo-leveling',
    type: 'tv',
    posterUrl: 'http://example.com/solo.jpg',
    genres: ['Animation'],
    rating: '8.5',
    createdAt: '2024-01-01T00:00:00.000Z',
    seasons: [{ id: 'season-1' }],
  },
];

let requestedUrls: string[] = [];

describe('PublicNavbar component', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setAccessToken('mock-access-token');
    useUIStore.setState({ theme: 'dark' });
    requestedUrls = [];
    Object.defineProperty(window, 'scrollY', {
      value: 0,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(window, 'innerWidth', {
      value: 1024,
      writable: true,
      configurable: true,
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;

      requestedUrls.push(url);

      if (url.includes('/api/genres') || url.includes('/genres')) {
        return new Response(JSON.stringify({ data: mockGenres }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (url.includes('/api/series') || url.includes('/series')) {
        if (url.includes('/series/home-feed')) {
          return new Response(
            JSON.stringify({
              data: { hero: null, rows: [] },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(
          JSON.stringify({
            data: {
              series: mockSeriesList,
              meta: { total: 1, page: 1, limit: 10 },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    });
  });

  it('renders brand logo image linking home', async () => {
    const history = createMemoryHistory({ initialEntries: ['/'] });
    const router = createRouter({ routeTree, history });

    renderWithProviders(<RouterProvider router={router} />);

    await waitFor(() => {
      expect(screen.getByTestId('public-navbar')).toBeInTheDocument();
    });
    const brand = screen.getByRole('link', { name: 'Private Movie home' });
    expect(brand).toBeInTheDocument();
    const logo = screen.getByAltText('Private Movie');
    expect(logo).toBeInTheDocument();
    expect(logo.tagName).toBe('IMG');
    expect(logo.getAttribute('src')).toContain('/assets/logo-full.png');
    const navbar = screen.getByTestId('public-navbar');
    expect(navbar.className).toContain('h-[76px]');
    expect(navbar.className).toContain('fixed');
    expect(navbar.className).toContain('top-0');
    expect(navbar.className).toContain('z-50');
    const surface = screen.getByTestId('public-navbar-surface');
    expect(surface.className).toContain('bg-transparent');
    expect(surface.className).toContain('border-transparent');
    expect(surface.className).toContain('shadow-none');
    expect(surface.className).toContain('w-full');
    expect(surface.className).not.toContain('max-w-7xl');
  });

  it('uses the dark logo variant in light mode', async () => {
    useUIStore.setState({ theme: 'light' });
    const history = createMemoryHistory({ initialEntries: ['/'] });
    const router = createRouter({ routeTree, history });

    renderWithProviders(<RouterProvider router={router} />);

    const logo = await screen.findByAltText('Private Movie');
    expect(logo.getAttribute('src')).toContain('/assets/logo-full-dark.png');
  });

  it('fetches genres and renders Home root link alongside sorted Big Genres', async () => {
    const history = createMemoryHistory({ initialEntries: ['/'] });
    const router = createRouter({ routeTree, history });

    renderWithProviders(<RouterProvider router={router} />);

    expect(
      await screen.findByRole('link', { name: 'Home' })
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('link', { name: 'Animation' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Korean Drama' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Chinese Drama' })
    ).toBeInTheDocument();

    // Standard genre (Action & Adventure) should not be in top navbar
    expect(
      screen.queryByRole('link', { name: 'Action & Adventure' })
    ).not.toBeInTheDocument();
  });

  it('highlights Home as active pill link when at route /', async () => {
    const history = createMemoryHistory({ initialEntries: ['/'] });
    const router = createRouter({ routeTree, history });

    renderWithProviders(<RouterProvider router={router} />);

    await waitFor(() => {
      const homeLink = screen.getByRole('link', { name: 'Home' });
      expect(homeLink.className).toContain('rounded-full');
      expect(homeLink.className).toContain('bg-[#1cb0f6]/15');
      expect(homeLink.className).toContain('text-[#1cb0f6]');
    });
  });

  it('opens circular search toggle popover with 2px-bordered card', async () => {
    const history = createMemoryHistory({ initialEntries: ['/'] });
    const router = createRouter({ routeTree, history });

    renderWithProviders(<RouterProvider router={router} />);

    await waitFor(() => {
      expect(screen.getByTestId('public-navbar')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('search-popover')).not.toBeInTheDocument();
    const toggle = screen.getByTestId('search-toggle');
    expect(toggle.className).toContain('rounded-full');
    expect(toggle.className).toContain('w-11');
    fireEvent.click(toggle);
    const popover = await screen.findByTestId('search-popover');
    expect(popover).toBeInTheDocument();
    expect(popover.className).toContain('rounded-2xl');
    expect(popover.className).toContain('border-2');
    expect(
      popover.querySelector('input[aria-label="Search series catalog"]')
    ).toBeInTheDocument();
  });

  it('embeds search in popover and performs un-scoped global search when on Home route', async () => {
    const history = createMemoryHistory({ initialEntries: ['/'] });
    const router = createRouter({ routeTree, history });

    renderWithProviders(<RouterProvider router={router} />);

    fireEvent.click(await screen.findByTestId('search-toggle'));
    const searchInput = await screen.findByRole('textbox', {
      name: /search series catalog/i,
    });
    expect(searchInput).toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: 'Solo' } });

    await waitFor(
      () => {
        const searchCall = requestedUrls.find((url) => url.includes('/series'));
        expect(searchCall).toBeDefined();
        expect(searchCall).not.toContain('genre=');
      },
      { timeout: 1500 }
    );
  });

  it('scopes search query to current genre when on /genres/$slug route', async () => {
    const history = createMemoryHistory({
      initialEntries: ['/genres/animation'],
    });
    const router = createRouter({ routeTree, history });

    renderWithProviders(<RouterProvider router={router} />);

    fireEvent.click(await screen.findByTestId('search-toggle'));
    const searchInput = await screen.findByRole('textbox', {
      name: /search series catalog/i,
    });
    expect(searchInput).toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: 'Solo' } });

    await waitFor(
      () => {
        const searchCall = requestedUrls.find((url) => url.includes('/series'));
        expect(searchCall).toBeDefined();
        expect(searchCall).toContain('genre=animation');
      },
      { timeout: 1500 }
    );
  });

  it('morphs into a floating pill with hysteresis and reduced-motion support on scroll', async () => {
    const history = createMemoryHistory({ initialEntries: ['/'] });
    const router = createRouter({ routeTree, history });

    renderWithProviders(<RouterProvider router={router} />);

    const header = await screen.findByTestId('public-navbar');
    expect(
      header.parentElement?.querySelector(
        'div[aria-hidden="true"].h-\\[76px\\]'
      )
    ).toBeNull();

    const surface = await screen.findByTestId('public-navbar-surface');
    const wrapper = surface.parentElement!;
    expect(surface.dataset.scrolled).toBe('false');
    expect(surface.className).toContain('motion-reduce:transition-none');
    expect(surface.className).toContain('duration-500');
    expect(surface.className).toContain('bg-transparent');
    expect(surface.className).toContain('border-transparent');
    expect(surface.className).toContain('shadow-none');
    expect(surface.className).toContain('max-w-full');
    expect(surface.className).toContain('rounded-[0px]');
    expect(wrapper.className).toContain('transition-[padding]');
    expect(wrapper.className).toContain('duration-500');
    expect(wrapper.className).toContain('pt-0');
    expect(wrapper.className).toContain('px-0');

    // Scroll into hysteresis band (30px) from top: should stay in top state
    Object.defineProperty(window, 'scrollY', { value: 30, configurable: true });
    fireEvent.scroll(window);
    await waitFor(() => {
      expect(surface.dataset.scrolled).toBe('false');
    });

    // Scroll past enter threshold (> 48px): enters pill state
    Object.defineProperty(window, 'scrollY', { value: 60, configurable: true });
    fireEvent.scroll(window);
    await waitFor(() => {
      expect(surface.dataset.scrolled).toBe('true');
    });
    expect(surface.className).toContain('rounded-[28px]');
    expect(surface.className).toContain('max-w-7xl');
    expect(surface.className).toContain(
      'bg-[color-mix(in_srgb,var(--bg)_70%,transparent)]'
    );
    expect(surface.className).toContain('backdrop-blur-md');
    expect(surface.className).toContain(
      'border-[color-mix(in_srgb,var(--border)_50%,transparent)]'
    );
    expect(surface.className).toContain('shadow-lg');
    expect(surface.className).toContain('shadow-black/20');
    expect(wrapper.className).toContain('pt-3');
    expect(wrapper.className).toContain('px-3');
    expect(wrapper.className).toContain('md:px-8');

    // Scroll back into hysteresis band (35px): stays in pill state
    Object.defineProperty(window, 'scrollY', { value: 35, configurable: true });
    fireEvent.scroll(window);
    await waitFor(() => {
      expect(surface.dataset.scrolled).toBe('true');
    });

    // Scroll below exit threshold (< 20px): exits pill state
    Object.defineProperty(window, 'scrollY', { value: 10, configurable: true });
    fireEvent.scroll(window);
    await waitFor(() => {
      expect(surface.dataset.scrolled).toBe('false');
    });
  });

  it('initializes synchronously in pill state when mounted mid-page', async () => {
    Object.defineProperty(window, 'scrollY', {
      value: 150,
      configurable: true,
    });
    const history = createMemoryHistory({ initialEntries: ['/'] });
    const router = createRouter({ routeTree, history });

    renderWithProviders(<RouterProvider router={router} />);

    const surface = await screen.findByTestId('public-navbar-surface');
    expect(surface.dataset.scrolled).toBe('true');
    expect(surface.className).toContain('rounded-[28px]');
    expect(surface.className).toContain('max-w-7xl');
  });

  it('collapses overflow bigGenres into a More Radix Popover in pill mode and highlights active overflow genre', async () => {
    const manyBigGenres = [
      {
        id: 'g-1',
        name: 'Animation',
        slug: 'animation',
        isBigGenre: true,
        displayOrder: 1,
      },
      {
        id: 'g-2',
        name: 'Korean Drama',
        slug: 'korean-drama',
        isBigGenre: true,
        displayOrder: 2,
      },
      {
        id: 'g-3',
        name: 'Chinese Drama',
        slug: 'chinese-drama',
        isBigGenre: true,
        displayOrder: 3,
      },
      {
        id: 'g-4',
        name: 'Thai Drama',
        slug: 'thai-drama',
        isBigGenre: true,
        displayOrder: 4,
      },
      {
        id: 'g-5',
        name: 'Japanese Drama',
        slug: 'japanese-drama',
        isBigGenre: true,
        displayOrder: 5,
      },
      {
        id: 'g-6',
        name: 'Western Series',
        slug: 'western-series',
        isBigGenre: true,
        displayOrder: 6,
      },
    ];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;
      if (url.includes('/api/genres') || url.includes('/genres')) {
        return new Response(JSON.stringify({ data: manyBigGenres }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({
          data: {
            hero: null,
            rows: [],
            series: [],
            meta: { total: 0, page: 1, limit: 10 },
          },
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    });

    Object.defineProperty(window, 'scrollY', {
      value: 120,
      configurable: true,
    });
    const history = createMemoryHistory({
      initialEntries: ['/genres/western-series'],
    });
    const router = createRouter({ routeTree, history });

    renderWithProviders(<RouterProvider router={router} />);

    const moreTrigger = await screen.findByTestId('nav-more-trigger');
    expect(moreTrigger).toBeInTheDocument();
    expect(moreTrigger.className).toContain('text-[#1cb0f6]');

    // First 5 genres visible inline, 6th genre inside More popover
    expect(screen.getByRole('link', { name: 'Animation' })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Japanese Drama' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Western Series' })
    ).not.toBeInTheDocument();

    fireEvent.click(moreTrigger);
    const overflowLink = await screen.findByRole('link', {
      name: 'Western Series',
    });
    expect(overflowLink).toBeInTheDocument();
    expect(overflowLink.className).toContain('text-[#1cb0f6]');
  });
});
