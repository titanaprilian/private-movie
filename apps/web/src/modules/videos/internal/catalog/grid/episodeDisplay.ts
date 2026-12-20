const EPISODE_THUMBNAIL_PLACEHOLDER =
  'https://images.unsplash.com/photo-1578632767115-351597cf2477?q=80&w=1200&auto=format&fit=crop';

export function episodeBadge(
  seasonNumber: number | null,
  order: number
): string {
  if (seasonNumber !== null && seasonNumber !== undefined) {
    return `S${seasonNumber} E${order}`;
  }
  return `EP ${order}`;
}

export function resolveEpisodeThumbnail(ep: {
  thumbnailUrl?: string | null;
  series: {
    backdropUrl?: string | null;
    posterUrl?: string | null;
  };
}): string {
  return (
    ep.thumbnailUrl ||
    ep.series.backdropUrl ||
    ep.series.posterUrl ||
    EPISODE_THUMBNAIL_PLACEHOLDER
  );
}
