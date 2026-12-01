export { SeriesWatchView } from './internal/SeriesWatchView';
export type {
  SeriesWatchViewProps,
  WatchViewErrorStateProps,
} from './internal/types';

export {
  fetchSeriesWithEpisodes,
  getSeriesWithEpisodesQueryOptions,
} from './internal/api';
export type {
  WatchVideoSource,
  WatchEpisode,
  WatchSeason,
  WatchSeriesDetails,
} from './internal/types';
export {
  SeriesHeroBanner,
  WATCH_HERO_MOBILE_GENRE_CAP,
  EpisodeExplorer,
  EpisodeCard,
  EpisodeRow,
  WatchViewSkeleton,
  WatchViewErrorState,
  WatchPlayerFrame,
  WatchToolbar,
  ActiveEpisodeCard,
  AdblockWarningDialog,
  WatchOverviewMode,
  WatchPlayerMode,
} from './internal/components';
export type {
  SeriesHeroBannerProps,
  EpisodeExplorerProps,
  EpisodeCardProps,
  EpisodeRowProps,
  WatchPlayerFrameProps,
  WatchToolbarProps,
  ActiveEpisodeCardProps,
  AdblockWarningDialogProps,
  WatchOverviewModeProps,
  WatchPlayerModeProps,
} from './internal/types';
export {
  useWatchState,
  resolveDefaultSourceIndex,
  useWatchNav,
  useAdblockDetector,
  useWatchSpatialFocus,
  useWatchFloating,
  useSeriesWatchView,
} from './internal/hooks';
export type {
  UseWatchStateOptions,
  UseWatchStateReturn,
  UseWatchNavOptions,
  UseWatchNavReturn,
  UseWatchSpatialFocusOptions,
  UseWatchSpatialFocusReturn,
  UseWatchFloatingReturn,
  UseSeriesWatchViewOptions,
  UseSeriesWatchViewReturn,
  WatchZone,
  AdblockDetectorResult,
} from './internal/types';
export { formatDuration } from './internal/utils';
