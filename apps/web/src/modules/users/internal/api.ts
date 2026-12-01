import { queryOptions } from '@tanstack/react-query';
import { api, extractErrorMessage } from '@/lib/api';
import type {
  AdminUserItem,
  CreateUserRequest,
  UpdateUserRequest,
} from '@repo/contracts';

function unwrapUserResponse<T>(
  res: { error: unknown; data?: unknown },
  fallback: string
): T {
  const body = res.data as { data?: T } | null | undefined;
  if (res.error || !body || !('data' in body) || body.data == null) {
    throw new Error(extractErrorMessage(res.error, fallback));
  }
  return body.data;
}

async function fetchUsers(): Promise<AdminUserItem[]> {
  const res = await api.users.get();
  return unwrapUserResponse<AdminUserItem[]>(res, 'Failed to fetch users');
}

export function usersQueryOptions() {
  return queryOptions({
    queryKey: ['users'],
    queryFn: fetchUsers,
  });
}

export async function createUser(
  input: CreateUserRequest
): Promise<AdminUserItem> {
  const res = await api.users.post(input);
  return unwrapUserResponse<AdminUserItem>(res, 'Failed to create user');
}

export async function updateUser(
  id: string,
  input: UpdateUserRequest
): Promise<AdminUserItem> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const res = await (api.users as any)[id].put(input);
  return unwrapUserResponse<AdminUserItem>(res, 'Failed to update user');
}

export async function deleteUser(id: string): Promise<AdminUserItem> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const res = await (api.users as any)[id].delete();
  return unwrapUserResponse<AdminUserItem>(res, 'Failed to delete user');
}

export async function unlockUser(id: string): Promise<AdminUserItem> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const res = await (api.users as any)[id].unlock.post();
  return unwrapUserResponse<AdminUserItem>(res, 'Failed to unlock user');
}

export async function revokeUserSessions(
  id: string
): Promise<{ success: true }> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const res = await (api.users as any)[id]['revoke-sessions'].post();
  return unwrapUserResponse<{ success: true }>(
    res,
    'Failed to revoke user sessions'
  );
}
