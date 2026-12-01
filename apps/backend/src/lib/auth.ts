import { eq } from "drizzle-orm";
import { Elysia } from "elysia";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import {
  ForbiddenError,
  UnauthorizedError,
  type AuthenticationService,
} from "@repo/contracts";
import { users } from "@repo/db";

export interface AdminGuardOptions {
  db: PgDatabase<PgQueryResultHKT, Record<string, unknown>>;
  authService: AuthenticationService;
}

/**
 * Verifies the Bearer JWT and confirms the user exists in the database with
 * the `admin` role. Throws `UnauthorizedError` (401) or `ForbiddenError` (403).
 */
async function verifyAdminRequest(
  db: AdminGuardOptions["db"],
  authService: AuthenticationService,
  headers: Record<string, string | undefined>,
): Promise<string> {
  const authHeader = headers["authorization"];
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new UnauthorizedError("missing or invalid authorization header");
  }
  const token = authHeader.substring(7);
  let userId: string;
  try {
    userId = await authService.verifyAccessToken(token);
  } catch {
    throw new UnauthorizedError("unauthorized");
  }

  const [row] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, userId));

  if (!row) {
    throw new UnauthorizedError("unauthorized");
  }
  if (row.role !== "admin") {
    throw new ForbiddenError("admin access required");
  }
  return userId;
}

/**
 * Reusable Elysia plugin that enforces admin authentication and injects
 * `adminUserId` into the handler context.
 */
export const adminGuard = (options: AdminGuardOptions) =>
  new Elysia({ name: "admin-guard" }).resolve(
    { as: "scoped" },
    async ({ headers }): Promise<{ adminUserId: string }> => {
      const adminUserId = await verifyAdminRequest(
        options.db,
        options.authService,
        headers,
      );
      return { adminUserId };
    },
  );
