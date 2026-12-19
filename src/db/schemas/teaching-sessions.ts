import { sql } from "drizzle-orm";
import {
	bigint,
	check,
	date,
	index,
	integer,
	jsonb,
	pgTable,
	text,
	timestamp,
} from "drizzle-orm/pg-core";
import type { TranscriptSegment } from "../../types/db-json";
import { classSubjects } from "./class-subjects";
import { classes } from "./classes";
import { idColumn, timestamps } from "./common";
import { teachingSessionStatusEnum } from "./enums";

export const teachingSessions = pgTable(
	"teaching_sessions",
	{
		id: idColumn(),
		classId: bigint("class_id", { mode: "number" }).references(
			() => classes.id,
			{ onDelete: "set null" },
		),
		classSubjectId: bigint("class_subject_id", { mode: "number" }).references(
			() => classSubjects.id,
			{ onDelete: "set null" },
		),
		sessionDate: date("session_date").notNull(),
		meetingNo: integer("meeting_no"),
		audioPath: text("audio_path").notNull(),
		audioMime: text("audio_mime").notNull(),
		durationSec: integer("duration_sec"),
		transcriptText: text("transcript_text"),
		segmentsJson: jsonb("segments_json").$type<TranscriptSegment[]>(),
		aiSummary: text("ai_summary"),
		status: teachingSessionStatusEnum("status").default("uploaded").notNull(),
		approvedAt: timestamp("approved_at", { withTimezone: true }),
		...timestamps,
	},
	(table) => [
		index("teaching_sessions_class_date_idx").on(
			table.classId,
			table.sessionDate,
		),
		index("teaching_sessions_class_subject_idx").on(table.classSubjectId),
		index("teaching_sessions_status_created_idx").on(
			table.status,
			table.createdAt,
		),
		check(
			"teaching_sessions_meeting_no_positive",
			sql`${table.meetingNo} is null or ${table.meetingNo} > 0`,
		),
		check(
			"teaching_sessions_duration_non_negative",
			sql`${table.durationSec} is null or ${table.durationSec} >= 0`,
		),
	],
);
