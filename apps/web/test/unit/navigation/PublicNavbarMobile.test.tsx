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
];

describe('PublicNavbar mobile', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setAccessToken('mock-access-token');
    useUIStore.setState({ theme: 'dark' });
    Object.defineProperty(window, 'scrollY', {
      value: 0,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(window, 'innerWidth', {
      value: 390,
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
      if (url.includes('/api/genres') || url.includes('/genres')) {
        return new Response(JSON.stringify({ data: mockGenres }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/api/series') || url.includes('/series')) {
        if (url.includes('/series/home-feed')) {
          return new Response(
            JSON.stringify({ data: { hero: null, rows: [] } }),
            {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            }
          );
        }
        return new Response(
          JSON.stringify({
            data: { series: [], meta: { total: 0, page: 1, limit: 10 } },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    });
  });

  async function renderAt(path: string) {
    const history = createMemoryHistory({ initialEntries: [path] });
    const router = createRouter({ routeTree, history });
    renderWithProviders(<RouterProvider router={router} />);
    await waitFor(() => {
      expect(screen.getByTestId('public-navbar')).toBeInTheDocument();
    });
    await screen.findByTestId('mobile-menu-button');
    return router;
  }

  it('renders unified circular search toggle and hides desktop nav on small screens via responsive classes', async () => {
    await renderAt('/');
    expect(screen.getByTestId('mobile-menu-button')).toBeInTheDocument();
    expect(screen.getByTestId('search-toggle')).toBeInTheDocument();
    expect(screen.getByTestId('search-toggle').className).toContain(
      'rounded-full'
    );
    expect(screen.getByTestId('desktop-nav')).toHaveClass('hidden', 'md:flex');
    expect(screen.getByTestId('mobile-menu-button')).toHaveClass('md:hidden');
  });

  it('renders brand logo image in top bar and mobile drawer', async () => {
    await renderAt('/');
    const logos = screen.getAllByAltText('Private Movie');
    expect(logos.length).toBeGreaterThanOrEqual(1);
    expect(logos[0].tagName).toBe('IMG');
    expect(logos[0].getAttribute('src')).toContain('/assets/logo-full.png');

    fireEvent.click(screen.getByTestId('mobile-menu-button'));
    await screen.findByTestId('mobile-drawer');
    const drawerLogos = screen.getAllByAltText('Private Movie');
    expect(drawerLogos.length).toBeGreaterThanOrEqual(2);
  });

  it('opens drawer with Home + Big Genre links and dismisses on link click and close button', async () => {
    const user = { click: async (el: Element) => fireEvent.click(el) };
    await renderAt('/');
    expect(screen.queryByTestId('mobile-drawer')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('mobile-menu-button'));
    const drawer = await screen.findByTestId('mobile-drawer');
    expect(drawer).toBeInTheDocument();
    expect(
      screen.getByRole('dialog', { name: 'Mobile navigation' })
    ).toBeInTheDocument();

    const mobileNav = screen.getByRole('navigation', {
      name: 'Mobile Navigation',
    });
    const { getAllByRole } = await import('@testing-library/react');
    const links = getAllByRole(mobileNav as HTMLElement, 'link');
    expect(links.map((l) => l.textContent)).toEqual([
      'Home',
      'Animation',
      'Korean Drama',
    ]);

    // Dismiss via close button
    await user.click(screen.getByTestId('mobile-drawer-close'));
    await waitFor(() => {
      expect(screen.queryByTestId('mobile-drawer')).not.toBeInTheDocument();
    });

    // Reopen and dismiss via link selection
    fireEvent.click(screen.getByTestId('mobile-menu-button'));
    await screen.findByTestId('mobile-drawer');
    const nav2 = screen.getByRole('navigation', { name: 'Mobile Navigation' });
    const homeLink = getAllByRole(nav2 as HTMLElement, 'link', {
      name: 'Home',
    })[0];
    fireEvent.click(homeLink);
    await waitFor(() => {
      expect(screen.queryByTestId('mobile-drawer')).not.toBeInTheDocument();
    });
  });

  it('dismisses drawer when backdrop overlay is clicked', async () => {
    await renderAt('/');
    fireEvent.click(screen.getByTestId('mobile-menu-button'));
    await screen.findByTestId('mobile-drawer');
    fireEvent.click(screen.getByTestId('mobile-drawer-overlay'));
    await waitFor(() => {
      expect(screen.queryByTestId('mobile-drawer')).not.toBeInTheDocument();
    });
  });

  it('expands search popover with close action and dismisses it', async () => {
    await renderAt('/');
    expect(screen.queryByTestId('search-popover')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('search-toggle'));
    const popover = await screen.findByTestId('search-popover');
    expect(popover).toBeInTheDocument();
    expect(popover.className).toContain('rounded-2xl');
    expect(popover.className).toContain('w-full');
    expect(popover.parentElement?.className).toContain('top-full');
    expect(popover.parentElement?.className).toContain('mt-2');
    expect(
      popover.querySelector('input[aria-label="Search series catalog"]')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('search-toggle'));
    await waitFor(() => {
      expect(screen.queryByTestId('search-popover')).not.toBeInTheDocument();
    });
    expect(screen.getByTestId('search-toggle')).toBeInTheDocument();
  });

  it('dismisses search popover when clicking outside or pressing Escape key', async () => {
    await renderAt('/');

    // 1. Open search popover
    fireEvent.click(screen.getByTestId('search-toggle'));
    expect(await screen.findByTestId('search-popover')).toBeInTheDocument();

    // 2. Dismiss via outside pointerdown click
    fireEvent.pointerDown(document.body);
    await waitFor(() => {
      expect(screen.queryByTestId('search-popover')).not.toBeInTheDocument();
    });

    // 3. Re-open and dismiss via Escape key
    fireEvent.click(screen.getByTestId('search-toggle'));
    expect(await screen.findByTestId('search-popover')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByTestId('search-popover')).not.toBeInTheDocument();
    });
  });

  it('keeps mobile drawer and search popover working cleanly in scrolled pill state', async () => {
    Object.defineProperty(window, 'scrollY', {
      value: 100,
      configurable: true,
    });
    await renderAt('/');

    const header = screen.getByTestId('public-navbar');
    expect(
      header.parentElement?.querySelector(
        'div[aria-hidden="true"].h-\\[76px\\]'
      )
    ).toBeNull();

    const surface = screen.getByTestId('public-navbar-surface');
    const wrapper = surface.parentElement!;
    expect(surface.dataset.scrolled).toBe('true');
    expect(surface.className).toContain('rounded-[28px]');
    expect(surface.className).toContain('max-w-7xl');
    expect(surface.className).toContain(
      'bg-[color-mix(in_srgb,var(--bg)_70%,transparent)]'
    );
    expect(wrapper.className).toContain('pt-3');
    expect(wrapper.className).toContain('px-3');

    // Open search popover in pill mode
    fireEvent.click(screen.getByTestId('search-toggle'));
    const popover = await screen.findByTestId('search-popover');
    expect(popover.parentElement?.className).toContain('top-full');
    expect(popover.parentElement?.className).toContain('mt-2');
    fireEvent.click(screen.getByTestId('search-toggle'));

    // Open mobile drawer while scrolled and verify fixed viewport backdrop + close
    fireEvent.click(screen.getByTestId('mobile-menu-button'));
    const drawer = await screen.findByTestId('mobile-drawer');
    expect(drawer).toBeInTheDocument();
    expect(screen.getByTestId('mobile-drawer-backdrop').className).toContain(
      'fixed'
    );
    fireEvent.click(screen.getByTestId('mobile-drawer-close'));
    await waitFor(() => {
      expect(screen.queryByTestId('mobile-drawer')).not.toBeInTheDocument();
    });
  });
});
