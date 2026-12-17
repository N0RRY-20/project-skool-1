import "dotenv/config";
import { sql } from "drizzle-orm";
import { requireDatabaseUrl } from "#/config/env.server";
import { db } from "#/db/index.server";

async function main() {
	requireDatabaseUrl();
	await db.execute(sql`select 1`);
	console.log("Database connection OK! Tambahkan seed setelah schema dibuat.");
}

main()
	.catch((error) => {
		console.error("Seed script failed:", error);
		process.exitCode = 1;
	})
	.finally(() => db.$client.end());
