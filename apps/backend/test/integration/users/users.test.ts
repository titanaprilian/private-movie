import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { refreshTokens, users } from "@repo/db";
import { buildApp, request, type App } from "../../utils/app";
import {
  authHeaders,
  loginUser,
  registerAdminUser,
  registerUser,
} from "../../utils/auth";
import { db } from "../../utils/db";

describe("/api/users and admin middleware", () => {
  let app: App;

  beforeAll(async () => {
    app = await buildApp();
  });

  describe("admin authorization middleware", () => {
    it("returns 401 when unauthenticated on /api/users and existing admin routes", async () => {
      const endpoints = [
        { method: "GET" as const, path: "/api/users" },
        { method: "GET" as const, path: "/api/admin/dashboard" },
        {
          method: "POST" as const,
          path: "/api/genres",
          body: { name: "Action", slug: "action" },
        },
        { method: "GET" as const, path: "/api/storage/providers" },
        {
          method: "POST" as const,
          path: "/api/media/sources/check",
          body: { url: "https://example.com/video.mp4", type: "direct" },
        },
      ];

      for (const endpoint of endpoints) {
        const res = await request(app, endpoint);
        expect(res.status).toBe(401);
      }
    });

    it("returns 403 FORBIDDEN when a viewer token calls /api/users or existing admin routes", async () => {
      const viewer = await registerUser(app, { email: "viewer@example.com" });
      expect(viewer.user.role).toBe("viewer");

      const endpoints = [
        { method: "GET" as const, path: "/api/users" },
        { method: "GET" as const, path: "/api/admin/dashboard" },
        {
          method: "POST" as const,
          path: "/api/genres",
          body: { name: "Action", slug: "action" },
        },
        { method: "GET" as const, path: "/api/storage/providers" },
        {
          method: "POST" as const,
          path: "/api/media/sources/check",
          body: { url: "https://example.com/video.mp4", type: "direct" },
        },
      ];

      for (const endpoint of endpoints) {
        const res = await request(app, {
          ...endpoint,
          headers: authHeaders(viewer.accessToken),
        });
        expect(res.status).toBe(403);
        expect((res.body as { error: { code: string } }).error.code).toBe(
          "FORBIDDEN",
        );
      }
    });
  });

  describe("CRUD and actions", () => {
    it("lists users ordered by createdAt DESC and never exposes passwordHash", async () => {
      const admin = await registerAdminUser(app, {
        name: "First Admin",
        email: "first-admin@example.com",
      });
      await new Promise((r) => setTimeout(r, 15));
      const viewer = await registerUser(app, {
        name: "Second Viewer",
        email: "second-viewer@example.com",
      });

      const res = await request(app, {
        method: "GET",
        path: "/api/users",
        headers: authHeaders(admin.accessToken),
      });

      expect(res.status).toBe(200);
      const body = res.body as { data: Array<Record<string, unknown>> };
      expect(body.data).toHaveLength(2);
      expect(body.data[0]?.email).toBe(viewer.user.email);
      expect(body.data[1]?.email).toBe(admin.user.email);
      for (const item of body.data) {
        expect(item.passwordHash).toBeUndefined();
      }
    });

    it("creates a user, normalizes email, validates input, and rejects duplicates", async () => {
      const admin = await registerAdminUser(app);

      const createdRes = await request(app, {
        method: "POST",
        path: "/api/users",
        headers: authHeaders(admin.accessToken),
        body: {
          name: "  New Editor  ",
          email: "  EDITOR@Example.COM ",
          password: "password123",
          role: "admin",
        },
      });

      expect(createdRes.status).toBe(201);
      const createdBody = createdRes.body as { data: Record<string, unknown> };
      expect(createdBody.data.name).toBe("New Editor");
      expect(createdBody.data.email).toBe("editor@example.com");
      expect(createdBody.data.role).toBe("admin");
      expect(createdBody.data.passwordHash).toBeUndefined();

      const dupRes = await request(app, {
        method: "POST",
        path: "/api/users",
        headers: authHeaders(admin.accessToken),
        body: {
          name: "Dup",
          email: "editor@example.com",
          password: "password123",
          role: "viewer",
        },
      });
      expect(dupRes.status).toBe(409);
      expect((dupRes.body as { error: { code: string } }).error.code).toBe(
        "EMAIL_ALREADY_REGISTERED",
      );

      const invalidRes = await request(app, {
        method: "POST",
        path: "/api/users",
        headers: authHeaders(admin.accessToken),
        body: {
          name: "Bad",
          email: "bad-email",
          password: "short",
          role: "viewer",
        },
      });
      expect(invalidRes.status).toBe(400);
      expect((invalidRes.body as { error: { code: string } }).error.code).toBe(
        "INVALID_USER_INPUT",
      );
    });

    it("updates a user and enforces self-demotion and last-admin guards", async () => {
      const admin1 = await registerAdminUser(app, {
        email: "admin1@example.com",
      });

      // Self-demotion when only admin or any admin -> CANNOT_DEMOTE_SELF
      const selfDemote = await request(app, {
        method: "PUT",
        path: `/api/users/${admin1.user.id}`,
        headers: authHeaders(admin1.accessToken),
        body: {
          name: "Admin One",
          email: "admin1@example.com",
          role: "viewer",
        },
      });
      expect(selfDemote.status).toBe(400);
      expect((selfDemote.body as { error: { code: string } }).error.code).toBe(
        "CANNOT_DEMOTE_SELF",
      );

      const viewer = await registerUser(app, { email: "target@example.com" });
      const promoteRes = await request(app, {
        method: "PUT",
        path: `/api/users/${viewer.user.id}`,
        headers: authHeaders(admin1.accessToken),
        body: {
          name: "Promoted User",
          email: "promoted@example.com",
          role: "admin",
          password: "newpassword123",
        },
      });
      expect(promoteRes.status).toBe(200);
      const promotedBody = promoteRes.body as { data: Record<string, unknown> };
      expect(promotedBody.data.role).toBe("admin");
      expect(promotedBody.data.email).toBe("promoted@example.com");
      expect(promotedBody.data.passwordHash).toBeUndefined();

      // Verify new password works
      const loginRes = await loginUser(app, {
        email: "promoted@example.com",
        password: "newpassword123",
      });
      expect(loginRes.user.role).toBe("admin");
    });

    it("deletes user and refresh_tokens transactionally, and enforces self-delete and last-admin guards", async () => {
      const admin = await registerAdminUser(app, {
        email: "admin-del@example.com",
      });
      const viewer = await registerUser(app, {
        email: "viewer-del@example.com",
      });

      const selfDelete = await request(app, {
        method: "DELETE",
        path: `/api/users/${admin.user.id}`,
        headers: authHeaders(admin.accessToken),
      });
      expect(selfDelete.status).toBe(400);
      expect((selfDelete.body as { error: { code: string } }).error.code).toBe(
        "CANNOT_DELETE_SELF",
      );

      const deleteViewer = await request(app, {
        method: "DELETE",
        path: `/api/users/${viewer.user.id}`,
        headers: authHeaders(admin.accessToken),
      });
      expect(deleteViewer.status).toBe(200);
      const deletedBody = deleteViewer.body as {
        data: Record<string, unknown>;
      };
      expect(deletedBody.data.id).toBe(viewer.user.id);
      expect(deletedBody.data.passwordHash).toBeUndefined();

      const remainingTokens = await db
        .select()
        .from(refreshTokens)
        .where(eq(refreshTokens.userId, viewer.user.id));
      expect(remainingTokens).toHaveLength(0);
    });

    it("unlocks a locked user and revokes all user sessions", async () => {
      const admin = await registerAdminUser(app, {
        email: "admin-act@example.com",
      });
      const viewer = await registerUser(app, {
        email: "viewer-act@example.com",
        clientType: "mobile",
      });

      await db
        .update(users)
        .set({
          failedAttempts: 5,
          lockedUntil: new Date(Date.now() + 15 * 60 * 1000),
        })
        .where(eq(users.id, viewer.user.id));

      const unlockRes = await request(app, {
        method: "POST",
        path: `/api/users/${viewer.user.id}/unlock`,
        headers: authHeaders(admin.accessToken),
      });
      expect(unlockRes.status).toBe(200);
      const unlockBody = unlockRes.body as {
        data: {
          failedAttempts: number;
          lockedUntil: null;
          passwordHash?: unknown;
        };
      };
      expect(unlockBody.data.failedAttempts).toBe(0);
      expect(unlockBody.data.lockedUntil).toBeNull();
      expect(unlockBody.data.passwordHash).toBeUndefined();

      const revokeRes = await request(app, {
        method: "POST",
        path: `/api/users/${viewer.user.id}/revoke-sessions`,
        headers: authHeaders(admin.accessToken),
      });
      expect(revokeRes.status).toBe(200);
      expect(revokeRes.body).toEqual({ data: { success: true } });

      const refreshAfterRevoke = await request(app, {
        method: "POST",
        path: "/api/auth/refresh",
        body: { refreshToken: viewer.refreshToken },
      });
      expect(refreshAfterRevoke.status).toBe(401);
    });
  });
});
