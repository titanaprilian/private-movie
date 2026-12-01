import type { UserRole } from "./auth";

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

export type AdminUserResponse = { data: AdminUserItem };
export type AdminUsersListResponse = { data: AdminUserItem[] };
export type AdminUserActionResponse = { data: { success: true } };
