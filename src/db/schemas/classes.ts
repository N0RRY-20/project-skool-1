import { sql } from "drizzle-orm";
import {
	bigint,
	check,
	index,
	pgTable,
	smallint,
	text,
	unique,
} from "drizzle-orm/pg-core";
import { academicTerms } from "./academic-terms";
import { idColumn, timestamps } from "./common";

export const classes = pgTable(
	"classes",
	{
		id: idColumn(),
		termId: bigint("term_id", { mode: "number" })
			.references(() => academicTerms.id, { onDelete: "restrict" })
			.notNull(),
		name: text("name").notNull(),
		gradeLevel: smallint("grade_level").notNull(),
		defaultSheetTab: text("default_sheet_tab"),
		...timestamps,
	},
	(table) => [
		unique("classes_term_name_unique").on(table.termId, table.name),
		index("classes_term_grade_idx").on(table.termId, table.gradeLevel),
		check("classes_grade_level_positive", sql`${table.gradeLevel} > 0`),
	],
);
