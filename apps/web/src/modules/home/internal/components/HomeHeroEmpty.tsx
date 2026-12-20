import { Sparkles } from 'lucide-react';
import { ChunkyCard } from '@/components/ui/chunky-card';

export function HomeHeroEmpty() {
  return (
    <div
      data-testid="hero-empty"
      className="relative h-[40vh] min-h-[300px] w-full bg-[var(--bg)] flex items-center justify-center text-center p-8"
    >
      <ChunkyCard className="p-8 space-y-3 max-w-md">
        <Sparkles className="w-8 h-8 text-[var(--muted)] mx-auto" />
        <h2 className="font-display text-xl font-semibold text-[var(--ink)]">
          No Featured Series Available
        </h2>
        <p className="text-sm text-[var(--muted)] max-w-md">
          Check back soon for new anime releases and home feed updates.
        </p>
      </ChunkyCard>
    </div>
  );
}
