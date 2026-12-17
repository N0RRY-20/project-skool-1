import { sql } from "drizzle-orm";
import {
	bigint,
	boolean,
	index,
	jsonb,
	pgTable,
	text,
} from "drizzle-orm/pg-core";
import type { LessonExample, LessonKeyConcept } from "../../types/db-json";
import { classes } from "./classes";
import { idColumn, timestamps } from "./common";
import { subjects } from "./subjects";
import { teachingSessions } from "./teaching-sessions";

export const lessonTopics = pgTable(
	"lesson_topics",
	{
		id: idColumn(),
		sessionId: bigint("session_id", { mode: "number" }).references(
			() => teachingSessions.id,
			{ onDelete: "set null" },
		),
		classId: bigint("class_id", { mode: "number" })
			.references(() => classes.id, { onDelete: "cascade" })
			.notNull(),
		subjectId: bigint("subject_id", { mode: "number" })
			.references(() => subjects.id, { onDelete: "restrict" })
			.notNull(),
		title: text("title").notNull(),
		description: text("description").notNull(),
		keyConceptsJson: jsonb("key_concepts_json")
			.$type<LessonKeyConcept[]>()
			.default(sql`'[]'::jsonb`)
			.notNull(),
		examplesJson: jsonb("examples_json")
			.$type<LessonExample[]>()
			.default(sql`'[]'::jsonb`)
			.notNull(),
		homeworkNote: text("homework_note"),
		isVerified: boolean("is_verified").default(false).notNull(),
		...timestamps,
	},
	(table) => [
		index("lesson_topics_session_id_idx").on(table.sessionId),
		index("lesson_topics_class_id_idx").on(table.classId),
		index("lesson_topics_subject_id_idx").on(table.subjectId),
		index("lesson_topics_unverified_idx")
			.on(table.classId, table.createdAt)
			.where(sql`${table.isVerified} = false`),
	],
);
