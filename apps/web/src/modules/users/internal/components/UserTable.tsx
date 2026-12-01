import { useState } from 'react';
import { Search } from 'lucide-react';
import { ChunkyCard } from '@/components/ui/chunky-card';
import { ChunkyInput } from '@/components/ui/chunky-input';
import {
  ChunkySelect,
  ChunkySelectContent,
  ChunkySelectItem,
  ChunkySelectTrigger,
  ChunkySelectValue,
} from '@/components/ui/chunky-select';
import { ChunkySkeleton } from '@/components/ui/chunky-skeleton';
import {
  ChunkyTable,
  ChunkyTableBody,
  ChunkyTableHeader,
  ChunkyTableHeaderCell,
  ChunkyTableToolbar,
} from '@/components/ui/chunky-table';
import { UserRow } from './UserRow';
import { filterAndSortUsers, USER_TABLE_GRID_CLASS } from '../utils';
import type {
  SortDirection,
  UserRoleFilter,
  UserSortField,
  UserTableProps,
} from '../types';

const SORTABLE_COLUMNS: ReadonlyArray<{ field: UserSortField; label: string }> =
  [
    { field: 'name', label: 'User' },
    { field: 'role', label: 'Role' },
    { field: 'status', label: 'Status' },
    { field: 'createdAt', label: 'Created' },
  ];

function resolveErrorMessage(error: Error | string | null | undefined): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string' && error.trim()) return error;
  return 'Error loading users';
}

export function UserTable({
  users,
  currentUserId = null,
  searchTerm,
  onSearchChange,
  roleFilter,
  onRoleFilterChange,
  sortField,
  sortDirection,
  onSort,
  isLoading = false,
  isError = false,
  error = null,
  onEdit,
  onUnlock,
  onRevokeSessions,
  onDelete,
}: UserTableProps) {
  const [internalSearchTerm, setInternalSearchTerm] = useState('');
  const [internalRoleFilter, setInternalRoleFilter] =
    useState<UserRoleFilter>('all');
  const [internalSortField, setInternalSortField] =
    useState<UserSortField | null>(null);
  const [internalSortDirection, setInternalSortDirection] =
    useState<SortDirection>('asc');

  const activeSearchTerm = searchTerm ?? internalSearchTerm;
  const activeRoleFilter = roleFilter ?? internalRoleFilter;
  const activeSortField =
    sortField !== undefined ? sortField : internalSortField;
  const activeSortDirection = sortDirection ?? internalSortDirection;

  const handleSearchChange = (value: string) => {
    if (searchTerm === undefined) {
      setInternalSearchTerm(value);
    }
    onSearchChange?.(value);
  };

  const handleRoleChange = (value: string) => {
    const nextRole = value as UserRoleFilter;
    if (roleFilter === undefined) {
      setInternalRoleFilter(nextRole);
    }
    onRoleFilterChange?.(nextRole);
  };

  const handleSort = (field: UserSortField) => {
    if (sortField === undefined) {
      if (internalSortField !== field) {
        setInternalSortField(field);
        setInternalSortDirection('asc');
      } else {
        setInternalSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      }
    }
    onSort?.(field);
  };

  const visibleUsers = filterAndSortUsers(users, {
    searchTerm: activeSearchTerm,
    roleFilter: activeRoleFilter,
    sortField: activeSortField,
    sortDirection: activeSortDirection,
  });

  const hasActiveFilters =
    activeSearchTerm.trim().length > 0 || activeRoleFilter !== 'all';

  return (
    <ChunkyTable>
      <ChunkyTableToolbar className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-1 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-xs">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
            />
            <ChunkyInput
              placeholder="Search users..."
              aria-label="Search users"
              value={activeSearchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-10"
            />
          </div>

          <div className="w-full sm:w-44">
            <ChunkySelect
              value={activeRoleFilter}
              onValueChange={handleRoleChange}
            >
              <ChunkySelectTrigger
                aria-label="Filter by role"
                data-testid="user-role-filter"
              >
                <ChunkySelectValue placeholder="All roles" />
              </ChunkySelectTrigger>
              <ChunkySelectContent>
                <ChunkySelectItem value="all">All roles</ChunkySelectItem>
                <ChunkySelectItem value="admin">Admin</ChunkySelectItem>
                <ChunkySelectItem value="viewer">Viewer</ChunkySelectItem>
              </ChunkySelectContent>
            </ChunkySelect>
          </div>
        </div>

        <span
          data-testid="user-count"
          className="ml-auto rounded-xl border-2 border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1.5 font-sans text-xs font-extrabold uppercase tracking-[0.7px] text-[var(--muted)]"
        >
          {visibleUsers.length} {visibleUsers.length === 1 ? 'user' : 'users'}
        </span>
      </ChunkyTableToolbar>

      <div className="w-full">
        {!isLoading && !isError && visibleUsers.length > 0 && (
          <ChunkyTableHeader
            data-testid="user-table-header"
            className={USER_TABLE_GRID_CLASS}
          >
            <ChunkyTableHeaderCell className="text-center">
              #
            </ChunkyTableHeaderCell>
            {SORTABLE_COLUMNS.map((col) => (
              <ChunkyTableHeaderCell
                key={col.field}
                sortable
                sortDirection={
                  activeSortField === col.field ? activeSortDirection : null
                }
                onSort={() => handleSort(col.field)}
                aria-label={`Sort by ${col.label}`}
              >
                {col.label}
              </ChunkyTableHeaderCell>
            ))}
            <span aria-hidden="true" />
          </ChunkyTableHeader>
        )}

        {isLoading ? (
          <ChunkyTableBody data-testid="user-skeleton-list">
            {[0, 1, 2].map((i) => (
              <ChunkySkeleton
                key={i}
                className="h-[76px] w-full border-2"
                data-testid="user-skeleton-row"
              />
            ))}
            <span className="sr-only">Loading users...</span>
          </ChunkyTableBody>
        ) : isError ? (
          <ChunkyCard
            className="p-8 text-center"
            data-testid="user-error-state"
          >
            <p className="font-sans text-sm font-extrabold text-[var(--red)]">
              {resolveErrorMessage(error)}
            </p>
          </ChunkyCard>
        ) : visibleUsers.length === 0 ? (
          <ChunkyCard
            className="p-8 text-center"
            data-testid="user-empty-state"
          >
            <p className="font-display text-xl font-bold text-[var(--ink)]">
              {users.length > 0 && hasActiveFilters
                ? 'No users match your filters'
                : 'No users yet'}
            </p>
            <p className="mt-1 font-sans text-sm font-semibold text-[var(--muted)]">
              {users.length > 0 && hasActiveFilters
                ? 'Try adjusting your search keyword or role filter.'
                : 'Create your first user account to get started.'}
            </p>
          </ChunkyCard>
        ) : (
          <ChunkyTableBody data-testid="user-card-grid">
            {visibleUsers.map((user, index) => (
              <UserRow
                key={user.id}
                user={user}
                index={index}
                isCurrentUser={
                  currentUserId != null && user.id === currentUserId
                }
                onEdit={onEdit}
                onUnlock={onUnlock}
                onRevokeSessions={onRevokeSessions}
                onDelete={onDelete}
              />
            ))}
          </ChunkyTableBody>
        )}
      </div>
    </ChunkyTable>
  );
}
