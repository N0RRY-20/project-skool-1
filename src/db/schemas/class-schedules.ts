import { sql } from "drizzle-orm";
import {
	bigint,
	check,
	index,
	pgTable,
	smallint,
	text,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { classSubjects } from "./class-subjects";
import { idColumn, timestamps } from "./common";

export const classSchedules = pgTable(
	"class_schedules",
	{
		id: idColumn(),
		classSubjectId: bigint("class_subject_id", { mode: "number" })
			.references(() => classSubjects.id, { onDelete: "cascade" })
			.notNull(),
		teacherId: text("teacher_id").references(() => user.id, {
			onDelete: "set null",
		}),
		dayOfWeek: smallint("day_of_week").notNull(),
		periodNumber: smallint("period_number"),
		startTime: text("start_time"),
		endTime: text("end_time"),
		room: text("room"),
		notes: text("notes"),
		...timestamps,
	},
	(table) => [
		index("class_schedules_class_subject_id_idx").on(table.classSubjectId),
		index("class_schedules_teacher_id_idx").on(table.teacherId),
		index("class_schedules_day_period_idx").on(
			table.dayOfWeek,
			table.periodNumber,
			table.startTime,
		),
		index("class_schedules_day_room_idx").on(table.dayOfWeek, table.room),
		check(
			"class_schedules_day_of_week_range",
			sql`${table.dayOfWeek} >= 1 and ${table.dayOfWeek} <= 7`,
		),
		check(
			"class_schedules_period_number_range",
			sql`${table.periodNumber} is null or (${table.periodNumber} >= 1 and ${table.periodNumber} <= 20)`,
		),
		check(
			"class_schedules_time_slot_required",
			sql`${table.periodNumber} is not null or (${table.startTime} is not null and ${table.endTime} is not null)`,
		),
		check(
			"class_schedules_time_pair_complete",
			sql`(${table.startTime} is null and ${table.endTime} is null) or (${table.startTime} is not null and ${table.endTime} is not null)`,
		),
		check(
			"class_schedules_start_time_format",
			sql`${table.startTime} is null or ${table.startTime} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'`,
		),
		check(
			"class_schedules_end_time_format",
			sql`${table.endTime} is null or ${table.endTime} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'`,
		),
		check(
			"class_schedules_time_order",
			sql`${table.startTime} is null or ${table.endTime} is null or ${table.startTime} < ${table.endTime}`,
		),
	],
);
