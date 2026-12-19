import { sql } from "drizzle-orm";
import {
	bigint,
	boolean,
	check,
	index,
	numeric,
	pgTable,
	text,
	timestamp,
	unique,
} from "drizzle-orm/pg-core";
import { classSubjects } from "./class-subjects";
import { idColumn, timestamps } from "./common";
import { students } from "./students";

export const termGrades = pgTable(
	"term_grades",
	{
		id: idColumn(),
		classSubjectId: bigint("class_subject_id", { mode: "number" })
			.references(() => classSubjects.id, { onDelete: "cascade" })
			.notNull(),
		studentId: bigint("student_id", { mode: "number" })
			.references(() => students.id, { onDelete: "cascade" })
			.notNull(),
		uh1: numeric("uh1", { precision: 5, scale: 2, mode: "number" }),
		uh2: numeric("uh2", { precision: 5, scale: 2, mode: "number" }),
		uh3: numeric("uh3", { precision: 5, scale: 2, mode: "number" }),
		taskAdab: numeric("task_adab", {
			precision: 5,
			scale: 2,
			mode: "number",
		}),
		nhAverage: numeric("nh_average", {
			precision: 5,
			scale: 2,
			mode: "number",
		}),
		examScore: numeric("exam_score", {
			precision: 5,
			scale: 2,
			mode: "number",
		}),
		finalGrade: numeric("final_grade", {
			precision: 5,
			scale: 2,
			mode: "number",
		}),
		isBelowKkm: boolean("is_below_kkm").default(false).notNull(),
		isManualOverride: boolean("is_manual_override").default(false).notNull(),
		overrideReason: text("override_reason"),
		syncedSheetAt: timestamp("synced_sheet_at", { withTimezone: true }),
		...timestamps,
	},
	(table) => [
		unique("term_grades_class_subject_student_unique").on(
			table.classSubjectId,
			table.studentId,
		),
		index("term_grades_student_id_idx").on(table.studentId),
		index("term_grades_below_kkm_idx")
			.on(table.classSubjectId)
			.where(sql`${table.isBelowKkm} = true`),
		check(
			"term_grades_scores_range",
			sql`(${table.uh1} is null or (${table.uh1} >= 0 and ${table.uh1} <= 100))
				and (${table.uh2} is null or (${table.uh2} >= 0 and ${table.uh2} <= 100))
				and (${table.uh3} is null or (${table.uh3} >= 0 and ${table.uh3} <= 100))
				and (${table.taskAdab} is null or (${table.taskAdab} >= 0 and ${table.taskAdab} <= 100))
				and (${table.nhAverage} is null or (${table.nhAverage} >= 0 and ${table.nhAverage} <= 100))
				and (${table.examScore} is null or (${table.examScore} >= 0 and ${table.examScore} <= 100))
				and (${table.finalGrade} is null or (${table.finalGrade} >= 0 and ${table.finalGrade} <= 100))`,
		),
	],
);
