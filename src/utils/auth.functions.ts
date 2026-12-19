import { createServerFn } from "@tanstack/react-start";
import { authSessionMiddleware, loggingMiddleware } from "#/middlewares";

/**
 * Mengambil sesi Better Auth aktif untuk loader rute dan pengecekan sesi di client.
 */
export const getSessionFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, authSessionMiddleware])
	.handler(async ({ context }) => {
		return context.session;
	});
