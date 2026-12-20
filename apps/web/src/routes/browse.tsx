import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { GenreSeriesCatalog, type GenreCatalogFilter } from '@/modules/genres';

const browseCatalogSearchSchema = z.object({
  filter: z.enum(['all', 'ongoing', 'recent']).optional().default('all'),
});

export type BrowseCatalogSearch = z.infer<typeof browseCatalogSearchSchema>;

export const Route = createFileRoute('/browse')({
  validateSearch: (search: Record<string, unknown>): BrowseCatalogSearch => {
    return browseCatalogSearchSchema.parse(search);
  },
  component: BrowseCatalogPage,
});

function BrowseCatalogPage() {
  const { filter } = Route.useSearch();
  const navigate = Route.useNavigate();

  const handleFilterChange = (next: GenreCatalogFilter) => {
    navigate({ search: { filter: next }, replace: true, resetScroll: false });
  };

  return (
    <GenreSeriesCatalog filter={filter} onFilterChange={handleFilterChange} />
  );
}
