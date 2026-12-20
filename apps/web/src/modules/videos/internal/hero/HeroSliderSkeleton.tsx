import { ChunkySkeleton } from '@/components/ui/chunky-skeleton';

export function HeroSliderSkeleton() {
  return (
    <div
      data-testid="hero-skeleton"
      aria-busy="true"
      aria-label="Loading featured series"
      className="relative h-[var(--stable-vh,100svh)] md:h-[85vh] min-h-[550px] w-full bg-[var(--bg)] flex items-end p-8 md:p-16"
    >
      <div className="max-w-3xl space-y-4 w-full">
        <ChunkySkeleton className="h-4 w-32" />
        <ChunkySkeleton className="h-12 w-3/4" />
        <div className="flex gap-3">
          <ChunkySkeleton className="h-4 w-20" />
          <ChunkySkeleton className="h-4 w-16" />
          <ChunkySkeleton className="h-4 w-24" />
        </div>
        <ChunkySkeleton className="h-16 w-full max-w-xl" />
        <div className="flex gap-4 pt-2">
          <ChunkySkeleton className="h-12 w-28" />
          <ChunkySkeleton className="h-12 w-32" />
        </div>
      </div>
    </div>
  );
}
