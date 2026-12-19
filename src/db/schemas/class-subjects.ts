import {
	bigint,
	index,
	jsonb,
	pgTable,
	text,
	unique,
} from "drizzle-orm/pg-core";
import type { GradingConfig } from "../../types/db-json";
import { user } from "./auth";
import { classes } from "./classes";
import { idColumn, timestamps } from "./common";
import { subjects } from "./subjects";

export const classSubjects = pgTable(
	"class_subjects",
	{
		id: idColumn(),
		classId: bigint("class_id", { mode: "number" })
			.references(() => classes.id, { onDelete: "cascade" })
			.notNull(),
		subjectId: bigint("subject_id", { mode: "number" })
			.references(() => subjects.id, { onDelete: "restrict" })
			.notNull(),
		teacherId: text("teacher_id").references(() => user.id, {
			onDelete: "set null",
		}),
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
		unique("class_subjects_class_subject_unique").on(
			table.classId,
			table.subjectId,
		),
		index("class_subjects_subject_id_idx").on(table.subjectId),
		index("class_subjects_teacher_id_idx").on(table.teacherId),
	],
);
