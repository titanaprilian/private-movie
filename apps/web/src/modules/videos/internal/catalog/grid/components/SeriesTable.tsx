import { useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { Eye, ImageOff, Pencil, Star, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ChunkyActionMenu } from '@/components/ui/chunky-action-menu';
import { ChunkyCard } from '@/components/ui/chunky-card';
import { ChunkySkeleton } from '@/components/ui/chunky-skeleton';
import {
  ChunkyTable,
  ChunkyTableBody,
  ChunkyTableCell,
  ChunkyTableHeader,
  ChunkyTableHeaderCell,
  ChunkyTableRow,
} from '@/components/ui/chunky-table';
import { ChunkyTooltip } from '@/components/ui/chunky-tooltip';
import type { SeriesCardItem, SeriesTableProps } from '../../types';

const GRID_COLUMNS =
  'lg:grid lg:grid-cols-[minmax(220px,2.2fr)_minmax(140px,1.2fr)_minmax(150px,1.4fr)_minmax(120px,0.9fr)_100px_110px_48px] lg:items-center lg:gap-3.5';

const MAX_VISIBLE_GENRES = 3;

const updatedAtFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

function formatUpdatedAt(value: Date | string | null | undefined): string {
  if (!value) {
    return '—';
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return updatedAtFormatter.format(date);
}

function getGenreLabels(item: SeriesCardItem): string[] {
  if (!Array.isArray(item.genres)) {
    return [];
  }
  return item.genres
    .map((genre) => (typeof genre === 'string' ? genre : genre.name))
    .filter((name): name is string => Boolean(name && name.trim()));
}

function getIsOngoing(item: SeriesCardItem): boolean {
  return Boolean(
    item.hasOngoing || item.seasons?.some((s) => s.status === 'ongoing')
  );
}

function getTypeLabel(type: SeriesCardItem['type']): string {
  return type === 'movie' ? 'Movie' : 'TV';
}

interface SeriesTableRowProps {
  item: SeriesCardItem;
  onToggleFeatured: (item: SeriesCardItem, e: React.MouseEvent) => void;
  onToggleHighlight?: (item: SeriesCardItem, e: React.MouseEvent) => void;
  onEdit: (item: SeriesCardItem, e?: React.MouseEvent) => void;
  onDelete: (item: SeriesCardItem, e?: React.MouseEvent) => void;
}

function SeriesTableRow({
  item,
  onToggleFeatured,
  onToggleHighlight,
  onEdit,
  onDelete,
}: SeriesTableRowProps) {
  const navigate = useNavigate();
  const [imgFailed, setImgFailed] = useState(false);

  const showImg = Boolean(item.posterUrl) && !imgFailed;
  const isFeatured = Boolean(item.isFeatured);
  const isHighlighted = Boolean(item.isOngoingHighlighted);
  const isOngoing = getIsOngoing(item);
  const genres = getGenreLabels(item);
  const visibleGenres = genres.slice(0, MAX_VISIBLE_GENRES);
  const extraGenreCount = genres.length - visibleGenres.length;
  const seasonCount = Array.isArray(item.seasons) ? item.seasons.length : 0;
  const hasTmdb = item.tmdbId !== null && item.tmdbId !== undefined;

  return (
    <ChunkyTableRow
      data-testid="series-table-row"
      data-series-id={item.id}
      className={cn(
        'bg-[var(--surface)] p-3 flex flex-col gap-3',
        GRID_COLUMNS
      )}
    >
      {/* Thumbnail + Title + Type + Source */}
      <ChunkyTableCell className="flex items-center gap-3">
        <Link
          to="/admin/videos/$seriesId"
          params={{ seriesId: item.id }}
          aria-label={`View ${item.title}`}
          className="relative h-14 w-10 shrink-0 overflow-hidden rounded-xl border-2 border-[var(--border)] bg-[var(--surface-raised)] flex items-center justify-center"
        >
          {showImg ? (
            <img
              src={item.posterUrl as string}
              alt={item.title}
              loading="lazy"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <ChunkyTooltip content="Missing poster">
              <span
                data-testid="series-table-missing-poster"
                aria-label="Missing poster"
                className="flex h-full w-full items-center justify-center bg-[var(--red)]/10 text-[var(--red)]"
              >
                <ImageOff size={16} strokeWidth={2} aria-hidden="true" />
              </span>
            </ChunkyTooltip>
          )}
        </Link>

        <div className="min-w-0 flex-1 space-y-1">
          <Link
            to="/admin/videos/$seriesId"
            params={{ seriesId: item.id }}
            className="block truncate font-extrabold text-[15px] leading-snug text-[var(--ink)] transition-colors hover:text-[var(--blue)]"
          >
            {item.title}
          </Link>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center rounded-lg border-2 border-[var(--blue)] bg-[var(--blue-soft)] px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.5px] text-[var(--blue)]">
              {getTypeLabel(item.type)}
            </span>
            <span className="inline-flex items-center rounded-lg border-2 border-[var(--border)] bg-[var(--surface-raised)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--muted)]">
              {item.source}
            </span>
          </div>
        </div>
      </ChunkyTableCell>

      {/* TMDB ID & Sync Status */}
      <ChunkyTableCell className="flex flex-wrap items-center gap-1.5">
        {hasTmdb ? (
          <>
            <span className="font-mono text-xs font-bold text-[var(--ink)]">
              #{item.tmdbId}
            </span>
            {item.tmdbSyncStatus && (
              <span className="inline-flex items-center rounded-lg border-2 border-[var(--green)] bg-[var(--green-soft)] px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.5px] text-[var(--green)]">
                {item.tmdbSyncStatus}
              </span>
            )}
          </>
        ) : (
          <span className="inline-flex items-center rounded-lg border-2 border-[var(--gold-dark)] bg-[var(--gold-tint)] px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.5px] text-[var(--gold)]">
            Unlinked
          </span>
        )}
      </ChunkyTableCell>

      {/* Genres */}
      <ChunkyTableCell className="flex flex-wrap items-center gap-1">
        {genres.length === 0 ? (
          <span className="inline-flex items-center rounded-lg border-2 border-[var(--red)] bg-[var(--red)]/10 px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.5px] text-[var(--red)]">
            No genres
          </span>
        ) : (
          <>
            {visibleGenres.map((genre) => (
              <span
                key={genre}
                className="inline-flex items-center rounded-lg border-2 border-[var(--border)] bg-[var(--surface-raised)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink)]"
              >
                {genre}
              </span>
            ))}
            {extraGenreCount > 0 && (
              <span className="inline-flex items-center rounded-lg border-2 border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[11px] font-extrabold text-[var(--muted)]">
                +{extraGenreCount}
              </span>
            )}
          </>
        )}
      </ChunkyTableCell>

      {/* Seasons & Ongoing */}
      <ChunkyTableCell className="flex flex-wrap items-center gap-1.5">
        <span
          className={cn(
            'inline-flex items-center rounded-lg border-2 px-2 py-0.5 text-[11px] font-extrabold',
            seasonCount === 0
              ? 'border-[var(--red)] bg-[var(--red)]/10 text-[var(--red)]'
              : 'border-[var(--border)] bg-[var(--surface-raised)] text-[var(--ink)]'
          )}
        >
          {seasonCount} {seasonCount === 1 ? 'season' : 'seasons'}
        </span>
        {isOngoing && (
          <span className="inline-flex items-center rounded-lg border-2 border-[var(--gold-dark)] bg-[var(--gold-tint)] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.5px] text-[var(--gold)]">
            Ongoing
          </span>
        )}
      </ChunkyTableCell>

      {/* Inline Featured & Highlight Toggles */}
      <ChunkyTableCell className="flex items-center gap-1.5">
        <ChunkyTooltip
          content={isFeatured ? 'Remove from featured' : 'Mark as featured'}
        >
          <button
            type="button"
            aria-label={
              isFeatured
                ? `Remove ${item.title} from featured`
                : `Mark ${item.title} as featured`
            }
            aria-pressed={isFeatured}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleFeatured(item, e);
            }}
            className={cn(
              'inline-flex h-9 w-9 items-center justify-center rounded-xl border-2 border-b-[3px] transition-all cursor-pointer active:translate-y-[2px] active:border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue)]',
              isFeatured
                ? 'border-[var(--green)] bg-[var(--green-soft)] text-[var(--green)]'
                : 'border-[var(--border)] bg-[var(--surface-raised)] text-[var(--muted)] hover:text-[var(--green)]'
            )}
          >
            <Star
              size={15}
              strokeWidth={2}
              fill={isFeatured ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          </button>
        </ChunkyTooltip>

        {onToggleHighlight && (
          <ChunkyTooltip
            content={
              isHighlighted
                ? 'Remove ongoing highlight'
                : 'Highlight in ongoing feed'
            }
          >
            <button
              type="button"
              aria-label={`${isHighlighted ? 'Unhighlight' : 'Highlight'} ${item.title}`}
              aria-pressed={isHighlighted}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onToggleHighlight(item, e);
              }}
              className={cn(
                'inline-flex h-9 w-9 items-center justify-center rounded-xl border-2 border-b-[3px] transition-all cursor-pointer active:translate-y-[2px] active:border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue)]',
                isHighlighted
                  ? 'border-[var(--gold-dark)] bg-[var(--gold-tint)] text-[var(--gold)]'
                  : 'border-[var(--border)] bg-[var(--surface-raised)] text-[var(--muted)] hover:text-[var(--gold)]'
              )}
            >
              <Star
                size={15}
                strokeWidth={2}
                fill={isHighlighted ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
            </button>
          </ChunkyTooltip>
        )}
      </ChunkyTableCell>

      {/* Updated Date */}
      <ChunkyTableCell className="font-mono text-xs font-semibold text-[var(--muted)]">
        {formatUpdatedAt(item.updatedAt)}
      </ChunkyTableCell>

      {/* Row Actions Menu */}
      <ChunkyTableCell className="flex justify-end">
        <ChunkyActionMenu
          triggerLabel={`Actions for ${item.title}`}
          items={[
            {
              label: 'View Details',
              icon: <Eye size={15} strokeWidth={2} aria-hidden="true" />,
              onSelect: () => {
                navigate({
                  to: '/admin/videos/$seriesId',
                  params: { seriesId: item.id },
                });
              },
            },
            {
              label: 'Edit',
              icon: <Pencil size={15} strokeWidth={2} aria-hidden="true" />,
              onSelect: () => onEdit(item),
            },
            {
              label: 'Delete',
              icon: <Trash2 size={15} strokeWidth={2} aria-hidden="true" />,
              danger: true,
              onSelect: () => onDelete(item),
            },
          ]}
        />
      </ChunkyTableCell>
    </ChunkyTableRow>
  );
}

export function SeriesTable({
  items,
  isLoading = false,
  skeletonCount = 20,
  onToggleFeatured,
  onToggleHighlight,
  onEdit,
  onDelete,
}: SeriesTableProps) {
  return (
    <ChunkyTable data-testid="series-table">
      <ChunkyTableHeader className={GRID_COLUMNS}>
        <ChunkyTableHeaderCell>Series</ChunkyTableHeaderCell>
        <ChunkyTableHeaderCell>TMDB / Sync</ChunkyTableHeaderCell>
        <ChunkyTableHeaderCell>Genres</ChunkyTableHeaderCell>
        <ChunkyTableHeaderCell>Seasons</ChunkyTableHeaderCell>
        <ChunkyTableHeaderCell>Flags</ChunkyTableHeaderCell>
        <ChunkyTableHeaderCell>Updated</ChunkyTableHeaderCell>
        <ChunkyTableHeaderCell className="sr-only">
          Actions
        </ChunkyTableHeaderCell>
      </ChunkyTableHeader>

      {isLoading ? (
        <ChunkyTableBody>
          {Array.from({ length: skeletonCount }).map((_, index) => (
            <ChunkyTableRow
              key={index}
              data-testid="series-table-skeleton"
              className={cn(
                'bg-[var(--surface)] p-3 flex flex-col gap-3',
                GRID_COLUMNS
              )}
            >
              <div className="flex items-center gap-3">
                <ChunkySkeleton className="h-14 w-10 rounded-xl shrink-0" />
                <div className="space-y-2 flex-1 min-w-0">
                  <ChunkySkeleton className="h-4 w-3/4" />
                  <ChunkySkeleton className="h-3 w-1/3" />
                </div>
              </div>
              <ChunkySkeleton className="h-5 w-20" />
              <ChunkySkeleton className="h-5 w-28" />
              <ChunkySkeleton className="h-5 w-20" />
              <ChunkySkeleton className="h-8 w-20" />
              <ChunkySkeleton className="h-4 w-20" />
              <ChunkySkeleton className="h-10 w-10 rounded-xl ml-auto" />
            </ChunkyTableRow>
          ))}
        </ChunkyTableBody>
      ) : items.length === 0 ? (
        <ChunkyCard className="p-8 text-center">
          <p className="font-display font-bold text-lg text-[var(--ink)]">
            No series match your filter.
          </p>
        </ChunkyCard>
      ) : (
        <ChunkyTableBody>
          {items.map((item) => (
            <SeriesTableRow
              key={item.id}
              item={item}
              onToggleFeatured={onToggleFeatured}
              onToggleHighlight={onToggleHighlight}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </ChunkyTableBody>
      )}
    </ChunkyTable>
  );
}
