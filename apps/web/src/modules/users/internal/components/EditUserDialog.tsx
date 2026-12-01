import {
  ChunkyDialog,
  ChunkyDialogContent,
  ChunkyDialogDescription,
  ChunkyDialogHeader,
  ChunkyDialogTitle,
} from '@/components/ui/chunky-dialog';
import { UserFormBody } from './UserFormBody';
import { validateUserForm } from '../utils';
import type { EditUserDialogProps, UpdateUserPayload } from '../types';

export function EditUserDialog({
  user,
  currentUserId = null,
  onOpenChange,
  name,
  email,
  password,
  role,
  error,
  mutation,
  onNameChange,
  onEmailChange,
  onPasswordChange,
  onRoleChange,
  onSuccess,
  onError,
}: EditUserDialogProps) {
  const isCurrentUser = Boolean(
    user && currentUserId && user.id === currentUserId
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const validationError = validateUserForm({
      name,
      email,
      password,
      requirePassword: false,
    });
    if (validationError) {
      onError(validationError);
      return;
    }

    onError(null);
    const payload: UpdateUserPayload = {
      id: user.id,
      name: name.trim(),
      email: email.trim(),
      role,
      ...(password.length > 0 ? { password } : {}),
    };

    mutation.mutate(payload, {
      onSuccess,
      onError: (err: Error) => {
        onError(err.message);
      },
    });
  };

  return (
    <ChunkyDialog open={Boolean(user)} onOpenChange={onOpenChange}>
      <ChunkyDialogContent className="sm:max-w-md">
        <ChunkyDialogHeader>
          <ChunkyDialogTitle>Edit User</ChunkyDialogTitle>
          <ChunkyDialogDescription>
            Update account profile, role, or optionally reset the password.
          </ChunkyDialogDescription>
        </ChunkyDialogHeader>
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
        >
          <UserFormBody
            idPrefix="edit-user"
            error={error}
            name={name}
            email={email}
            password={password}
            role={role}
            passwordLabel="New Password (optional)"
            passwordPlaceholder="Leave blank to keep current password"
            isRoleDisabled={isCurrentUser}
            roleDisabledHint="You cannot change your own role."
            onNameChange={onNameChange}
            onEmailChange={onEmailChange}
            onPasswordChange={onPasswordChange}
            onRoleChange={onRoleChange}
            isPending={mutation.isPending}
            submitLabel="Save Changes"
            submittingLabel="Saving..."
            onCancel={() => onOpenChange(false)}
          />
        </form>
      </ChunkyDialogContent>
    </ChunkyDialog>
  );
}
