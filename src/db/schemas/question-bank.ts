import { sql } from "drizzle-orm";
import {
	bigint,
	check,
	index,
	jsonb,
	pgTable,
	smallint,
	text,
} from "drizzle-orm/pg-core";
import type { QuestionOption, QuestionRubric } from "../../types/db-json";
import { idColumn, timestamps } from "./common";
import {
	questionDifficultyEnum,
	questionStatusEnum,
	questionTypeEnum,
} from "./enums";
import { lessonTopics } from "./lesson-topics";
import { subjects } from "./subjects";

export const questionBank = pgTable(
	"question_bank",
	{
		id: idColumn(),
		subjectId: bigint("subject_id", { mode: "number" })
			.references(() => subjects.id, { onDelete: "restrict" })
			.notNull(),
		gradeLevel: smallint("grade_level").notNull(),
		sourceTopicId: bigint("source_topic_id", { mode: "number" }).references(
			() => lessonTopics.id,
			{ onDelete: "set null" },
		),
		questionType: questionTypeEnum("question_type").notNull(),
		difficulty: questionDifficultyEnum("difficulty")
			.default("medium")
			.notNull(),
		questionText: text("question_text").notNull(),
		optionsJson: jsonb("options_json").$type<QuestionOption[] | null>(),
		answerKeyText: text("answer_key_text").notNull(),
		rubricJson: jsonb("rubric_json").$type<QuestionRubric>().notNull(),
		status: questionStatusEnum("status").default("draft").notNull(),
		...timestamps,
	},
	(table) => [
		index("question_bank_subject_grade_status_idx").on(
			table.subjectId,
			table.gradeLevel,
			table.status,
		),
		index("question_bank_source_topic_id_idx").on(table.sourceTopicId),
		check("question_bank_grade_level_positive", sql`${table.gradeLevel} > 0`),
	],
);
