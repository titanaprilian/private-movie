import { Elysia } from "elysia";
import { adminGuard } from "../../lib/auth";
import { successResponse } from "../../lib/response";
import { createUsersRepository } from "./internal/repository";
import { createUsersService } from "./internal/service";
import {
  createUserBodySchema,
  createUserDetail,
  deleteUserDetail,
  listUsersDetail,
  revokeUserSessionsDetail,
  unlockUserDetail,
  updateUserBodySchema,
  updateUserDetail,
  userIdParamsSchema,
  type UsersRoutesOptions,
} from "./schemas";

export type { UsersRoutesOptions } from "./schemas";

export const userRoutes = (options: UsersRoutesOptions) => {
  const repository = createUsersRepository(options.db);
  const service = createUsersService(repository);

  return new Elysia({ name: "user-routes" })
    .use(adminGuard({ db: options.db, authService: options.authService }))
    .get("/users", async () => successResponse(await service.listUsers()), {
      detail: listUsersDetail,
    })
    .post(
      "/users",
      async ({ body, set }) => {
        const created = await service.createUser(body);
        set.status = 201;
        return successResponse(created);
      },
      {
        body: createUserBodySchema,
        detail: createUserDetail,
      },
    )
    .put(
      "/users/:id",
      async ({ params, body, adminUserId }) =>
        successResponse(await service.updateUser(params.id, body, adminUserId)),
      {
        params: userIdParamsSchema,
        body: updateUserBodySchema,
        detail: updateUserDetail,
      },
    )
    .delete(
      "/users/:id",
      async ({ params, adminUserId }) =>
        successResponse(await service.deleteUser(params.id, adminUserId)),
      {
        params: userIdParamsSchema,
        detail: deleteUserDetail,
      },
    )
    .post(
      "/users/:id/unlock",
      async ({ params }) =>
        successResponse(await service.unlockUser(params.id)),
      {
        params: userIdParamsSchema,
        detail: unlockUserDetail,
      },
    )
    .post(
      "/users/:id/revoke-sessions",
      async ({ params }) => {
        await service.revokeUserSessions(params.id);
        return successResponse({ success: true as const });
      },
      {
        params: userIdParamsSchema,
        detail: revokeUserSessionsDetail,
      },
    );
};
