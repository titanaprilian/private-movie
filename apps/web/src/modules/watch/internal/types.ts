import type {
  MediaEpisodeWithSources,
  MediaSeasonWithEpisodes,
  MediaSeriesDetails,
  MediaVideoSource,
} from '@repo/contracts';

export type WatchSeriesDetails = MediaSeriesDetails;
export type WatchSeason = MediaSeasonWithEpisodes;
export type WatchEpisode = MediaEpisodeWithSources;
export type WatchVideoSource = MediaVideoSource;

export interface SeriesWatchViewProps {
  seriesId?: string;
  series?: WatchSeriesDetails;
  initialSeasonId?: string;
  initialEpisodeId?: string;
  initialSourceIndex?: number;
}

export interface WatchViewErrorStateProps {
  message?: string;
  onRetry?: () => void;
}

export interface SeriesHeroBannerProps {
  series: WatchSeriesDetails;
  onPlay: () => void;
  isPlayDisabled?: boolean;
  isSpatialMode?: boolean;
  isPlayFocused?: boolean;
  playRef?: React.Ref<HTMLButtonElement>;
}

export interface EpisodeExplorerProps {
  seasons: WatchSeason[];
  activeSeasonId: string | null;
  onSelectSeason: (seasonId: string) => void;
  episodes: WatchEpisode[];
  series?: WatchSeriesDetails | null;
  activeEpisodeId?: string | null;
  onSelectEpisode: (episodeId: string) => void;
  episodeRefs?: React.MutableRefObject<(HTMLButtonElement | null)[]>;
  isSpatialMode?: boolean;
  activeZone?: string;
  focusIndex?: number;
  layoutMode?: 'grid' | 'list';
}

export interface EpisodeCardProps {
  episode: WatchEpisode;
  series?: WatchSeriesDetails | null;
  onSelect: (episodeId: string) => void;
  isNowPlaying?: boolean;
  isFocused?: boolean;
}

export interface EpisodeRowProps {
  episode: WatchEpisode;
  index: number;
  series?: WatchSeriesDetails | null;
  onSelect: (episodeId: string) => void;
  isNowPlaying?: boolean;
  isFocused?: boolean;
}

export type WatchZone = 'player' | 'controls' | 'episodes';

export interface UseWatchNavOptions {
  controlsCount?: number;
  episodesCount?: number;
  iframeRef?: React.RefObject<HTMLIFrameElement | null>;
}

export interface UseWatchNavReturn {
  activeZone: WatchZone;
  focusIndex: number;
  setActiveZone: (zone: WatchZone) => void;
  setFocusIndex: (index: number) => void;
}

export interface UseWatchStateOptions {
  initialSeasonId?: string;
  initialEpisodeId?: string;
  initialSourceIndex?: number;
}

export interface UseWatchStateReturn {
  activeSeasonId: string | null;
  activeEpisodeId: string | null;
  activeSourceIndex: number;
  activeSeason: WatchSeason | null;
  activeEpisode: WatchEpisode | null;
  activeSource: WatchVideoSource | null;
  availableEpisodes: WatchEpisode[];
  hasNextEpisode: boolean;
  hasPrevEpisode: boolean;
  setActiveSeasonId: (seasonId: string) => void;
  setActiveEpisodeId: (episodeId: string) => void;
  setActiveSourceIndex: (index: number) => void;
  selectSeason: (seasonId: string) => void;
  selectEpisode: (episodeId: string) => void;
  selectSource: (index: number) => void;
  goToNextEpisode: () => void;
  goToPrevEpisode: () => void;
}

export interface AdblockDetectorResult {
  isLoading: boolean;
  isBlocked: boolean;
}

export interface UseWatchFloatingReturn {
  isFloatingEnabled: boolean;
  toggleFloating: () => void;
  disableFloating: () => void;
}

export interface UseWatchSpatialFocusOptions {
  hasSeries: boolean;
  isSpatialMode: boolean;
  activeZone: WatchZone;
  focusIndex: number;
  setFocusIndex: (index: number) => void;
  selectedEpisodeId: string | null;
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  controlsCount: number;
}

export interface UseWatchSpatialFocusReturn {
  playRef: React.RefObject<HTMLButtonElement | null>;
  controlsRefs: React.MutableRefObject<(HTMLButtonElement | null)[]>;
  episodeRefs: React.MutableRefObject<(HTMLButtonElement | null)[]>;
}

export type UseSeriesWatchViewOptions = SeriesWatchViewProps;

export interface UseSeriesWatchViewReturn {
  series: WatchSeriesDetails | null | undefined;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => void;
  selectedEpisodeId: string | null;
  activeSeason: WatchSeason | null;
  activeSeasonId: string | null;
  activeEpisode: WatchEpisode | null;
  activeSource: WatchVideoSource | null;
  activeSourceIndex: number;
  availableEpisodes: WatchEpisode[];
  hasNextEpisode: boolean;
  hasPrevEpisode: boolean;
  selectSeason: (seasonId: string) => void;
  selectSource: (index: number) => void;
  isSpatialMode: boolean;
  activeZone: WatchZone;
  focusIndex: number;
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  playRef: React.RefObject<HTMLButtonElement | null>;
  controlsRefs: React.MutableRefObject<(HTMLButtonElement | null)[]>;
  episodeRefs: React.MutableRefObject<(HTMLButtonElement | null)[]>;
  showAdblockModal: boolean;
  handleDismissWarning: () => void;
  sources: WatchVideoSource[];
  seasons: WatchSeason[];
  firstPlayableEpisode: WatchEpisode | null;
  isEmbedSource: boolean;
  serverControlIndex: number;
  playerFocused: boolean;
  formattedEpisodeDuration: string | null;
  handleSelectEpisode: (episodeId: string) => void;
  handleGoToPrevEpisode: () => void;
  handleGoToNextEpisode: () => void;
  handlePlayFirstEpisode: () => void;
  handleBackToOverview: () => void;
  handleReloadIframe: () => void;
  handleOpenNewTab: () => void;
  isFloatingEnabled: boolean;
  toggleFloating: () => void;
  disableFloating: () => void;
}

export interface WatchPlayerFrameProps {
  activeSource: WatchVideoSource | null;
  episodeThumbnailUrl?: string | null;
  episodeTitle?: string;
  seriesBackdropUrl?: string | null;
  isPlayerFocused?: boolean;
  iframeRef?: React.Ref<HTMLIFrameElement>;
  hasNextEpisode?: boolean;
  onNextEpisode?: () => void;
  hasPrevEpisode?: boolean;
  onPrevEpisode?: () => void;
  isFloatingEnabled: boolean;
  onDisableFloating: () => void;
}

export interface WatchToolbarProps {
  hasPrevEpisode: boolean;
  hasNextEpisode: boolean;
  onPrevEpisode: () => void;
  onNextEpisode: () => void;
  onReloadPlayer: () => void;
  onOpenNewTab: () => void;
  isFloatingEnabled: boolean;
  onToggleFloating: () => void;
  isEmbedSource: boolean;
  activeSourceIndex: number;
  sources: WatchVideoSource[];
  onSelectSource: (index: number) => void;
  controlsRefs?: React.MutableRefObject<(HTMLButtonElement | null)[]>;
  serverControlIndex: number;
  isSpatialMode?: boolean;
  activeZone?: string;
  focusIndex?: number;
}

export interface ActiveEpisodeCardProps {
  seriesTitle: string;
  activeEpisode: WatchEpisode;
  activeSeasonTitle?: string | null;
  formattedDuration?: string | null;
  onBackToOverview: () => void;
}

export interface AdblockWarningDialogProps {
  open: boolean;
  onDismiss: () => void;
}

export interface WatchOverviewModeProps {
  series: WatchSeriesDetails;
  isSpatialMode: boolean;
  onPlay: () => void;
  isPlayDisabled: boolean;
  isPlayFocused: boolean;
  playRef: React.Ref<HTMLButtonElement>;
  seasons: WatchSeason[];
  activeSeasonId: string | null;
  onSelectSeason: (seasonId: string) => void;
  episodes: WatchEpisode[];
  onSelectEpisode: (episodeId: string) => void;
  episodeRefs: React.MutableRefObject<(HTMLButtonElement | null)[]>;
  activeZone: WatchZone;
  focusIndex: number;
}

export interface WatchPlayerModeProps {
  series: WatchSeriesDetails;
  onBackToOverview: () => void;
  isSpatialMode: boolean;
  activeSource: WatchVideoSource | null;
  episodeThumbnailUrl?: string | null;
  episodeTitle?: string;
  isPlayerFocused: boolean;
  iframeRef: React.Ref<HTMLIFrameElement>;
  hasNextEpisode: boolean;
  hasPrevEpisode: boolean;
  onPrevEpisode: () => void;
  onNextEpisode: () => void;
  onReloadPlayer: () => void;
  onOpenNewTab: () => void;
  isFloatingEnabled: boolean;
  onToggleFloating: () => void;
  onDisableFloating: () => void;
  isEmbedSource: boolean;
  activeSourceIndex: number;
  sources: WatchVideoSource[];
  onSelectSource: (index: number) => void;
  controlsRefs: React.MutableRefObject<(HTMLButtonElement | null)[]>;
  serverControlIndex: number;
  activeZone: WatchZone;
  focusIndex: number;
  activeEpisode: WatchEpisode | null;
  activeSeasonTitle?: string | null;
  formattedDuration: string | null;
  seasons: WatchSeason[];
  activeSeasonId: string | null;
  onSelectSeason: (seasonId: string) => void;
  episodes: WatchEpisode[];
  activeEpisodeId: string | null;
  onSelectEpisode: (episodeId: string) => void;
  episodeRefs: React.MutableRefObject<(HTMLButtonElement | null)[]>;
}
