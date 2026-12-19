import { sql } from "drizzle-orm";
import {
	type AnyPgColumn,
	bigint,
	check,
	date,
	index,
	integer,
	jsonb,
	pgTable,
	text,
} from "drizzle-orm/pg-core";
import type { AssessmentRubric } from "../../types/db-json";
import { classSubjects } from "./class-subjects";
import { idColumn, timestamps } from "./common";
import { assessmentStatusEnum, assessmentTypeEnum } from "./enums";

export const assessments = pgTable(
	"assessments",
	{
		id: idColumn(),
		classSubjectId: bigint("class_subject_id", { mode: "number" })
			.references(() => classSubjects.id, { onDelete: "cascade" })
			.notNull(),
		title: text("title").notNull(),
		type: assessmentTypeEnum("type").notNull(),
		sequenceNo: integer("sequence_no"),
		parentAssessmentId: bigint("parent_assessment_id", {
			mode: "number",
		}).references((): AnyPgColumn => assessments.id, { onDelete: "set null" }),
		kkmCap: integer("kkm_cap"),
		rubricFilePath: text("rubric_file_path"),
		rubricJson: jsonb("rubric_json").$type<AssessmentRubric | null>(),
		assessmentDate: date("assessment_date"),
		status: assessmentStatusEnum("status").default("draft").notNull(),
		...timestamps,
	},
	(table) => [
		index("assessments_class_subject_type_idx").on(
			table.classSubjectId,
			table.type,
		),
		index("assessments_parent_id_idx").on(table.parentAssessmentId),
		check(
			"assessments_sequence_no_positive",
			sql`${table.sequenceNo} is null or ${table.sequenceNo} > 0`,
		),
		check(
			"assessments_kkm_cap_range",
			sql`${table.kkmCap} is null or (${table.kkmCap} >= 0 and ${table.kkmCap} <= 100)`,
		),
		check(
			"assessments_no_self_parent",
			sql`${table.parentAssessmentId} is null or ${table.parentAssessmentId} <> ${table.id}`,
		),
	],
);
