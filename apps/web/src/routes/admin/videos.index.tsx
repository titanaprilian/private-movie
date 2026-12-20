import { createFileRoute } from '@tanstack/react-router';
import { SeriesGrid } from '@/modules/videos';

export type SeriesListSearch = {
  page?: number;
  q?: string;
  genre?: string;
  tab?: 'all' | 'featured' | 'ongoing';
  highlighted?: boolean;
  view?: 'grid' | 'table';
  limit?: number;
};

function parseViewParam(value: unknown): 'grid' | 'table' | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const normalized = value.trim().toLowerCase();
  return normalized === 'table' || normalized === 'grid'
    ? normalized
    : undefined;
}

function parseLimitParam(value: unknown): number | undefined {
  const num =
    typeof value === 'number' ? value : value ? Number(value) : undefined;
  if (num === undefined || !Number.isFinite(num) || num <= 0) {
    return undefined;
  }
  return Math.min(Math.max(Math.trunc(num), 1), 100);
}

export const Route = createFileRoute('/admin/videos/')({
  validateSearch: (search: Record<string, unknown>): SeriesListSearch => {
    const pageNum =
      typeof search.page === 'number'
        ? search.page
        : search.page
          ? Number(search.page)
          : 1;
    const page = Number.isInteger(pageNum) && pageNum > 0 ? pageNum : 1;
    const rawQ = typeof search.q === 'string' ? search.q.trim() : undefined;
    const q = rawQ && rawQ.length > 0 ? rawQ : undefined;
    const rawGenre =
      typeof search.genre === 'string' ? search.genre.trim() : undefined;
    const genre = rawGenre && rawGenre.length > 0 ? rawGenre : undefined;
    const rawTab =
      typeof search.tab === 'string'
        ? search.tab.trim().toLowerCase()
        : undefined;
    const tab =
      rawTab === 'featured' || rawTab === 'ongoing' || rawTab === 'all'
        ? (rawTab as 'all' | 'featured' | 'ongoing')
        : undefined;
    const rawHighlighted = search.highlighted;
    const highlighted =
      rawHighlighted === true ||
      rawHighlighted === 'true' ||
      rawHighlighted === 1 ||
      rawHighlighted === '1'
        ? true
        : undefined;

    return {
      page,
      q,
      genre,
      tab,
      highlighted,
      view: parseViewParam(search.view),
      limit: parseLimitParam(search.limit),
    };
  },
  component: VideosIndexPage,
});

export function VideosIndexPage() {
  return <SeriesGrid />;
}
