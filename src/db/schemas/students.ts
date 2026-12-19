import { boolean, index, pgTable, text } from "drizzle-orm/pg-core";
import { idColumn, timestamps } from "./common";
import { studentGenderEnum } from "./enums";

export const students = pgTable(
	"students",
	{
		id: idColumn(),
		fullName: text("full_name").notNull(),
		gender: studentGenderEnum("gender").notNull(),
		isMaLoncatan: boolean("is_ma_loncatan").default(false).notNull(),
		...timestamps,
	},
	(table) => [index("students_full_name_idx").on(table.fullName)],
);
