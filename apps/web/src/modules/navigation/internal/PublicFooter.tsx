import { Github, ShieldCheck } from 'lucide-react';
import { ChunkyTooltip } from '@/components/ui/chunky-tooltip';
import { useUIStore } from '@/store/uiStore';
import { SafeLink } from './SafeLink';

export function PublicFooter() {
  const theme = useUIStore((s) => s.theme);
  const brandLogoSrc =
    theme === 'light' ? '/assets/logo-full-dark.png' : '/assets/logo-full.png';

  const handleScrollToTop = () => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  return (
    <footer
      data-testid="public-footer"
      className="w-full border-t-2 border-[var(--border)] bg-[var(--surface)]"
    >
      <div className="mx-auto flex w-full flex-wrap sm:flex-nowrap items-center justify-between gap-x-4 gap-y-3 px-4 sm:px-8 md:px-16 py-5">
        <ChunkyTooltip content="Back to top">
          <button
            type="button"
            aria-label="Scroll to top"
            onClick={handleScrollToTop}
            className="order-1 shrink-0 rounded-xl p-1 cursor-pointer transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue)]"
          >
            <img
              src={brandLogoSrc}
              alt="Private Movie logo"
              className="h-7 sm:h-8 w-auto"
            />
          </button>
        </ChunkyTooltip>

        <p className="order-3 sm:order-2 basis-full sm:basis-auto sm:flex-1 text-center font-sans text-xs sm:text-sm text-[var(--muted)]">
          Fully open source — explore the code and contribute anytime.
        </p>

        <div className="order-2 sm:order-3 shrink-0 flex items-center gap-2.5">
          <SafeLink
            to="/guide/adblock"
            className="inline-flex items-center gap-2 rounded-2xl border-2 border-b-4 border-[var(--border)] bg-[var(--surface-raised)] px-3 sm:px-4 py-2 font-sans text-xs sm:text-sm font-extrabold text-[var(--ink)] transition-all hover:border-[var(--border-strong)] active:translate-y-[2px] active:border-b-2 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue)]"
          >
            <ShieldCheck
              className="h-4 w-4 shrink-0 text-[var(--green)]"
              aria-hidden="true"
            />
            <span className="sm:hidden">Adblock</span>
            <span className="hidden sm:inline">Adblock Guide</span>
          </SafeLink>

          <ChunkyTooltip content="View on GitHub">
            <a
              href="https://github.com/titanaprilian/private-movie"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="View source on GitHub"
              className="inline-flex items-center justify-center w-[44px] h-[44px] min-h-[44px] min-w-[44px] rounded-2xl border-2 border-b-4 border-[var(--border)] bg-[var(--surface-raised)] text-[var(--ink)] transition-all hover:border-[var(--border-strong)] active:translate-y-[2px] active:border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue)]"
            >
              <Github className="h-5 w-5" aria-hidden="true" />
            </a>
          </ChunkyTooltip>
        </div>
      </div>
    </footer>
  );
}
