import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { SERIES_PAGE_LIMIT } from '../../../api';
import type {
  SeriesGridQueryParams,
  SeriesGridTab,
  SeriesSearch,
  SeriesViewMode,
  UseSeriesGridSearchResult,
} from '../../types';

const SERIES_GRID_SEARCH_DEBOUNCE_MS = 250;
const SERIES_VIEW_STORAGE_KEY = 'admin_videos_view_mode';
const SERIES_TABLE_DEFAULT_LIMIT = 20;

function readStoredViewMode(): SeriesViewMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return 'grid';
    }
    return window.localStorage.getItem(SERIES_VIEW_STORAGE_KEY) === 'table'
      ? 'table'
      : 'grid';
  } catch {
    return 'grid';
  }
}

function writeStoredViewMode(mode: SeriesViewMode): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SERIES_VIEW_STORAGE_KEY, mode);
    }
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

function toViewMode(search: SeriesSearch): SeriesViewMode {
  if (search.view === 'table' || search.view === 'grid') {
    return search.view;
  }
  return readStoredViewMode();
}

function toPageSize(search: SeriesSearch, viewMode: SeriesViewMode): number {
  if (
    typeof search.limit === 'number' &&
    Number.isInteger(search.limit) &&
    search.limit >= 1 &&
    search.limit <= 100
  ) {
    return search.limit;
  }
  return viewMode === 'table' ? SERIES_TABLE_DEFAULT_LIMIT : SERIES_PAGE_LIMIT;
}

function toCurrentPage(search: SeriesSearch): number {
  return Number.isInteger(search.page) && (search.page as number) > 0
    ? (search.page as number)
    : 1;
}

function buildSeriesGridQueryParams(
  search: SeriesSearch,
  currentPage: number,
  pageSize: number
): SeriesGridQueryParams {
  return {
    page: currentPage,
    q: search.q,
    genre: search.genre,
    tab: search.tab,
    highlighted: search.highlighted,
    limit: pageSize,
  };
}

function toSelectedSlugs(search: SeriesSearch): string[] {
  return search.genre
    ? search.genre
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
}

function findScrollContainer(element: HTMLElement | null): HTMLElement | null {
  if (!element) {
    return null;
  }
  let parent = element.parentElement;
  while (parent) {
    const overflowY = window.getComputedStyle(parent).overflowY;
    const isScrollable =
      (overflowY === 'auto' || overflowY === 'scroll') &&
      parent.scrollHeight >= parent.clientHeight;
    if (isScrollable || parent.tagName === 'MAIN') {
      return parent;
    }
    parent = parent.parentElement;
  }
  return null;
}

function scrollCatalogToTop(element: HTMLElement | null): void {
  const container = findScrollContainer(element);
  if (container && typeof container.scrollTo === 'function') {
    container.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  if (element?.scrollIntoView) {
    element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

/**
 * Manages TanStack Router search params, debounced text search, tab changes,
 * genre selection, view mode, page size, page clamping, and pagination
 * navigation for SeriesGrid.
 */
export function useSeriesGridSearch(): UseSeriesGridSearchResult {
  const search = useSearch({ from: '/admin/videos/' }) as SeriesSearch;
  const navigate = useNavigate({ from: '/admin/videos/' });

  const currentPage = toCurrentPage(search);
  const viewMode = toViewMode(search);
  const pageSize = toPageSize(search, viewMode);
  const activeTab: SeriesGridTab =
    search.tab === 'featured' || search.tab === 'ongoing' ? search.tab : 'all';
  const highlightedOnly = search.highlighted === true;
  const selectedSlugs = toSelectedSlugs(search);
  const queryParams = buildSeriesGridQueryParams(search, currentPage, pageSize);

  const searchQ = search.q ?? '';
  const [inputValue, setInputValue] = useState(searchQ);
  const lastSyncedQRef = useRef(searchQ);

  const [pageBounds, setPageBounds] = useState({
    total: 0,
    limit: pageSize,
  });
  const syncPageBounds = (total: number, limit: number) => {
    setPageBounds((prev) =>
      prev.total === total && prev.limit === limit ? prev : { total, limit }
    );
  };

  const limit = pageBounds.limit || pageSize;
  const totalPages = Math.max(1, Math.ceil(pageBounds.total / limit));

  const handleToggleHighlightedOnly = () => {
    navigate({
      search: (old: Record<string, unknown>) => ({
        ...old,
        highlighted: highlightedOnly ? undefined : true,
        page: 1,
      }),
    });
  };

  const handleTabChange = (nextTab: string) => {
    navigate({
      search: (old: Record<string, unknown>) => ({
        ...old,
        tab:
          nextTab === 'all' ? undefined : (nextTab as 'featured' | 'ongoing'),
        page: 1,
      }),
    });
  };

  const handleGenreSelectionChange = (next: string[]) => {
    navigate({
      search: (old: Record<string, unknown>) => ({
        ...old,
        genre: next.length > 0 ? next.join(',') : undefined,
        page: 1,
      }),
    });
  };

  const handleToggleGenre = (slug: string) => {
    const next = selectedSlugs.includes(slug)
      ? selectedSlugs.filter((s) => s !== slug)
      : [...selectedSlugs, slug];
    handleGenreSelectionChange(next);
  };

  const handleViewModeChange = (nextMode: SeriesViewMode) => {
    writeStoredViewMode(nextMode);
    navigate({
      search: (old: Record<string, unknown>) => ({
        ...old,
        view: nextMode === 'table' ? 'table' : undefined,
        page: 1,
      }),
    });
  };

  const handlePageSizeChange = (nextLimit: number) => {
    const clamped =
      Number.isFinite(nextLimit) && nextLimit > 0
        ? Math.min(Math.max(Math.trunc(nextLimit), 1), 100)
        : pageSize;
    navigate({
      search: (old: Record<string, unknown>) => ({
        ...old,
        limit: clamped,
        page: 1,
      }),
    });
  };

  useEffect(() => {
    if (searchQ !== lastSyncedQRef.current) {
      lastSyncedQRef.current = searchQ;
      setInputValue(searchQ);
    }
  }, [searchQ]);

  useEffect(() => {
    const trimmed = inputValue.trim();
    if (trimmed === lastSyncedQRef.current) {
      return;
    }

    const handler = setTimeout(() => {
      lastSyncedQRef.current = trimmed;
      navigate({
        search: (old: Record<string, unknown>) => ({
          ...old,
          q: trimmed || undefined,
          page: 1,
        }),
        replace: true,
      });
    }, SERIES_GRID_SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(handler);
    };
  }, [inputValue, navigate]);

  // Clamp out-of-bounds page params to valid ranges.
  useEffect(() => {
    if (pageBounds.total > 0 && currentPage > totalPages) {
      navigate({
        search: (old: Record<string, unknown>) => ({
          ...old,
          page: totalPages,
        }),
        replace: true,
      });
    }
  }, [currentPage, totalPages, pageBounds.total, navigate]);

  const gridTopRef = useRef<HTMLDivElement>(null);

  const goToPage = (page: number) => {
    navigate({
      search: (old: Record<string, unknown>) => ({ ...old, page }),
      resetScroll: false,
    });
    scrollCatalogToTop(gridTopRef.current);
  };

  return {
    currentPage,
    activeTab,
    highlightedOnly,
    selectedSlugs,
    viewMode,
    pageSize,
    inputValue,
    setInputValue,
    queryParams,
    totalPages,
    syncPageBounds,
    handleToggleHighlightedOnly,
    handleTabChange,
    handleGenreSelectionChange,
    handleToggleGenre,
    handleViewModeChange,
    handlePageSizeChange,
    gridTopRef,
    goToPage,
  };
}
