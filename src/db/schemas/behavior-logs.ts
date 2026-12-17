import { sql } from "drizzle-orm";
import {
	bigint,
	boolean,
	check,
	index,
	integer,
	pgTable,
	text,
} from "drizzle-orm/pg-core";
import { classes } from "./classes";
import { idColumn, timestamps } from "./common";
import {
	behaviorCategoryEnum,
	behaviorSentimentEnum,
	recordSourceEnum,
} from "./enums";
import { students } from "./students";
import { teachingSessions } from "./teaching-sessions";

export const behaviorLogs = pgTable(
	"behavior_logs",
	{
		id: idColumn(),
		sessionId: bigint("session_id", { mode: "number" }).references(
			() => teachingSessions.id,
			{ onDelete: "set null" },
		),
		classId: bigint("class_id", { mode: "number" })
			.references(() => classes.id, { onDelete: "cascade" })
			.notNull(),
		studentId: bigint("student_id", { mode: "number" })
			.references(() => students.id, { onDelete: "cascade" })
			.notNull(),
		sentiment: behaviorSentimentEnum("sentiment").notNull(),
		category: behaviorCategoryEnum("category").notNull(),
		scoreDelta: integer("score_delta").default(0).notNull(),
		description: text("description").notNull(),
		evidenceQuote: text("evidence_quote"),
		evidenceTsSec: integer("evidence_ts_sec"),
		source: recordSourceEnum("source").default("ai_audio").notNull(),
		isVerified: boolean("is_verified").default(false).notNull(),
		...timestamps,
	},
	(table) => [
		index("behavior_logs_session_id_idx").on(table.sessionId),
		index("behavior_logs_class_student_idx").on(
			table.classId,
			table.studentId,
			table.createdAt,
		),
		index("behavior_logs_student_id_idx").on(table.studentId),
		index("behavior_logs_unverified_idx")
			.on(table.classId, table.createdAt)
			.where(sql`${table.isVerified} = false`),
		check(
			"behavior_logs_evidence_ts_non_negative",
			sql`${table.evidenceTsSec} is null or ${table.evidenceTsSec} >= 0`,
		),
	],
);
