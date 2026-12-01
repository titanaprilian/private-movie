import { renderHook, act } from '../../utils';
import { describe, expect, it, vi } from 'vitest';
import { useEpisodeTable } from '@/modules/videos/internal/seasons';
import { getEpisodeReleaseDate } from '@/modules/videos/internal/seasons/hooks/useEpisodeTable';
import type { SeriesDetails } from '@/modules/videos/internal/api';

type Ep = SeriesDetails['episodes'][number];

const mockEpisodes = [
  {
    id: 'ep-1',
    title: 'Charlie',
    order: 3,
    duration: '24:15',
    description: 'lorem',
    createdAt: '2026-01-03T00:00:00.000Z',
  },
  {
    id: 'ep-2',
    title: 'Alpha Episode 10',
    order: 1,
    duration: '22:30',
    description: 'ipsum',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'ep-3',
    title: 'Alpha Episode 2',
    order: 2,
    duration: '01:05:00',
    description: 'dolor',
    createdAt: '2026-01-02T00:00:00.000Z',
  },
] as unknown as Ep[];

describe('useEpisodeTable', () => {
  it('toggles selection in uncontrolled mode and notifies', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() =>
      useEpisodeTable({
        episodes: mockEpisodes,
        onSelectedEpisodeIdsChange: onChange,
      })
    );
    act(() => {
      result.current.handleToggleEpisode('ep-1');
    });
    expect(result.current.activeSelectedIds).toEqual(['ep-1']);
    expect(onChange).toHaveBeenCalledWith(['ep-1']);
    act(() => {
      result.current.handleToggleEpisode('ep-1');
    });
    expect(result.current.activeSelectedIds).toEqual([]);
  });

  it('supports controlled selection without internal state', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() =>
      useEpisodeTable({
        episodes: mockEpisodes,
        selectedEpisodeIds: ['ep-2'],
        onSelectedEpisodeIdsChange: onChange,
      })
    );
    expect(result.current.isControlledSelection).toBe(true);
    expect(result.current.activeSelectedIds).toEqual(['ep-2']);
    act(() => {
      result.current.handleToggleSelectAll(true);
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.arrayContaining(['ep-1', 'ep-2', 'ep-3'])
    );
  });

  it('selects a range on Shift-click', () => {
    const { result } = renderHook(() =>
      useEpisodeTable({ episodes: mockEpisodes })
    );
    // default sort is by order asc → visible order: ep-2, ep-3, ep-1
    expect(result.current.sortedEpisodes.map((e) => e.id)).toEqual([
      'ep-2',
      'ep-3',
      'ep-1',
    ]);
    act(() => {
      result.current.handleRowCheckboxClick({ shiftKey: false }, 'ep-2', 0);
    });
    act(() => {
      result.current.handleRowCheckboxClick({ shiftKey: true }, 'ep-1', 2);
    });
    expect(result.current.activeSelectedIds).toEqual(
      expect.arrayContaining(['ep-2', 'ep-3', 'ep-1'])
    );
    expect(result.current.activeSelectedIds).toHaveLength(3);
  });

  it('filters by search query across title and description', () => {
    const { result } = renderHook(() =>
      useEpisodeTable({ episodes: mockEpisodes })
    );
    act(() => {
      result.current.setSearchQuery('lorem');
    });
    expect(result.current.isFiltered).toBe(true);
    expect(result.current.sortedEpisodes.map((e) => e.id)).toEqual(['ep-1']);
    expect(result.current.isDragDisabled).toBe(true);
  });

  it('sorts by title numerically and toggles direction', () => {
    const { result } = renderHook(() =>
      useEpisodeTable({ episodes: mockEpisodes })
    );
    act(() => {
      result.current.handleSort('title');
    });
    expect(result.current.sortedEpisodes.map((e) => e.id)).toEqual([
      'ep-3',
      'ep-2',
      'ep-1',
    ]);
    act(() => {
      result.current.handleSort('title');
    });
    expect(result.current.sortDirection).toBe('desc');
    expect(result.current.sortedEpisodes.map((e) => e.id)).toEqual([
      'ep-1',
      'ep-2',
      'ep-3',
    ]);
  });

  it('sorts by duration and release date', () => {
    const { result } = renderHook(() =>
      useEpisodeTable({ episodes: mockEpisodes })
    );
    act(() => {
      result.current.handleSort('duration');
    });
    expect(result.current.sortedEpisodes.map((e) => e.id).slice(0, 1)).toEqual([
      'ep-2',
    ]);
    act(() => {
      result.current.handleSort('releaseDate');
    });
    expect(result.current.sortedEpisodes.map((e) => e.id)).toEqual([
      'ep-2',
      'ep-3',
      'ep-1',
    ]);
  });

  it('computes select-all and indeterminate state on visible rows', () => {
    const { result } = renderHook(() =>
      useEpisodeTable({ episodes: mockEpisodes })
    );
    act(() => {
      result.current.setSearchQuery('alpha');
    });
    // visible: ep-2, ep-3
    act(() => {
      result.current.handleToggleEpisode('ep-2');
    });
    expect(result.current.isIndeterminate).toBe(true);
    expect(result.current.allVisibleSelected).toBe(false);
    act(() => {
      result.current.handleToggleSelectAll(true);
    });
    expect(result.current.allVisibleSelected).toBe(true);
  });

  it('sorts by releaseDate using airDate when present and falling back to createdAt', () => {
    const episodesWithAirDate = [
      {
        id: 'ep-later-air',
        title: 'Later Air Date',
        order: 1,
        createdAt: '2026-01-01T00:00:00.000Z',
        airDate: '2025-10-20T00:00:00.000Z',
      },
      {
        id: 'ep-earlier-air',
        title: 'Earlier Air Date',
        order: 2,
        createdAt: '2026-01-02T00:00:00.000Z',
        airDate: '2025-10-05T00:00:00.000Z',
      },
      {
        id: 'ep-fallback-created',
        title: 'Fallback CreatedAt',
        order: 3,
        createdAt: '2026-01-03T00:00:00.000Z',
        airDate: null,
      },
    ] as unknown as Ep[];

    const { result } = renderHook(() =>
      useEpisodeTable({ episodes: episodesWithAirDate })
    );
    act(() => {
      result.current.handleSort('releaseDate');
    });
    expect(result.current.sortedEpisodes.map((e) => e.id)).toEqual([
      'ep-earlier-air',
      'ep-later-air',
      'ep-fallback-created',
    ]);
  });
});

describe('getEpisodeReleaseDate', () => {
  it('prefers airDate ISO string over createdAt', () => {
    const ep = {
      id: 'ep-1',
      title: 'Ep 1',
      airDate: '2024-04-12T00:00:00.000Z',
      createdAt: '2026-01-01T00:00:00.000Z',
    } as unknown as Ep;
    expect(getEpisodeReleaseDate(ep)).toBe('2024-04-12');
  });

  it('formats airDate Date instance as YYYY-MM-DD', () => {
    const ep = {
      id: 'ep-2',
      title: 'Ep 2',
      airDate: new Date('2024-05-03T15:30:00.000Z'),
      createdAt: '2026-01-01T00:00:00.000Z',
    } as unknown as Ep;
    expect(getEpisodeReleaseDate(ep)).toBe('2024-05-03');
  });

  it('falls back to createdAt when airDate is null, undefined, or empty', () => {
    const withNull = {
      id: 'ep-3',
      title: 'Ep 3',
      airDate: null,
      createdAt: '2026-01-01T00:00:00.000Z',
    } as unknown as Ep;
    const withUndefined = {
      id: 'ep-4',
      title: 'Ep 4',
      createdAt: new Date('2026-02-02T00:00:00.000Z'),
    } as unknown as Ep;
    const withEmpty = {
      id: 'ep-5',
      title: 'Ep 5',
      airDate: '   ',
      createdAt: '2026-03-03T00:00:00.000Z',
    } as unknown as Ep;

    expect(getEpisodeReleaseDate(withNull)).toBe('2026-01-01');
    expect(getEpisodeReleaseDate(withUndefined)).toBe('2026-02-02');
    expect(getEpisodeReleaseDate(withEmpty)).toBe('2026-03-03');
  });

  it('returns empty string when both airDate and createdAt are missing', () => {
    const ep = {
      id: 'ep-6',
      title: 'Ep 6',
      airDate: null,
    } as unknown as Ep;
    expect(getEpisodeReleaseDate(ep)).toBe('');
  });
});
