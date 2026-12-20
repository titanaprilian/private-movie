import { ChunkySkeleton } from '@/components/ui/chunky-skeleton';

export function HomeFeedRowSkeleton() {
  return (
    <div
      data-testid="carousel-row-skeleton"
      aria-busy="true"
      aria-label="Loading catalog rows"
      className="my-6 px-8 md:px-16 space-y-3"
    >
      <ChunkySkeleton className="h-7 w-48" />
      <div className="flex gap-4 overflow-hidden py-2">
        {Array.from({ length: 5 }).map((_, idx) => (
          <ChunkySkeleton
            key={idx}
            className="w-[160px] sm:w-[180px] aspect-[2/3] flex-shrink-0"
          />
        ))}
      </div>
    </div>
  );
}
