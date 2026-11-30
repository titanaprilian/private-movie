import { useEffect, useState } from 'react';

const SCROLL_PILL_ENTER_Y = 48;
const SCROLL_PILL_EXIT_Y = 20;
export const PILL_VISIBLE_GENRES_MD = 3;
export const PILL_VISIBLE_GENRES_LG = 5;

const LG_MEDIA_QUERY = '(min-width: 1024px)';

/**
 * Computes the next pill state using hysteresis bounds so scrolling near
 * the threshold does not flicker.
 */
function nextScrollPillState(isScrolled: boolean, scrollY: number): boolean {
  if (!isScrolled && scrollY > SCROLL_PILL_ENTER_Y) {
    return true;
  }
  if (isScrolled && scrollY < SCROLL_PILL_EXIT_Y) {
    return false;
  }
  return isScrolled;
}

function readInitialScrolled(): boolean {
  if (typeof window === 'undefined') return false;
  return window.scrollY > SCROLL_PILL_ENTER_Y;
}

function readIsLgViewport(): boolean {
  if (typeof window === 'undefined') return true;
  if (typeof window.matchMedia === 'function') {
    const media = window.matchMedia(LG_MEDIA_QUERY);
    // JSDOM's stubbed matchMedia (if present) may not track innerWidth
    if (media && typeof media.matches === 'boolean') {
      return media.matches || window.innerWidth >= 1024;
    }
  }
  return window.innerWidth >= 1024;
}

/**
 * Tracks whether PublicNavbar should render in floating pill mode and
 * whether the viewport is at the desktop `lg` breakpoint or wider.
 */
export function useScrollPill() {
  const [isScrolled, setIsScrolled] = useState<boolean>(readInitialScrolled);
  const [isLgViewport, setIsLgViewport] = useState<boolean>(readIsLgViewport);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let rafId: number | null = null;

    const updateScroll = () => {
      rafId = null;
      const y = window.scrollY;
      setIsScrolled((prev) => nextScrollPillState(prev, y));
    };

    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateScroll);
    };

    const handleResize = () => {
      setIsLgViewport(readIsLgViewport());
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia(LG_MEDIA_QUERY)
        : null;
    mediaQuery?.addEventListener?.('change', handleResize);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
      mediaQuery?.removeEventListener?.('change', handleResize);
    };
  }, []);

  return { isScrolled, isLgViewport };
}
