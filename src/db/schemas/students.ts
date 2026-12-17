import { sql } from "drizzle-orm";
import { boolean, index, pgTable, text } from "drizzle-orm/pg-core";
import { idColumn, timestamps } from "./common";
import { studentGenderEnum } from "./enums";

export const students = pgTable(
	"students",
	{
		id: idColumn(),
		fullName: text("full_name").notNull(),
		aliases: text("aliases").array().default(sql`'{}'::text[]`).notNull(),
		gender: studentGenderEnum("gender").notNull(),
		isManaged: boolean("is_managed").default(true).notNull(),
		notes: text("notes"),
		...timestamps,
	},
	(table) => [
		index("students_full_name_idx").on(table.fullName),
		index("students_aliases_gin_idx").using("gin", table.aliases),
		index("students_managed_idx")
			.on(table.isManaged)
			.where(sql`${table.isManaged} = true`),
	],
);
