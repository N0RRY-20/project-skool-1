import { and, asc, count, desc, eq, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
	doScheduleSlotsOverlap,
	formatScheduleTimeLabel,
	getScheduleDayLabel,
	getTodayDateString,
	normalizeRoomKey,
} from "#/constants";
import { db } from "#/db/index.server";
import {
	listAssignableTeachers,
	validateAssignableTeacherId,
} from "#/db/repositories/teachers.repository.server";
import {
	academicTerms,
	classEnrollments,
	classes,
	classSchedules,
	classSubjects,
	subjects,
	teachingSessions,
	user,
} from "#/db/schemas";
import type {
	AdminSchedulesOverviewData,
	ClassSchedule,
	ClassScheduleWithDetails,
	ScheduleClassSubjectOption,
	TeacherAssignedClassSubject,
	TeacherScheduleItem,
	TeacherWorkspaceData,
	TeachingSession,
} from "#/types";
import { extractPgErrorInfo } from "#/utils/server-error.server";
import type { ScheduleFormInput, ScheduleUpdateInput } from "#/validation";

type DbOrTx = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export class ScheduleConflictError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "ScheduleConflictError";
	}
}

function normalizeOptionalText(
	value: string | null | undefined,
): string | null {
	const trimmed = value?.trim().replace(/\s+/g, " ") ?? "";
	return trimmed.length > 0 ? trimmed : null;
}

export function resolveScheduleConstraintError(error: unknown): string | null {
	if (error instanceof ScheduleConflictError) {
		return error.message;
	}

	const { code, constraint } = extractPgErrorInfo(error);

	if (code === "23503") {
		return "Mata pelajaran kelas atau akun guru pengampu tidak valid atau sudah dihapus.";
	}

	if (code === "23514") {
		switch (constraint) {
			case "class_schedules_day_of_week_range":
				return "Hari mengajar harus berada antara Senin (1) hingga Ahad (7).";
			case "class_schedules_period_number_range":
				return "Jam ke- harus berupa angka bulat antara 1 hingga 20.";
			case "class_schedules_time_slot_required":
				return "Isi minimal salah satu: Jam ke- atau rentang waktu mulai–selesai.";
			case "class_schedules_time_pair_complete":
				return "Jam mulai dan jam selesai wajib diisi keduanya jika menggunakan rentang waktu.";
			case "class_schedules_start_time_format":
			case "class_schedules_end_time_format":
				return "Format jam harus HH:mm (contoh: 07:30).";
			case "class_schedules_time_order":
				return "Jam selesai harus lebih besar daripada jam mulai.";
			default:
				return "Data jadwal tidak memenuhi aturan validasi database.";
		}
	}

	return null;
}

/**
 * Mengunci pengecekan anti-bentrok per kombinasi semester dan hari di dalam transaksi
 * agar dua request paralel tidak lolos secara bersamaan (race condition).
 */
export async function acquireScheduleSlotLock(
	tx: DbOrTx,
	termId: number,
	dayOfWeek: number,
): Promise<void> {
	const lockKey = `schedule:${termId}:${dayOfWeek}`;
	await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${lockKey}))`);
}

export interface ScheduleConflictCheckParams {
	termId: number;
	classId: number;
	effectiveTeacherId: string | null;
	dayOfWeek: number;
	periodNumber: number | null;
	startTime: string | null;
	endTime: string | null;
	room: string | null;
	excludeScheduleId?: number;
}

/**
 * Memeriksa bentrok jadwal pada semester dan hari yang sama berdasarkan 3 aturan:
 * 1) Kelas yang sama
 * 2) Guru efektif yang sama (`override ?? default`)
 * 3) Ruang yang sama (jika diisi, case-insensitive)
 */
export async function findScheduleConflict(
	tx: DbOrTx,
	params: ScheduleConflictCheckParams,
): Promise<string | null> {
	const defaultTeacher = alias(user, "default_teacher_conflict");
	const overrideTeacher = alias(user, "override_teacher_conflict");

	const existingSlots = await tx
		.select({
			id: classSchedules.id,
			classId: classSubjects.classId,
			className: classes.name,
			subjectName: subjects.name,
			defaultTeacherId: classSubjects.teacherId,
			defaultTeacherName: defaultTeacher.name,
			overrideTeacherId: classSchedules.teacherId,
			overrideTeacherName: overrideTeacher.name,
			periodNumber: classSchedules.periodNumber,
			startTime: classSchedules.startTime,
			endTime: classSchedules.endTime,
			room: classSchedules.room,
		})
		.from(classSchedules)
		.innerJoin(
			classSubjects,
			eq(classSchedules.classSubjectId, classSubjects.id),
		)
		.innerJoin(classes, eq(classSubjects.classId, classes.id))
		.innerJoin(subjects, eq(classSubjects.subjectId, subjects.id))
		.leftJoin(defaultTeacher, eq(classSubjects.teacherId, defaultTeacher.id))
		.leftJoin(overrideTeacher, eq(classSchedules.teacherId, overrideTeacher.id))
		.where(
			and(
				eq(classes.termId, params.termId),
				eq(classSchedules.dayOfWeek, params.dayOfWeek),
			),
		);

	const candidateRoomKey = normalizeRoomKey(params.room);
	const dayLabel = getScheduleDayLabel(params.dayOfWeek);

	for (const row of existingSlots) {
		if (
			params.excludeScheduleId !== undefined &&
			row.id === params.excludeScheduleId
		) {
			continue;
		}

		if (
			!doScheduleSlotsOverlap(
				{
					periodNumber: params.periodNumber,
					startTime: params.startTime,
					endTime: params.endTime,
				},
				{
					periodNumber: row.periodNumber,
					startTime: row.startTime,
					endTime: row.endTime,
				},
			)
		) {
			continue;
		}

		const slotLabel = formatScheduleTimeLabel(row);

		if (row.classId === params.classId) {
			return `Bentrok jadwal kelas: ${row.className} sudah memiliki jadwal ${row.subjectName} pada ${dayLabel} (${slotLabel}).`;
		}

		const rowEffectiveTeacherId = row.overrideTeacherId ?? row.defaultTeacherId;
		const rowEffectiveTeacherName =
			row.overrideTeacherName ?? row.defaultTeacherName ?? "Guru tersebut";

		if (
			params.effectiveTeacherId !== null &&
			rowEffectiveTeacherId === params.effectiveTeacherId
		) {
			return `Bentrok jadwal guru: ${rowEffectiveTeacherName} sudah mengajar ${row.subjectName} di ${row.className} pada ${dayLabel} (${slotLabel}).`;
		}

		const rowRoomKey = normalizeRoomKey(row.room);
		if (candidateRoomKey !== null && rowRoomKey === candidateRoomKey) {
			return `Bentrok jadwal ruang: Ruang "${row.room}" sudah digunakan kelas ${row.className} (${row.subjectName}) pada ${dayLabel} (${slotLabel}).`;
		}
	}

	return null;
}

/**
 * Memastikan perubahan pengampu utama pada `class_subjects` tidak menimbulkan bentrok
 * guru pada slot-slot jadwal eksisting yang tidak memakai override guru.
 */
export async function checkClassSubjectTeacherReassignmentConflict(
	tx: DbOrTx,
	classSubjectId: number,
	newTeacherId: string,
): Promise<string | null> {
	const affectedSlots = await tx
		.select({
			id: classSchedules.id,
			termId: classes.termId,
			classId: classSubjects.classId,
			dayOfWeek: classSchedules.dayOfWeek,
			periodNumber: classSchedules.periodNumber,
			startTime: classSchedules.startTime,
			endTime: classSchedules.endTime,
			room: classSchedules.room,
		})
		.from(classSchedules)
		.innerJoin(
			classSubjects,
			eq(classSchedules.classSubjectId, classSubjects.id),
		)
		.innerJoin(classes, eq(classSubjects.classId, classes.id))
		.where(
			and(
				eq(classSchedules.classSubjectId, classSubjectId),
				isNull(classSchedules.teacherId),
			),
		)
		.orderBy(asc(classSchedules.dayOfWeek), asc(classSchedules.id));

	const lockedKeys = new Set<string>();

	for (const slot of affectedSlots) {
		const lockKey = `${slot.termId}:${slot.dayOfWeek}`;
		if (!lockedKeys.has(lockKey)) {
			lockedKeys.add(lockKey);
			await acquireScheduleSlotLock(tx, slot.termId, slot.dayOfWeek);
		}

		const conflict = await findScheduleConflict(tx, {
			termId: slot.termId,
			classId: slot.classId,
			effectiveTeacherId: newTeacherId,
			dayOfWeek: slot.dayOfWeek,
			periodNumber: slot.periodNumber,
			startTime: slot.startTime,
			endTime: slot.endTime,
			room: slot.room,
			excludeScheduleId: slot.id,
		});

		if (conflict) {
			return `Tidak dapat mengubah pengampu utama karena terjadi bentrok: ${conflict}`;
		}
	}

	return null;
}

async function queryDetailedSchedules(filters?: {
	effectiveTeacherId?: string;
}): Promise<ClassScheduleWithDetails[]> {
	const defaultTeacher = alias(user, "default_teacher_sched");
	const overrideTeacher = alias(user, "override_teacher_sched");

	const baseQuery = db
		.select({
			id: classSchedules.id,
			classSubjectId: classSchedules.classSubjectId,
			classId: classSubjects.classId,
			className: classes.name,
			gradeLevel: classes.gradeLevel,
			termId: classes.termId,
			termName: academicTerms.name,
			termIsActive: academicTerms.isActive,
			subjectId: classSubjects.subjectId,
			subjectName: subjects.name,
			defaultTeacherId: classSubjects.teacherId,
			defaultTeacherName: defaultTeacher.name,
			overrideTeacherId: classSchedules.teacherId,
			overrideTeacherName: overrideTeacher.name,
			dayOfWeek: classSchedules.dayOfWeek,
			periodNumber: classSchedules.periodNumber,
			startTime: classSchedules.startTime,
			endTime: classSchedules.endTime,
			room: classSchedules.room,
			notes: classSchedules.notes,
			createdAt: classSchedules.createdAt,
			updatedAt: classSchedules.updatedAt,
		})
		.from(classSchedules)
		.innerJoin(
			classSubjects,
			eq(classSchedules.classSubjectId, classSubjects.id),
		)
		.innerJoin(classes, eq(classSubjects.classId, classes.id))
		.innerJoin(academicTerms, eq(classes.termId, academicTerms.id))
		.innerJoin(subjects, eq(classSubjects.subjectId, subjects.id))
		.leftJoin(defaultTeacher, eq(classSubjects.teacherId, defaultTeacher.id))
		.leftJoin(
			overrideTeacher,
			eq(classSchedules.teacherId, overrideTeacher.id),
		);

	const rows = filters?.effectiveTeacherId
		? await baseQuery
				.where(
					sql`coalesce(${classSchedules.teacherId}, ${classSubjects.teacherId}) = ${filters.effectiveTeacherId}`,
				)
				.orderBy(
					desc(academicTerms.isActive),
					asc(classSchedules.dayOfWeek),
					sql`coalesce(${classSchedules.periodNumber}, 999) asc`,
					sql`coalesce(${classSchedules.startTime}, '99:99') asc`,
					asc(classes.gradeLevel),
					asc(classes.name),
				)
		: await baseQuery.orderBy(
				desc(academicTerms.isActive),
				asc(classSchedules.dayOfWeek),
				sql`coalesce(${classSchedules.periodNumber}, 999) asc`,
				sql`coalesce(${classSchedules.startTime}, '99:99') asc`,
				asc(classes.gradeLevel),
				asc(classes.name),
			);

	return rows.map((row) => {
		const effectiveTeacherId = row.overrideTeacherId ?? row.defaultTeacherId;
		const effectiveTeacherName =
			row.overrideTeacherName ?? row.defaultTeacherName ?? null;

		return {
			...row,
			defaultTeacherName: row.defaultTeacherName ?? null,
			overrideTeacherName: row.overrideTeacherName ?? null,
			effectiveTeacherId,
			effectiveTeacherName,
			isTeacherOverride: row.overrideTeacherId !== null,
		};
	});
}

/**
 * Mengambil seluruh data kebutuhan halaman Jadwal Mapel di Area Admin.
 */
export async function getAdminSchedulesOverviewData(): Promise<AdminSchedulesOverviewData> {
	const [schedules, termRows, classRows, classSubjectRows, teachers] =
		await Promise.all([
			queryDetailedSchedules(),
			db
				.select()
				.from(academicTerms)
				.orderBy(
					desc(academicTerms.isActive),
					desc(academicTerms.createdAt),
					desc(academicTerms.id),
				),
			db
				.select({
					id: classes.id,
					termId: classes.termId,
					name: classes.name,
					gradeLevel: classes.gradeLevel,
					termName: academicTerms.name,
					termIsActive: academicTerms.isActive,
				})
				.from(classes)
				.innerJoin(academicTerms, eq(classes.termId, academicTerms.id))
				.orderBy(
					desc(academicTerms.isActive),
					asc(classes.gradeLevel),
					asc(classes.name),
				),
			db
				.select({
					id: classSubjects.id,
					classId: classSubjects.classId,
					className: classes.name,
					gradeLevel: classes.gradeLevel,
					termId: classes.termId,
					termName: academicTerms.name,
					termIsActive: academicTerms.isActive,
					subjectId: classSubjects.subjectId,
					subjectName: subjects.name,
					teacherId: classSubjects.teacherId,
					teacherName: user.name,
				})
				.from(classSubjects)
				.innerJoin(classes, eq(classSubjects.classId, classes.id))
				.innerJoin(academicTerms, eq(classes.termId, academicTerms.id))
				.innerJoin(subjects, eq(classSubjects.subjectId, subjects.id))
				.leftJoin(user, eq(classSubjects.teacherId, user.id))
				.orderBy(
					desc(academicTerms.isActive),
					asc(classes.gradeLevel),
					asc(classes.name),
					asc(subjects.name),
				),
			listAssignableTeachers(),
		]);

	const normalizedClassSubjects: ScheduleClassSubjectOption[] =
		classSubjectRows.map((row) => ({
			...row,
			teacherName: row.teacherName ?? null,
		}));

	return {
		schedules,
		terms: termRows,
		activeTerm: termRows.find((term) => term.isActive) ?? null,
		classes: classRows,
		classSubjects: normalizedClassSubjects,
		teachers,
	};
}

/**
 * Mengambil ringkasan jumlah jadwal total dan jadwal pada semester aktif untuk Dashboard Admin.
 */
export async function countSchedulesSummaryRecord(): Promise<{
	totalSchedules: number;
	activeTermSchedules: number;
}> {
	const [totalRows, activeRows] = await Promise.all([
		db.select({ total: count(classSchedules.id) }).from(classSchedules),
		db
			.select({ total: count(classSchedules.id) })
			.from(classSchedules)
			.innerJoin(
				classSubjects,
				eq(classSchedules.classSubjectId, classSubjects.id),
			)
			.innerJoin(classes, eq(classSubjects.classId, classes.id))
			.innerJoin(academicTerms, eq(classes.termId, academicTerms.id))
			.where(eq(academicTerms.isActive, true)),
	]);

	return {
		totalSchedules: Number(totalRows[0]?.total ?? 0),
		activeTermSchedules: Number(activeRows[0]?.total ?? 0),
	};
}

/**
 * Menambahkan slot jadwal pelajaran baru dengan validasi guru pengampu serta anti-bentrok
 * atomik untuk kelas, guru efektif, dan ruang.
 */
export async function createScheduleRecord(
	input: ScheduleFormInput,
): Promise<ClassSchedule> {
	return db.transaction(async (tx) => {
		const [targetClassSubject] = await tx
			.select({
				id: classSubjects.id,
				classId: classSubjects.classId,
				termId: classes.termId,
				defaultTeacherId: classSubjects.teacherId,
			})
			.from(classSubjects)
			.innerJoin(classes, eq(classSubjects.classId, classes.id))
			.where(eq(classSubjects.id, input.classSubjectId))
			.limit(1);

		if (!targetClassSubject) {
			throw new ScheduleConflictError(
				"Mata pelajaran kelas yang dipilih tidak ditemukan.",
			);
		}

		const overrideTeacherId = input.teacherId?.trim() || null;
		if (overrideTeacherId !== null) {
			const teacherError = await validateAssignableTeacherId(
				tx,
				overrideTeacherId,
			);
			if (teacherError) {
				throw new ScheduleConflictError(teacherError);
			}
		}

		const effectiveTeacherId =
			overrideTeacherId ?? targetClassSubject.defaultTeacherId;
		const normalizedRoom = normalizeOptionalText(input.room);
		const normalizedNotes = normalizeOptionalText(input.notes);

		await acquireScheduleSlotLock(
			tx,
			targetClassSubject.termId,
			input.dayOfWeek,
		);

		const conflict = await findScheduleConflict(tx, {
			termId: targetClassSubject.termId,
			classId: targetClassSubject.classId,
			effectiveTeacherId,
			dayOfWeek: input.dayOfWeek,
			periodNumber: input.periodNumber,
			startTime: input.startTime,
			endTime: input.endTime,
			room: normalizedRoom,
		});

		if (conflict) {
			throw new ScheduleConflictError(conflict);
		}

		const [created] = await tx
			.insert(classSchedules)
			.values({
				classSubjectId: input.classSubjectId,
				teacherId: overrideTeacherId,
				dayOfWeek: input.dayOfWeek,
				periodNumber: input.periodNumber,
				startTime: input.startTime,
				endTime: input.endTime,
				room: normalizedRoom,
				notes: normalizedNotes,
			})
			.returning();

		if (!created) {
			throw new Error("Gagal menyimpan jadwal pelajaran baru.");
		}

		return created;
	});
}

/**
 * Memperbarui slot jadwal pelajaran dengan validasi anti-bentrok atomik terhadap kelas,
 * guru efektif, dan ruang.
 */
export async function updateScheduleRecord(
	input: ScheduleUpdateInput,
): Promise<ClassSchedule | null> {
	return db.transaction(async (tx) => {
		const [existing] = await tx
			.select({
				id: classSchedules.id,
			})
			.from(classSchedules)
			.where(eq(classSchedules.id, input.id))
			.limit(1);

		if (!existing) {
			return null;
		}

		const [targetClassSubject] = await tx
			.select({
				id: classSubjects.id,
				classId: classSubjects.classId,
				termId: classes.termId,
				defaultTeacherId: classSubjects.teacherId,
			})
			.from(classSubjects)
			.innerJoin(classes, eq(classSubjects.classId, classes.id))
			.where(eq(classSubjects.id, input.classSubjectId))
			.limit(1);

		if (!targetClassSubject) {
			throw new ScheduleConflictError(
				"Mata pelajaran kelas yang dipilih tidak ditemukan.",
			);
		}

		const overrideTeacherId = input.teacherId?.trim() || null;
		if (overrideTeacherId !== null) {
			const teacherError = await validateAssignableTeacherId(
				tx,
				overrideTeacherId,
			);
			if (teacherError) {
				throw new ScheduleConflictError(teacherError);
			}
		}

		const effectiveTeacherId =
			overrideTeacherId ?? targetClassSubject.defaultTeacherId;
		const normalizedRoom = normalizeOptionalText(input.room);
		const normalizedNotes = normalizeOptionalText(input.notes);

		await acquireScheduleSlotLock(
			tx,
			targetClassSubject.termId,
			input.dayOfWeek,
		);

		const conflict = await findScheduleConflict(tx, {
			termId: targetClassSubject.termId,
			classId: targetClassSubject.classId,
			effectiveTeacherId,
			dayOfWeek: input.dayOfWeek,
			periodNumber: input.periodNumber,
			startTime: input.startTime,
			endTime: input.endTime,
			room: normalizedRoom,
			excludeScheduleId: input.id,
		});

		if (conflict) {
			throw new ScheduleConflictError(conflict);
		}

		const [updated] = await tx
			.update(classSchedules)
			.set({
				classSubjectId: input.classSubjectId,
				teacherId: overrideTeacherId,
				dayOfWeek: input.dayOfWeek,
				periodNumber: input.periodNumber,
				startTime: input.startTime,
				endTime: input.endTime,
				room: normalizedRoom,
				notes: normalizedNotes,
			})
			.where(eq(classSchedules.id, input.id))
			.returning();

		return updated ?? null;
	});
}

/**
 * Menghapus satu slot jadwal pelajaran berdasarkan ID.
 */
export async function deleteScheduleRecord(
	id: number,
): Promise<{ deleted: boolean }> {
	const deletedRows = await db
		.delete(classSchedules)
		.where(eq(classSchedules.id, id))
		.returning({ id: classSchedules.id });

	return { deleted: deletedRows.length > 0 };
}

/**
 * Mengambil ruang kerja Guru untuk pengguna yang sedang login berdasarkan sesi server:
 * semester aktif, daftar kelas & mapel yang diampu utama, dan jadwal mengajar efektifnya.
 */
export async function getTeacherWorkspaceData(
	userId: string,
): Promise<TeacherWorkspaceData> {
	const todayDate = getTodayDateString();
	const [
		termRows,
		assignedRows,
		schedules,
		enrollmentCountRows,
		scheduleCountRows,
		todaySessionRows,
		teacherSessionRows,
	] = await Promise.all([
		db
			.select()
			.from(academicTerms)
			.orderBy(
				desc(academicTerms.isActive),
				desc(academicTerms.createdAt),
				desc(academicTerms.id),
			),
		db
			.select({
				id: classSubjects.id,
				classId: classSubjects.classId,
				className: classes.name,
				gradeLevel: classes.gradeLevel,
				termId: classes.termId,
				termName: academicTerms.name,
				termIsActive: academicTerms.isActive,
				subjectId: classSubjects.subjectId,
				subjectName: subjects.name,
			})
			.from(classSubjects)
			.innerJoin(classes, eq(classSubjects.classId, classes.id))
			.innerJoin(academicTerms, eq(classes.termId, academicTerms.id))
			.innerJoin(subjects, eq(classSubjects.subjectId, subjects.id))
			.where(eq(classSubjects.teacherId, userId))
			.orderBy(
				desc(academicTerms.isActive),
				asc(classes.gradeLevel),
				asc(classes.name),
				asc(subjects.name),
			),
		queryDetailedSchedules({ effectiveTeacherId: userId }),
		db
			.select({
				classId: classEnrollments.classId,
				total: count(classEnrollments.id),
			})
			.from(classEnrollments)
			.groupBy(classEnrollments.classId),
		db
			.select({
				classSubjectId: classSchedules.classSubjectId,
				total: count(classSchedules.id),
			})
			.from(classSchedules)
			.groupBy(classSchedules.classSubjectId),
		db
			.select({
				id: teachingSessions.id,
				scheduleId: teachingSessions.scheduleId,
				status: teachingSessions.status,
			})
			.from(teachingSessions)
			.where(
				and(
					eq(teachingSessions.sessionDate, todayDate),
					sql`${teachingSessions.scheduleId} is not null`,
				),
			),
		db
			.select({
				id: teachingSessions.id,
				termId: classes.termId,
				status: teachingSessions.status,
			})
			.from(teachingSessions)
			.leftJoin(classes, eq(teachingSessions.classId, classes.id))
			.leftJoin(
				classSubjects,
				eq(teachingSessions.classSubjectId, classSubjects.id),
			)
			.where(
				or(
					eq(teachingSessions.teacherId, userId),
					eq(classSubjects.teacherId, userId),
				),
			),
	]);

	const enrollmentByClass = new Map<number, number>();
	for (const row of enrollmentCountRows) {
		enrollmentByClass.set(row.classId, Number(row.total));
	}

	const scheduleByClassSubject = new Map<number, number>();
	for (const row of scheduleCountRows) {
		scheduleByClassSubject.set(row.classSubjectId, Number(row.total));
	}

	const assignedSubjects: TeacherAssignedClassSubject[] = assignedRows.map(
		(row) => ({
			...row,
			enrollmentCount: enrollmentByClass.get(row.classId) ?? 0,
			scheduleCount: scheduleByClassSubject.get(row.id) ?? 0,
		}),
	);

	const teacherSchedules: TeacherScheduleItem[] = schedules.map((item) => ({
		...item,
		enrollmentCount: enrollmentByClass.get(item.classId) ?? 0,
	}));

	const todaySessionByScheduleId: Record<
		number,
		{ id: number; status: TeachingSession["status"] }
	> = {};
	for (const row of todaySessionRows) {
		if (row.scheduleId !== null) {
			todaySessionByScheduleId[row.scheduleId] = {
				id: row.id,
				status: row.status,
			};
		}
	}

	const activeTerm = termRows.find((term) => term.isActive) ?? null;
	let activeTermSessions = 0;
	let draftSessions = 0;
	for (const row of teacherSessionRows) {
		if (activeTerm && row.termId === activeTerm.id) {
			activeTermSessions += 1;
		}
		if (row.status !== "approved") {
			draftSessions += 1;
		}
	}

	return {
		activeTerm,
		terms: termRows,
		assignedSubjects,
		schedules: teacherSchedules,
		todaySessionByScheduleId,
		sessionSummary: {
			totalSessions: teacherSessionRows.length,
			activeTermSessions,
			draftSessions,
		},
	};
}
