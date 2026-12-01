import { LogOut, Pencil, Trash2, Unlock } from 'lucide-react';
import {
  ChunkyActionMenu,
  type ChunkyActionMenuItem,
} from '@/components/ui/chunky-action-menu';
import {
  ChunkyTableCell,
  ChunkyTableIndexBadge,
  ChunkyTableRow,
} from '@/components/ui/chunky-table';
import {
  formatUserCreatedAt,
  isUserLocked,
  USER_TABLE_GRID_CLASS,
} from '../utils';
import type { UserRowProps } from '../types';

export function UserRow({
  user,
  index,
  isCurrentUser,
  onEdit,
  onUnlock,
  onRevokeSessions,
  onDelete,
}: UserRowProps) {
  const locked = isUserLocked(user);

  const actionItems: ChunkyActionMenuItem[] = [
    {
      label: 'Edit',
      icon: <Pencil className="h-4 w-4" aria-hidden="true" />,
      onSelect: () => onEdit?.(user),
    },
    ...(locked
      ? [
          {
            label: 'Unlock Account',
            icon: <Unlock className="h-4 w-4" aria-hidden="true" />,
            onSelect: () => onUnlock?.(user),
          },
        ]
      : []),
    {
      label: 'Revoke Sessions',
      icon: <LogOut className="h-4 w-4" aria-hidden="true" />,
      onSelect: () => onRevokeSessions?.(user),
    },
    {
      label: 'Delete',
      icon: <Trash2 className="h-4 w-4" aria-hidden="true" />,
      danger: true,
      disabled: isCurrentUser,
      onSelect: () => onDelete?.(user),
    },
  ];

  return (
    <ChunkyTableRow
      data-testid={`user-card-${user.id}`}
      interactive
      className={`grid items-center gap-3.5 p-3 ${USER_TABLE_GRID_CLASS}`}
    >
      {/* 1. Index badge */}
      <ChunkyTableCell className="flex justify-center">
        <ChunkyTableIndexBadge index={index + 1} />
      </ChunkyTableCell>

      {/* 2. User identity */}
      <ChunkyTableCell>
        <div className="flex items-center gap-2 min-w-0">
          <p className="truncate font-sans text-[15px] font-extrabold leading-snug text-[var(--ink)]">
            {user.name}
          </p>
          {isCurrentUser && (
            <span className="inline-flex shrink-0 items-center rounded-full border-2 border-[var(--blue)] bg-[var(--blue-soft)] px-2.5 py-0.5 font-sans text-[11px] font-extrabold uppercase tracking-[0.7px] text-[var(--blue)]">
              You
            </span>
          )}
        </div>
        <p className="truncate font-mono text-[13px] font-semibold text-[var(--muted)]">
          {user.email}
        </p>
      </ChunkyTableCell>

      {/* 3. Role pill */}
      <ChunkyTableCell>
        <span
          className={
            user.role === 'admin'
              ? 'inline-flex items-center rounded-full border-2 border-[var(--blue)] bg-[var(--blue-soft)] px-3 py-1 font-sans text-[11px] font-extrabold uppercase tracking-[0.7px] text-[var(--blue)]'
              : 'inline-flex items-center rounded-full border-2 border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1 font-sans text-[11px] font-extrabold uppercase tracking-[0.7px] text-[var(--muted)]'
          }
        >
          {user.role === 'admin' ? 'Admin' : 'Viewer'}
        </span>
      </ChunkyTableCell>

      {/* 4. Status pill */}
      <ChunkyTableCell>
        <span
          className={
            locked
              ? 'inline-flex items-center rounded-full border-2 border-[var(--red-dark)] bg-[var(--red)]/10 px-3 py-1 font-sans text-[11px] font-extrabold uppercase tracking-[0.7px] text-[var(--red)]'
              : 'inline-flex items-center rounded-full border-2 border-[var(--green)] bg-[var(--green-soft)] px-3 py-1 font-sans text-[11px] font-extrabold uppercase tracking-[0.7px] text-[var(--green)]'
          }
        >
          {locked ? 'Locked' : 'Active'}
        </span>
      </ChunkyTableCell>

      {/* 5. Created date */}
      <ChunkyTableCell className="font-mono text-xs font-bold text-[var(--muted)]">
        {formatUserCreatedAt(user.createdAt)}
      </ChunkyTableCell>

      {/* 6. Row actions */}
      <ChunkyTableCell className="flex items-center justify-end">
        <ChunkyActionMenu
          triggerLabel={`Actions for ${user.name}`}
          items={actionItems}
        />
      </ChunkyTableCell>
    </ChunkyTableRow>
  );
}
