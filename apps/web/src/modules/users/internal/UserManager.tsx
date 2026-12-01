import { Plus } from 'lucide-react';
import { ChunkyButton } from '@/components/ui/chunky-button';
import { useAuth } from '@/modules/auth';
import { useUserManager } from './hooks/useUserManager';
import { useUserDialogs } from './hooks/useUserDialogs';
import { UserTable } from './components/UserTable';
import { CreateUserDialog } from './components/CreateUserDialog';
import { EditUserDialog } from './components/EditUserDialog';
import { DeleteUserDialog } from './components/DeleteUserDialog';

export function UserManager() {
  const { user: currentUser } = useAuth();
  const m = useUserManager();
  const d = useUserDialogs();

  const currentUserId = currentUser?.id ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[var(--ink)]">
            User Management
          </h1>
          <p className="font-sans text-sm font-semibold text-[var(--muted)] mt-1">
            Manage user accounts, roles, and access across the platform.
          </p>
        </div>
        <ChunkyButton
          variant="primary"
          onClick={() => {
            d.resetCreateForm();
            d.setIsCreateOpen(true);
          }}
          className="shrink-0"
        >
          <Plus aria-hidden="true" />
          Create User
        </ChunkyButton>
      </div>

      <UserTable
        users={m.users}
        currentUserId={currentUserId}
        searchTerm={m.searchTerm}
        onSearchChange={m.setSearchTerm}
        roleFilter={m.roleFilter}
        onRoleFilterChange={m.setRoleFilter}
        sortField={m.sortField}
        sortDirection={m.sortDirection}
        onSort={m.handleSort}
        isLoading={m.isLoading}
        isError={m.isError}
        error={m.error}
        onEdit={d.openEditModal}
        onUnlock={(target) => m.unlockMutation.mutate(target.id)}
        onRevokeSessions={(target) =>
          m.revokeSessionsMutation.mutate(target.id)
        }
        onDelete={(target) => {
          d.setDeletingUser(target);
          d.setDeleteError(null);
        }}
      />

      <CreateUserDialog
        open={d.isCreateOpen}
        onOpenChange={d.setIsCreateOpen}
        name={d.createName}
        email={d.createEmail}
        password={d.createPassword}
        role={d.createRole}
        error={d.createError}
        mutation={m.createMutation}
        onNameChange={d.setCreateName}
        onEmailChange={d.setCreateEmail}
        onPasswordChange={d.setCreatePassword}
        onRoleChange={d.setCreateRole}
        onSuccess={() => {
          d.setIsCreateOpen(false);
          d.resetCreateForm();
        }}
        onError={d.setCreateError}
      />

      <EditUserDialog
        user={d.editingUser}
        currentUserId={currentUserId}
        onOpenChange={(open) => {
          if (!open) d.setEditingUser(null);
        }}
        name={d.editName}
        email={d.editEmail}
        password={d.editPassword}
        role={d.editRole}
        error={d.editError}
        mutation={m.updateMutation}
        onNameChange={d.setEditName}
        onEmailChange={d.setEditEmail}
        onPasswordChange={d.setEditPassword}
        onRoleChange={d.setEditRole}
        onSuccess={() => {
          d.setEditingUser(null);
          d.setEditError(null);
        }}
        onError={d.setEditError}
      />

      <DeleteUserDialog
        user={d.deletingUser}
        onOpenChange={(open) => {
          if (!open) d.setDeletingUser(null);
        }}
        error={d.deleteError}
        mutation={m.deleteMutation}
        onSuccess={() => {
          d.setDeletingUser(null);
          d.setDeleteError(null);
        }}
        onError={d.setDeleteError}
      />
    </div>
  );
}
