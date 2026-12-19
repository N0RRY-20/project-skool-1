import "dotenv/config";

/**
 * Server-only environment variables configuration.
 * File `.server.ts` diproteksi TanStack Start agar tidak pernah masuk ke client bundle.
 */
export const serverEnv = {
	NODE_ENV: process.env.NODE_ENV ?? "development",
	DATABASE_URL: process.env.DATABASE_URL ?? "",
	BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET ?? "",
	BETTER_AUTH_URL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
	BETTER_AUTH_TRUSTED_ORIGINS: process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? "",
} as const;

export type ServerEnv = typeof serverEnv;

export function requireDatabaseUrl(): string {
	const url = process.env.DATABASE_URL?.trim();
	if (!url) {
		throw new Error(
			"DATABASE_URL belum diatur. Isi connection string PostgreSQL di file .env.",
		);
	}
	return url;
}

/**
 * Mengurai daftar origin tepercaya dari `BETTER_AUTH_TRUSTED_ORIGINS` (dipisahkan koma).
 */
export function getTrustedOrigins(): string[] {
	return serverEnv.BETTER_AUTH_TRUSTED_ORIGINS.split(",")
		.map((origin) => origin.trim())
		.filter((origin) => origin.length > 0);
}
