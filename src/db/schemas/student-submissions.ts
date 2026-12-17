import { sql } from "drizzle-orm";
import {
	bigint,
	check,
	index,
	integer,
	jsonb,
	numeric,
	pgTable,
	text,
} from "drizzle-orm/pg-core";
import type {
	PerQuestionScore,
	SubmissionAnomalyFlag,
} from "../../types/db-json";
import { assessments } from "./assessments";
import { idColumn, timestamps } from "./common";
import { submissionStatusEnum } from "./enums";
import { students } from "./students";

export const studentSubmissions = pgTable(
	"student_submissions",
	{
		id: idColumn(),
		assessmentId: bigint("assessment_id", { mode: "number" })
			.references(() => assessments.id, { onDelete: "cascade" })
			.notNull(),
		studentId: bigint("student_id", { mode: "number" })
			.references(() => students.id, { onDelete: "cascade" })
			.notNull(),
		rawFilePath: text("raw_file_path").notNull(),
		gradedPdfPath: text("graded_pdf_path"),
		gradedPdfKb: integer("graded_pdf_kb"),
		status: submissionStatusEnum("status").default("uploaded").notNull(),
		rawScore: numeric("raw_score", {
			precision: 5,
			scale: 2,
			mode: "number",
		}),
		finalScore: numeric("final_score", {
			precision: 5,
			scale: 2,
			mode: "number",
		}),
		perQuestionScoresJson: jsonb("per_question_scores_json").$type<
			PerQuestionScore[]
		>(),
		anomalyFlagsJson: jsonb("anomaly_flags_json")
			.$type<SubmissionAnomalyFlag[]>()
			.default(sql`'[]'::jsonb`)
			.notNull(),
		...timestamps,
	},
	(table) => [
		// Sengaja tidak dibuat UNIQUE(assessment_id, student_id) agar scan ganda tetap tercatat dan ditandai lewat anomaly_flags_json.
		index("student_submissions_assessment_student_idx").on(
			table.assessmentId,
			table.studentId,
		),
		index("student_submissions_student_id_idx").on(table.studentId),
		index("student_submissions_status_idx").on(
			table.assessmentId,
			table.status,
		),
		// Tidak membatasi graded_pdf_kb <= 540 di level DB agar hasil QA yang gagal tetap tersimpan dengan status qa_failed.
		check(
			"student_submissions_graded_pdf_kb_non_negative",
			sql`${table.gradedPdfKb} is null or ${table.gradedPdfKb} >= 0`,
		),
		// Tidak membatasi raw_score <= 100 karena nilai latihan mentah > 100 dinormalisasi ke final_score <= 100.
		check(
			"student_submissions_raw_score_non_negative",
			sql`${table.rawScore} is null or ${table.rawScore} >= 0`,
		),
		check(
			"student_submissions_final_score_range",
			sql`${table.finalScore} is null or (${table.finalScore} >= 0 and ${table.finalScore} <= 100)`,
		),
	],
);
