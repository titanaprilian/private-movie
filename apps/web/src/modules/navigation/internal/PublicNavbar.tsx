import { useState, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation } from '@tanstack/react-router';
import { ChevronDown, Menu, Search, X } from 'lucide-react';
import { genresQueryOptions } from '@/modules/genres';
import { CatalogSearch } from '@/modules/search';
import { ChunkyButton } from '@/components/ui/chunky-button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import type { SeriesItem } from '@/modules/videos';
import { useUIStore } from '@/store/uiStore';
import {
  PILL_VISIBLE_GENRES_LG,
  PILL_VISIBLE_GENRES_MD,
  useScrollPill,
} from './useScrollPill';

function useCurrentPath() {
  try {
    const location = useLocation();
    return location.pathname;
  } catch {
    return typeof window !== 'undefined' ? window.location.pathname : '/';
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function SafeLink({
  to,
  params,
  className,
  children,
  onClick,
  ariaLabel,
}: {
  to: string;
  params?: any;
  className?: string;
  children: React.ReactNode;
  onClick?: () => void;
  ariaLabel?: string;
}) {
  try {
    useLocation();
    if (params && to.includes('$')) {
      return (
        <Link
          to={to as any}
          params={params as any}
          className={className}
          onClick={onClick}
          aria-label={ariaLabel}
        >
          {children}
        </Link>
      );
    }
    return (
      <Link
        to={to as any}
        className={className}
        onClick={onClick}
        aria-label={ariaLabel}
      >
        {children}
      </Link>
    );
  } catch {
    const href = params
      ? Object.entries(params).reduce(
          (acc: string, [k, v]) => acc.replace(`$${k}`, String(v)),
          to
        )
      : to;
    return (
      <a
        href={href}
        className={className}
        onClick={onClick}
        aria-label={ariaLabel}
      >
        {children}
      </a>
    );
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export function PublicNavbar() {
  const { data: genres = [] } = useQuery(genresQueryOptions());
  const pathname = useCurrentPath();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const { isScrolled, isLgViewport } = useScrollPill();

  // Dark logo variant keeps the wordmark readable on light backgrounds.
  const theme = useUIStore((s) => s.theme);
  const brandLogoSrc =
    theme === 'light' ? '/assets/logo-full-dark.png' : '/assets/logo-full.png';

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchToggleRef = useRef<HTMLButtonElement>(null);

  // Close search on outside click / tap and on Escape key
  useEffect(() => {
    if (!searchOpen) return;

    const handlePointerDown = (
      event: PointerEvent | MouseEvent | TouchEvent
    ) => {
      const target = event.target as Node | null;
      if (!target) return;

      const clickedInsideContainer =
        searchContainerRef.current?.contains(target);
      const clickedToggle = searchToggleRef.current?.contains(target);

      if (!clickedInsideContainer && !clickedToggle) {
        setSearchOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSearchOpen(false);
        searchToggleRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [searchOpen]);

  // Filter active Big Genres and sort by displayOrder asc
  const bigGenres = genres
    .filter((g) => g.isBigGenre)
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));

  const visibleGenreCap =
    isScrolled || !isLgViewport
      ? isLgViewport
        ? PILL_VISIBLE_GENRES_LG
        : PILL_VISIBLE_GENRES_MD
      : bigGenres.length;
  const visibleBigGenres = bigGenres.slice(0, visibleGenreCap);
  const overflowBigGenres = bigGenres.slice(visibleGenreCap);
  const hasActiveOverflowGenre = overflowBigGenres.some(
    (g) => pathname === `/genres/${g.slug}`
  );

  // Extract genre slug if currently on a genre route (/genres/:slug)
  const genreMatch = pathname.match(/^\/genres\/([^/]+)/);
  const currentGenreSlug = genreMatch ? genreMatch[1] : undefined;

  const handleSelectSeries = (series: SeriesItem) => {
    setSearchOpen(false);
    setMobileMenuOpen(false);
    if (typeof window !== 'undefined') {
      window.location.href = `/watch/${series.id}`;
    }
  };

  const closeMobileMenu = () => setMobileMenuOpen(false);
  const closeSearch = () => setSearchOpen(false);

  const navLinkClass = (isActive: boolean) =>
    `rounded-full px-4 py-2 font-extrabold text-sm font-sans transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue)] ${
      isActive
        ? 'bg-[#1cb0f6]/15 text-[#1cb0f6]'
        : 'text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-raised)]'
    }`;

  return (
    <>
      <header
        data-testid="public-navbar"
        className="fixed top-0 left-0 right-0 z-50 h-[76px] pointer-events-none"
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
          paddingLeft: 'env(safe-area-inset-left, 0px)',
          paddingRight: 'env(safe-area-inset-right, 0px)',
        }}
      >
        <div
          className={`w-full transition-[padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            isScrolled ? 'pt-3 px-3 sm:px-6 md:px-8' : 'pt-0 px-0'
          }`}
        >
          <div
            data-testid="public-navbar-surface"
            data-scrolled={isScrolled ? 'true' : 'false'}
            className={`relative mx-auto w-full pointer-events-auto border transition-[max-width,height,padding,border-radius,background-color,border-color,box-shadow,backdrop-filter] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              isScrolled
                ? 'max-w-7xl h-[56px] rounded-[28px] border-[color-mix(in_srgb,var(--border)_50%,transparent)] bg-[color-mix(in_srgb,var(--bg)_70%,transparent)] backdrop-blur-md shadow-lg shadow-black/20 px-4 sm:px-5'
                : 'max-w-full h-[76px] rounded-[0px] border-transparent bg-transparent shadow-none px-8 md:px-16'
            }`}
          >
            <div className="w-full h-full flex items-center justify-between gap-3 sm:gap-4">
              <div className="flex items-center gap-4 sm:gap-6 lg:gap-8 min-w-0">
                <SafeLink
                  to="/"
                  className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue)] rounded-full px-1 shrink-0"
                  ariaLabel="Private Movie home"
                >
                  <img
                    src={brandLogoSrc}
                    alt="Private Movie"
                    className={`w-auto transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                      isScrolled ? 'h-8' : 'h-10'
                    }`}
                  />
                </SafeLink>

                <nav
                  aria-label="Main Navigation"
                  data-testid="desktop-nav"
                  className="hidden md:flex items-center gap-1.5 lg:gap-2 min-w-0"
                >
                  <SafeLink to="/" className={navLinkClass(pathname === '/')}>
                    Home
                  </SafeLink>

                  {visibleBigGenres.map((genre) => {
                    const targetPath = `/genres/${genre.slug}`;
                    const isActive = pathname === targetPath;

                    return (
                      <SafeLink
                        key={genre.id}
                        to="/genres/$slug"
                        params={{ slug: genre.slug }}
                        className={`${navLinkClass(isActive)} whitespace-nowrap`}
                      >
                        {genre.name}
                      </SafeLink>
                    );
                  })}

                  {overflowBigGenres.length > 0 && (
                    <Popover open={moreOpen} onOpenChange={setMoreOpen}>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          data-testid="nav-more-trigger"
                          className={`${navLinkClass(hasActiveOverflowGenre)} inline-flex items-center gap-1 whitespace-nowrap`}
                        >
                          <span>More</span>
                          <ChevronDown
                            width={14}
                            height={14}
                            aria-hidden="true"
                            className={`transition-transform duration-200 motion-reduce:transition-none ${
                              moreOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent
                        align="start"
                        sideOffset={8}
                        data-testid="nav-more-popover"
                        className="w-56 rounded-2xl border-2 border-[var(--border)] bg-[var(--surface)] p-2 shadow-xl"
                      >
                        <div className="flex flex-col gap-1">
                          {overflowBigGenres.map((genre) => {
                            const targetPath = `/genres/${genre.slug}`;
                            const isActive = pathname === targetPath;
                            return (
                              <SafeLink
                                key={genre.id}
                                to="/genres/$slug"
                                params={{ slug: genre.slug }}
                                onClick={() => setMoreOpen(false)}
                                className={`${navLinkClass(isActive)} block w-full text-left`}
                              >
                                {genre.name}
                              </SafeLink>
                            );
                          })}
                        </div>
                      </PopoverContent>
                    </Popover>
                  )}
                </nav>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* Unified circular search toggle (desktop + mobile) */}
                <ChunkyButton
                  ref={searchToggleRef}
                  variant="outline"
                  size="icon"
                  type="button"
                  aria-label={searchOpen ? 'Close search' : 'Open search'}
                  aria-expanded={searchOpen}
                  data-testid="search-toggle"
                  onClick={() => setSearchOpen((v) => !v)}
                  className="hover:bg-[var(--yellow)] hover:border-[var(--yellow-dark)]"
                >
                  {searchOpen ? (
                    <X width={18} height={18} aria-hidden="true" />
                  ) : (
                    <Search width={20} height={20} aria-hidden="true" />
                  )}
                </ChunkyButton>
                {/* Mobile menu trigger */}
                <ChunkyButton
                  variant="outline"
                  size="icon"
                  type="button"
                  aria-label="Open menu"
                  aria-expanded={mobileMenuOpen}
                  data-testid="mobile-menu-button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="md:hidden"
                >
                  <Menu width={20} height={20} aria-hidden="true" />
                </ChunkyButton>
              </div>
            </div>

            {/* Search popover dialog card */}
            {searchOpen && (
              <div
                ref={searchContainerRef}
                className="absolute top-full left-0 right-0 mt-2 z-50"
              >
                <div
                  role="dialog"
                  aria-label="Catalog search"
                  data-testid="search-popover"
                  className="w-full rounded-2xl border-2 border-[var(--border)] bg-[var(--surface)] p-4 shadow-2xl"
                >
                  <CatalogSearch
                    genre={currentGenreSlug}
                    onSelectSeries={handleSelectSeries}
                    className="w-full max-w-none"
                    autoFocus
                  />
                  <button
                    type="button"
                    aria-label="Close search"
                    data-testid="search-popover-close"
                    onClick={closeSearch}
                    className="sr-only"
                  >
                    Close search
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div
          data-testid="mobile-drawer-backdrop"
          className="fixed inset-0 z-[60]"
        >
          <div
            aria-hidden="true"
            data-testid="mobile-drawer-overlay"
            onClick={closeMobileMenu}
            className="absolute inset-0 bg-black/60"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            data-testid="mobile-drawer"
            className="absolute top-4 left-4 bottom-4 w-72 max-w-[80vw] rounded-2xl border-2 border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col gap-2 overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between mb-2">
              <img
                src={brandLogoSrc}
                alt="Private Movie"
                className="h-9 w-auto"
              />
              <ChunkyButton
                variant="outline"
                size="icon"
                type="button"
                aria-label="Close menu"
                data-testid="mobile-drawer-close"
                onClick={closeMobileMenu}
              >
                <X width={18} height={18} aria-hidden="true" />
              </ChunkyButton>
            </div>
            <nav aria-label="Mobile Navigation" className="flex flex-col gap-2">
              <SafeLink
                to="/"
                onClick={closeMobileMenu}
                className={`${navLinkClass(pathname === '/')} block px-4 py-2 text-base`}
              >
                Home
              </SafeLink>
              {bigGenres.map((genre) => {
                const targetPath = `/genres/${genre.slug}`;
                const isActive = pathname === targetPath;
                return (
                  <SafeLink
                    key={genre.id}
                    to="/genres/$slug"
                    params={{ slug: genre.slug }}
                    onClick={closeMobileMenu}
                    className={`${navLinkClass(isActive)} block px-4 py-2 text-base`}
                  >
                    {genre.name}
                  </SafeLink>
                );
              })}
            </nav>
          </div>
        </div>
      )}
    </>
  );
}
