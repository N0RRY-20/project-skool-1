import { createMiddleware } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { auth } from "#/lib/auth.server";
import { isAdminRole } from "#/lib/auth-role";

/**
 * Middleware server function untuk mengambil sesi Better Auth aktif dari header request.
 */
export const authSessionMiddleware = createMiddleware({
	type: "function",
}).server(async ({ next }) => {
	const headers = getRequestHeaders();
	const session = await auth.api.getSession({ headers });

	return next({
		context: {
			session,
		},
	});
});

/**
 * Middleware penjaga autentikasi untuk server function yang mewajibkan pengguna login.
 */
export const requireAuthMiddleware = createMiddleware({
	type: "function",
})
	.middleware([authSessionMiddleware])
	.server(async ({ context, next }) => {
		if (!context.session?.user) {
			throw new Error("Unauthorized");
		}

		return next({
			context: {
				session: context.session,
				user: context.session.user,
			},
		});
	});

/**
 * Middleware penjaga otorisasi untuk server function khusus Admin.
 */
export const requireAdminMiddleware = createMiddleware({
	type: "function",
})
	.middleware([requireAuthMiddleware])
	.server(async ({ context, next }) => {
		if (!isAdminRole(context.user.role)) {
			throw new Error("Forbidden");
		}

		return next({
			context: {
				session: context.session,
				user: context.user,
			},
		});
	});
