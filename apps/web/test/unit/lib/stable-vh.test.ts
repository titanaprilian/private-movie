import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { initStableVh } from '@/lib/stableVh';

function setViewport(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: width,
  });
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    writable: true,
    value: height,
  });
}

describe('initStableVh', () => {
  let cleanup: (() => void) | undefined;

  beforeEach(() => {
    document.documentElement.style.removeProperty('--stable-vh');
    setViewport(390, 844);
  });

  afterEach(() => {
    cleanup?.();
    cleanup = undefined;
    document.documentElement.style.removeProperty('--stable-vh');
  });

  it('sets --stable-vh to initial window.innerHeight in px', () => {
    cleanup = initStableVh();

    expect(document.documentElement.style.getPropertyValue('--stable-vh')).toBe(
      '844px'
    );
  });

  it('ignores height-only resize events (e.g. WKWebView toolbar collapse/expand)', () => {
    cleanup = initStableVh();

    setViewport(390, 920);
    window.dispatchEvent(new Event('resize'));
    expect(document.documentElement.style.getPropertyValue('--stable-vh')).toBe(
      '844px'
    );

    setViewport(390, 780);
    window.dispatchEvent(new Event('resize'));
    expect(document.documentElement.style.getPropertyValue('--stable-vh')).toBe(
      '844px'
    );
  });

  it('updates --stable-vh when window.innerWidth changes on resize', () => {
    cleanup = initStableVh();

    setViewport(844, 390);
    window.dispatchEvent(new Event('resize'));

    expect(document.documentElement.style.getPropertyValue('--stable-vh')).toBe(
      '390px'
    );

    // Subsequent height-only resize at the new width is ignored
    setViewport(844, 420);
    window.dispatchEvent(new Event('resize'));
    expect(document.documentElement.style.getPropertyValue('--stable-vh')).toBe(
      '390px'
    );
  });

  it('updates --stable-vh and lastWidth on orientationchange', () => {
    cleanup = initStableVh();

    setViewport(844, 390);
    window.dispatchEvent(new Event('orientationchange'));

    expect(document.documentElement.style.getPropertyValue('--stable-vh')).toBe(
      '390px'
    );

    // Height-only resize at the new orientation width stays locked
    setViewport(844, 430);
    window.dispatchEvent(new Event('resize'));
    expect(document.documentElement.style.getPropertyValue('--stable-vh')).toBe(
      '390px'
    );
  });

  it('removes listeners when cleanup is called', () => {
    cleanup = initStableVh();
    cleanup();
    cleanup = undefined;

    setViewport(844, 390);
    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('orientationchange'));

    expect(document.documentElement.style.getPropertyValue('--stable-vh')).toBe(
      '844px'
    );
  });
});
