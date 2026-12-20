import {
  ChunkyPaginationBar,
  buildPaginationTokens,
} from '@/components/ui/chunky-pagination';
import { renderWithProviders, screen } from '../../utils';
import { describe, expect, it, vi } from 'vitest';

describe('ChunkyPaginationBar component', () => {
  it('renders previous and next chips with accessible page label when totalPages > 1', () => {
    renderWithProviders(
      <ChunkyPaginationBar
        currentPage={2}
        totalPages={5}
        onPageChange={() => {}}
      />
    );

    expect(
      screen.getByRole('navigation', { name: 'Pagination' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Previous page' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Next page' })
    ).toBeInTheDocument();

    const label = screen.getByText('Page 2 of 5');
    expect(label).toBeInTheDocument();
    expect(label).toHaveAttribute('aria-live', 'polite');
  });

  it('returns null when totalPages <= 1', () => {
    const { container: one } = renderWithProviders(
      <ChunkyPaginationBar
        currentPage={1}
        totalPages={1}
        onPageChange={() => {}}
      />
    );
    expect(one).toBeEmptyDOMElement();

    const { container: zero } = renderWithProviders(
      <ChunkyPaginationBar
        currentPage={1}
        totalPages={0}
        onPageChange={() => {}}
      />
    );
    expect(zero).toBeEmptyDOMElement();
  });

  it('calls onPageChange with currentPage - 1 on Previous and currentPage + 1 on Next', async () => {
    const handleChange = vi.fn();
    const { user } = renderWithProviders(
      <ChunkyPaginationBar
        currentPage={2}
        totalPages={5}
        onPageChange={handleChange}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(handleChange).toHaveBeenCalledWith(1);

    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(handleChange).toHaveBeenCalledWith(3);
  });

  it('disables Previous on first page and Next on last page', () => {
    const { unmount } = renderWithProviders(
      <ChunkyPaginationBar
        currentPage={1}
        totalPages={4}
        onPageChange={() => {}}
      />
    );
    expect(
      screen.getByRole('button', { name: 'Previous page' })
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Next page' })
    ).not.toBeDisabled();
    unmount();

    renderWithProviders(
      <ChunkyPaginationBar
        currentPage={4}
        totalPages={4}
        onPageChange={() => {}}
      />
    );
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Previous page' })
    ).not.toBeDisabled();
  });

  it('disables both buttons when disabled prop is true', () => {
    renderWithProviders(
      <ChunkyPaginationBar
        currentPage={2}
        totalPages={4}
        onPageChange={() => {}}
        disabled
      />
    );

    expect(
      screen.getByRole('button', { name: 'Previous page' })
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
  });

  describe('buildPaginationTokens', () => {
    it('returns an empty array when totalPages <= 0', () => {
      expect(buildPaginationTokens(1, 0)).toEqual([]);
      expect(buildPaginationTokens(1, -3)).toEqual([]);
    });

    it('returns all pages when totalPages <= 7', () => {
      expect(buildPaginationTokens(1, 1)).toEqual([1]);
      expect(buildPaginationTokens(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    });

    it('shows trailing ellipsis near the start', () => {
      expect(buildPaginationTokens(1, 12)).toEqual([
        1,
        2,
        3,
        4,
        5,
        'ellipsis-end',
        12,
      ]);
      expect(buildPaginationTokens(4, 12)).toEqual([
        1,
        2,
        3,
        4,
        5,
        'ellipsis-end',
        12,
      ]);
    });

    it('shows both ellipses in the middle', () => {
      expect(buildPaginationTokens(5, 12)).toEqual([
        1,
        'ellipsis-start',
        4,
        5,
        6,
        'ellipsis-end',
        12,
      ]);
    });

    it('shows leading ellipsis near the end', () => {
      expect(buildPaginationTokens(9, 12)).toEqual([
        1,
        'ellipsis-start',
        8,
        9,
        10,
        11,
        12,
      ]);
      expect(buildPaginationTokens(12, 12)).toEqual([
        1,
        'ellipsis-start',
        8,
        9,
        10,
        11,
        12,
      ]);
    });

    it('clamps out-of-range currentPage values', () => {
      expect(buildPaginationTokens(0, 12)).toEqual([
        1,
        2,
        3,
        4,
        5,
        'ellipsis-end',
        12,
      ]);
      expect(buildPaginationTokens(99, 12)).toEqual([
        1,
        'ellipsis-start',
        8,
        9,
        10,
        11,
        12,
      ]);
    });
  });

  describe('full pagination mode', () => {
    it('renders item range summary, page size selector, first/last, numbered pages, and go-to-page', () => {
      renderWithProviders(
        <ChunkyPaginationBar
          currentPage={5}
          totalPages={12}
          totalItems={235}
          pageSize={20}
          onPageChange={() => {}}
          onPageSizeChange={() => {}}
          showFirstLast
          showPageNumbers
          showPageJump
        />
      );

      expect(screen.getByText('Showing 81–100 of 235')).toBeInTheDocument();
      expect(
        screen.getByRole('combobox', { name: 'Rows per page' })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'First page' })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Last page' })
      ).toBeInTheDocument();

      const activePage = screen.getByRole('button', { name: 'Page 5' });
      expect(activePage).toHaveAttribute('aria-current', 'page');
      expect(
        screen.getByRole('button', { name: 'Page 1' })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Page 4' })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Page 6' })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Page 12' })
      ).toBeInTheDocument();
      expect(screen.getAllByText('…')).toHaveLength(2);

      expect(
        screen.getByRole('spinbutton', { name: 'Go to page' })
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go' })).toBeInTheDocument();
    });

    it('invokes onPageChange for First, Last, and numbered page buttons', async () => {
      const handlePageChange = vi.fn();
      const { user } = renderWithProviders(
        <ChunkyPaginationBar
          currentPage={5}
          totalPages={12}
          onPageChange={handlePageChange}
          showFirstLast
          showPageNumbers
        />
      );

      await user.click(screen.getByRole('button', { name: 'First page' }));
      expect(handlePageChange).toHaveBeenCalledWith(1);

      await user.click(screen.getByRole('button', { name: 'Last page' }));
      expect(handlePageChange).toHaveBeenCalledWith(12);

      await user.click(screen.getByRole('button', { name: 'Page 6' }));
      expect(handlePageChange).toHaveBeenCalledWith(6);
    });

    it('does not call onPageChange when clicking the active page chip', async () => {
      const handlePageChange = vi.fn();
      const { user } = renderWithProviders(
        <ChunkyPaginationBar
          currentPage={5}
          totalPages={12}
          onPageChange={handlePageChange}
          showPageNumbers
        />
      );

      await user.click(screen.getByRole('button', { name: 'Page 5' }));
      expect(handlePageChange).not.toHaveBeenCalled();
    });

    it('disables First on page 1 and Last on the last page', () => {
      const { unmount } = renderWithProviders(
        <ChunkyPaginationBar
          currentPage={1}
          totalPages={5}
          onPageChange={() => {}}
          showFirstLast
        />
      );
      expect(screen.getByRole('button', { name: 'First page' })).toBeDisabled();
      expect(
        screen.getByRole('button', { name: 'Last page' })
      ).not.toBeDisabled();
      unmount();

      renderWithProviders(
        <ChunkyPaginationBar
          currentPage={5}
          totalPages={5}
          onPageChange={() => {}}
          showFirstLast
        />
      );
      expect(
        screen.getByRole('button', { name: 'First page' })
      ).not.toBeDisabled();
      expect(screen.getByRole('button', { name: 'Last page' })).toBeDisabled();
    });

    it('calls onPageSizeChange via ChunkySelect with default options', async () => {
      const handlePageSizeChange = vi.fn();
      const { user } = renderWithProviders(
        <ChunkyPaginationBar
          currentPage={1}
          totalPages={5}
          totalItems={100}
          pageSize={20}
          onPageChange={() => {}}
          onPageSizeChange={handlePageSizeChange}
        />
      );

      await user.click(screen.getByRole('combobox', { name: 'Rows per page' }));
      expect(screen.getByRole('option', { name: '12' })).toBeInTheDocument();
      expect(screen.getByRole('option', { name: '20' })).toBeInTheDocument();
      expect(screen.getByRole('option', { name: '50' })).toBeInTheDocument();
      expect(screen.getByRole('option', { name: '100' })).toBeInTheDocument();

      await user.click(screen.getByRole('option', { name: '50' }));
      expect(handlePageSizeChange).toHaveBeenCalledWith(50);
    });

    it('stays visible at totalPages === 1 when onPageSizeChange is set and totalItems > 0', () => {
      renderWithProviders(
        <ChunkyPaginationBar
          currentPage={1}
          totalPages={1}
          totalItems={15}
          pageSize={50}
          onPageChange={() => {}}
          onPageSizeChange={() => {}}
        />
      );

      expect(
        screen.getByRole('navigation', { name: 'Pagination' })
      ).toBeInTheDocument();
      expect(screen.getByText('Showing 1–15 of 15')).toBeInTheDocument();
      expect(
        screen.getByRole('combobox', { name: 'Rows per page' })
      ).toBeInTheDocument();
    });

    it('returns null at totalPages === 1 when totalItems is 0 even with onPageSizeChange', () => {
      const { container } = renderWithProviders(
        <ChunkyPaginationBar
          currentPage={1}
          totalPages={1}
          totalItems={0}
          pageSize={50}
          onPageChange={() => {}}
          onPageSizeChange={() => {}}
        />
      );

      expect(container).toBeEmptyDOMElement();
    });

    it('clamps out-of-range Go-to-page values to [1, totalPages]', async () => {
      const handlePageChange = vi.fn();
      const { user } = renderWithProviders(
        <ChunkyPaginationBar
          currentPage={3}
          totalPages={10}
          onPageChange={handlePageChange}
          showPageJump
        />
      );

      const input = screen.getByRole('spinbutton', { name: 'Go to page' });
      const submit = screen.getByRole('button', { name: 'Go' });

      await user.type(input, '999');
      await user.click(submit);
      expect(handlePageChange).toHaveBeenLastCalledWith(10);

      await user.type(input, '0');
      await user.click(submit);
      expect(handlePageChange).toHaveBeenLastCalledWith(1);

      await user.type(input, '-4');
      await user.click(submit);
      expect(handlePageChange).toHaveBeenLastCalledWith(1);

      await user.type(input, '7');
      await user.click(submit);
      expect(handlePageChange).toHaveBeenLastCalledWith(7);
    });
  });
});
