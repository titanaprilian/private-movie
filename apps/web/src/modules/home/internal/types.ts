import type { HeroItem } from '@/modules/videos';

export type SeriesItem = HeroItem;

export interface CarouselRowData {
  id: string;
  title: string;
  items: SeriesItem[];
}
