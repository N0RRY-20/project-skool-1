import { sql } from "drizzle-orm";
import {
	bigint,
	boolean,
	check,
	index,
	integer,
	numeric,
	pgTable,
	text,
	unique,
} from "drizzle-orm/pg-core";
import { idColumn, timestamps } from "./common";
import { attendanceStatusEnum, recordSourceEnum } from "./enums";
import { students } from "./students";
import { teachingSessions } from "./teaching-sessions";

export const attendanceRecords = pgTable(
	"attendance_records",
	{
		id: idColumn(),
		sessionId: bigint("session_id", { mode: "number" })
			.references(() => teachingSessions.id, { onDelete: "cascade" })
			.notNull(),
		studentId: bigint("student_id", { mode: "number" })
			.references(() => students.id, { onDelete: "cascade" })
			.notNull(),
		status: attendanceStatusEnum("status").default("unmentioned").notNull(),
		evidenceQuote: text("evidence_quote"),
		evidenceTsSec: integer("evidence_ts_sec"),
		confidence: numeric("confidence", {
			precision: 4,
			scale: 3,
			mode: "number",
		}),
		source: recordSourceEnum("source").default("ai_audio").notNull(),
		isVerified: boolean("is_verified").default(false).notNull(),
		...timestamps,
	},
	(table) => [
		unique("attendance_records_session_student_unique").on(
			table.sessionId,
			table.studentId,
		),
		index("attendance_records_student_id_idx").on(table.studentId),
		index("attendance_records_unverified_idx")
			.on(table.sessionId)
			.where(sql`${table.isVerified} = false`),
		check(
			"attendance_records_evidence_ts_non_negative",
			sql`${table.evidenceTsSec} is null or ${table.evidenceTsSec} >= 0`,
		),
		check(
			"attendance_records_confidence_range",
			sql`${table.confidence} is null or (${table.confidence} >= 0 and ${table.confidence} <= 1)`,
		),
	],
);
