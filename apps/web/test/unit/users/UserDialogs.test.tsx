import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, renderWithProviders, screen } from '../../utils';
import {
  CreateUserDialog,
  DeleteUserDialog,
  EditUserDialog,
  useUserDialogs,
  type AdminUserItem,
  type CreateUserRequest,
  type UpdateUserPayload,
  type UserMutation,
  type UserRole,
} from '@/modules/users';

const sampleUser: AdminUserItem = {
  id: 'u-2',
  name: 'Bob Viewer',
  email: 'bob@example.com',
  role: 'viewer',
  failedAttempts: 0,
  lockedUntil: null,
  createdAt: '2026-03-15T00:00:00.000Z',
};

const adminUser: AdminUserItem = {
  id: 'u-1',
  name: 'Alice Admin',
  email: 'alice@example.com',
  role: 'admin',
  failedAttempts: 0,
  lockedUntil: null,
  createdAt: '2026-01-10T00:00:00.000Z',
};

function CreateDialogHarness({
  mutation,
  onSuccess = vi.fn(),
}: {
  mutation: UserMutation<CreateUserRequest>;
  onSuccess?: () => void;
}) {
  const [open, setOpen] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('viewer');
  const [error, setError] = useState<string | null>(null);

  return (
    <CreateUserDialog
      open={open}
      onOpenChange={setOpen}
      name={name}
      email={email}
      password={password}
      role={role}
      error={error}
      mutation={mutation}
      onNameChange={setName}
      onEmailChange={setEmail}
      onPasswordChange={setPassword}
      onRoleChange={setRole}
      onSuccess={onSuccess}
      onError={setError}
    />
  );
}

function EditDialogHarness({
  targetUser,
  currentUserId,
  mutation,
  onSuccess = vi.fn(),
}: {
  targetUser: AdminUserItem | null;
  currentUserId?: string | null;
  mutation: UserMutation<UpdateUserPayload>;
  onSuccess?: () => void;
}) {
  const [userState, setUserState] = useState<AdminUserItem | null>(targetUser);
  const [name, setName] = useState(targetUser?.name ?? '');
  const [email, setEmail] = useState(targetUser?.email ?? '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>(targetUser?.role ?? 'viewer');
  const [error, setError] = useState<string | null>(null);

  return (
    <EditUserDialog
      user={userState}
      currentUserId={currentUserId}
      onOpenChange={(open) => {
        if (!open) setUserState(null);
      }}
      name={name}
      email={email}
      password={password}
      role={role}
      error={error}
      mutation={mutation}
      onNameChange={setName}
      onEmailChange={setEmail}
      onPasswordChange={setPassword}
      onRoleChange={setRole}
      onSuccess={onSuccess}
      onError={setError}
    />
  );
}

describe('User Dialogs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('CreateUserDialog', () => {
    it('defaults role to viewer and validates minimum 8 character password on submit', async () => {
      const mutate = vi.fn();
      const { user } = renderWithProviders(
        <CreateDialogHarness mutation={{ mutate, isPending: false }} />
      );

      expect(
        screen.getByRole('heading', { name: 'Create User' })
      ).toBeInTheDocument();
      expect(screen.getByTestId('chunky-select-trigger')).toHaveTextContent(
        'Viewer'
      );

      await user.type(screen.getByLabelText(/^name$/i), 'Dana Scully');
      await user.type(screen.getByLabelText(/^email$/i), 'dana@example.com');
      await user.type(screen.getByLabelText(/^password$/i), 'short7');

      await user.click(screen.getByRole('button', { name: /^create user$/i }));

      expect(mutate).not.toHaveBeenCalled();
      expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
    });

    it('submits trimmed user payload with selected role and surfaces mutation errors', async () => {
      const onSuccess = vi.fn();
      const mutate = vi.fn((_payload, options) => {
        options?.onError?.(new Error('Email already in use'));
      });
      const { user, rerender } = renderWithProviders(
        <CreateDialogHarness
          mutation={{ mutate, isPending: false }}
          onSuccess={onSuccess}
        />
      );

      await user.type(screen.getByLabelText(/^name$/i), '  Dana Scully  ');
      await user.type(screen.getByLabelText(/^email$/i), '  dana@example.com ');
      await user.type(screen.getByLabelText(/^password$/i), 'supersecret1');

      await user.click(screen.getByTestId('chunky-select-trigger'));
      await user.click(await screen.findByRole('option', { name: 'Admin' }));

      await user.click(screen.getByRole('button', { name: /^create user$/i }));

      expect(mutate).toHaveBeenCalledWith(
        {
          name: 'Dana Scully',
          email: 'dana@example.com',
          password: 'supersecret1',
          role: 'admin',
        },
        expect.any(Object)
      );
      expect(screen.getByText('Email already in use')).toBeInTheDocument();
      expect(onSuccess).not.toHaveBeenCalled();

      // Now test success path
      const successMutate = vi.fn((_payload, options) => {
        options?.onSuccess?.(adminUser);
      });
      rerender(
        <CreateDialogHarness
          mutation={{ mutate: successMutate, isPending: false }}
          onSuccess={onSuccess}
        />
      );
      await user.click(screen.getByRole('button', { name: /^create user$/i }));
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });
  });

  describe('EditUserDialog', () => {
    it('pre-populates fields, omits blank password on submit, and allows changing role for other users', async () => {
      const onSuccess = vi.fn();
      const mutate = vi.fn((_payload, options) => {
        options?.onSuccess?.(sampleUser);
      });
      const { user } = renderWithProviders(
        <EditDialogHarness
          targetUser={sampleUser}
          currentUserId="u-1"
          mutation={{ mutate, isPending: false }}
          onSuccess={onSuccess}
        />
      );

      expect(
        screen.getByRole('heading', { name: 'Edit User' })
      ).toBeInTheDocument();

      const nameInput = screen.getByLabelText(/^name$/i) as HTMLInputElement;
      const emailInput = screen.getByLabelText(/^email$/i) as HTMLInputElement;
      const passwordInput = screen.getByLabelText(
        /new password/i
      ) as HTMLInputElement;
      const roleTrigger = screen.getByTestId('chunky-select-trigger');

      expect(nameInput.value).toBe('Bob Viewer');
      expect(emailInput.value).toBe('bob@example.com');
      expect(passwordInput.value).toBe('');
      expect(roleTrigger).toHaveTextContent('Viewer');
      expect(roleTrigger).toBeEnabled();

      await user.clear(nameInput);
      await user.type(nameInput, 'Bob Updated');
      await user.click(roleTrigger);
      await user.click(await screen.findByRole('option', { name: 'Admin' }));
      await user.click(screen.getByRole('button', { name: /save changes/i }));

      expect(mutate).toHaveBeenCalledTimes(1);
      const [submittedPayload] = mutate.mock.calls[0];
      expect(submittedPayload).toEqual({
        id: 'u-2',
        name: 'Bob Updated',
        email: 'bob@example.com',
        role: 'admin',
      });
      expect('password' in submittedPayload).toBe(false);
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    it('disables role selector for currentUserId and validates optional password length', async () => {
      const mutate = vi.fn((_payload, options) => {
        options?.onError?.(new Error('Update rejected'));
      });
      const { user } = renderWithProviders(
        <EditDialogHarness
          targetUser={adminUser}
          currentUserId="u-1"
          mutation={{ mutate, isPending: false }}
        />
      );

      const roleTrigger = screen.getByTestId('chunky-select-trigger');
      expect(roleTrigger).toBeDisabled();

      const passwordInput = screen.getByLabelText(/new password/i);
      await user.type(passwordInput, '12345');
      await user.click(screen.getByRole('button', { name: /save changes/i }));

      expect(mutate).not.toHaveBeenCalled();
      expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();

      await user.clear(passwordInput);
      await user.type(passwordInput, 'validpass123');
      await user.click(screen.getByRole('button', { name: /save changes/i }));

      expect(mutate).toHaveBeenCalledWith(
        {
          id: 'u-1',
          name: 'Alice Admin',
          email: 'alice@example.com',
          role: 'admin',
          password: 'validpass123',
        },
        expect.any(Object)
      );
      expect(screen.getByText('Update rejected')).toBeInTheDocument();
    });
  });

  describe('DeleteUserDialog', () => {
    it('displays user name and email, confirms deletion, and renders error feedback', async () => {
      const onError = vi.fn();
      const onSuccess = vi.fn();
      const mutate = vi.fn((_id, options) => {
        options?.onError?.(new Error('Cannot delete user'));
      });

      const { user, rerender } = renderWithProviders(
        <DeleteUserDialog
          user={sampleUser}
          onOpenChange={vi.fn()}
          error={null}
          mutation={{ mutate, isPending: false }}
          onSuccess={onSuccess}
          onError={onError}
        />
      );

      expect(
        screen.getByRole('heading', { name: 'Delete User' })
      ).toBeInTheDocument();
      expect(screen.getByText(/Bob Viewer/)).toBeInTheDocument();
      expect(screen.getByText(/bob@example\.com/)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /^delete$/i }));
      expect(onError).toHaveBeenCalledWith(null);
      expect(mutate).toHaveBeenCalledWith('u-2', expect.any(Object));
      expect(onError).toHaveBeenCalledWith('Cannot delete user');

      rerender(
        <DeleteUserDialog
          user={sampleUser}
          onOpenChange={vi.fn()}
          error="Cannot delete user"
          mutation={{
            mutate: vi.fn((_id, opts) => opts?.onSuccess?.(sampleUser)),
            isPending: false,
          }}
          onSuccess={onSuccess}
          onError={onError}
        />
      );

      expect(screen.getByText('Cannot delete user')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /^delete$/i }));
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });
  });

  describe('useUserDialogs', () => {
    it('manages create, edit, and delete dialog states cleanly', () => {
      const { result } = renderHook(() => useUserDialogs());

      expect(result.current.isCreateOpen).toBe(false);
      expect(result.current.createRole).toBe('viewer');
      expect(result.current.editingUser).toBeNull();
      expect(result.current.deletingUser).toBeNull();

      act(() => {
        result.current.setIsCreateOpen(true);
        result.current.setCreateName('Test');
        result.current.setCreateEmail('test@example.com');
        result.current.setCreatePassword('password123');
        result.current.setCreateRole('admin');
        result.current.setCreateError('Some error');
      });

      expect(result.current.createRole).toBe('admin');
      expect(result.current.createError).toBe('Some error');

      act(() => {
        result.current.resetCreateForm();
      });

      expect(result.current.createName).toBe('');
      expect(result.current.createEmail).toBe('');
      expect(result.current.createPassword).toBe('');
      expect(result.current.createRole).toBe('viewer');
      expect(result.current.createError).toBeNull();

      act(() => {
        result.current.setEditError('Stale error');
        result.current.openEditModal(adminUser);
      });

      expect(result.current.editingUser).toEqual(adminUser);
      expect(result.current.editName).toBe('Alice Admin');
      expect(result.current.editEmail).toBe('alice@example.com');
      expect(result.current.editRole).toBe('admin');
      expect(result.current.editPassword).toBe('');
      expect(result.current.editError).toBeNull();
    });
  });
});
