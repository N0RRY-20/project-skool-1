import { asc, count, eq } from "drizzle-orm";
import { db } from "#/db/index.server";
import {
	attendanceRecords,
	behaviorLogs,
	classEnrollments,
	studentSubmissions,
	students,
	termGrades,
} from "#/db/schemas";
import type { Student, StudentsSummaryStats, StudentWithStats } from "#/types";
import { extractPgErrorInfo } from "#/utils/server-error.server";
import type { StudentFormInput, StudentUpdateInput } from "#/validation";

function toStudentCountMap(
	rows: Array<{ studentId: number; total: number | string }>,
): Map<number, number> {
	const map = new Map<number, number>();
	for (const row of rows) {
		map.set(row.studentId, Number(row.total));
	}
	return map;
}

function normalizeStudentValues(input: StudentFormInput) {
	return {
		fullName: input.fullName.trim(),
		gender: input.gender,
		isMaLoncatan: input.isMaLoncatan,
	};
}

export function resolveStudentConstraintError(error: unknown): string | null {
	const { code } = extractPgErrorInfo(error);

	if (code === "23503") {
		return "Data santri masih terhubung dengan data kelas atau catatan pembelajaran lain.";
	}

	if (code === "22P02") {
		return "Format input data santri tidak valid.";
	}

	return null;
}

/**
 * Mengambil seluruh daftar santri beserta jumlah kelas yang diikuti dan jumlah catatan aktivitas/nilai.
 */
export async function listStudentsWithStats(): Promise<StudentWithStats[]> {
	const [
		studentRows,
		enrollmentCountRows,
		attendanceCountRows,
		behaviorCountRows,
		submissionCountRows,
		gradeCountRows,
	] = await Promise.all([
		db
			.select()
			.from(students)
			.orderBy(asc(students.fullName), asc(students.id)),
		db
			.select({
				studentId: classEnrollments.studentId,
				total: count(classEnrollments.id),
			})
			.from(classEnrollments)
			.groupBy(classEnrollments.studentId),
		db
			.select({
				studentId: attendanceRecords.studentId,
				total: count(attendanceRecords.id),
			})
			.from(attendanceRecords)
			.groupBy(attendanceRecords.studentId),
		db
			.select({
				studentId: behaviorLogs.studentId,
				total: count(behaviorLogs.id),
			})
			.from(behaviorLogs)
			.groupBy(behaviorLogs.studentId),
		db
			.select({
				studentId: studentSubmissions.studentId,
				total: count(studentSubmissions.id),
			})
			.from(studentSubmissions)
			.groupBy(studentSubmissions.studentId),
		db
			.select({
				studentId: termGrades.studentId,
				total: count(termGrades.id),
			})
			.from(termGrades)
			.groupBy(termGrades.studentId),
	]);

	const enrollmentCounts = toStudentCountMap(enrollmentCountRows);
	const attendanceCounts = toStudentCountMap(attendanceCountRows);
	const behaviorCounts = toStudentCountMap(behaviorCountRows);
	const submissionCounts = toStudentCountMap(submissionCountRows);
	const gradeCounts = toStudentCountMap(gradeCountRows);

	return studentRows.map((student) => ({
		...student,
		enrollmentCount: enrollmentCounts.get(student.id) ?? 0,
		recordCount:
			(attendanceCounts.get(student.id) ?? 0) +
			(behaviorCounts.get(student.id) ?? 0) +
			(submissionCounts.get(student.id) ?? 0) +
			(gradeCounts.get(student.id) ?? 0),
	}));
}

/**
 * Mengambil ringkasan total santri beserta rincian putra dan putri.
 */
export async function countStudentsSummaryRecord(): Promise<StudentsSummaryStats> {
	const [totalRows, maleRows, femaleRows, loncatanRows] = await Promise.all([
		db.select({ total: count(students.id) }).from(students),
		db
			.select({ total: count(students.id) })
			.from(students)
			.where(eq(students.gender, "M")),
		db
			.select({ total: count(students.id) })
			.from(students)
			.where(eq(students.gender, "F")),
		db
			.select({ total: count(students.id) })
			.from(students)
			.where(eq(students.isMaLoncatan, true)),
	]);

	return {
		totalStudents: Number(totalRows[0]?.total ?? 0),
		maleStudents: Number(maleRows[0]?.total ?? 0),
		femaleStudents: Number(femaleRows[0]?.total ?? 0),
		maLoncatanStudents: Number(loncatanRows[0]?.total ?? 0),
	};
}

/**
 * Menambahkan satu data santri baru ke database.
 */
export async function createStudentRecord(
	input: StudentFormInput,
): Promise<Student> {
	const [created] = await db
		.insert(students)
		.values(normalizeStudentValues(input))
		.returning();

	if (!created) {
		throw new Error("Gagal menyimpan data santri baru.");
	}

	return created;
}

/**
 * Memperbarui data santri berdasarkan ID.
 */
export async function updateStudentRecord(
	input: StudentUpdateInput,
): Promise<Student | null> {
	const [updated] = await db
		.update(students)
		.set(normalizeStudentValues(input))
		.where(eq(students.id, input.id))
		.returning();

	return updated ?? null;
}

/**
 * Menghapus santri apabila belum terdaftar di kelas mana pun dan belum memiliki catatan/nilai.
 */
export async function deleteStudentRecord(
	id: number,
): Promise<{ deleted: boolean; reason?: "not_found" | "has_records" }> {
	const [existing] = await db
		.select({ id: students.id })
		.from(students)
		.where(eq(students.id, id))
		.limit(1);

	if (!existing) {
		return { deleted: false, reason: "not_found" };
	}

	const [enrollmentRef, attendanceRef, behaviorRef, submissionRef, gradeRef] =
		await Promise.all([
			db
				.select({ id: classEnrollments.id })
				.from(classEnrollments)
				.where(eq(classEnrollments.studentId, id))
				.limit(1),
			db
				.select({ id: attendanceRecords.id })
				.from(attendanceRecords)
				.where(eq(attendanceRecords.studentId, id))
				.limit(1),
			db
				.select({ id: behaviorLogs.id })
				.from(behaviorLogs)
				.where(eq(behaviorLogs.studentId, id))
				.limit(1),
			db
				.select({ id: studentSubmissions.id })
				.from(studentSubmissions)
				.where(eq(studentSubmissions.studentId, id))
				.limit(1),
			db
				.select({ id: termGrades.id })
				.from(termGrades)
				.where(eq(termGrades.studentId, id))
				.limit(1),
		]);

	if (
		enrollmentRef[0] ||
		attendanceRef[0] ||
		behaviorRef[0] ||
		submissionRef[0] ||
		gradeRef[0]
	) {
		return { deleted: false, reason: "has_records" };
	}

	const deletedRows = await db
		.delete(students)
		.where(eq(students.id, id))
		.returning({ id: students.id });

	return { deleted: deletedRows.length > 0 };
}
