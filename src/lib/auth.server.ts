import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins/admin";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { getTrustedOrigins, serverEnv } from "#/config/env.server";
import { db } from "#/db/index.server";
import * as authSchema from "#/db/schemas/auth";

const trustedOrigins = getTrustedOrigins();

export const auth = betterAuth({
	appName: "Asisten Guru",
	baseURL: serverEnv.BETTER_AUTH_URL,
	secret: serverEnv.BETTER_AUTH_SECRET || undefined,
	trustedOrigins: trustedOrigins.length > 0 ? trustedOrigins : undefined,
	database: drizzleAdapter(db, {
		provider: "pg",
		schema: authSchema,
	}),
	emailAndPassword: {
		enabled: true,
	},
	plugins: [
		admin({
			bannedUserMessage:
				"Akun Anda sedang dinonaktifkan oleh Admin. Silakan hubungi pengelola sekolah.",
		}),
		// Wajib berada di urutan paling akhir untuk penanganan cookie TanStack Start.
		tanstackStartCookies(),
	],
});

export type Session = typeof auth.$Infer.Session;
export type AuthUser = Session["user"];
