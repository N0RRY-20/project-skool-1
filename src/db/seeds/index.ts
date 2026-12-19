import "dotenv/config";
import { sql } from "drizzle-orm";
import { requireDatabaseUrl } from "#/config/env.server";
import { db } from "#/db/index.server";
import { seedAdminUser } from "#/db/seeds/admin-user.seed";

async function main() {
	requireDatabaseUrl();
	await db.execute(sql`select 1`);

	const adminResult = await seedAdminUser();
	console.log(
		`Seed admin user ${adminResult.status}: ${adminResult.email} (role=${adminResult.role})`,
	);
}

main()
	.catch((error) => {
		console.error("Seed script failed:", error);
		process.exitCode = 1;
	})
	.finally(() => db.$client.end());
