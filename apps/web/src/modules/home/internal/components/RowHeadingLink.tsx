import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';

const HEADING_CLASS =
  'font-display text-xl md:text-2xl font-bold mb-3 text-[var(--ink)] px-8 md:px-16';
const LINK_CLASS =
  'group/heading inline-flex cursor-pointer items-center gap-2 rounded-lg px-2 -mx-2 py-1 transition-colors hover:bg-[var(--surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink)]';
const CHEVRON_CLASS =
  'w-5 h-5 text-[var(--muted)] transition-[opacity,transform] md:opacity-0 md:group-hover/heading:opacity-100 md:group-focus-visible/heading:opacity-100 md:group-hover/heading:translate-x-1';

export type RowHeadingTarget =
  | { kind: 'genre'; slug: string; filter: 'all' | 'ongoing' }
  | { kind: 'browse'; filter: 'ongoing' | 'recent' };

export function RowHeadingLink({
  target,
  children,
}: {
  target: RowHeadingTarget;
  children: ReactNode;
}) {
  const content = (
    <>
      <span>{children}</span>
      <ChevronRight className={CHEVRON_CLASS} aria-hidden="true" />
    </>
  );

  return (
    <h2 className={HEADING_CLASS}>
      {target.kind === 'genre' ? (
        <Link
          to="/genres/$slug"
          params={{ slug: target.slug }}
          search={{ filter: target.filter }}
          hash="catalog"
          className={LINK_CLASS}
        >
          {content}
        </Link>
      ) : (
        <Link
          to="/browse"
          search={{ filter: target.filter }}
          className={LINK_CLASS}
        >
          {content}
        </Link>
      )}
    </h2>
  );
}
