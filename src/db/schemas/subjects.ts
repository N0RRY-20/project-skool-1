import { pgTable, text, unique } from "drizzle-orm/pg-core";
import { idColumn, timestamps } from "./common";

export const subjects = pgTable(
	"subjects",
	{
		id: idColumn(),
		name: text("name").notNull(),
		code: text("code").notNull(),
		...timestamps,
	},
	(table) => [unique("subjects_code_unique").on(table.code)],
);
