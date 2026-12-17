import { sql } from "drizzle-orm";
import {
	bigint,
	check,
	index,
	jsonb,
	pgTable,
	smallint,
	text,
	unique,
} from "drizzle-orm/pg-core";
import type { GradingConfig } from "../../types/db-json";
import { academicTerms } from "./academic-terms";
import { idColumn, timestamps } from "./common";
import { subjects } from "./subjects";

export const classes = pgTable(
	"classes",
	{
		id: idColumn(),
		termId: bigint("term_id", { mode: "number" })
			.references(() => academicTerms.id, { onDelete: "restrict" })
			.notNull(),
		subjectId: bigint("subject_id", { mode: "number" })
			.references(() => subjects.id, { onDelete: "restrict" })
			.notNull(),
		name: text("name").notNull(),
		gradeLevel: smallint("grade_level").notNull(),
		defaultSheetTab: text("default_sheet_tab"),
		gradingConfigJson: jsonb("grading_config_json")
			.$type<GradingConfig>()
			.default({
				activeComponents: ["uh1", "uh2", "task_adab", "exam_score"],
				weights: { dailyAverage: 0.5, examScore: 0.5 },
				normalizeOver100: true,
			})
			.notNull(),
		...timestamps,
	},
	(table) => [
		unique("classes_term_subject_name_unique").on(
			table.termId,
			table.subjectId,
			table.name,
		),
		index("classes_subject_id_idx").on(table.subjectId),
		index("classes_term_grade_idx").on(table.termId, table.gradeLevel),
		check("classes_grade_level_positive", sql`${table.gradeLevel} > 0`),
	],
);
