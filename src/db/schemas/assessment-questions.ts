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
	unique,
} from "drizzle-orm/pg-core";
import type { QuestionRubric } from "../../types/db-json";
import { assessments } from "./assessments";
import { idColumn, timestamps } from "./common";
import { questionBank } from "./question-bank";

export const assessmentQuestions = pgTable(
	"assessment_questions",
	{
		id: idColumn(),
		assessmentId: bigint("assessment_id", { mode: "number" })
			.references(() => assessments.id, { onDelete: "cascade" })
			.notNull(),
		questionId: bigint("question_id", { mode: "number" }).references(
			() => questionBank.id,
			{ onDelete: "set null" },
		),
		questionNumber: integer("question_number").notNull(),
		questionTextSnapshot: text("question_text_snapshot").notNull(),
		rubricSnapshotJson: jsonb("rubric_snapshot_json")
			.$type<QuestionRubric>()
			.notNull(),
		maxPoints: numeric("max_points", {
			precision: 5,
			scale: 2,
			mode: "number",
		})
			.default(10)
			.notNull(),
		...timestamps,
	},
	(table) => [
		unique("assessment_questions_assessment_number_unique").on(
			table.assessmentId,
			table.questionNumber,
		),
		index("assessment_questions_question_id_idx").on(table.questionId),
		check(
			"assessment_questions_number_positive",
			sql`${table.questionNumber} > 0`,
		),
		check(
			"assessment_questions_max_points_positive",
			sql`${table.maxPoints} > 0`,
		),
	],
);
