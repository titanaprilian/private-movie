import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { SeriesDetailDialog } from '../catalog';
import { HeroSliderView } from './HeroSliderView';
import type { HeroItem } from './types';

const AUTO_ADVANCE_MS = 6000;

export interface FeaturedHeroSliderProps {
  heroes: HeroItem[];
  onPlay: (seriesId: string) => void;
  emptyFallback?: ReactNode;
  isSpatialMode?: boolean;
  focusedRow?: number;
  focusedItem?: number;
  onActiveHeroChange?: (hero: HeroItem | null) => void;
}

export function FeaturedHeroSlider({
  heroes,
  onPlay,
  emptyFallback = null,
  isSpatialMode = false,
  focusedRow = 0,
  focusedItem = 0,
  onActiveHeroChange,
}: FeaturedHeroSliderProps) {
  const heroesKey = heroes.map((h) => h.id).join(',');
  const [seenKey, setSeenKey] = useState(heroesKey);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);

  if (seenKey !== heroesKey) {
    setSeenKey(heroesKey);
    setActiveIndex(0);
  }

  const heroCount = heroes.length;

  const nextSlide = useCallback(() => {
    if (heroCount <= 1) return;
    setActiveIndex((prev) => (prev + 1) % heroCount);
  }, [heroCount]);

  const prevSlide = useCallback(() => {
    if (heroCount <= 1) return;
    setActiveIndex((prev) => (prev - 1 + heroCount) % heroCount);
  }, [heroCount]);

  useEffect(() => {
    if (heroCount <= 1 || isPaused || detailOpen) return;
    const interval = setInterval(nextSlide, AUTO_ADVANCE_MS);
    return () => clearInterval(interval);
  }, [heroCount, isPaused, detailOpen, nextSlide]);

  const currentHero = heroes[activeIndex] ?? null;
  const currentHeroId = currentHero?.id;

  useEffect(() => {
    onActiveHeroChange?.(currentHero);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentHeroId]);

  return (
    <>
      <HeroSliderView
        heroes={heroes}
        activeIndex={activeIndex}
        onSelectIndex={setActiveIndex}
        onPrev={prevSlide}
        onNext={nextSlide}
        onPauseChange={setIsPaused}
        isSpatialMode={isSpatialMode}
        focusedRow={focusedRow}
        focusedItem={focusedItem}
        onPlay={onPlay}
        onMoreInfo={() => setDetailOpen(true)}
        emptyFallback={emptyFallback}
      />
      <SeriesDetailDialog
        series={currentHero}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        onPlay={onPlay}
      />
    </>
  );
}
