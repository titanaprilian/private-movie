import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  createUser,
  deleteUser,
  revokeUserSessions,
  unlockUser,
  updateUser,
  usersQueryOptions,
} from '../api';
import { filterAndSortUsers } from '../utils';
import type {
  SortDirection,
  UpdateUserPayload,
  UserRoleFilter,
  UserSortField,
} from '../types';

export function useUserManager() {
  const queryClient = useQueryClient();
  const {
    data: users = [],
    isLoading,
    isError,
    error,
  } = useQuery(usersQueryOptions());

  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRoleFilter>('all');
  const [sortField, setSortField] = useState<UserSortField | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  const handleSort = (field: UserSortField) => {
    if (sortField !== field) {
      setSortField(field);
      setSortDirection('asc');
      return;
    }
    setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
  };

  const filteredUsers = useMemo(
    () =>
      filterAndSortUsers(users, {
        searchTerm,
        roleFilter,
        sortField,
        sortDirection,
      }),
    [users, searchTerm, roleFilter, sortField, sortDirection]
  );

  const invalidateUsers = () => {
    queryClient.invalidateQueries({ queryKey: ['users'] });
  };

  const createMutation = useMutation({
    mutationFn: createUser,
    onSuccess: () => {
      invalidateUsers();
      toast.success('User created successfully');
    },
    // Submission errors are surfaced inside CreateUserDialog via useUserDialogs state.
    onError: () => {},
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...input }: UpdateUserPayload) => updateUser(id, input),
    onSuccess: () => {
      invalidateUsers();
      toast.success('User updated successfully');
    },
    // Submission errors are surfaced inside EditUserDialog via useUserDialogs state.
    onError: () => {},
  });

  const deleteMutation = useMutation({
    mutationFn: deleteUser,
    onSuccess: () => {
      invalidateUsers();
      toast.success('User deleted successfully');
    },
    // Deletion errors are surfaced inside DeleteUserDialog via useUserDialogs state.
    onError: () => {},
  });

  const unlockMutation = useMutation({
    mutationFn: unlockUser,
    onSuccess: () => {
      invalidateUsers();
      toast.success('User unlocked successfully');
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : 'Failed to unlock user');
    },
  });

  const revokeSessionsMutation = useMutation({
    mutationFn: revokeUserSessions,
    onSuccess: () => {
      invalidateUsers();
      toast.success('User sessions revoked');
    },
    onError: (err: unknown) => {
      toast.error(
        err instanceof Error ? err.message : 'Failed to revoke user sessions'
      );
    },
  });

  return {
    users,
    filteredUsers,
    isLoading,
    isError,
    error,
    searchTerm,
    setSearchTerm,
    roleFilter,
    setRoleFilter,
    sortField,
    sortDirection,
    handleSort,
    createMutation,
    updateMutation,
    deleteMutation,
    unlockMutation,
    revokeSessionsMutation,
  };
}
