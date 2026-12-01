import { useEffect, useRef, useState } from 'react';
import { PinOff } from 'lucide-react';
import { formatEmbedUrl, getEmbedIframeSandbox } from '@/lib/media';
import { VideoPlayer } from '@/components/media/VideoPlayer';
import { ChunkyTooltip } from '@/components/ui/chunky-tooltip';
import type { WatchPlayerFrameProps } from '../types';

export function WatchPlayerFrame({
  activeSource,
  episodeThumbnailUrl,
  episodeTitle,
  seriesBackdropUrl,
  isPlayerFocused,
  iframeRef,
  hasNextEpisode,
  onNextEpisode,
  hasPrevEpisode,
  onPrevEpisode,
  isFloatingEnabled,
  onDisableFloating,
}: WatchPlayerFrameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isOutOfView, setIsOutOfView] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsOutOfView(!entry.isIntersecting || entry.intersectionRatio < 0.25);
      },
      { threshold: 0.25, rootMargin: '-68px 0px 0px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const isDocked = isFloatingEnabled && isOutOfView;
  const isEmbed = activeSource?.type === 'embed';

  const embedBackground = episodeThumbnailUrl
    ? `url(${episodeThumbnailUrl})`
    : seriesBackdropUrl
      ? `url(${seriesBackdropUrl})`
      : undefined;

  const wrapperPositionClasses = isDocked
    ? 'fixed bottom-4 right-4 z-30 w-44 sm:w-72 md:w-80 lg:w-96 aspect-video shadow-2xl rounded-2xl overflow-hidden'
    : 'relative w-full h-full';

  const embedShellClasses = isEmbed
    ? `${isDocked ? '' : 'aspect-video rounded-2xl sm:rounded-[20px] '}overflow-hidden border-2 border-[var(--border)] bg-[var(--bg)]`
    : '';

  const focusClasses = isPlayerFocused
    ? isEmbed
      ? 'ring-2 ring-white'
      : 'ring-2 ring-white rounded-2xl sm:rounded-[20px]'
    : '';

  return (
    <div
      ref={containerRef}
      data-testid="watch-player-container"
      className="relative mx-auto bg-[var(--bg)] w-[min(100%,calc((var(--stable-vh,100svh)-3.5rem)*16/9))] lg:w-[min(100%,calc((var(--stable-vh,100svh)-12rem)*16/9))] aspect-video"
    >
      <div
        data-testid="watch-player-frame"
        data-docked={isDocked ? 'true' : 'false'}
        className={`${wrapperPositionClasses} ${embedShellClasses} ${focusClasses}`.trim()}
        style={
          isEmbed
            ? {
                backgroundImage: embedBackground,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }
            : undefined
        }
      >
        {isDocked ? (
          <ChunkyTooltip content="Disable floating mini-player" side="left">
            <button
              type="button"
              data-testid="watch-player-unpin"
              aria-label="Disable floating mini-player"
              onClick={(e) => {
                e.stopPropagation();
                onDisableFloating();
              }}
              className="absolute top-1.5 right-1.5 z-50 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-black/75 hover:bg-black/90 text-white border border-white/20 flex items-center justify-center cursor-pointer active:translate-y-[1px]"
            >
              <PinOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </ChunkyTooltip>
        ) : null}

        {activeSource ? (
          activeSource.type === 'embed' ? (
            <iframe
              ref={iframeRef}
              data-testid="watch-player"
              src={formatEmbedUrl(activeSource.url)}
              title={episodeTitle ?? 'Video player'}
              className="relative z-10 h-full w-full"
              sandbox={getEmbedIframeSandbox(activeSource.url)}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
              allowFullScreen
              referrerPolicy="no-referrer"
            />
          ) : (
            <VideoPlayer
              src={activeSource.url}
              title={episodeTitle}
              autoPlay
              onNextEpisode={hasNextEpisode ? onNextEpisode : undefined}
              hasNextEpisode={hasNextEpisode}
              onPrevEpisode={hasPrevEpisode ? onPrevEpisode : undefined}
              hasPrevEpisode={hasPrevEpisode}
            />
          )
        ) : (
          <div className="flex aspect-video w-full items-center justify-center rounded-2xl sm:rounded-[20px] border-2 border-[var(--border)] bg-card text-muted">
            No video source available
          </div>
        )}
      </div>

      {isDocked && (
        <div
          data-testid="watch-player-placeholder"
          className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-2xl sm:rounded-[20px] border border-dashed border-[var(--border)] bg-[var(--surface)]/40 text-xs font-semibold text-[var(--muted)]"
        >
          Playing in mini-player
        </div>
      )}
    </div>
  );
}
