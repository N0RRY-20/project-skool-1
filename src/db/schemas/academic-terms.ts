import { sql } from "drizzle-orm";
import {
	boolean,
	check,
	integer,
	pgTable,
	text,
	unique,
	uniqueIndex,
} from "drizzle-orm/pg-core";
import { idColumn, timestamps } from "./common";

export const academicTerms = pgTable(
	"academic_terms",
	{
		id: idColumn(),
		name: text("name").notNull(),
		kkmDefault: integer("kkm_default").default(60).notNull(),
		isActive: boolean("is_active").default(false).notNull(),
		...timestamps,
	},
	(table) => [
		unique("academic_terms_name_unique").on(table.name),
		// Hanya boleh ada satu semester aktif pada satu waktu.
		uniqueIndex("academic_terms_single_active_uidx")
			.on(table.isActive)
			.where(sql`${table.isActive} = true`),
		check(
			"academic_terms_kkm_default_range",
			sql`${table.kkmDefault} >= 0 and ${table.kkmDefault} <= 100`,
		),
	],
);
