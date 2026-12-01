import { Elysia } from "elysia";
import { adminGuard } from "../../../../lib/auth";
import { errorResponse, successResponse } from "../../../../lib/response";
import { sourceCheckBodySchema, type MediaRoutesOptions } from "../../schemas";
import { probeVideoSource } from "./service";

export const probeRoutes = (options: MediaRoutesOptions) =>
  new Elysia({ name: "media-probe-routes" })
    .use(adminGuard({ db: options.db, authService: options.authService }))
    .post(
      "/media/sources/check",
      async ({ body, set }) => {
        let targetUrl: URL;
        try {
          targetUrl = new URL(body.url);
        } catch {
          return errorResponse(set, 400, new Error("Invalid URL format"));
        }

        return successResponse(await probeVideoSource(targetUrl, body.referer));
      },
      {
        body: sourceCheckBodySchema,
        detail: {
          tags: ["Media & Playback"],
          summary: "Check video source",
          description:
            "Probes a video source URL and reports whether it is reachable. Requires authentication.",
        },
      },
    );
