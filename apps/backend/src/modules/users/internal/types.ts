import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type {
  AdminUserItem,
  CreateUserRequest,
  UpdateUserRequest,
  UserRole,
} from "@repo/contracts";

export type UsersDb = PgDatabase<PgQueryResultHKT, Record<string, unknown>>;

export interface CreateUserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
}

export interface UpdateUserPatch {
  name: string;
  email: string;
  role: UserRole;
  passwordHash?: string;
}

export interface UsersRepository {
  findAll(): Promise<AdminUserItem[]>;
  findById(id: string): Promise<AdminUserItem | undefined>;
  findByEmail(email: string): Promise<AdminUserItem | undefined>;
  countAdmins(): Promise<number>;
  create(row: CreateUserRecord): Promise<AdminUserItem>;
  update(
    id: string,
    patch: UpdateUserPatch,
  ): Promise<AdminUserItem | undefined>;
  deleteWithTokens(id: string): Promise<AdminUserItem | undefined>;
  unlock(id: string): Promise<AdminUserItem | undefined>;
  revokeSessions(id: string, validAfter: Date): Promise<boolean>;
}

export interface UsersServiceOptions {
  hashPassword?: (plaintext: string) => Promise<string>;
}

export interface UsersService {
  listUsers(): Promise<AdminUserItem[]>;
  createUser(input: CreateUserRequest): Promise<AdminUserItem>;
  updateUser(
    id: string,
    input: UpdateUserRequest,
    adminUserId: string,
  ): Promise<AdminUserItem>;
  deleteUser(id: string, adminUserId: string): Promise<AdminUserItem>;
  unlockUser(id: string): Promise<AdminUserItem>;
  revokeUserSessions(id: string): Promise<void>;
}
