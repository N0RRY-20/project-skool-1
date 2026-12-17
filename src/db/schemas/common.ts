import { bigint, timestamp } from "drizzle-orm/pg-core";

/**
 * Kolom primary key standar berbasis PostgreSQL IDENTITY (`bigint generated always as identity`).
 * Menggunakan `mode: "number"` agar kompatibel langsung dengan tipe `number` JavaScript/JSON.
 */
export function idColumn() {
	return bigint("id", { mode: "number" })
		.generatedAlwaysAsIdentity()
		.primaryKey();
}

/**
 * Kolom timestamp standar (`timestamptz`) untuk audit waktu pembuatan dan pembaruan baris.
 */
export const timestamps = {
	createdAt: timestamp("created_at", { withTimezone: true })
		.defaultNow()
		.notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true })
		.defaultNow()
		.$onUpdate(() => new Date())
		.notNull(),
};
