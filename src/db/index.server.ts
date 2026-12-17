import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { serverEnv } from "#/config/env.server";

const globalForDb = globalThis as unknown as {
	pgPool?: Pool;
};

function createPool(): Pool {
	return new Pool({
		connectionString: serverEnv.DATABASE_URL,
	});
}

const pool = globalForDb.pgPool ?? createPool();

if (serverEnv.NODE_ENV !== "production") {
	globalForDb.pgPool = pool;
}

/**
 * Instance Drizzle ORM (server-only) menggunakan driver standar node-postgres (pg).
 * Kompatibel dengan Neon maupun PostgreSQL lainnya hanya dengan mengganti DATABASE_URL.
 * Tambahkan { schema } setelah skema tabel dibuat di src/db/schemas.
 */
export const db = drizzle({ client: pool });

export type Database = typeof db;
