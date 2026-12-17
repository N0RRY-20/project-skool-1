import { sql } from "drizzle-orm";
import {
	bigint,
	boolean,
	check,
	index,
	integer,
	pgTable,
	text,
	unique,
} from "drizzle-orm/pg-core";
import { classes } from "./classes";
import { idColumn, timestamps } from "./common";
import { students } from "./students";

export const classEnrollments = pgTable(
	"class_enrollments",
	{
		id: idColumn(),
		classId: bigint("class_id", { mode: "number" })
			.references(() => classes.id, { onDelete: "cascade" })
			.notNull(),
		studentId: bigint("student_id", { mode: "number" })
			.references(() => students.id, { onDelete: "cascade" })
			.notNull(),
		rollNumber: integer("roll_number"),
		reportSheetTab: text("report_sheet_tab"),
		reportSheetRow: integer("report_sheet_row"),
		excludeFromRemedial: boolean("exclude_from_remedial")
			.default(false)
			.notNull(),
		...timestamps,
	},
	(table) => [
		unique("class_enrollments_class_student_unique").on(
			table.classId,
			table.studentId,
		),
		index("class_enrollments_student_id_idx").on(table.studentId),
		index("class_enrollments_class_roll_idx").on(
			table.classId,
			table.rollNumber,
		),
		check(
			"class_enrollments_roll_number_positive",
			sql`${table.rollNumber} is null or ${table.rollNumber} > 0`,
		),
		check(
			"class_enrollments_report_sheet_row_positive",
			sql`${table.reportSheetRow} is null or ${table.reportSheetRow} > 0`,
		),
	],
);
