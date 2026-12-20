import { renderWithProviders, screen } from '../../utils';
import { describe, expect, it, afterEach, beforeEach, vi } from 'vitest';
import { act, fireEvent } from '@testing-library/react';
import { FeaturedHeroSlider, type HeroItem } from '@/modules/videos';

function hero(id: string): HeroItem {
  return {
    id,
    title: `Title ${id}`,
    synopsis: 'Synopsis',
    posterUrl: 'p.jpg',
    bannerUrl: 'b.jpg',
    logoUrl: null,
    type: 'TV',
    matchScore: '98% Match',
    year: 2026,
    rating: '8.0',
    seasons: 1,
    episodes: 12,
    subDub: 'SUB | DUB',
    genres: ['Action'],
  };
}

const heroes = [hero('a'), hero('b'), hero('c')];

describe('FeaturedHeroSlider', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('auto-advances every 6 seconds', () => {
    renderWithProviders(
      <FeaturedHeroSlider heroes={heroes} onPlay={vi.fn()} />
    );
    expect(screen.getByTestId('hero-title-text')).toHaveTextContent('Title a');
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.getByTestId('hero-title-text')).toHaveTextContent('Title b');
  });

  it('pauses on hover', () => {
    renderWithProviders(
      <FeaturedHeroSlider heroes={heroes} onPlay={vi.fn()} />
    );
    fireEvent.mouseEnter(screen.getByTestId('hero-slider'));
    act(() => {
      vi.advanceTimersByTime(12000);
    });
    expect(screen.getByTestId('hero-title-text')).toHaveTextContent('Title a');
  });

  it('calls onPlay with the active hero id', () => {
    const onPlay = vi.fn();
    renderWithProviders(<FeaturedHeroSlider heroes={heroes} onPlay={onPlay} />);
    fireEvent.click(screen.getByTestId('hero-play'));
    expect(onPlay).toHaveBeenCalledWith('a');
  });

  it('resets to the first slide when the hero list changes', () => {
    const { rerender } = renderWithProviders(
      <FeaturedHeroSlider heroes={heroes} onPlay={vi.fn()} />
    );
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.getByTestId('hero-title-text')).toHaveTextContent('Title b');
    rerender(
      <FeaturedHeroSlider heroes={[hero('x'), hero('y')]} onPlay={vi.fn()} />
    );
    expect(screen.getByTestId('hero-title-text')).toHaveTextContent('Title x');
  });

  it('renders emptyFallback or null with no heroes', () => {
    const { container, rerender } = renderWithProviders(
      <FeaturedHeroSlider heroes={[]} onPlay={vi.fn()} />
    );
    expect(container).toBeEmptyDOMElement();
    rerender(
      <FeaturedHeroSlider
        heroes={[]}
        onPlay={vi.fn()}
        emptyFallback={<div data-testid="fb" />}
      />
    );
    expect(screen.getByTestId('fb')).toBeInTheDocument();
  });
});
