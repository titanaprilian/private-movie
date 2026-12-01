/**
 * Locks `--stable-vh` on `:root` to the initial `innerHeight` and updates it
 * only on width-changing `resize` or `orientationchange` events, preventing
 * height-only iOS WKWebView toolbar resizes from triggering layout jumps.
 */
export function initStableVh(win: Window = window): () => void {
  let lastWidth = win.innerWidth;

  const setStableVh = () => {
    win.document.documentElement.style.setProperty(
      '--stable-vh',
      `${win.innerHeight}px`
    );
  };

  setStableVh();

  const onResize = () => {
    if (win.innerWidth === lastWidth) return;
    lastWidth = win.innerWidth;
    setStableVh();
  };

  const onOrientationChange = () => {
    lastWidth = win.innerWidth;
    setStableVh();
  };

  win.addEventListener('resize', onResize, { passive: true });
  win.addEventListener('orientationchange', onOrientationChange, {
    passive: true,
  });

  return () => {
    win.removeEventListener('resize', onResize);
    win.removeEventListener('orientationchange', onOrientationChange);
  };
}
