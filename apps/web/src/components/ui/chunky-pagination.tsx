import { useState, type FormEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import { ChunkyButton } from '@/components/ui/chunky-button';
import { ChunkyChip } from '@/components/ui/chunky-chip';
import { ChunkyInput } from '@/components/ui/chunky-input';
import {
  ChunkySelect,
  ChunkySelectContent,
  ChunkySelectItem,
  ChunkySelectTrigger,
  ChunkySelectValue,
} from '@/components/ui/chunky-select';
import { ChunkyTooltip } from '@/components/ui/chunky-tooltip';
import { cn } from '@/lib/utils';

export type PaginationToken = number | 'ellipsis-start' | 'ellipsis-end';

const DEFAULT_PAGE_SIZE_OPTIONS = [12, 20, 50, 100] as const;

const DISABLED_CHIP_CLASSES =
  'disabled:cursor-not-allowed disabled:opacity-40 disabled:active:translate-y-0 disabled:active:border-b-4';

// eslint-disable-next-line react-refresh/only-export-components
export function buildPaginationTokens(
  currentPage: number,
  totalPages: number
): PaginationToken[] {
  if (totalPages <= 0) {
    return [];
  }

  const current = Math.min(
    Math.max(Math.trunc(currentPage) || 1, 1),
    totalPages
  );

  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  if (current <= 4) {
    return [1, 2, 3, 4, 5, 'ellipsis-end', totalPages];
  }

  if (current >= totalPages - 3) {
    return [
      1,
      'ellipsis-start',
      totalPages - 4,
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ];
  }

  return [
    1,
    'ellipsis-start',
    current - 1,
    current,
    current + 1,
    'ellipsis-end',
    totalPages,
  ];
}

interface PaginationMetaProps {
  displayPage: number;
  totalItems?: number;
  pageSize?: number;
  pageSizeOptions: readonly number[];
  onPageSizeChange?: (pageSize: number) => void;
  disabled: boolean;
}

function PaginationMeta({
  displayPage,
  totalItems,
  pageSize,
  pageSizeOptions,
  onPageSizeChange,
  disabled,
}: PaginationMetaProps) {
  const hasRangeSummary =
    totalItems !== undefined &&
    totalItems > 0 &&
    pageSize !== undefined &&
    pageSize > 0;

  if (!hasRangeSummary && !onPageSizeChange) {
    return null;
  }

  const rangeStart = hasRangeSummary ? (displayPage - 1) * pageSize + 1 : 0;
  const rangeEnd = hasRangeSummary
    ? Math.min(displayPage * pageSize, totalItems)
    : 0;
  const effectivePageSize = pageSize ?? pageSizeOptions[0] ?? 12;

  return (
    <div className="flex flex-wrap items-center gap-3">
      {hasRangeSummary && (
        <span
          aria-live="polite"
          className="font-extrabold text-[13px] text-[var(--muted)] tabular-nums"
        >
          Showing {rangeStart}–{rangeEnd} of {totalItems}
        </span>
      )}

      {onPageSizeChange && (
        <div className="flex items-center gap-2">
          <span className="font-extrabold text-[12px] uppercase tracking-[0.6px] text-[var(--muted)]">
            Rows
          </span>
          <ChunkySelect
            value={String(effectivePageSize)}
            onValueChange={(value) => onPageSizeChange(Number(value))}
            disabled={disabled}
          >
            <ChunkySelectTrigger
              aria-label="Rows per page"
              className="h-10 w-[84px] rounded-[14px] px-3 text-[13px]"
            >
              <ChunkySelectValue />
            </ChunkySelectTrigger>
            <ChunkySelectContent className="min-w-[84px]">
              {pageSizeOptions.map((option) => (
                <ChunkySelectItem key={option} value={String(option)}>
                  {option}
                </ChunkySelectItem>
              ))}
            </ChunkySelectContent>
          </ChunkySelect>
        </div>
      )}
    </div>
  );
}

interface PaginationPageNumbersProps {
  displayPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  disabled: boolean;
}

function PaginationPageNumbers({
  displayPage,
  totalPages,
  onPageChange,
  disabled,
}: PaginationPageNumbersProps) {
  const tokens = buildPaginationTokens(displayPage, totalPages);

  return (
    <div className="flex items-center gap-1.5">
      {tokens.map((token) => {
        if (token === 'ellipsis-start' || token === 'ellipsis-end') {
          return (
            <span
              key={token}
              aria-hidden="true"
              className="px-1 font-extrabold text-[14px] text-[var(--muted)]"
            >
              …
            </span>
          );
        }

        const isActive = token === displayPage;
        return (
          <ChunkyChip
            key={token}
            type="button"
            variant={isActive ? 'active' : 'default'}
            aria-label={`Page ${token}`}
            aria-current={isActive ? 'page' : undefined}
            disabled={disabled}
            onClick={() => {
              if (!isActive) {
                onPageChange(token);
              }
            }}
            className={cn(
              'min-w-11 px-2.5 tabular-nums',
              DISABLED_CHIP_CLASSES
            )}
          >
            {token}
          </ChunkyChip>
        );
      })}
    </div>
  );
}

interface PaginationJumpFormProps {
  totalPages: number;
  onPageChange: (page: number) => void;
  disabled: boolean;
}

function PaginationJumpForm({
  totalPages,
  onPageChange,
  disabled,
}: PaginationJumpFormProps) {
  const [jumpValue, setJumpValue] = useState('');

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (disabled || totalPages <= 1) {
      return;
    }

    const parsed = Number.parseInt(jumpValue.trim(), 10);
    if (Number.isNaN(parsed)) {
      return;
    }

    const clamped = Math.min(Math.max(parsed, 1), totalPages);
    setJumpValue('');
    onPageChange(clamped);
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="ml-2 flex items-center gap-2"
    >
      <ChunkyInput
        type="number"
        inputMode="numeric"
        value={jumpValue}
        onChange={(event) => setJumpValue(event.target.value)}
        disabled={disabled}
        placeholder="Page"
        aria-label="Go to page"
        className="h-10 w-[76px] rounded-[14px] px-2.5 text-center text-[13px] tabular-nums"
      />
      <ChunkyButton
        type="submit"
        variant="outline"
        size="sm"
        disabled={disabled}
      >
        Go
      </ChunkyButton>
    </form>
  );
}

export interface ChunkyPaginationBarProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
  className?: string;
  totalItems?: number;
  pageSize?: number;
  pageSizeOptions?: readonly number[];
  onPageSizeChange?: (pageSize: number) => void;
  showFirstLast?: boolean;
  showPageNumbers?: boolean;
  showPageJump?: boolean;
}

export function ChunkyPaginationBar({
  currentPage,
  totalPages,
  onPageChange,
  disabled = false,
  className,
  totalItems,
  pageSize,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  onPageSizeChange,
  showFirstLast = false,
  showPageNumbers = false,
  showPageJump = false,
}: ChunkyPaginationBarProps) {
  const keepVisibleForPageSize =
    Boolean(onPageSizeChange) && (totalItems ?? 0) > 0;

  if (totalPages <= 1 && !keepVisibleForPageSize) {
    return null;
  }

  const safeTotalPages = Math.max(1, totalPages);
  const displayPage = Math.min(Math.max(currentPage, 1), safeTotalPages);
  const isFirstPage = displayPage <= 1 || disabled;
  const isLastPage = displayPage >= safeTotalPages || disabled;

  const hasRangeSummary =
    totalItems !== undefined &&
    totalItems > 0 &&
    pageSize !== undefined &&
    pageSize > 0;

  const isExtended =
    hasRangeSummary ||
    Boolean(onPageSizeChange) ||
    showFirstLast ||
    showPageNumbers ||
    showPageJump;

  if (!isExtended) {
    return (
      <nav
        aria-label="Pagination"
        className={cn('mt-7 flex items-center justify-center gap-4', className)}
      >
        <ChunkyChip
          type="button"
          variant="default"
          disabled={isFirstPage}
          onClick={() => onPageChange(currentPage - 1)}
          aria-label="Previous page"
          className={DISABLED_CHIP_CLASSES}
        >
          <ChevronLeft aria-hidden="true" />
          Previous
        </ChunkyChip>
        <span
          aria-live="polite"
          className="font-extrabold text-[14px] text-[var(--muted)] min-w-[120px] text-center"
        >
          Page {displayPage} of {safeTotalPages}
        </span>
        <ChunkyChip
          type="button"
          variant="default"
          disabled={isLastPage}
          onClick={() => onPageChange(currentPage + 1)}
          aria-label="Next page"
          className={DISABLED_CHIP_CLASSES}
        >
          Next
          <ChevronRight aria-hidden="true" />
        </ChunkyChip>
      </nav>
    );
  }

  return (
    <nav
      aria-label="Pagination"
      className={cn(
        'mt-7 flex flex-wrap items-center justify-between gap-4',
        className
      )}
    >
      <PaginationMeta
        displayPage={displayPage}
        totalItems={totalItems}
        pageSize={pageSize}
        pageSizeOptions={pageSizeOptions}
        onPageSizeChange={onPageSizeChange}
        disabled={disabled}
      />

      {totalPages > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          {showFirstLast && (
            <ChunkyTooltip content="First page">
              <ChunkyChip
                type="button"
                variant="default"
                disabled={isFirstPage}
                onClick={() => onPageChange(1)}
                aria-label="First page"
                className={cn('px-2.5', DISABLED_CHIP_CLASSES)}
              >
                <ChevronsLeft aria-hidden="true" />
              </ChunkyChip>
            </ChunkyTooltip>
          )}

          <ChunkyChip
            type="button"
            variant="default"
            disabled={isFirstPage}
            onClick={() => onPageChange(displayPage - 1)}
            aria-label="Previous page"
            className={DISABLED_CHIP_CLASSES}
          >
            <ChevronLeft aria-hidden="true" />
            Previous
          </ChunkyChip>

          {showPageNumbers ? (
            <PaginationPageNumbers
              displayPage={displayPage}
              totalPages={safeTotalPages}
              onPageChange={onPageChange}
              disabled={disabled}
            />
          ) : (
            <span
              aria-live="polite"
              className="font-extrabold text-[14px] text-[var(--muted)] min-w-[120px] text-center"
            >
              Page {displayPage} of {safeTotalPages}
            </span>
          )}

          <ChunkyChip
            type="button"
            variant="default"
            disabled={isLastPage}
            onClick={() => onPageChange(displayPage + 1)}
            aria-label="Next page"
            className={DISABLED_CHIP_CLASSES}
          >
            Next
            <ChevronRight aria-hidden="true" />
          </ChunkyChip>

          {showFirstLast && (
            <ChunkyTooltip content="Last page">
              <ChunkyChip
                type="button"
                variant="default"
                disabled={isLastPage}
                onClick={() => onPageChange(safeTotalPages)}
                aria-label="Last page"
                className={cn('px-2.5', DISABLED_CHIP_CLASSES)}
              >
                <ChevronsRight aria-hidden="true" />
              </ChunkyChip>
            </ChunkyTooltip>
          )}

          {showPageJump && (
            <PaginationJumpForm
              totalPages={safeTotalPages}
              onPageChange={onPageChange}
              disabled={disabled}
            />
          )}
        </div>
      )}
    </nav>
  );
}
