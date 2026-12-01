import { t } from "elysia";
import type { AuthenticationService } from "@repo/contracts";
import type { UsersDb } from "./internal/types";

export interface UsersRoutesOptions {
  db: UsersDb;
  authService: AuthenticationService;
}

const userRoleSchema = t.Union([t.Literal("admin"), t.Literal("viewer")]);

export const userIdParamsSchema = t.Object({
  id: t.String(),
});

export const createUserBodySchema = t.Object({
  name: t.String(),
  email: t.String(),
  password: t.String(),
  role: userRoleSchema,
});

export const updateUserBodySchema = t.Object({
  name: t.String(),
  email: t.String(),
  role: userRoleSchema,
  password: t.Optional(t.String()),
});

export const listUsersDetail = {
  tags: ["Users"],
  summary: "List users",
  description: "Returns all users ordered by creation date descending.",
};

export const createUserDetail = {
  tags: ["Users"],
  summary: "Create user",
  description: "Creates a new user account with the specified role.",
};

export const updateUserDetail = {
  tags: ["Users"],
  summary: "Update user",
  description: "Updates an existing user's profile, role, or password.",
};

export const deleteUserDetail = {
  tags: ["Users"],
  summary: "Delete user",
  description: "Deletes a user and revokes their refresh tokens.",
};

export const unlockUserDetail = {
  tags: ["Users"],
  summary: "Unlock user",
  description: "Resets failed login attempts and unlocks the user account.",
};

export const revokeUserSessionsDetail = {
  tags: ["Users"],
  summary: "Revoke user sessions",
  description: "Revokes all refresh tokens and invalidates active sessions.",
};
