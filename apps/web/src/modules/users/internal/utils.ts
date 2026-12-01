import type {
  AdminUserItem,
  UserFilterSortOptions,
  UserSortField,
} from './types';

const MIN_USER_PASSWORD_LENGTH = 8;

export const USER_TABLE_GRID_CLASS =
  'grid-cols-[48px_minmax(0,1fr)_auto_auto_auto_48px] lg:grid-cols-[48px_minmax(0,1fr)_104px_104px_124px_48px]';

/**
 * Returns true when the user has a lock timestamp strictly in the future.
 */
export function isUserLocked(
  user: Pick<AdminUserItem, 'lockedUntil'>,
  now: Date = new Date()
): boolean {
  if (!user.lockedUntil) return false;
  const lockedDate =
    user.lockedUntil instanceof Date
      ? user.lockedUntil
      : new Date(user.lockedUntil);
  if (Number.isNaN(lockedDate.getTime())) return false;
  return lockedDate.getTime() > now.getTime();
}

/**
 * Formats a user creation date for display in the admin user table.
 */
export function formatUserCreatedAt(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return typeof value === 'string' && value.trim() ? value : '—';
  }
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function compareStrings(a: string, b: string): number {
  const left = a.toLowerCase();
  const right = b.toLowerCase();
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function toTimestamp(value: string | Date): number {
  const time =
    value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function compareUsersByField(
  a: AdminUserItem,
  b: AdminUserItem,
  sortField: UserSortField,
  now: Date
): number {
  switch (sortField) {
    case 'name':
      return compareStrings(a.name, b.name);
    case 'role':
      return compareStrings(a.role, b.role);
    case 'status':
      return Number(isUserLocked(a, now)) - Number(isUserLocked(b, now));
    case 'createdAt':
      return toTimestamp(a.createdAt) - toTimestamp(b.createdAt);
  }
}

/**
 * Filters users by search term and role, then applies optional sorting.
 */
export function filterAndSortUsers(
  users: AdminUserItem[],
  options: UserFilterSortOptions = {}
): AdminUserItem[] {
  const term = (options.searchTerm ?? '').trim().toLowerCase();
  const roleFilter = options.roleFilter ?? 'all';
  const sortField = options.sortField ?? null;
  const sortDirection = options.sortDirection ?? 'asc';
  const now = options.now ?? new Date();

  const filtered = users.filter((user) => {
    if (roleFilter !== 'all' && user.role !== roleFilter) {
      return false;
    }
    if (!term) return true;
    return (
      user.name.toLowerCase().includes(term) ||
      user.email.toLowerCase().includes(term)
    );
  });

  if (!sortField) return filtered;

  const direction = sortDirection === 'asc' ? 1 : -1;
  return [...filtered].sort(
    (a, b) => compareUsersByField(a, b, sortField, now) * direction
  );
}

/**
 * Validates create/edit user form inputs and returns a user-facing error message or null.
 */
export function validateUserForm({
  name,
  email,
  password,
  requirePassword,
}: {
  name: string;
  email: string;
  password: string;
  requirePassword: boolean;
}): string | null {
  if (!name.trim()) return 'Name is required';
  if (!email.trim()) return 'Email is required';
  if (
    (requirePassword && password.length < MIN_USER_PASSWORD_LENGTH) ||
    (!requirePassword &&
      password.length > 0 &&
      password.length < MIN_USER_PASSWORD_LENGTH)
  ) {
    return `Password must be at least ${MIN_USER_PASSWORD_LENGTH} characters`;
  }
  return null;
}
