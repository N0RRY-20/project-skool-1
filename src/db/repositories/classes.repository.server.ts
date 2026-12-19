import { and, asc, count, desc, eq, max, sql } from "drizzle-orm";
import { db } from "#/db/index.server";
import { checkClassSubjectTeacherReassignmentConflict } from "#/db/repositories/schedules.repository.server";
import {
	listAssignableTeachers,
	validateAssignableTeacherId,
} from "#/db/repositories/teachers.repository.server";
import {
	academicTerms,
	assessments,
	attendanceRecords,
	behaviorLogs,
	classEnrollments,
	classes,
	classSchedules,
	classSubjects,
	lessonTopics,
	studentSubmissions,
	students,
	subjects,
	teachingSessions,
	termGrades,
	user,
} from "#/db/schemas";
import type {
	ClassAssignedSubjectSummary,
	ClassDetailData,
	ClassEnrollment,
	ClassesOverviewData,
	ClassRoom,
	ClassRoomWithDetails,
	ClassSubject,
} from "#/types";
import type { GradingConfig } from "#/types/db-json";
import { extractPgErrorInfo } from "#/utils/server-error.server";
import type {
	ClassEnrollmentBatchInput,
	ClassEnrollmentUpdateInput,
	ClassFormInput,
	ClassSubjectFormInput,
	ClassSubjectUpdateInput,
	ClassUpdateInput,
} from "#/validation";

function toIdCountMap(
	rows: Array<{ id: number | null; total: number | string }>,
): Map<number, number> {
	const map = new Map<number, number>();
	for (const row of rows) {
		if (row.id !== null) {
			map.set(row.id, Number(row.total));
		}
	}
	return map;
}

function normalizeSheetTab(value: string | null | undefined): string | null {
	const trimmed = value?.trim() ?? "";
	return trimmed.length > 0 ? trimmed : null;
}

function normalizeGradingConfig(
	rawConfig: ClassSubjectFormInput["gradingConfigJson"],
): GradingConfig {
	return {
		activeComponents: rawConfig.activeComponents,
		weights: {
			dailyAverage: Number(rawConfig.weights.dailyAverage.toFixed(2)),
			examScore: Number(rawConfig.weights.examScore.toFixed(2)),
		},
		normalizeOver100: rawConfig.normalizeOver100 ?? true,
		...(rawConfig.kkm !== undefined ? { kkm: rawConfig.kkm } : {}),
	};
}

export class ClassDomainError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "ClassDomainError";
	}
}

export function resolveClassConstraintError(error: unknown): string | null {
	if (error instanceof ClassDomainError) {
		return error.message;
	}

	const { code, constraint } = extractPgErrorInfo(error);

	if (code === "23505" && constraint === "classes_term_name_unique") {
		return "Kelas dengan nama tersebut sudah terdaftar pada semester yang sama.";
	}

	if (
		code === "23505" &&
		constraint === "class_subjects_class_subject_unique"
	) {
		return "Mata pelajaran tersebut sudah terhubung ke kelas ini.";
	}

	if (
		code === "23505" &&
		constraint === "class_enrollments_class_student_unique"
	) {
		return "Santri tersebut sudah terdaftar di kelas ini.";
	}

	if (code === "23503") {
		return "Semester, kelas, santri, atau mata pelajaran yang dipilih tidak valid atau masih terhubung ke data lain.";
	}

	if (code === "23514" && constraint === "classes_grade_level_positive") {
		return "Tingkat kelas harus berupa angka bulat minimal 1.";
	}

	if (
		code === "23514" &&
		constraint === "class_enrollments_roll_number_positive"
	) {
		return "Nomor absen harus berupa angka bulat minimal 1.";
	}

	if (
		code === "23514" &&
		constraint === "class_enrollments_report_sheet_row_positive"
	) {
		return "Nomor baris blanko harus berupa angka bulat minimal 1.";
	}

	return null;
}

/**
 * Mengambil daftar seluruh kelas rombel beserta ringkasan mata pelajaran terhubung dan statistik aktivitasnya.
 */
export async function listClassesWithDetails(): Promise<
	ClassRoomWithDetails[]
> {
	const [classRows, classSubjectRows, enrollmentRows, sessionRows] =
		await Promise.all([
			db
				.select({
					id: classes.id,
					termId: classes.termId,
					name: classes.name,
					gradeLevel: classes.gradeLevel,
					defaultSheetTab: classes.defaultSheetTab,
					createdAt: classes.createdAt,
					updatedAt: classes.updatedAt,
					termName: academicTerms.name,
					termKkmDefault: academicTerms.kkmDefault,
					termIsActive: academicTerms.isActive,
				})
				.from(classes)
				.innerJoin(academicTerms, eq(classes.termId, academicTerms.id))
				.orderBy(
					desc(academicTerms.isActive),
					asc(classes.gradeLevel),
					asc(classes.name),
					asc(classes.id),
				),
			db
				.select({
					id: classSubjects.id,
					classId: classSubjects.classId,
					subjectId: classSubjects.subjectId,
					subjectName: subjects.name,
					teacherId: classSubjects.teacherId,
					teacherName: user.name,
				})
				.from(classSubjects)
				.innerJoin(subjects, eq(classSubjects.subjectId, subjects.id))
				.leftJoin(user, eq(classSubjects.teacherId, user.id))
				.orderBy(asc(subjects.name), asc(classSubjects.id)),
			db
				.select({
					id: classEnrollments.classId,
					total: count(classEnrollments.id),
				})
				.from(classEnrollments)
				.groupBy(classEnrollments.classId),
			db
				.select({
					id: teachingSessions.classId,
					total: count(teachingSessions.id),
				})
				.from(teachingSessions)
				.groupBy(teachingSessions.classId),
		]);

	const subjectsByClass = new Map<number, ClassAssignedSubjectSummary[]>();
	for (const row of classSubjectRows) {
		const list = subjectsByClass.get(row.classId) ?? [];
		list.push({
			id: row.id,
			subjectId: row.subjectId,
			subjectName: row.subjectName,
			teacherId: row.teacherId,
			teacherName: row.teacherName ?? null,
		});
		subjectsByClass.set(row.classId, list);
	}

	const enrollmentCounts = toIdCountMap(enrollmentRows);
	const sessionCounts = toIdCountMap(sessionRows);

	return classRows.map((row) => {
		const assigned = subjectsByClass.get(row.id) ?? [];
		return {
			...row,
			subjectCount: assigned.length,
			assignedSubjects: assigned,
			enrollmentCount: enrollmentCounts.get(row.id) ?? 0,
			sessionCount: sessionCounts.get(row.id) ?? 0,
		};
	});
}

/**
 * Mengambil seluruh data kebutuhan halaman Manajemen Kelas (daftar kelas, semester, dan semester aktif).
 */
export async function getClassesOverviewData(): Promise<ClassesOverviewData> {
	const [classList, termRows] = await Promise.all([
		listClassesWithDetails(),
		db
			.select()
			.from(academicTerms)
			.orderBy(
				desc(academicTerms.isActive),
				desc(academicTerms.createdAt),
				desc(academicTerms.id),
			),
	]);

	return {
		classes: classList,
		terms: termRows,
		activeTerm: termRows.find((term) => term.isActive) ?? null,
	};
}

/**
 * Mengambil detail lengkap satu kelas beserta daftar mata pelajaran yang terhubung dan opsi mapel tersedia.
 */
export async function getClassDetailData(
	classId: number,
): Promise<ClassDetailData | null> {
	const [classRow] = await db
		.select({
			id: classes.id,
			termId: classes.termId,
			name: classes.name,
			gradeLevel: classes.gradeLevel,
			defaultSheetTab: classes.defaultSheetTab,
			createdAt: classes.createdAt,
			updatedAt: classes.updatedAt,
			termName: academicTerms.name,
			termKkmDefault: academicTerms.kkmDefault,
			termIsActive: academicTerms.isActive,
		})
		.from(classes)
		.innerJoin(academicTerms, eq(classes.termId, academicTerms.id))
		.where(eq(classes.id, classId))
		.limit(1);

	if (!classRow) {
		return null;
	}

	const [
		assignedRows,
		allSubjects,
		availableTeachers,
		enrolledRows,
		allStudents,
		classSessionCountRows,
		assessmentCountRows,
		gradeCountRows,
		subjectSessionCountRows,
		scheduleCountRows,
		attendanceByStudentRows,
		behaviorByStudentRows,
		gradeByStudentRows,
		submissionByStudentRows,
	] = await Promise.all([
		db
			.select({
				id: classSubjects.id,
				classId: classSubjects.classId,
				subjectId: classSubjects.subjectId,
				teacherId: classSubjects.teacherId,
				teacherName: user.name,
				teacherEmail: user.email,
				defaultSheetTab: classSubjects.defaultSheetTab,
				gradingConfigJson: classSubjects.gradingConfigJson,
				createdAt: classSubjects.createdAt,
				updatedAt: classSubjects.updatedAt,
				subjectName: subjects.name,
			})
			.from(classSubjects)
			.innerJoin(subjects, eq(classSubjects.subjectId, subjects.id))
			.leftJoin(user, eq(classSubjects.teacherId, user.id))
			.where(eq(classSubjects.classId, classId))
			.orderBy(asc(subjects.name), asc(classSubjects.id)),
		db.select().from(subjects).orderBy(asc(subjects.name), asc(subjects.id)),
		listAssignableTeachers(),
		db
			.select({
				id: classEnrollments.id,
				classId: classEnrollments.classId,
				studentId: classEnrollments.studentId,
				rollNumber: classEnrollments.rollNumber,
				reportSheetTab: classEnrollments.reportSheetTab,
				reportSheetRow: classEnrollments.reportSheetRow,
				excludeFromRemedial: classEnrollments.excludeFromRemedial,
				createdAt: classEnrollments.createdAt,
				updatedAt: classEnrollments.updatedAt,
				studentName: students.fullName,
				studentGender: students.gender,
				studentIsMaLoncatan: students.isMaLoncatan,
			})
			.from(classEnrollments)
			.innerJoin(students, eq(classEnrollments.studentId, students.id))
			.where(eq(classEnrollments.classId, classId))
			.orderBy(
				sql`coalesce(${classEnrollments.rollNumber}, 999999) asc`,
				asc(students.fullName),
				asc(classEnrollments.id),
			),
		db
			.select()
			.from(students)
			.orderBy(asc(students.fullName), asc(students.id)),
		db
			.select({ total: count(teachingSessions.id) })
			.from(teachingSessions)
			.where(eq(teachingSessions.classId, classId)),
		db
			.select({
				id: assessments.classSubjectId,
				total: count(assessments.id),
			})
			.from(assessments)
			.groupBy(assessments.classSubjectId),
		db
			.select({
				id: termGrades.classSubjectId,
				total: count(termGrades.id),
			})
			.from(termGrades)
			.groupBy(termGrades.classSubjectId),
		db
			.select({
				id: teachingSessions.classSubjectId,
				total: count(teachingSessions.id),
			})
			.from(teachingSessions)
			.groupBy(teachingSessions.classSubjectId),
		db
			.select({
				id: classSchedules.classSubjectId,
				total: count(classSchedules.id),
			})
			.from(classSchedules)
			.groupBy(classSchedules.classSubjectId),
		db
			.select({
				id: attendanceRecords.studentId,
				total: count(attendanceRecords.id),
			})
			.from(attendanceRecords)
			.innerJoin(
				teachingSessions,
				eq(attendanceRecords.sessionId, teachingSessions.id),
			)
			.where(eq(teachingSessions.classId, classId))
			.groupBy(attendanceRecords.studentId),
		db
			.select({
				id: behaviorLogs.studentId,
				total: count(behaviorLogs.id),
			})
			.from(behaviorLogs)
			.where(eq(behaviorLogs.classId, classId))
			.groupBy(behaviorLogs.studentId),
		db
			.select({
				id: termGrades.studentId,
				total: count(termGrades.id),
			})
			.from(termGrades)
			.innerJoin(classSubjects, eq(termGrades.classSubjectId, classSubjects.id))
			.where(eq(classSubjects.classId, classId))
			.groupBy(termGrades.studentId),
		db
			.select({
				id: studentSubmissions.studentId,
				total: count(studentSubmissions.id),
			})
			.from(studentSubmissions)
			.innerJoin(
				assessments,
				eq(studentSubmissions.assessmentId, assessments.id),
			)
			.innerJoin(
				classSubjects,
				eq(assessments.classSubjectId, classSubjects.id),
			)
			.where(eq(classSubjects.classId, classId))
			.groupBy(studentSubmissions.studentId),
	]);

	const assessmentCounts = toIdCountMap(assessmentCountRows);
	const gradeCounts = toIdCountMap(gradeCountRows);
	const subjectSessionCounts = toIdCountMap(subjectSessionCountRows);
	const scheduleCounts = toIdCountMap(scheduleCountRows);

	const attendanceByStudent = toIdCountMap(attendanceByStudentRows);
	const behaviorByStudent = toIdCountMap(behaviorByStudentRows);
	const gradeByStudent = toIdCountMap(gradeByStudentRows);
	const submissionByStudent = toIdCountMap(submissionByStudentRows);

	const assignedSubjects = assignedRows.map((row) => ({
		...row,
		teacherName: row.teacherName ?? null,
		teacherEmail: row.teacherEmail ?? null,
		assessmentCount: assessmentCounts.get(row.id) ?? 0,
		termGradeCount: gradeCounts.get(row.id) ?? 0,
		sessionCount: subjectSessionCounts.get(row.id) ?? 0,
		scheduleCount: scheduleCounts.get(row.id) ?? 0,
	}));

	const enrolledStudents = enrolledRows.map((row) => ({
		...row,
		activityCount:
			(attendanceByStudent.get(row.studentId) ?? 0) +
			(behaviorByStudent.get(row.studentId) ?? 0) +
			(gradeByStudent.get(row.studentId) ?? 0) +
			(submissionByStudent.get(row.studentId) ?? 0),
	}));

	const assignedSubjectIdSet = new Set(
		assignedSubjects.map((item) => item.subjectId),
	);
	const enrolledStudentIdSet = new Set(
		enrolledStudents.map((item) => item.studentId),
	);

	return {
		classRoom: {
			...classRow,
			subjectCount: assignedSubjects.length,
			assignedSubjects: assignedSubjects.map((item) => ({
				id: item.id,
				subjectId: item.subjectId,
				subjectName: item.subjectName,
				teacherId: item.teacherId,
				teacherName: item.teacherName,
			})),
			enrollmentCount: enrolledStudents.length,
			sessionCount: Number(classSessionCountRows[0]?.total ?? 0),
		},
		assignedSubjects,
		availableSubjects: allSubjects.filter(
			(subject) => !assignedSubjectIdSet.has(subject.id),
		),
		availableTeachers,
		enrolledStudents,
		availableStudents: allStudents.filter(
			(student) => !enrolledStudentIdSet.has(student.id),
		),
	};
}

/**
 * Mengambil ringkasan jumlah total kelas dan jumlah kelas pada semester aktif.
 */
export async function countClassesSummaryRecord(): Promise<{
	totalClasses: number;
	activeTermClasses: number;
}> {
	const [totalRows, activeRows] = await Promise.all([
		db.select({ total: count(classes.id) }).from(classes),
		db
			.select({ total: count(classes.id) })
			.from(classes)
			.innerJoin(academicTerms, eq(classes.termId, academicTerms.id))
			.where(eq(academicTerms.isActive, true)),
	]);

	return {
		totalClasses: Number(totalRows[0]?.total ?? 0),
		activeTermClasses: Number(activeRows[0]?.total ?? 0),
	};
}

/**
 * Menambahkan kelas/rombel baru pada tahun ajaran tertentu.
 */
export async function createClassRecord(
	input: ClassFormInput,
): Promise<ClassRoom> {
	const [created] = await db
		.insert(classes)
		.values({
			termId: input.termId,
			name: input.name.trim(),
			gradeLevel: input.gradeLevel,
			defaultSheetTab: normalizeSheetTab(input.defaultSheetTab),
		})
		.returning();

	if (!created) {
		throw new Error("Gagal menyimpan data kelas baru.");
	}

	return created;
}

/**
 * Memperbarui identitas dasar kelas/rombel berdasarkan ID.
 */
export async function updateClassRecord(
	input: ClassUpdateInput,
): Promise<ClassRoom | null> {
	return db.transaction(async (tx) => {
		const [existing] = await tx
			.select({
				id: classes.id,
				termId: classes.termId,
			})
			.from(classes)
			.where(eq(classes.id, input.id))
			.limit(1);

		if (!existing) {
			return null;
		}

		if (existing.termId !== input.termId) {
			const [scheduleRef] = await tx
				.select({ id: classSchedules.id })
				.from(classSchedules)
				.innerJoin(
					classSubjects,
					eq(classSchedules.classSubjectId, classSubjects.id),
				)
				.where(eq(classSubjects.classId, input.id))
				.limit(1);

			if (scheduleRef) {
				throw new ClassDomainError(
					"Semester kelas tidak dapat dipindahkan karena kelas ini sudah memiliki jadwal pelajaran. Hapus jadwal terlebih dahulu atau buat kelas baru pada semester tujuan.",
				);
			}
		}

		const [updated] = await tx
			.update(classes)
			.set({
				termId: input.termId,
				name: input.name.trim(),
				gradeLevel: input.gradeLevel,
				defaultSheetTab: normalizeSheetTab(input.defaultSheetTab),
			})
			.where(eq(classes.id, input.id))
			.returning();

		return updated ?? null;
	});
}

/**
 * Menghapus kelas apabila belum memiliki mapel terhubung, santri terdaftar, maupun riwayat mengajar.
 */
export async function deleteClassRecord(
	id: number,
): Promise<{ deleted: boolean; reason?: "not_found" | "has_records" }> {
	const [existing] = await db
		.select({ id: classes.id })
		.from(classes)
		.where(eq(classes.id, id))
		.limit(1);

	if (!existing) {
		return { deleted: false, reason: "not_found" };
	}

	const [subjectRef, enrollmentRef, sessionRef, topicRef, behaviorRef] =
		await Promise.all([
			db
				.select({ id: classSubjects.id })
				.from(classSubjects)
				.where(eq(classSubjects.classId, id))
				.limit(1),
			db
				.select({ id: classEnrollments.id })
				.from(classEnrollments)
				.where(eq(classEnrollments.classId, id))
				.limit(1),
			db
				.select({ id: teachingSessions.id })
				.from(teachingSessions)
				.where(eq(teachingSessions.classId, id))
				.limit(1),
			db
				.select({ id: lessonTopics.id })
				.from(lessonTopics)
				.where(eq(lessonTopics.classId, id))
				.limit(1),
			db
				.select({ id: behaviorLogs.id })
				.from(behaviorLogs)
				.where(eq(behaviorLogs.classId, id))
				.limit(1),
		]);

	if (
		subjectRef[0] ||
		enrollmentRef[0] ||
		sessionRef[0] ||
		topicRef[0] ||
		behaviorRef[0]
	) {
		return { deleted: false, reason: "has_records" };
	}

	const deletedRows = await db
		.delete(classes)
		.where(eq(classes.id, id))
		.returning({ id: classes.id });

	return { deleted: deletedRows.length > 0 };
}

/**
 * Menghubungkan sebuah mata pelajaran ke kelas tertentu beserta konfigurasi penilaian dan bobotnya.
 */
export async function createClassSubjectRecord(
	input: ClassSubjectFormInput,
): Promise<ClassSubject> {
	const normalizedTeacherId = input.teacherId?.trim() || null;

	return db.transaction(async (tx) => {
		if (normalizedTeacherId !== null) {
			const teacherError = await validateAssignableTeacherId(
				tx,
				normalizedTeacherId,
			);
			if (teacherError) {
				throw new ClassDomainError(teacherError);
			}
		}

		const [created] = await tx
			.insert(classSubjects)
			.values({
				classId: input.classId,
				subjectId: input.subjectId,
				teacherId: normalizedTeacherId,
				defaultSheetTab: normalizeSheetTab(input.defaultSheetTab),
				gradingConfigJson: normalizeGradingConfig(input.gradingConfigJson),
			})
			.returning();

		if (!created) {
			throw new Error("Gagal menghubungkan mata pelajaran ke kelas.");
		}

		return created;
	});
}

/**
 * Memperbarui konfigurasi komponen nilai, bobot, KKM, tab sheet, dan pengampu utama mapel di dalam kelas.
 */
export async function updateClassSubjectRecord(
	input: ClassSubjectUpdateInput,
): Promise<ClassSubject | null> {
	return db.transaction(async (tx) => {
		const [existing] = await tx
			.select({
				id: classSubjects.id,
				teacherId: classSubjects.teacherId,
			})
			.from(classSubjects)
			.where(eq(classSubjects.id, input.id))
			.limit(1);

		if (!existing) {
			return null;
		}

		const nextTeacherId =
			input.teacherId === undefined
				? existing.teacherId
				: input.teacherId?.trim() || null;

		if (nextTeacherId !== null && nextTeacherId !== existing.teacherId) {
			const teacherError = await validateAssignableTeacherId(tx, nextTeacherId);
			if (teacherError) {
				throw new ClassDomainError(teacherError);
			}

			const conflict = await checkClassSubjectTeacherReassignmentConflict(
				tx,
				input.id,
				nextTeacherId,
			);
			if (conflict) {
				throw new ClassDomainError(conflict);
			}
		}

		const [updated] = await tx
			.update(classSubjects)
			.set({
				teacherId: nextTeacherId,
				defaultSheetTab: normalizeSheetTab(input.defaultSheetTab),
				gradingConfigJson: normalizeGradingConfig(input.gradingConfigJson),
			})
			.where(eq(classSubjects.id, input.id))
			.returning();

		return updated ?? null;
	});
}

/**
 * Melepaskan keterhubungan mata pelajaran dari kelas apabila belum memiliki jadwal, ujian, nilai rapor, atau pertemuan.
 */
export async function deleteClassSubjectRecord(
	id: number,
): Promise<{ deleted: boolean; reason?: "not_found" | "has_records" }> {
	const [existing] = await db
		.select({ id: classSubjects.id })
		.from(classSubjects)
		.where(eq(classSubjects.id, id))
		.limit(1);

	if (!existing) {
		return { deleted: false, reason: "not_found" };
	}

	const [assessmentRef, gradeRef, sessionRef, scheduleRef] = await Promise.all([
		db
			.select({ id: assessments.id })
			.from(assessments)
			.where(eq(assessments.classSubjectId, id))
			.limit(1),
		db
			.select({ id: termGrades.id })
			.from(termGrades)
			.where(eq(termGrades.classSubjectId, id))
			.limit(1),
		db
			.select({ id: teachingSessions.id })
			.from(teachingSessions)
			.where(eq(teachingSessions.classSubjectId, id))
			.limit(1),
		db
			.select({ id: classSchedules.id })
			.from(classSchedules)
			.where(eq(classSchedules.classSubjectId, id))
			.limit(1),
	]);

	if (assessmentRef[0] || gradeRef[0] || sessionRef[0] || scheduleRef[0]) {
		return { deleted: false, reason: "has_records" };
	}

	const deletedRows = await db
		.delete(classSubjects)
		.where(eq(classSubjects.id, id))
		.returning({ id: classSubjects.id });

	return { deleted: deletedRows.length > 0 };
}

/**
 * Mendaftarkan satu atau banyak santri sekaligus ke dalam kelas dengan nomor absen berurutan otomatis.
 */
export async function enrollStudentsToClassRecord(
	input: ClassEnrollmentBatchInput,
): Promise<ClassEnrollment[]> {
	return db.transaction(async (tx) => {
		const [existingRows, maxRollRows] = await Promise.all([
			tx
				.select({ studentId: classEnrollments.studentId })
				.from(classEnrollments)
				.where(eq(classEnrollments.classId, input.classId)),
			tx
				.select({ maxRoll: max(classEnrollments.rollNumber) })
				.from(classEnrollments)
				.where(eq(classEnrollments.classId, input.classId)),
		]);

		const existingIds = new Set(existingRows.map((row) => row.studentId));
		const uniqueNewIds: number[] = [];
		const seenInput = new Set<number>();

		for (const studentId of input.studentIds) {
			if (!existingIds.has(studentId) && !seenInput.has(studentId)) {
				seenInput.add(studentId);
				uniqueNewIds.push(studentId);
			}
		}

		if (uniqueNewIds.length === 0) {
			throw new Error(
				"Seluruh santri yang dipilih sudah terdaftar di kelas ini.",
			);
		}

		let nextRollNumber = Number(maxRollRows[0]?.maxRoll ?? 0) + 1;
		const values = uniqueNewIds.map((studentId) => ({
			classId: input.classId,
			studentId,
			rollNumber: nextRollNumber++,
		}));

		return tx.insert(classEnrollments).values(values).returning();
	});
}

/**
 * Memperbarui nomor absen, pengecualian remedial, dan pemetaan blanko rapor santri pada suatu kelas.
 */
export async function updateClassEnrollmentRecord(
	input: ClassEnrollmentUpdateInput,
): Promise<ClassEnrollment | null> {
	const [updated] = await db
		.update(classEnrollments)
		.set({
			rollNumber: input.rollNumber,
			reportSheetTab: normalizeSheetTab(input.reportSheetTab),
			reportSheetRow: input.reportSheetRow,
			excludeFromRemedial: input.excludeFromRemedial,
		})
		.where(eq(classEnrollments.id, input.id))
		.returning();

	return updated ?? null;
}

/**
 * Mengeluarkan santri dari kelas apabila belum memiliki data absensi, adab, ujian, maupun nilai di kelas ini.
 */
export async function deleteClassEnrollmentRecord(
	id: number,
): Promise<{ deleted: boolean; reason?: "not_found" | "has_records" }> {
	const [existing] = await db
		.select({
			id: classEnrollments.id,
			classId: classEnrollments.classId,
			studentId: classEnrollments.studentId,
		})
		.from(classEnrollments)
		.where(eq(classEnrollments.id, id))
		.limit(1);

	if (!existing) {
		return { deleted: false, reason: "not_found" };
	}

	const [attendanceRef, behaviorRef, gradeRef, submissionRef] =
		await Promise.all([
			db
				.select({ id: attendanceRecords.id })
				.from(attendanceRecords)
				.innerJoin(
					teachingSessions,
					eq(attendanceRecords.sessionId, teachingSessions.id),
				)
				.where(
					and(
						eq(teachingSessions.classId, existing.classId),
						eq(attendanceRecords.studentId, existing.studentId),
					),
				)
				.limit(1),
			db
				.select({ id: behaviorLogs.id })
				.from(behaviorLogs)
				.where(
					and(
						eq(behaviorLogs.classId, existing.classId),
						eq(behaviorLogs.studentId, existing.studentId),
					),
				)
				.limit(1),
			db
				.select({ id: termGrades.id })
				.from(termGrades)
				.innerJoin(
					classSubjects,
					eq(termGrades.classSubjectId, classSubjects.id),
				)
				.where(
					and(
						eq(classSubjects.classId, existing.classId),
						eq(termGrades.studentId, existing.studentId),
					),
				)
				.limit(1),
			db
				.select({ id: studentSubmissions.id })
				.from(studentSubmissions)
				.innerJoin(
					assessments,
					eq(studentSubmissions.assessmentId, assessments.id),
				)
				.innerJoin(
					classSubjects,
					eq(assessments.classSubjectId, classSubjects.id),
				)
				.where(
					and(
						eq(classSubjects.classId, existing.classId),
						eq(studentSubmissions.studentId, existing.studentId),
					),
				)
				.limit(1),
		]);

	if (attendanceRef[0] || behaviorRef[0] || gradeRef[0] || submissionRef[0]) {
		return { deleted: false, reason: "has_records" };
	}

	const deletedRows = await db
		.delete(classEnrollments)
		.where(eq(classEnrollments.id, id))
		.returning({ id: classEnrollments.id });

	return { deleted: deletedRows.length > 0 };
}
