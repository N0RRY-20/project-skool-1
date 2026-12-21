import {
	and,
	asc,
	count,
	desc,
	eq,
	inArray,
	isNull,
	max,
	ne,
	or,
	sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
	formatScheduleTimeLabel,
	getCurrentIsoDayOfWeek,
	getTodayDateString,
} from "#/constants";
import { db } from "#/db/index.server";
import { listAssignableTeachers } from "#/db/repositories/teachers.repository.server";
import {
	academicTerms,
	attendanceRecords,
	behaviorLogs,
	classEnrollments,
	classes,
	classSchedules,
	classSubjects,
	lessonTopics,
	questionBank,
	students,
	subjects,
	teachingSessions,
	user,
} from "#/db/schemas";
import { isAdminRole } from "#/lib/auth-role";
import type {
	AdminSessionsOverviewData,
	LessonTopic,
	ScheduleClassSubjectOption,
	SessionAttendanceRow,
	SessionAttendanceSummary,
	SessionBehaviorItem,
	SessionTopicItem,
	TeacherSessionsOverviewData,
	TeacherTodayScheduleWithSession,
	TeachingSession,
	TeachingSessionDetailData,
	TeachingSessionListItem,
} from "#/types";
import { extractPgErrorInfo } from "#/utils/server-error.server";
import type {
	CreateBehaviorLogInput,
	CreateLessonTopicInput,
	CreateTeachingSessionInput,
	SaveSessionAttendanceInput,
	UpdateBehaviorLogInput,
	UpdateLessonTopicInput,
	UpdateTeachingSessionMetaInput,
} from "#/validation";

type DbOrTx = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export interface SessionActor {
	id: string;
	role?: string | null;
}

export class SessionDomainError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "SessionDomainError";
	}
}

function normalizeOptionalText(
	value: string | null | undefined,
): string | null {
	const trimmed = value?.trim() ?? "";
	return trimmed.length > 0 ? trimmed : null;
}

function createEmptyAttendanceSummary(
	totalEnrolled: number,
): SessionAttendanceSummary {
	return {
		totalEnrolled,
		present: 0,
		sick: 0,
		permission: 0,
		absent: 0,
		late: 0,
		unmentioned: totalEnrolled,
	};
}

export function resolveSessionConstraintError(error: unknown): string | null {
	if (error instanceof SessionDomainError) {
		return error.message;
	}

	const { code, constraint } = extractPgErrorInfo(error);

	if (code === "23503") {
		return "Kelas, jadwal, santri, atau mata pelajaran yang dirujuk tidak valid atau sudah dihapus.";
	}

	if (
		code === "23505" &&
		constraint === "attendance_records_session_student_unique"
	) {
		return "Data absensi santri pada pertemuan ini terduplikasi.";
	}

	if (code === "23514") {
		if (constraint === "teaching_sessions_meeting_no_positive") {
			return "Nomor pertemuan harus berupa angka bulat minimal 1.";
		}
		if (constraint === "teaching_sessions_audio_pair_complete") {
			return "Metadata berkas audio tidak lengkap.";
		}
		return "Data pertemuan tidak memenuhi aturan validasi database.";
	}

	return null;
}

async function assertCanStartClassSubjectSession(
	txOrDb: DbOrTx,
	actor: SessionActor,
	classSubjectId: number,
	scheduleId: number | null,
): Promise<{
	classId: number;
	subjectId: number;
	classSubjectId: number;
	termId: number;
	defaultTeacherId: string | null;
}> {
	const [target] = await txOrDb
		.select({
			id: classSubjects.id,
			classId: classSubjects.classId,
			subjectId: classSubjects.subjectId,
			termId: classes.termId,
			defaultTeacherId: classSubjects.teacherId,
		})
		.from(classSubjects)
		.innerJoin(classes, eq(classSubjects.classId, classes.id))
		.where(eq(classSubjects.id, classSubjectId))
		.limit(1);

	if (!target) {
		throw new SessionDomainError(
			"Mata pelajaran kelas yang dipilih tidak ditemukan.",
		);
	}

	let scheduleOverrideTeacherId: string | null = null;
	if (scheduleId !== null) {
		const [schedule] = await txOrDb
			.select({
				id: classSchedules.id,
				classSubjectId: classSchedules.classSubjectId,
				teacherId: classSchedules.teacherId,
			})
			.from(classSchedules)
			.where(eq(classSchedules.id, scheduleId))
			.limit(1);

		if (!schedule || schedule.classSubjectId !== classSubjectId) {
			throw new SessionDomainError(
				"Slot jadwal yang dipilih tidak cocok dengan mata pelajaran kelas.",
			);
		}
		scheduleOverrideTeacherId = schedule.teacherId;
	}

	if (!isAdminRole(actor.role)) {
		if (scheduleId !== null) {
			const effectiveTeacherId =
				scheduleOverrideTeacherId ?? target.defaultTeacherId;
			if (effectiveTeacherId !== actor.id) {
				throw new SessionDomainError(
					"Anda bukan guru pengampu atau guru pengganti pada slot jadwal ini.",
				);
			}
		} else if (target.defaultTeacherId !== actor.id) {
			const [overrideSlot] = await txOrDb
				.select({ id: classSchedules.id })
				.from(classSchedules)
				.where(
					and(
						eq(classSchedules.classSubjectId, classSubjectId),
						eq(classSchedules.teacherId, actor.id),
					),
				)
				.limit(1);

			if (!overrideSlot) {
				throw new SessionDomainError(
					"Anda tidak terdaftar sebagai pengampu atau guru pengganti untuk mata pelajaran kelas ini.",
				);
			}
		}
	}

	return {
		classId: target.classId,
		subjectId: target.subjectId,
		classSubjectId: target.id,
		termId: target.termId,
		defaultTeacherId: target.defaultTeacherId,
	};
}

async function assertCanAccessSession(
	txOrDb: DbOrTx,
	actor: SessionActor,
	sessionId: number,
	mode: "read" | "write",
): Promise<{
	id: number;
	classId: number | null;
	classSubjectId: number | null;
	subjectId: number | null;
	teacherId: string | null;
	classSubjectTeacherId: string | null;
	status: TeachingSession["status"];
	audioPath: string | null;
	audioMime: string | null;
	durationSec: number | null;
	canEdit: boolean;
} | null> {
	const [row] = await txOrDb
		.select({
			id: teachingSessions.id,
			classId: teachingSessions.classId,
			classSubjectId: teachingSessions.classSubjectId,
			subjectId: classSubjects.subjectId,
			teacherId: teachingSessions.teacherId,
			classSubjectTeacherId: classSubjects.teacherId,
			status: teachingSessions.status,
			audioPath: teachingSessions.audioPath,
			audioMime: teachingSessions.audioMime,
			durationSec: teachingSessions.durationSec,
		})
		.from(teachingSessions)
		.leftJoin(
			classSubjects,
			eq(teachingSessions.classSubjectId, classSubjects.id),
		)
		.where(eq(teachingSessions.id, sessionId))
		.limit(1);

	if (!row) {
		return null;
	}

	const isAdmin = isAdminRole(actor.role);
	const isOwner = row.teacherId === actor.id;
	const isMainTeacher = row.classSubjectTeacherId === actor.id;
	const canWrite = isAdmin || isOwner;
	const canRead = canWrite || isMainTeacher;

	if (mode === "read" && !canRead) {
		throw new SessionDomainError(
			"Anda tidak memiliki izin untuk melihat jurnal pertemuan ini.",
		);
	}

	if (mode === "write" && !canWrite) {
		throw new SessionDomainError(
			"Anda tidak memiliki izin untuk mengubah pertemuan mengajar ini.",
		);
	}

	return {
		...row,
		canEdit: canWrite,
	};
}

async function assertStudentEnrolledInClass(
	txOrDb: DbOrTx,
	classId: number,
	studentId: number,
): Promise<void> {
	const [enrolled] = await txOrDb
		.select({ id: classEnrollments.id })
		.from(classEnrollments)
		.where(
			and(
				eq(classEnrollments.classId, classId),
				eq(classEnrollments.studentId, studentId),
			),
		)
		.limit(1);

	if (!enrolled) {
		throw new SessionDomainError(
			"Santri yang dipilih tidak terdaftar sebagai anggota kelas pada pertemuan ini.",
		);
	}
}

async function hydrateSessionListItems(
	rows: Array<{
		id: number;
		classId: number | null;
		className: string | null;
		gradeLevel: number | null;
		termId: number | null;
		termName: string | null;
		termIsActive: boolean | null;
		classSubjectId: number | null;
		subjectId: number | null;
		subjectName: string | null;
		teacherId: string | null;
		teacherName: string | null;
		scheduleId: number | null;
		schedulePeriodNumber: number | null;
		scheduleStartTime: string | null;
		scheduleEndTime: string | null;
		sessionDate: string;
		meetingNo: number | null;
		sessionNotes: string | null;
		audioPath: string | null;
		audioMime: string | null;
		durationSec: number | null;
		status: TeachingSession["status"];
		approvedAt: Date | null;
		createdAt: Date;
		updatedAt: Date;
	}>,
): Promise<TeachingSessionListItem[]> {
	if (rows.length === 0) {
		return [];
	}

	const sessionIds = rows.map((row) => row.id);
	const classIds = Array.from(
		new Set(
			rows.map((row) => row.classId).filter((id): id is number => id !== null),
		),
	);

	const [enrollmentRows, attendanceRows, behaviorRows, topicRows] =
		await Promise.all([
			classIds.length > 0
				? db
						.select({
							classId: classEnrollments.classId,
							total: count(classEnrollments.id),
						})
						.from(classEnrollments)
						.where(inArray(classEnrollments.classId, classIds))
						.groupBy(classEnrollments.classId)
				: Promise.resolve([]),
			db
				.select({
					sessionId: attendanceRecords.sessionId,
					status: attendanceRecords.status,
					total: count(attendanceRecords.id),
				})
				.from(attendanceRecords)
				.where(inArray(attendanceRecords.sessionId, sessionIds))
				.groupBy(attendanceRecords.sessionId, attendanceRecords.status),
			db
				.select({
					sessionId: behaviorLogs.sessionId,
					sentiment: behaviorLogs.sentiment,
					total: count(behaviorLogs.id),
				})
				.from(behaviorLogs)
				.where(inArray(behaviorLogs.sessionId, sessionIds))
				.groupBy(behaviorLogs.sessionId, behaviorLogs.sentiment),
			db
				.select({
					sessionId: lessonTopics.sessionId,
					title: lessonTopics.title,
				})
				.from(lessonTopics)
				.where(inArray(lessonTopics.sessionId, sessionIds))
				.orderBy(asc(lessonTopics.createdAt), asc(lessonTopics.id)),
		]);

	const enrollmentCountByClass = new Map<number, number>();
	for (const row of enrollmentRows) {
		enrollmentCountByClass.set(row.classId, Number(row.total));
	}

	const attendanceBySession = new Map<number, SessionAttendanceSummary>();
	for (const row of rows) {
		const totalEnrolled =
			row.classId !== null ? (enrollmentCountByClass.get(row.classId) ?? 0) : 0;
		attendanceBySession.set(
			row.id,
			createEmptyAttendanceSummary(totalEnrolled),
		);
	}

	for (const row of attendanceRows) {
		const summary = attendanceBySession.get(row.sessionId);
		if (!summary) {
			continue;
		}
		const n = Number(row.total);
		if (row.status === "present") summary.present += n;
		else if (row.status === "sick") summary.sick += n;
		else if (row.status === "permission") summary.permission += n;
		else if (row.status === "absent") summary.absent += n;
		else if (row.status === "late") summary.late += n;
	}

	for (const summary of attendanceBySession.values()) {
		const recorded =
			summary.present +
			summary.sick +
			summary.permission +
			summary.absent +
			summary.late;
		summary.unmentioned = Math.max(0, summary.totalEnrolled - recorded);
	}

	const behaviorCounts = new Map<
		number,
		{ positive: number; negative: number; neutral: number }
	>();
	for (const row of behaviorRows) {
		if (row.sessionId === null) continue;
		const entry = behaviorCounts.get(row.sessionId) ?? {
			positive: 0,
			negative: 0,
			neutral: 0,
		};
		const n = Number(row.total);
		if (row.sentiment === "positive") entry.positive += n;
		else if (row.sentiment === "negative") entry.negative += n;
		else entry.neutral += n;
		behaviorCounts.set(row.sessionId, entry);
	}

	const topicTitlesBySession = new Map<number, string[]>();
	for (const row of topicRows) {
		if (row.sessionId === null) continue;
		const list = topicTitlesBySession.get(row.sessionId) ?? [];
		list.push(row.title);
		topicTitlesBySession.set(row.sessionId, list);
	}

	return rows.map((row) => {
		const behavior = behaviorCounts.get(row.id) ?? {
			positive: 0,
			negative: 0,
			neutral: 0,
		};
		const topicTitles = topicTitlesBySession.get(row.id) ?? [];
		const hasScheduleTime =
			row.scheduleId !== null &&
			(row.schedulePeriodNumber !== null ||
				(row.scheduleStartTime !== null && row.scheduleEndTime !== null));

		return {
			id: row.id,
			classId: row.classId,
			className: row.className ?? "Kelas Terhapus",
			gradeLevel: row.gradeLevel ?? 0,
			termId: row.termId ?? 0,
			termName: row.termName ?? "-",
			termIsActive: Boolean(row.termIsActive),
			classSubjectId: row.classSubjectId,
			subjectId: row.subjectId ?? 0,
			subjectName: row.subjectName ?? "Mapel Terhapus",
			teacherId: row.teacherId,
			teacherName: row.teacherName ?? null,
			scheduleId: row.scheduleId,
			scheduleLabel: hasScheduleTime
				? formatScheduleTimeLabel({
						periodNumber: row.schedulePeriodNumber,
						startTime: row.scheduleStartTime,
						endTime: row.scheduleEndTime,
					})
				: null,
			scheduleStartTime: row.scheduleStartTime ?? null,
			scheduleEndTime: row.scheduleEndTime ?? null,
			sessionDate: row.sessionDate,
			meetingNo: row.meetingNo,
			sessionNotes: row.sessionNotes ?? null,
			hasAudio: row.audioPath !== null,
			audioMime: row.audioMime ?? null,
			durationSec: row.durationSec ?? null,
			status: row.status,
			approvedAt: row.approvedAt ?? null,
			createdAt: row.createdAt,
			updatedAt: row.updatedAt,
			attendance:
				attendanceBySession.get(row.id) ?? createEmptyAttendanceSummary(0),
			behaviorPositiveCount: behavior.positive,
			behaviorNegativeCount: behavior.negative,
			behaviorNeutralCount: behavior.neutral,
			topicCount: topicTitles.length,
			topicTitles,
		};
	});
}

function buildSessionBaseSelect() {
	return db
		.select({
			id: teachingSessions.id,
			classId: teachingSessions.classId,
			className: classes.name,
			gradeLevel: classes.gradeLevel,
			termId: classes.termId,
			termName: academicTerms.name,
			termIsActive: academicTerms.isActive,
			classSubjectId: teachingSessions.classSubjectId,
			subjectId: classSubjects.subjectId,
			subjectName: subjects.name,
			teacherId: teachingSessions.teacherId,
			teacherName: user.name,
			scheduleId: teachingSessions.scheduleId,
			schedulePeriodNumber: classSchedules.periodNumber,
			scheduleStartTime: classSchedules.startTime,
			scheduleEndTime: classSchedules.endTime,
			sessionDate: teachingSessions.sessionDate,
			meetingNo: teachingSessions.meetingNo,
			sessionNotes: teachingSessions.sessionNotes,
			audioPath: teachingSessions.audioPath,
			audioMime: teachingSessions.audioMime,
			durationSec: teachingSessions.durationSec,
			status: teachingSessions.status,
			approvedAt: teachingSessions.approvedAt,
			createdAt: teachingSessions.createdAt,
			updatedAt: teachingSessions.updatedAt,
		})
		.from(teachingSessions)
		.leftJoin(classes, eq(teachingSessions.classId, classes.id))
		.leftJoin(academicTerms, eq(classes.termId, academicTerms.id))
		.leftJoin(
			classSubjects,
			eq(teachingSessions.classSubjectId, classSubjects.id),
		)
		.leftJoin(subjects, eq(classSubjects.subjectId, subjects.id))
		.leftJoin(user, eq(teachingSessions.teacherId, user.id))
		.leftJoin(
			classSchedules,
			eq(teachingSessions.scheduleId, classSchedules.id),
		);
}

/**
 * Mengambil ringkasan pertemuan mengajar Guru: jadwal hari ini (dengan status sesi),
 * opsi mapel kelas yang dapat dibuka, dan riwayat sesi milik guru/mapel ampuannya.
 */
export async function getTeacherSessionsOverviewData(
	actor: SessionActor,
): Promise<TeacherSessionsOverviewData> {
	const todayDate = getTodayDateString();
	const todayDayOfWeek = getCurrentIsoDayOfWeek();
	const defaultTeacher = alias(user, "sess_ov_default_teacher");
	const overrideTeacher = alias(user, "sess_ov_override_teacher");

	const [
		termRows,
		allClassSubjects,
		overrideClassSubjectRows,
		todayScheduleRows,
		todaySessionsForTeacher,
		enrollmentCountRows,
		sessionRows,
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
		db
			.select({ classSubjectId: classSchedules.classSubjectId })
			.from(classSchedules)
			.where(eq(classSchedules.teacherId, actor.id)),
		db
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
			)
			.where(
				and(
					eq(classSchedules.dayOfWeek, todayDayOfWeek),
					sql`coalesce(${classSchedules.teacherId}, ${classSubjects.teacherId}) = ${actor.id}`,
				),
			)
			.orderBy(
				desc(academicTerms.isActive),
				sql`coalesce(${classSchedules.periodNumber}, 999) asc`,
				sql`coalesce(${classSchedules.startTime}, '99:99') asc`,
				asc(classes.gradeLevel),
				asc(classes.name),
			),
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
				classId: classEnrollments.classId,
				total: count(classEnrollments.id),
			})
			.from(classEnrollments)
			.groupBy(classEnrollments.classId),
		buildSessionBaseSelect()
			.where(
				or(
					eq(teachingSessions.teacherId, actor.id),
					eq(classSubjects.teacherId, actor.id),
				),
			)
			.orderBy(desc(teachingSessions.sessionDate), desc(teachingSessions.id)),
	]);

	const activeTerm = termRows.find((term) => term.isActive) ?? null;

	const overrideClassSubjectIds = new Set(
		overrideClassSubjectRows.map((row) => row.classSubjectId),
	);

	const availableClassSubjects: ScheduleClassSubjectOption[] = allClassSubjects
		.filter(
			(item) =>
				isAdminRole(actor.role) ||
				item.teacherId === actor.id ||
				overrideClassSubjectIds.has(item.id),
		)
		.map((item) => ({
			...item,
			teacherName: item.teacherName ?? null,
		}));

	const enrollmentByClass = new Map<number, number>();
	for (const row of enrollmentCountRows) {
		enrollmentByClass.set(row.classId, Number(row.total));
	}

	const sessionByScheduleId = new Map<
		number,
		{ id: number; status: TeachingSession["status"] }
	>();
	for (const row of todaySessionsForTeacher) {
		if (row.scheduleId !== null) {
			sessionByScheduleId.set(row.scheduleId, {
				id: row.id,
				status: row.status,
			});
		}
	}

	const filteredTodaySchedules = activeTerm
		? todayScheduleRows.filter((item) => item.termId === activeTerm.id)
		: todayScheduleRows;

	const todaySchedules: TeacherTodayScheduleWithSession[] =
		filteredTodaySchedules.map((row) => {
			const existing = sessionByScheduleId.get(row.id) ?? null;
			return {
				...row,
				defaultTeacherName: row.defaultTeacherName ?? null,
				overrideTeacherName: row.overrideTeacherName ?? null,
				effectiveTeacherId: row.overrideTeacherId ?? row.defaultTeacherId,
				effectiveTeacherName:
					row.overrideTeacherName ?? row.defaultTeacherName ?? null,
				isTeacherOverride: row.overrideTeacherId !== null,
				enrollmentCount: enrollmentByClass.get(row.classId) ?? 0,
				todaySessionId: existing?.id ?? null,
				todaySessionStatus: existing?.status ?? null,
			};
		});

	const sessions = await hydrateSessionListItems(sessionRows);

	return {
		activeTerm,
		terms: termRows,
		todayDate,
		todayDayOfWeek,
		todaySchedules,
		availableClassSubjects,
		sessions,
	};
}

/**
 * Mengambil seluruh jurnal pertemuan lintas guru dan kelas untuk monitoring Area Admin.
 */
export async function getAdminSessionsOverviewData(): Promise<AdminSessionsOverviewData> {
	const [termRows, classRows, teachers, sessionRows] = await Promise.all([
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
		listAssignableTeachers(),
		buildSessionBaseSelect().orderBy(
			desc(teachingSessions.sessionDate),
			desc(teachingSessions.id),
		),
	]);

	const sessions = await hydrateSessionListItems(sessionRows);

	return {
		activeTerm: termRows.find((term) => term.isActive) ?? null,
		terms: termRows,
		classes: classRows,
		teachers,
		sessions,
	};
}

/**
 * Mengambil ringkasan jumlah pertemuan mengajar untuk Dashboard Admin.
 */
export async function countTeachingSessionsSummaryRecord(): Promise<{
	totalSessions: number;
	activeTermSessions: number;
	approvedSessions: number;
}> {
	const [totalRows, activeRows, approvedRows] = await Promise.all([
		db.select({ total: count(teachingSessions.id) }).from(teachingSessions),
		db
			.select({ total: count(teachingSessions.id) })
			.from(teachingSessions)
			.innerJoin(classes, eq(teachingSessions.classId, classes.id))
			.innerJoin(academicTerms, eq(classes.termId, academicTerms.id))
			.where(eq(academicTerms.isActive, true)),
		db
			.select({ total: count(teachingSessions.id) })
			.from(teachingSessions)
			.where(eq(teachingSessions.status, "approved")),
	]);

	return {
		totalSessions: Number(totalRows[0]?.total ?? 0),
		activeTermSessions: Number(activeRows[0]?.total ?? 0),
		approvedSessions: Number(approvedRows[0]?.total ?? 0),
	};
}

/**
 * Mengambil detail lengkap satu pertemuan mengajar beserta daftar absensi, catatan akhlak, dan materi.
 */
export async function getTeachingSessionDetailData(
	sessionId: number,
	actor: SessionActor,
): Promise<TeachingSessionDetailData | null> {
	const access = await assertCanAccessSession(db, actor, sessionId, "read");
	if (!access) {
		return null;
	}

	const sessionRows = await buildSessionBaseSelect()
		.where(eq(teachingSessions.id, sessionId))
		.limit(1);

	const hydrated = await hydrateSessionListItems(sessionRows);
	const session = hydrated[0];
	if (!session) {
		return null;
	}

	const [enrolledRows, attendanceRowsRaw, behaviorRowsRaw, topicRowsRaw] =
		await Promise.all([
			session.classId !== null
				? db
						.select({
							studentId: classEnrollments.studentId,
							studentName: students.fullName,
							studentGender: students.gender,
							studentIsMaLoncatan: students.isMaLoncatan,
							rollNumber: classEnrollments.rollNumber,
						})
						.from(classEnrollments)
						.innerJoin(students, eq(classEnrollments.studentId, students.id))
						.where(eq(classEnrollments.classId, session.classId))
						.orderBy(
							sql`coalesce(${classEnrollments.rollNumber}, 999999) asc`,
							asc(students.fullName),
							asc(classEnrollments.id),
						)
				: Promise.resolve([]),
			db
				.select({
					id: attendanceRecords.id,
					studentId: attendanceRecords.studentId,
					status: attendanceRecords.status,
					source: attendanceRecords.source,
					isVerified: attendanceRecords.isVerified,
				})
				.from(attendanceRecords)
				.where(eq(attendanceRecords.sessionId, sessionId)),
			db
				.select({
					id: behaviorLogs.id,
					sessionId: behaviorLogs.sessionId,
					classId: behaviorLogs.classId,
					studentId: behaviorLogs.studentId,
					studentName: students.fullName,
					sentiment: behaviorLogs.sentiment,
					category: behaviorLogs.category,
					scoreDelta: behaviorLogs.scoreDelta,
					description: behaviorLogs.description,
					source: behaviorLogs.source,
					isVerified: behaviorLogs.isVerified,
					createdAt: behaviorLogs.createdAt,
					updatedAt: behaviorLogs.updatedAt,
				})
				.from(behaviorLogs)
				.innerJoin(students, eq(behaviorLogs.studentId, students.id))
				.where(eq(behaviorLogs.sessionId, sessionId))
				.orderBy(desc(behaviorLogs.createdAt), desc(behaviorLogs.id)),
			db
				.select()
				.from(lessonTopics)
				.where(eq(lessonTopics.sessionId, sessionId))
				.orderBy(asc(lessonTopics.createdAt), asc(lessonTopics.id)),
		]);

	const attendanceByStudent = new Map(
		attendanceRowsRaw.map((row) => [row.studentId, row]),
	);
	const rollByStudent = new Map<number, number | null>(
		enrolledRows.map((row) => [row.studentId, row.rollNumber]),
	);

	const attendanceRows: SessionAttendanceRow[] = enrolledRows.map((row) => {
		const rec = attendanceByStudent.get(row.studentId);
		return {
			studentId: row.studentId,
			studentName: row.studentName,
			studentGender: row.studentGender,
			studentIsMaLoncatan: row.studentIsMaLoncatan,
			rollNumber: row.rollNumber,
			recordId: rec?.id ?? null,
			status: rec?.status ?? "unmentioned",
			source: rec?.source ?? "manual",
			isVerified: rec?.isVerified ?? false,
		};
	});

	const behaviorItems: SessionBehaviorItem[] = behaviorRowsRaw.map((row) => ({
		...row,
		rollNumber: rollByStudent.get(row.studentId) ?? null,
	}));

	const topicIds = topicRowsRaw.map((topic) => topic.id);
	const questionCountRows =
		topicIds.length > 0
			? await db
					.select({
						sourceTopicId: questionBank.sourceTopicId,
						total: count(questionBank.id),
					})
					.from(questionBank)
					.where(inArray(questionBank.sourceTopicId, topicIds))
					.groupBy(questionBank.sourceTopicId)
			: [];

	const questionCountByTopic = new Map<number, number>();
	for (const row of questionCountRows) {
		if (row.sourceTopicId !== null) {
			questionCountByTopic.set(row.sourceTopicId, Number(row.total));
		}
	}

	const topicItems: SessionTopicItem[] = topicRowsRaw.map((topic) => ({
		id: topic.id,
		sessionId: topic.sessionId,
		classId: topic.classId,
		subjectId: topic.subjectId,
		title: topic.title,
		description: topic.description,
		keyConceptsJson: topic.keyConceptsJson,
		examplesJson: topic.examplesJson,
		homeworkNote: topic.homeworkNote ?? null,
		isVerified: topic.isVerified,
		questionCount: questionCountByTopic.get(topic.id) ?? 0,
		createdAt: topic.createdAt,
		updatedAt: topic.updatedAt,
	}));

	return {
		session,
		canEdit: access.canEdit,
		audioAccess: null,
		audioAccessError: null,
		attendanceRows,
		behaviorLogs: behaviorItems,
		lessonTopics: topicItems,
	};
}

/**
 * Membuka sesi pertemuan mengajar baru (manual tanpa wajib file audio pada Tahap 1A).
 */
export async function createTeachingSessionRecord(
	input: CreateTeachingSessionInput,
	actor: SessionActor,
): Promise<TeachingSession> {
	const scheduleId = input.scheduleId ?? null;

	return db.transaction(async (tx) => {
		const target = await assertCanStartClassSubjectSession(
			tx,
			actor,
			input.classSubjectId,
			scheduleId,
		);

		if (scheduleId !== null) {
			const [existing] = await tx
				.select({ id: teachingSessions.id })
				.from(teachingSessions)
				.where(
					and(
						eq(teachingSessions.scheduleId, scheduleId),
						eq(teachingSessions.sessionDate, input.sessionDate),
					),
				)
				.limit(1);

			if (existing) {
				throw new SessionDomainError(
					"Pertemuan untuk slot jadwal dan tanggal ini sudah dibuat. Silakan buka jurnal yang sudah ada.",
				);
			}
		}

		let nextMeetingNo = input.meetingNo ?? null;
		if (nextMeetingNo === null) {
			const [maxRow] = await tx
				.select({ maxNo: max(teachingSessions.meetingNo) })
				.from(teachingSessions)
				.where(eq(teachingSessions.classSubjectId, target.classSubjectId));
			nextMeetingNo = Number(maxRow?.maxNo ?? 0) + 1;
		}

		const [created] = await tx
			.insert(teachingSessions)
			.values({
				classId: target.classId,
				classSubjectId: target.classSubjectId,
				teacherId: actor.id,
				scheduleId,
				sessionDate: input.sessionDate,
				meetingNo: nextMeetingNo,
				sessionNotes: normalizeOptionalText(input.sessionNotes),
				audioPath: null,
				audioMime: null,
				status: "needs_review",
			})
			.returning();

		if (!created) {
			throw new Error("Gagal membuat pertemuan mengajar baru.");
		}

		return created;
	});
}

/**
 * Memperbarui tanggal, nomor pertemuan, atau catatan umum sesi yang belum disahkan.
 */
export async function updateTeachingSessionMetaRecord(
	input: UpdateTeachingSessionMetaInput,
	actor: SessionActor,
): Promise<TeachingSession | null> {
	return db.transaction(async (tx) => {
		const access = await assertCanAccessSession(tx, actor, input.id, "write");
		if (!access) {
			return null;
		}

		if (access.status === "approved") {
			throw new SessionDomainError(
				"Buka kembali pertemuan terlebih dahulu sebelum mengubah informasi sesi.",
			);
		}

		const [updated] = await tx
			.update(teachingSessions)
			.set({
				sessionDate: input.sessionDate,
				meetingNo: input.meetingNo,
				sessionNotes: normalizeOptionalText(input.sessionNotes),
			})
			.where(eq(teachingSessions.id, input.id))
			.returning();

		return updated ?? null;
	});
}

/**
 * Mengesahkan pertemuan mengajar dan menandai seluruh absensi, akhlak, serta materi
 * pada sesi tersebut sebagai terverifikasi.
 */
export async function approveTeachingSessionRecord(
	sessionId: number,
	actor: SessionActor,
): Promise<TeachingSession | null> {
	return db.transaction(async (tx) => {
		const access = await assertCanAccessSession(tx, actor, sessionId, "write");
		if (!access) {
			return null;
		}

		const [updated] = await tx
			.update(teachingSessions)
			.set({
				status: "approved",
				approvedAt: new Date(),
			})
			.where(eq(teachingSessions.id, sessionId))
			.returning();

		await Promise.all([
			tx
				.update(attendanceRecords)
				.set({ isVerified: true })
				.where(eq(attendanceRecords.sessionId, sessionId)),
			tx
				.update(behaviorLogs)
				.set({ isVerified: true })
				.where(eq(behaviorLogs.sessionId, sessionId)),
			tx
				.update(lessonTopics)
				.set({ isVerified: true })
				.where(eq(lessonTopics.sessionId, sessionId)),
		]);

		return updated ?? null;
	});
}

/**
 * Membuka kembali sesi yang sudah disahkan agar dapat disunting kembali oleh guru/admin.
 */
export async function reopenTeachingSessionRecord(
	sessionId: number,
	actor: SessionActor,
): Promise<TeachingSession | null> {
	return db.transaction(async (tx) => {
		const access = await assertCanAccessSession(tx, actor, sessionId, "write");
		if (!access) {
			return null;
		}

		const [updated] = await tx
			.update(teachingSessions)
			.set({
				status: "needs_review",
				approvedAt: null,
			})
			.where(eq(teachingSessions.id, sessionId))
			.returning();

		return updated ?? null;
	});
}

/**
 * Menghapus draf pertemuan mengajar beserta absensi, catatan akhlak, dan materinya
 * jika belum disahkan dan materinya belum terpakai di Bank Soal.
 */
export async function deleteTeachingSessionRecord(
	sessionId: number,
	actor: SessionActor,
): Promise<{ deleted: boolean; reason?: "not_found" }> {
	return db.transaction(async (tx) => {
		const access = await assertCanAccessSession(tx, actor, sessionId, "write");
		if (!access) {
			return { deleted: false, reason: "not_found" };
		}

		if (access.status === "approved") {
			throw new SessionDomainError(
				"Pertemuan yang sudah disahkan tidak dapat langsung dihapus. Buka kembali terlebih dahulu bila benar-benar ingin menghapus.",
			);
		}

		if (access.audioPath !== null) {
			throw new SessionDomainError(
				"Pertemuan ini masih memiliki rekaman suara tersimpan. Hapus rekaman suara terlebih dahulu jika ingin menghapus draf pertemuan.",
			);
		}

		const sessionTopics = await tx
			.select({ id: lessonTopics.id })
			.from(lessonTopics)
			.where(eq(lessonTopics.sessionId, sessionId));

		if (sessionTopics.length > 0) {
			const topicIds = sessionTopics.map((topic) => topic.id);
			const [usedQuestion] = await tx
				.select({ id: questionBank.id })
				.from(questionBank)
				.where(inArray(questionBank.sourceTopicId, topicIds))
				.limit(1);

			if (usedQuestion) {
				throw new SessionDomainError(
					"Pertemuan tidak dapat dihapus karena materinya sudah digunakan pada Bank Soal.",
				);
			}
		}

		await tx.delete(behaviorLogs).where(eq(behaviorLogs.sessionId, sessionId));
		await tx.delete(lessonTopics).where(eq(lessonTopics.sessionId, sessionId));

		const deletedRows = await tx
			.delete(teachingSessions)
			.where(eq(teachingSessions.id, sessionId))
			.returning({ id: teachingSessions.id });

		return { deleted: deletedRows.length > 0 };
	});
}

/**
 * Menyimpan absensi santri secara batch (upsert) untuk satu pertemuan mengajar.
 */
export async function saveSessionAttendanceRecord(
	input: SaveSessionAttendanceInput,
	actor: SessionActor,
): Promise<{ savedCount: number }> {
	return db.transaction(async (tx) => {
		const access = await assertCanAccessSession(
			tx,
			actor,
			input.sessionId,
			"write",
		);
		if (!access) {
			throw new SessionDomainError("Pertemuan mengajar tidak ditemukan.");
		}

		if (access.status === "approved") {
			throw new SessionDomainError(
				"Pertemuan sudah disahkan. Buka kembali pertemuan untuk mengubah absensi.",
			);
		}

		if (access.classId === null) {
			throw new SessionDomainError(
				"Pertemuan ini tidak lagi terhubung ke data kelas yang valid.",
			);
		}

		const enrolledRows = await tx
			.select({ studentId: classEnrollments.studentId })
			.from(classEnrollments)
			.where(eq(classEnrollments.classId, access.classId));

		const enrolledIdSet = new Set(enrolledRows.map((row) => row.studentId));
		const dedupedByStudent = new Map<
			number,
			SaveSessionAttendanceInput["records"][number]["status"]
		>();

		for (const item of input.records) {
			if (!enrolledIdSet.has(item.studentId)) {
				throw new SessionDomainError(
					"Terdapat santri yang tidak terdaftar di kelas pada pertemuan ini.",
				);
			}
			dedupedByStudent.set(item.studentId, item.status);
		}

		const entries = Array.from(dedupedByStudent.entries());
		if (entries.length === 0) {
			return { savedCount: 0 };
		}

		await tx
			.insert(attendanceRecords)
			.values(
				entries.map(([studentId, status]) => ({
					sessionId: input.sessionId,
					studentId,
					status,
					source: "manual" as const,
					isVerified: true,
				})),
			)
			.onConflictDoUpdate({
				target: [attendanceRecords.sessionId, attendanceRecords.studentId],
				set: {
					status: sql`excluded.status`,
					source: "manual",
					isVerified: true,
					updatedAt: new Date(),
				},
			});

		return { savedCount: entries.length };
	});
}

/**
 * Menambahkan catatan akhlak/adab santri pada pertemuan mengajar.
 */
export async function createBehaviorLogRecord(
	input: CreateBehaviorLogInput,
	actor: SessionActor,
): Promise<SessionBehaviorItem> {
	return db.transaction(async (tx) => {
		const access = await assertCanAccessSession(
			tx,
			actor,
			input.sessionId,
			"write",
		);
		if (!access) {
			throw new SessionDomainError("Pertemuan mengajar tidak ditemukan.");
		}

		if (access.status === "approved") {
			throw new SessionDomainError(
				"Pertemuan sudah disahkan. Buka kembali pertemuan untuk menambah catatan akhlak.",
			);
		}

		if (access.classId === null) {
			throw new SessionDomainError(
				"Pertemuan ini tidak terhubung ke kelas yang valid.",
			);
		}

		await assertStudentEnrolledInClass(tx, access.classId, input.studentId);

		const [created] = await tx
			.insert(behaviorLogs)
			.values({
				sessionId: input.sessionId,
				classId: access.classId,
				studentId: input.studentId,
				sentiment: input.sentiment,
				category: input.category,
				scoreDelta: input.scoreDelta,
				description: input.description.trim(),
				source: "manual",
				isVerified: true,
			})
			.returning();

		if (!created) {
			throw new Error("Gagal menyimpan catatan akhlak baru.");
		}

		const [studentRow] = await tx
			.select({ fullName: students.fullName })
			.from(students)
			.where(eq(students.id, created.studentId))
			.limit(1);

		return {
			id: created.id,
			sessionId: created.sessionId,
			classId: created.classId,
			studentId: created.studentId,
			studentName: studentRow?.fullName ?? "Santri",
			rollNumber: null,
			sentiment: created.sentiment,
			category: created.category,
			scoreDelta: created.scoreDelta,
			description: created.description,
			source: created.source,
			isVerified: created.isVerified,
			createdAt: created.createdAt,
			updatedAt: created.updatedAt,
		};
	});
}

/**
 * Memperbarui catatan akhlak/adab santri pada pertemuan mengajar.
 */
export async function updateBehaviorLogRecord(
	input: UpdateBehaviorLogInput,
	actor: SessionActor,
): Promise<boolean> {
	return db.transaction(async (tx) => {
		const access = await assertCanAccessSession(
			tx,
			actor,
			input.sessionId,
			"write",
		);
		if (!access) {
			throw new SessionDomainError("Pertemuan mengajar tidak ditemukan.");
		}

		if (access.status === "approved") {
			throw new SessionDomainError(
				"Pertemuan sudah disahkan. Buka kembali pertemuan untuk mengubah catatan akhlak.",
			);
		}

		if (access.classId === null) {
			throw new SessionDomainError(
				"Pertemuan ini tidak terhubung ke kelas yang valid.",
			);
		}

		await assertStudentEnrolledInClass(tx, access.classId, input.studentId);

		const updated = await tx
			.update(behaviorLogs)
			.set({
				studentId: input.studentId,
				sentiment: input.sentiment,
				category: input.category,
				scoreDelta: input.scoreDelta,
				description: input.description.trim(),
				source: "manual",
				isVerified: true,
			})
			.where(
				and(
					eq(behaviorLogs.id, input.id),
					eq(behaviorLogs.sessionId, input.sessionId),
				),
			)
			.returning({ id: behaviorLogs.id });

		return updated.length > 0;
	});
}

/**
 * Menghapus catatan akhlak/adab santri dari pertemuan mengajar.
 */
export async function deleteBehaviorLogRecord(
	id: number,
	sessionId: number,
	actor: SessionActor,
): Promise<boolean> {
	return db.transaction(async (tx) => {
		const access = await assertCanAccessSession(tx, actor, sessionId, "write");
		if (!access) {
			throw new SessionDomainError("Pertemuan mengajar tidak ditemukan.");
		}

		if (access.status === "approved") {
			throw new SessionDomainError(
				"Pertemuan sudah disahkan. Buka kembali pertemuan untuk menghapus catatan akhlak.",
			);
		}

		const deleted = await tx
			.delete(behaviorLogs)
			.where(
				and(eq(behaviorLogs.id, id), eq(behaviorLogs.sessionId, sessionId)),
			)
			.returning({ id: behaviorLogs.id });

		return deleted.length > 0;
	});
}

/**
 * Menambahkan deskripsi materi ajar (termasuk istilah Arab, contoh ayat, dan PR) ke pertemuan.
 */
export async function createLessonTopicRecord(
	input: CreateLessonTopicInput,
	actor: SessionActor,
): Promise<LessonTopic> {
	return db.transaction(async (tx) => {
		const access = await assertCanAccessSession(
			tx,
			actor,
			input.sessionId,
			"write",
		);
		if (!access) {
			throw new SessionDomainError("Pertemuan mengajar tidak ditemukan.");
		}

		if (access.status === "approved") {
			throw new SessionDomainError(
				"Pertemuan sudah disahkan. Buka kembali pertemuan untuk menambah materi ajar.",
			);
		}

		if (access.classId === null || access.subjectId === null) {
			throw new SessionDomainError(
				"Pertemuan ini tidak terhubung ke kelas dan mata pelajaran yang valid.",
			);
		}

		const [created] = await tx
			.insert(lessonTopics)
			.values({
				sessionId: input.sessionId,
				classId: access.classId,
				subjectId: access.subjectId,
				title: input.title.trim(),
				description: input.description.trim(),
				keyConceptsJson: input.keyConceptsJson,
				examplesJson: input.examplesJson,
				homeworkNote: normalizeOptionalText(input.homeworkNote),
				isVerified: true,
			})
			.returning();

		if (!created) {
			throw new Error("Gagal menyimpan materi ajar baru.");
		}

		return created;
	});
}

/**
 * Memperbarui deskripsi materi ajar pada pertemuan mengajar.
 */
export async function updateLessonTopicRecord(
	input: UpdateLessonTopicInput,
	actor: SessionActor,
): Promise<boolean> {
	return db.transaction(async (tx) => {
		const access = await assertCanAccessSession(
			tx,
			actor,
			input.sessionId,
			"write",
		);
		if (!access) {
			throw new SessionDomainError("Pertemuan mengajar tidak ditemukan.");
		}

		if (access.status === "approved") {
			throw new SessionDomainError(
				"Pertemuan sudah disahkan. Buka kembali pertemuan untuk mengubah materi ajar.",
			);
		}

		const updated = await tx
			.update(lessonTopics)
			.set({
				title: input.title.trim(),
				description: input.description.trim(),
				keyConceptsJson: input.keyConceptsJson,
				examplesJson: input.examplesJson,
				homeworkNote: normalizeOptionalText(input.homeworkNote),
				isVerified: true,
			})
			.where(
				and(
					eq(lessonTopics.id, input.id),
					eq(lessonTopics.sessionId, input.sessionId),
				),
			)
			.returning({ id: lessonTopics.id });

		return updated.length > 0;
	});
}

/**
 * Menghapus materi ajar dari pertemuan jika belum dipakai pada Bank Soal.
 */
export async function deleteLessonTopicRecord(
	id: number,
	sessionId: number,
	actor: SessionActor,
): Promise<{ deleted: boolean; reason?: "not_found" | "used_in_questions" }> {
	return db.transaction(async (tx) => {
		const access = await assertCanAccessSession(tx, actor, sessionId, "write");
		if (!access) {
			throw new SessionDomainError("Pertemuan mengajar tidak ditemukan.");
		}

		if (access.status === "approved") {
			throw new SessionDomainError(
				"Pertemuan sudah disahkan. Buka kembali pertemuan untuk menghapus materi ajar.",
			);
		}

		const [usedQuestion] = await tx
			.select({ id: questionBank.id })
			.from(questionBank)
			.where(eq(questionBank.sourceTopicId, id))
			.limit(1);

		if (usedQuestion) {
			return { deleted: false, reason: "used_in_questions" };
		}

		const deleted = await tx
			.delete(lessonTopics)
			.where(
				and(eq(lessonTopics.id, id), eq(lessonTopics.sessionId, sessionId)),
			)
			.returning({ id: lessonTopics.id });

		return {
			deleted: deleted.length > 0,
			reason: deleted.length > 0 ? undefined : "not_found",
		};
	});
}

export interface SessionAudioDbRecord {
	id: number;
	status: TeachingSession["status"];
	canEdit: boolean;
	audioPath: string | null;
	audioMime: string | null;
	durationSec: number | null;
}

/**
 * Mengambil metadata berkas audio milik sebuah pertemuan setelah memvalidasi izin baca/tulis.
 */
export async function getSessionAudioRecord(
	sessionId: number,
	actor: SessionActor,
	mode: "read" | "write",
): Promise<SessionAudioDbRecord | null> {
	const access = await assertCanAccessSession(db, actor, sessionId, mode);
	if (!access) {
		return null;
	}

	return {
		id: access.id,
		status: access.status,
		canEdit: access.canEdit,
		audioPath: access.audioPath,
		audioMime: access.audioMime,
		durationSec: access.durationSec,
	};
}

/**
 * Menyimpan referensi berkas audio asli ke `teaching_sessions` secara atomik
 * (bersifat immutable: hanya bila `audio_path` masih null dan sesi belum disahkan).
 */
export async function attachSessionAudioRecord(
	input: {
		sessionId: number;
		audioPath: string;
		audioMime: string;
		durationSec: number | null;
	},
	actor: SessionActor,
): Promise<SessionAudioDbRecord | null> {
	return db.transaction(async (tx) => {
		const access = await assertCanAccessSession(
			tx,
			actor,
			input.sessionId,
			"write",
		);
		if (!access) {
			return null;
		}

		if (access.status === "approved") {
			throw new SessionDomainError(
				"Pertemuan sudah disahkan. Buka kembali pertemuan terlebih dahulu sebelum menyimpan rekaman suara.",
			);
		}

		if (access.audioPath !== null) {
			throw new SessionDomainError(
				"Pertemuan ini sudah memiliki rekaman suara permanen yang tidak dapat ditimpa.",
			);
		}

		const [updated] = await tx
			.update(teachingSessions)
			.set({
				audioPath: input.audioPath,
				audioMime: input.audioMime,
				durationSec: input.durationSec,
			})
			.where(
				and(
					eq(teachingSessions.id, input.sessionId),
					isNull(teachingSessions.audioPath),
					ne(teachingSessions.status, "approved"),
				),
			)
			.returning({
				id: teachingSessions.id,
				status: teachingSessions.status,
				audioPath: teachingSessions.audioPath,
				audioMime: teachingSessions.audioMime,
				durationSec: teachingSessions.durationSec,
			});

		if (!updated) {
			throw new SessionDomainError(
				"Rekaman suara tidak dapat disimpan karena pertemuan sudah memiliki rekaman atau sudah disahkan.",
			);
		}

		return {
			...updated,
			canEdit: access.canEdit,
		};
	});
}

/**
 * Menghapus referensi berkas audio pada `teaching_sessions` secara atomik
 * (hanya diizinkan saat sesi belum disahkan dan tidak sedang diproses).
 */
export async function clearSessionAudioRecord(
	input: {
		sessionId: number;
		expectedAudioPath: string;
	},
	actor: SessionActor,
): Promise<SessionAudioDbRecord | null> {
	return db.transaction(async (tx) => {
		const access = await assertCanAccessSession(
			tx,
			actor,
			input.sessionId,
			"write",
		);
		if (!access) {
			return null;
		}

		if (access.status === "approved") {
			throw new SessionDomainError(
				"Pertemuan sudah disahkan. Buka kembali pertemuan terlebih dahulu sebelum menghapus rekaman suara.",
			);
		}

		if (access.status === "processing") {
			throw new SessionDomainError(
				"Rekaman suara sedang diproses dan tidak dapat dihapus saat ini.",
			);
		}

		if (access.audioPath === null) {
			throw new SessionDomainError(
				"Pertemuan ini tidak memiliki rekaman suara untuk dihapus.",
			);
		}

		const [updated] = await tx
			.update(teachingSessions)
			.set({
				audioPath: null,
				audioMime: null,
				durationSec: null,
			})
			.where(
				and(
					eq(teachingSessions.id, input.sessionId),
					eq(teachingSessions.audioPath, input.expectedAudioPath),
					ne(teachingSessions.status, "approved"),
					ne(teachingSessions.status, "processing"),
				),
			)
			.returning({
				id: teachingSessions.id,
				status: teachingSessions.status,
				audioPath: teachingSessions.audioPath,
				audioMime: teachingSessions.audioMime,
				durationSec: teachingSessions.durationSec,
			});

		if (!updated) {
			throw new SessionDomainError(
				"Rekaman suara tidak dapat dihapus karena status pertemuan telah berubah.",
			);
		}

		return {
			...updated,
			canEdit: access.canEdit,
		};
	});
}
