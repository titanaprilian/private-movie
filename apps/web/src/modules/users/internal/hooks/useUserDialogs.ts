import { useState } from 'react';
import type { AdminUserItem, UserRole, UseUserDialogsReturn } from '../types';

export function useUserDialogs(): UseUserDialogsReturn {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createEmail, setCreateEmail] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [createRole, setCreateRole] = useState<UserRole>('viewer');
  const [createError, setCreateError] = useState<string | null>(null);

  const [editingUser, setEditingUser] = useState<AdminUserItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('viewer');
  const [editError, setEditError] = useState<string | null>(null);

  const [deletingUser, setDeletingUser] = useState<AdminUserItem | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const resetCreateForm = () => {
    setCreateName('');
    setCreateEmail('');
    setCreatePassword('');
    setCreateRole('viewer');
    setCreateError(null);
  };

  const openEditModal = (user: AdminUserItem) => {
    setEditingUser(user);
    setEditName(user.name);
    setEditEmail(user.email);
    setEditPassword('');
    setEditRole(user.role);
    setEditError(null);
  };

  return {
    isCreateOpen,
    setIsCreateOpen,
    createName,
    setCreateName,
    createEmail,
    setCreateEmail,
    createPassword,
    setCreatePassword,
    createRole,
    setCreateRole,
    createError,
    setCreateError,
    editingUser,
    setEditingUser,
    editName,
    setEditName,
    editEmail,
    setEditEmail,
    editPassword,
    setEditPassword,
    editRole,
    setEditRole,
    editError,
    setEditError,
    deletingUser,
    setDeletingUser,
    deleteError,
    setDeleteError,
    resetCreateForm,
    openEditModal,
  };
}
