import { ChunkyCard } from '@/components/ui/chunky-card';
import { ChunkyTooltip } from '@/components/ui/chunky-tooltip';
import { cn } from '@/lib/utils';
import type { RecentEpisodeCardProps } from '../../types';
export type { RecentEpisodeCardProps } from '../../types';

export function RecentEpisodeCard({
  episodeId,
  seriesId,
  title,
  seriesTitle,
  thumbnailUrl,
  badgeLabel,
  airDateLabel,
  className,
  onSelect,
}: RecentEpisodeCardProps) {
  return (
    <ChunkyCard
      data-testid="episode-card"
      data-episode-id={episodeId}
      onClick={() => onSelect?.({ episodeId, seriesId })}
      interactive
      className={cn(
        'w-72 shrink-0 overflow-hidden hover:-translate-y-1 hover:border-[var(--border-strong)] cursor-pointer group relative snap-start',
        className
      )}
    >
      <div
        data-testid="episode-thumbnail"
        className="relative aspect-video w-full bg-[var(--surface-raised)] overflow-hidden"
      >
        <img
          data-testid="episode-thumbnail-img"
          src={thumbnailUrl}
          alt={title}
          className="w-full h-full object-cover group-hover:opacity-90 transition-opacity"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-60 pointer-events-none" />
        <div className="absolute bottom-2 left-2 z-10">
          <span className="rounded-xl border-2 border-b-4 border-[var(--green-dark)] bg-[var(--green)] px-2.5 py-1 text-xs font-extrabold text-white">
            {badgeLabel}
          </span>
        </div>
      </div>

      <div className="p-2 sm:p-3 space-y-0.5">
        <ChunkyTooltip content={title}>
          <h3
            data-testid="episode-title"
            className="text-sm font-bold font-sans text-[var(--ink)] truncate group-hover:text-[var(--blue)] transition-colors"
          >
            {title}
          </h3>
        </ChunkyTooltip>
        <div className="flex items-center justify-between gap-2">
          <ChunkyTooltip content={seriesTitle}>
            <p
              data-testid="episode-series-title"
              className="min-w-0 text-xs font-sans text-[var(--muted)] truncate"
            >
              {seriesTitle}
            </p>
          </ChunkyTooltip>
          {airDateLabel && (
            <span
              data-testid="episode-air-date"
              className="shrink-0 text-[11px] font-sans font-semibold text-[var(--muted)]"
            >
              {airDateLabel}
            </span>
          )}
        </div>
      </div>
    </ChunkyCard>
  );
}
