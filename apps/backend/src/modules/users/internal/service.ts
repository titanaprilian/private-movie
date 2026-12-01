import { randomUUID } from "node:crypto";
import {
  EmailAlreadyRegisteredError,
  UserNotFoundError,
  type AdminUserItem,
  type CreateUserRequest,
  type UpdateUserRequest,
  type UserRole,
} from "@repo/contracts";
import {
  CannotDeleteSelfError,
  CannotDemoteSelfError,
  InvalidUserInputError,
  LastAdminError,
} from "./errors";
import type {
  UsersRepository,
  UsersService,
  UsersServiceOptions,
} from "./types";

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const MIN_PASSWORD_LENGTH = 8;

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isValidRole(role: unknown): role is UserRole {
  return role === "admin" || role === "viewer";
}

function validateBaseFields(
  name: string,
  email: string,
  role: unknown,
): { name: string; email: string; role: UserRole } {
  const trimmedName = typeof name === "string" ? name.trim() : "";
  if (!trimmedName) {
    throw new InvalidUserInputError("name is required");
  }
  const normalizedEmail =
    typeof email === "string" ? normalizeEmail(email) : "";
  if (!EMAIL_PATTERN.test(normalizedEmail)) {
    throw new InvalidUserInputError("email must be a valid email address");
  }
  if (!isValidRole(role)) {
    throw new InvalidUserInputError("role must be 'admin' or 'viewer'");
  }
  return { name: trimmedName, email: normalizedEmail, role };
}

function validatePassword(password: unknown): string {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    throw new InvalidUserInputError(
      `password must be at least ${MIN_PASSWORD_LENGTH} characters`,
    );
  }
  return password;
}

async function defaultHashPassword(plaintext: string): Promise<string> {
  return Bun.password.hash(plaintext, { algorithm: "argon2id" });
}

export function createUsersService(
  repository: UsersRepository,
  options: UsersServiceOptions = {},
): UsersService {
  const hashPassword = options.hashPassword ?? defaultHashPassword;

  return {
    async listUsers(): Promise<AdminUserItem[]> {
      return repository.findAll();
    },

    async createUser(input: CreateUserRequest): Promise<AdminUserItem> {
      const { name, email, role } = validateBaseFields(
        input.name,
        input.email,
        input.role,
      );
      const password = validatePassword(input.password);

      const existing = await repository.findByEmail(email);
      if (existing) {
        throw new EmailAlreadyRegisteredError(email);
      }

      const passwordHash = await hashPassword(password);
      return repository.create({
        id: randomUUID(),
        name,
        email,
        passwordHash,
        role,
        createdAt: new Date(),
      });
    },

    async updateUser(
      id: string,
      input: UpdateUserRequest,
      adminUserId: string,
    ): Promise<AdminUserItem> {
      const { name, email, role } = validateBaseFields(
        input.name,
        input.email,
        input.role,
      );
      const passwordHash =
        input.password !== undefined
          ? await hashPassword(validatePassword(input.password))
          : undefined;

      const existing = await repository.findById(id);
      if (!existing) {
        throw new UserNotFoundError();
      }

      if (id === adminUserId && role !== "admin") {
        throw new CannotDemoteSelfError();
      }

      if (existing.role === "admin" && role !== "admin") {
        const adminCount = await repository.countAdmins();
        if (adminCount <= 1) {
          throw new LastAdminError();
        }
      }

      if (email !== existing.email) {
        const duplicate = await repository.findByEmail(email);
        if (duplicate && duplicate.id !== id) {
          throw new EmailAlreadyRegisteredError(email);
        }
      }

      const updated = await repository.update(id, {
        name,
        email,
        role,
        ...(passwordHash !== undefined ? { passwordHash } : {}),
      });
      if (!updated) {
        throw new UserNotFoundError();
      }
      return updated;
    },

    async deleteUser(id: string, adminUserId: string): Promise<AdminUserItem> {
      if (id === adminUserId) {
        throw new CannotDeleteSelfError();
      }

      const existing = await repository.findById(id);
      if (!existing) {
        throw new UserNotFoundError();
      }

      if (existing.role === "admin") {
        const adminCount = await repository.countAdmins();
        if (adminCount <= 1) {
          throw new LastAdminError();
        }
      }

      const deleted = await repository.deleteWithTokens(id);
      if (!deleted) {
        throw new UserNotFoundError();
      }
      return deleted;
    },

    async unlockUser(id: string): Promise<AdminUserItem> {
      const updated = await repository.unlock(id);
      if (!updated) {
        throw new UserNotFoundError();
      }
      return updated;
    },

    async revokeUserSessions(id: string): Promise<void> {
      const revoked = await repository.revokeSessions(id, new Date());
      if (!revoked) {
        throw new UserNotFoundError();
      }
    },
  };
}
