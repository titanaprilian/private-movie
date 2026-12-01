import {
  ChunkyDialog,
  ChunkyDialogContent,
  ChunkyDialogDescription,
  ChunkyDialogHeader,
  ChunkyDialogTitle,
} from '@/components/ui/chunky-dialog';
import { UserFormBody } from './UserFormBody';
import { validateUserForm } from '../utils';
import type { CreateUserDialogProps } from '../types';

export function CreateUserDialog({
  open,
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
}: CreateUserDialogProps) {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateUserForm({
      name,
      email,
      password,
      requirePassword: true,
    });
    if (validationError) {
      onError(validationError);
      return;
    }

    onError(null);
    mutation.mutate(
      {
        name: name.trim(),
        email: email.trim(),
        password,
        role,
      },
      {
        onSuccess,
        onError: (err: Error) => {
          onError(err.message);
        },
      }
    );
  };

  return (
    <ChunkyDialog open={open} onOpenChange={onOpenChange}>
      <ChunkyDialogContent className="sm:max-w-md">
        <ChunkyDialogHeader>
          <ChunkyDialogTitle>Create User</ChunkyDialogTitle>
          <ChunkyDialogDescription>
            Add a new user account with an assigned role.
          </ChunkyDialogDescription>
        </ChunkyDialogHeader>
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
        >
          <UserFormBody
            idPrefix="create-user"
            error={error}
            name={name}
            email={email}
            password={password}
            role={role}
            passwordLabel="Password"
            passwordPlaceholder="Minimum 8 characters"
            isPasswordRequired
            onNameChange={onNameChange}
            onEmailChange={onEmailChange}
            onPasswordChange={onPasswordChange}
            onRoleChange={onRoleChange}
            isPending={mutation.isPending}
            submitLabel="Create User"
            submittingLabel="Creating..."
            onCancel={() => onOpenChange(false)}
          />
        </form>
      </ChunkyDialogContent>
    </ChunkyDialog>
  );
}
