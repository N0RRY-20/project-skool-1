import { pgTable, text, unique } from "drizzle-orm/pg-core";
import { idColumn, timestamps } from "./common";

export const subjects = pgTable(
	"subjects",
	{
		id: idColumn(),
		name: text("name").notNull(),
		...timestamps,
	},
	(table) => [unique("subjects_name_unique").on(table.name)],
);
