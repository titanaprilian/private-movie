import { desc, eq, sql } from "drizzle-orm";
import {
  EmailAlreadyRegisteredError,
  type AdminUserItem,
  type UserRole,
} from "@repo/contracts";
import { refreshTokens, users } from "@repo/db";
import type {
  CreateUserRecord,
  UpdateUserPatch,
  UsersDb,
  UsersRepository,
} from "./types";

const userPublicColumns = {
  id: users.id,
  name: users.name,
  email: users.email,
  role: users.role,
  failedAttempts: users.failedAttempts,
  lockedUntil: users.lockedUntil,
  createdAt: users.createdAt,
};

function toAdminUserItem(row: {
  id: string;
  name: string;
  email: string;
  role: string;
  failedAttempts: number;
  lockedUntil: Date | null;
  createdAt: Date;
}): AdminUserItem {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: (row.role === "admin" ? "admin" : "viewer") as UserRole,
    failedAttempts: row.failedAttempts,
    lockedUntil: row.lockedUntil,
    createdAt: row.createdAt,
  };
}

function isUniqueViolation(error: unknown): boolean {
  const err = error as {
    cause?: { code?: string; message?: string };
    code?: string;
    message?: string;
  };
  const cause = err.cause ?? err;
  return (
    cause.code === "23505" ||
    Boolean(
      cause.message?.includes("duplicate key value violates unique constraint"),
    ) ||
    Boolean(cause.message?.includes("UNIQUE constraint failed"))
  );
}

export function createUsersRepository(db: UsersDb): UsersRepository {
  return {
    async findAll(): Promise<AdminUserItem[]> {
      const rows = await db
        .select(userPublicColumns)
        .from(users)
        .orderBy(desc(users.createdAt));
      return rows.map(toAdminUserItem);
    },

    async findById(id: string): Promise<AdminUserItem | undefined> {
      const [row] = await db
        .select(userPublicColumns)
        .from(users)
        .where(eq(users.id, id));
      return row ? toAdminUserItem(row) : undefined;
    },

    async findByEmail(email: string): Promise<AdminUserItem | undefined> {
      const [row] = await db
        .select(userPublicColumns)
        .from(users)
        .where(eq(users.email, email));
      return row ? toAdminUserItem(row) : undefined;
    },

    async countAdmins(): Promise<number> {
      const [row] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(users)
        .where(eq(users.role, "admin"));
      return row?.count ?? 0;
    },

    async create(row: CreateUserRecord): Promise<AdminUserItem> {
      try {
        const [inserted] = await db
          .insert(users)
          .values({
            id: row.id,
            name: row.name,
            email: row.email,
            passwordHash: row.passwordHash,
            role: row.role,
            createdAt: row.createdAt,
          })
          .returning(userPublicColumns);
        return toAdminUserItem(inserted);
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new EmailAlreadyRegisteredError(row.email);
        }
        throw error;
      }
    },

    async update(
      id: string,
      patch: UpdateUserPatch,
    ): Promise<AdminUserItem | undefined> {
      try {
        const [updated] = await db
          .update(users)
          .set({
            name: patch.name,
            email: patch.email,
            role: patch.role,
            ...(patch.passwordHash !== undefined
              ? { passwordHash: patch.passwordHash }
              : {}),
          })
          .where(eq(users.id, id))
          .returning(userPublicColumns);
        return updated ? toAdminUserItem(updated) : undefined;
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new EmailAlreadyRegisteredError(patch.email);
        }
        throw error;
      }
    },

    async deleteWithTokens(id: string): Promise<AdminUserItem | undefined> {
      return db.transaction(async (tx) => {
        await tx.delete(refreshTokens).where(eq(refreshTokens.userId, id));
        const [deleted] = await tx
          .delete(users)
          .where(eq(users.id, id))
          .returning(userPublicColumns);
        return deleted ? toAdminUserItem(deleted) : undefined;
      });
    },

    async unlock(id: string): Promise<AdminUserItem | undefined> {
      const [updated] = await db
        .update(users)
        .set({ failedAttempts: 0, lockedUntil: null })
        .where(eq(users.id, id))
        .returning(userPublicColumns);
      return updated ? toAdminUserItem(updated) : undefined;
    },

    async revokeSessions(id: string, validAfter: Date): Promise<boolean> {
      return db.transaction(async (tx) => {
        await tx.delete(refreshTokens).where(eq(refreshTokens.userId, id));
        const [updated] = await tx
          .update(users)
          .set({ sessionsValidAfter: validAfter })
          .where(eq(users.id, id))
          .returning({ id: users.id });
        return Boolean(updated);
      });
    },
  };
}
