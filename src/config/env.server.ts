import "dotenv/config";

/**
 * Server-only environment variables configuration.
 * File `.server.ts` diproteksi TanStack Start agar tidak pernah masuk ke client bundle.
 */
export const serverEnv = {
	NODE_ENV: process.env.NODE_ENV ?? "development",
	DATABASE_URL: process.env.DATABASE_URL ?? "",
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
