import { ChunkyConfirmDialog } from '@/components/ui/chunky-confirm-dialog';
import type { DeleteUserDialogProps } from '../types';

export function DeleteUserDialog({
  user,
  onOpenChange,
  error,
  mutation,
  onSuccess,
  onError,
}: DeleteUserDialogProps) {
  const handleConfirm = () => {
    if (!user) return;
    onError(null);
    mutation.mutate(user.id, {
      onSuccess,
      onError: (err: Error) => {
        onError(err.message);
      },
    });
  };

  return (
    <ChunkyConfirmDialog
      open={Boolean(user)}
      onOpenChange={onOpenChange}
      title="Delete User"
      description={
        <>
          Are you sure you want to delete{' '}
          <span className="font-extrabold text-[var(--ink)]">{user?.name}</span>{' '}
          (<span className="font-mono">{user?.email}</span>)? This action cannot
          be undone.
          {error && (
            <span className="mt-2 block rounded-2xl border-2 border-[var(--red-dark)] bg-[var(--red)]/10 px-4 py-3 font-sans text-xs font-bold text-[var(--red)]">
              {error}
            </span>
          )}
        </>
      }
      confirmLabel="Delete"
      cancelLabel="Cancel"
      confirmVariant="danger"
      isPending={mutation.isPending}
      onConfirm={handleConfirm}
    />
  );
}
