import { asc, count, countDistinct, eq } from "drizzle-orm";
import { db } from "#/db/index.server";
import {
	classSubjects,
	lessonTopics,
	questionBank,
	subjects,
} from "#/db/schemas";
import type { Subject, SubjectWithStats } from "#/types";
import { extractPgErrorInfo } from "#/utils/server-error.server";
import type { SubjectFormInput, SubjectUpdateInput } from "#/validation";

function toSubjectCountMap(
	rows: Array<{ subjectId: number; total: number | string }>,
): Map<number, number> {
	const map = new Map<number, number>();
	for (const row of rows) {
		map.set(row.subjectId, Number(row.total));
	}
	return map;
}

export function resolveSubjectConstraintError(error: unknown): string | null {
	const { code, constraint } = extractPgErrorInfo(error);

	if (code === "23505" && constraint === "subjects_name_unique") {
		return "Nama mata pelajaran tersebut sudah terdaftar.";
	}

	if (code === "23503") {
		return "Mata pelajaran tidak dapat dihapus karena masih digunakan oleh kelas, materi, atau bank soal.";
	}

	return null;
}

/**
 * Mengambil seluruh daftar mata pelajaran beserta statistik penggunaan di kelas, materi, dan bank soal.
 */
export async function listSubjectsWithStats(): Promise<SubjectWithStats[]> {
	const [subjectRows, classCountRows, topicCountRows, questionCountRows] =
		await Promise.all([
			db.select().from(subjects).orderBy(asc(subjects.name), asc(subjects.id)),
			db
				.select({
					subjectId: classSubjects.subjectId,
					total: countDistinct(classSubjects.classId),
				})
				.from(classSubjects)
				.groupBy(classSubjects.subjectId),
			db
				.select({
					subjectId: lessonTopics.subjectId,
					total: count(lessonTopics.id),
				})
				.from(lessonTopics)
				.groupBy(lessonTopics.subjectId),
			db
				.select({
					subjectId: questionBank.subjectId,
					total: count(questionBank.id),
				})
				.from(questionBank)
				.groupBy(questionBank.subjectId),
		]);

	const classCounts = toSubjectCountMap(classCountRows);
	const topicCounts = toSubjectCountMap(topicCountRows);
	const questionCounts = toSubjectCountMap(questionCountRows);

	return subjectRows.map((subject) => ({
		...subject,
		classCount: classCounts.get(subject.id) ?? 0,
		lessonTopicCount: topicCounts.get(subject.id) ?? 0,
		questionCount: questionCounts.get(subject.id) ?? 0,
	}));
}

/**
 * Menghitung total mata pelajaran yang terdaftar di database.
 */
export async function countSubjectsRecord(): Promise<number> {
	const [row] = await db.select({ total: count(subjects.id) }).from(subjects);
	return Number(row?.total ?? 0);
}

/**
 * Menambahkan mata pelajaran baru ke database.
 */
export async function createSubjectRecord(
	input: SubjectFormInput,
): Promise<Subject> {
	const [created] = await db
		.insert(subjects)
		.values({
			name: input.name.trim(),
		})
		.returning();

	if (!created) {
		throw new Error("Gagal menyimpan data mata pelajaran baru.");
	}

	return created;
}

/**
 * Memperbarui data mata pelajaran berdasarkan ID.
 */
export async function updateSubjectRecord(
	input: SubjectUpdateInput,
): Promise<Subject | null> {
	const [updated] = await db
		.update(subjects)
		.set({
			name: input.name.trim(),
		})
		.where(eq(subjects.id, input.id))
		.returning();

	return updated ?? null;
}

/**
 * Menghapus mata pelajaran apabila belum dipakai oleh kelas, materi pelajaran, maupun bank soal.
 */
export async function deleteSubjectRecord(
	id: number,
): Promise<{ deleted: boolean; reason?: "not_found" | "in_use" }> {
	const [existing] = await db
		.select({ id: subjects.id })
		.from(subjects)
		.where(eq(subjects.id, id))
		.limit(1);

	if (!existing) {
		return { deleted: false, reason: "not_found" };
	}

	const [classRef, topicRef, questionRef] = await Promise.all([
		db
			.select({ id: classSubjects.id })
			.from(classSubjects)
			.where(eq(classSubjects.subjectId, id))
			.limit(1),
		db
			.select({ id: lessonTopics.id })
			.from(lessonTopics)
			.where(eq(lessonTopics.subjectId, id))
			.limit(1),
		db
			.select({ id: questionBank.id })
			.from(questionBank)
			.where(eq(questionBank.subjectId, id))
			.limit(1),
	]);

	if (classRef[0] || topicRef[0] || questionRef[0]) {
		return { deleted: false, reason: "in_use" };
	}

	const deletedRows = await db
		.delete(subjects)
		.where(eq(subjects.id, id))
		.returning({ id: subjects.id });

	return { deleted: deletedRows.length > 0 };
}
