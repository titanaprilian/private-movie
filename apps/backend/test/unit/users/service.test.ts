import { describe, expect, it, vi } from "vitest";
import {
  EmailAlreadyRegisteredError,
  UserNotFoundError,
  type AdminUserItem,
} from "@repo/contracts";
import {
  CannotDeleteSelfError,
  CannotDemoteSelfError,
  createUsersService,
  InvalidUserInputError,
  LastAdminError,
  type UsersRepository,
} from "../../../src/modules/users";

function makeUser(overrides: Partial<AdminUserItem> = {}): AdminUserItem {
  return {
    id: "user-1",
    name: "Alice Admin",
    email: "alice@example.com",
    role: "admin",
    failedAttempts: 0,
    lockedUntil: null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

function stubRepository(
  overrides: Partial<UsersRepository> = {},
): UsersRepository {
  return {
    findAll: vi.fn(async () => [makeUser()]),
    findById: vi.fn(async (id: string) =>
      id === "user-1" ? makeUser() : undefined,
    ),
    findByEmail: vi.fn(async () => undefined),
    countAdmins: vi.fn(async () => 2),
    create: vi.fn(async (row) =>
      makeUser({
        id: row.id,
        name: row.name,
        email: row.email,
        role: row.role,
        createdAt: row.createdAt,
      }),
    ),
    update: vi.fn(async (id, patch) =>
      makeUser({
        id,
        name: patch.name,
        email: patch.email,
        role: patch.role,
      }),
    ),
    deleteWithTokens: vi.fn(async (id) => makeUser({ id })),
    unlock: vi.fn(async (id) =>
      makeUser({ id, failedAttempts: 0, lockedUntil: null }),
    ),
    revokeSessions: vi.fn(async () => true),
    ...overrides,
  };
}

describe("users service", () => {
  const hashPassword = vi.fn(async (pw: string) => `hashed:${pw}`);

  it("lists users from repository", async () => {
    const repo = stubRepository();
    const service = createUsersService(repo, { hashPassword });

    const result = await service.listUsers();
    expect(result).toHaveLength(1);
    expect(result[0]?.email).toBe("alice@example.com");
  });

  it("creates a user with normalized email and hashed password", async () => {
    const repo = stubRepository();
    const service = createUsersService(repo, { hashPassword });

    const created = await service.createUser({
      name: "  Bob Viewer  ",
      email: "  BOB@Example.COM ",
      password: "password123",
      role: "viewer",
    });

    expect(created.name).toBe("Bob Viewer");
    expect(created.email).toBe("bob@example.com");
    expect(created.role).toBe("viewer");
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Bob Viewer",
        email: "bob@example.com",
        passwordHash: "hashed:password123",
        role: "viewer",
      }),
    );
  });

  it("rejects invalid create inputs with InvalidUserInputError", async () => {
    const repo = stubRepository();
    const service = createUsersService(repo, { hashPassword });

    await expect(
      service.createUser({
        name: "   ",
        email: "bob@example.com",
        password: "password123",
        role: "viewer",
      }),
    ).rejects.toBeInstanceOf(InvalidUserInputError);

    await expect(
      service.createUser({
        name: "Bob",
        email: "not-an-email",
        password: "password123",
        role: "viewer",
      }),
    ).rejects.toBeInstanceOf(InvalidUserInputError);

    await expect(
      service.createUser({
        name: "Bob",
        email: "bob@example.com",
        password: "short",
        role: "viewer",
      }),
    ).rejects.toBeInstanceOf(InvalidUserInputError);
  });

  it("rejects duplicate email on create with EmailAlreadyRegisteredError", async () => {
    const repo = stubRepository({
      findByEmail: vi.fn(async () => makeUser({ email: "bob@example.com" })),
    });
    const service = createUsersService(repo, { hashPassword });

    await expect(
      service.createUser({
        name: "Bob",
        email: "bob@example.com",
        password: "password123",
        role: "viewer",
      }),
    ).rejects.toBeInstanceOf(EmailAlreadyRegisteredError);
  });

  it("prevents self-demotion with CannotDemoteSelfError", async () => {
    const repo = stubRepository();
    const service = createUsersService(repo, { hashPassword });

    await expect(
      service.updateUser(
        "user-1",
        {
          name: "Alice",
          email: "alice@example.com",
          role: "viewer",
        },
        "user-1",
      ),
    ).rejects.toBeInstanceOf(CannotDemoteSelfError);
  });

  it("prevents demoting the last remaining admin with LastAdminError", async () => {
    const repo = stubRepository({
      findById: vi.fn(async () => makeUser({ id: "user-2", role: "admin" })),
      countAdmins: vi.fn(async () => 1),
    });
    const service = createUsersService(repo, { hashPassword });

    await expect(
      service.updateUser(
        "user-2",
        {
          name: "Other Admin",
          email: "other@example.com",
          role: "viewer",
        },
        "user-1",
      ),
    ).rejects.toBeInstanceOf(LastAdminError);
  });

  it("rejects short optional password on update with InvalidUserInputError", async () => {
    const repo = stubRepository();
    const service = createUsersService(repo, { hashPassword });

    await expect(
      service.updateUser(
        "user-1",
        {
          name: "Alice",
          email: "alice@example.com",
          role: "admin",
          password: "123",
        },
        "user-1",
      ),
    ).rejects.toBeInstanceOf(InvalidUserInputError);
  });

  it("prevents self-deletion with CannotDeleteSelfError", async () => {
    const repo = stubRepository();
    const service = createUsersService(repo, { hashPassword });

    await expect(service.deleteUser("user-1", "user-1")).rejects.toBeInstanceOf(
      CannotDeleteSelfError,
    );
  });

  it("prevents deleting the last remaining admin with LastAdminError", async () => {
    const repo = stubRepository({
      findById: vi.fn(async () => makeUser({ id: "user-2", role: "admin" })),
      countAdmins: vi.fn(async () => 1),
    });
    const service = createUsersService(repo, { hashPassword });

    await expect(service.deleteUser("user-2", "user-1")).rejects.toBeInstanceOf(
      LastAdminError,
    );
  });

  it("throws UserNotFoundError when unlocking or revoking sessions for missing user", async () => {
    const repo = stubRepository({
      unlock: vi.fn(async () => undefined),
      revokeSessions: vi.fn(async () => false),
    });
    const service = createUsersService(repo, { hashPassword });

    await expect(service.unlockUser("missing")).rejects.toBeInstanceOf(
      UserNotFoundError,
    );
    await expect(service.revokeUserSessions("missing")).rejects.toBeInstanceOf(
      UserNotFoundError,
    );
  });
});
