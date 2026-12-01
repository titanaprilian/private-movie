export type UserRole = 'admin' | 'viewer';

export type UserRoleFilter = 'all' | UserRole;

export type UserSortField = 'name' | 'role' | 'status' | 'createdAt';

export type SortDirection = 'asc' | 'desc';

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  failedAttempts: number;
  lockedUntil: string | Date | null;
  createdAt: string | Date;
}

export interface CreateUserRequest {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

export interface UpdateUserRequest {
  name: string;
  email: string;
  role: UserRole;
  password?: string;
}

export type UpdateUserPayload = UpdateUserRequest & { id: string };

export interface UserMutationOptions<TResult = AdminUserItem> {
  onSuccess?: (data: TResult) => void;
  onError?: (error: Error) => void;
}

export interface UserMutation<TPayload, TResult = AdminUserItem> {
  mutate: (payload: TPayload, options?: UserMutationOptions<TResult>) => void;
  isPending: boolean;
}

export interface UserFilterSortOptions {
  searchTerm?: string;
  roleFilter?: UserRoleFilter;
  sortField?: UserSortField | null;
  sortDirection?: SortDirection;
  now?: Date;
}

export interface UserTableProps {
  users: AdminUserItem[];
  currentUserId?: string | null;
  searchTerm?: string;
  onSearchChange?: (value: string) => void;
  roleFilter?: UserRoleFilter;
  onRoleFilterChange?: (value: UserRoleFilter) => void;
  sortField?: UserSortField | null;
  sortDirection?: SortDirection;
  onSort?: (field: UserSortField) => void;
  isLoading?: boolean;
  isError?: boolean;
  error?: Error | string | null;
  onEdit?: (user: AdminUserItem) => void;
  onUnlock?: (user: AdminUserItem) => void;
  onRevokeSessions?: (user: AdminUserItem) => void;
  onDelete?: (user: AdminUserItem) => void;
}

export interface UserRowProps {
  user: AdminUserItem;
  index: number;
  isCurrentUser: boolean;
  onEdit?: (user: AdminUserItem) => void;
  onUnlock?: (user: AdminUserItem) => void;
  onRevokeSessions?: (user: AdminUserItem) => void;
  onDelete?: (user: AdminUserItem) => void;
}

export interface CreateUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  error: string | null;
  mutation: UserMutation<CreateUserRequest>;
  onNameChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onRoleChange: (value: UserRole) => void;
  onSuccess: () => void;
  onError: (message: string | null) => void;
}

export interface EditUserDialogProps {
  user: AdminUserItem | null;
  currentUserId?: string | null;
  onOpenChange: (open: boolean) => void;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  error: string | null;
  mutation: UserMutation<UpdateUserPayload>;
  onNameChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onRoleChange: (value: UserRole) => void;
  onSuccess: () => void;
  onError: (message: string | null) => void;
}

export interface DeleteUserDialogProps {
  user: AdminUserItem | null;
  onOpenChange: (open: boolean) => void;
  error: string | null;
  mutation: UserMutation<string>;
  onSuccess: () => void;
  onError: (message: string | null) => void;
}

export interface UseUserDialogsReturn {
  isCreateOpen: boolean;
  setIsCreateOpen: (open: boolean) => void;
  createName: string;
  setCreateName: (value: string) => void;
  createEmail: string;
  setCreateEmail: (value: string) => void;
  createPassword: string;
  setCreatePassword: (value: string) => void;
  createRole: UserRole;
  setCreateRole: (value: UserRole) => void;
  createError: string | null;
  setCreateError: (value: string | null) => void;
  editingUser: AdminUserItem | null;
  setEditingUser: (user: AdminUserItem | null) => void;
  editName: string;
  setEditName: (value: string) => void;
  editEmail: string;
  setEditEmail: (value: string) => void;
  editPassword: string;
  setEditPassword: (value: string) => void;
  editRole: UserRole;
  setEditRole: (value: UserRole) => void;
  editError: string | null;
  setEditError: (value: string | null) => void;
  deletingUser: AdminUserItem | null;
  setDeletingUser: (user: AdminUserItem | null) => void;
  deleteError: string | null;
  setDeleteError: (value: string | null) => void;
  resetCreateForm: () => void;
  openEditModal: (user: AdminUserItem) => void;
}
