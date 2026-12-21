import {
	approveTeachingSessionRecord,
	countTeachingSessionsSummaryRecord,
	createBehaviorLogRecord,
	createLessonTopicRecord,
	createTeachingSessionRecord,
	deleteBehaviorLogRecord,
	deleteLessonTopicRecord,
	deleteTeachingSessionRecord,
	getAdminSessionsOverviewData,
	getTeacherSessionsOverviewData,
	getTeachingSessionDetailData,
	reopenTeachingSessionRecord,
	resolveSessionConstraintError,
	type SessionActor,
	saveSessionAttendanceRecord,
	updateBehaviorLogRecord,
	updateLessonTopicRecord,
	updateTeachingSessionMetaRecord,
} from "#/db/repositories/teaching-sessions.repository.server";
import {
	ServiceError,
	throwIfDomainError,
} from "#/services/service-error.server";
import { getSessionAudioAccessService } from "#/services/session-audio.service.server";
import type {
	AdminSessionsOverviewData,
	LessonTopic,
	SessionBehaviorItem,
	TeacherSessionsOverviewData,
	TeachingSession,
	TeachingSessionDetailData,
} from "#/types";
import type {
	CreateBehaviorLogInput,
	CreateLessonTopicInput,
	CreateTeachingSessionInput,
	SaveSessionAttendanceInput,
	UpdateBehaviorLogInput,
	UpdateLessonTopicInput,
	UpdateTeachingSessionMetaInput,
} from "#/validation";

export async function getTeacherSessionsOverviewService(
	actor: SessionActor,
): Promise<TeacherSessionsOverviewData> {
	return getTeacherSessionsOverviewData(actor);
}

export async function getAdminSessionsOverviewService(): Promise<AdminSessionsOverviewData> {
	return getAdminSessionsOverviewData();
}

export async function countTeachingSessionsSummaryService(): Promise<{
	totalSessions: number;
	activeTermSessions: number;
	approvedSessions: number;
}> {
	return countTeachingSessionsSummaryRecord();
}

export async function getTeachingSessionDetailService(
	sessionId: number,
	actor: SessionActor,
): Promise<TeachingSessionDetailData | null> {
	try {
		const detail = await getTeachingSessionDetailData(sessionId, actor);
		if (!detail || !detail.session.hasAudio) {
			return detail;
		}

		const audioResult = await getSessionAudioAccessService(sessionId, actor);
		if (audioResult.ok) {
			return {
				...detail,
				audioAccess: audioResult.data,
				audioAccessError: null,
			};
		}

		return {
			...detail,
			audioAccess: null,
			audioAccessError: audioResult.error,
		};
	} catch (error) {
		throwIfDomainError(resolveSessionConstraintError(error), 403, "FORBIDDEN");
		throw error;
	}
}

export async function createTeachingSessionService(
	input: CreateTeachingSessionInput,
	actor: SessionActor,
): Promise<TeachingSession> {
	try {
		return await createTeachingSessionRecord(input, actor);
	} catch (error) {
		throwIfDomainError(resolveSessionConstraintError(error), 400);
		throw error;
	}
}

export async function updateTeachingSessionMetaService(
	input: UpdateTeachingSessionMetaInput,
	actor: SessionActor,
): Promise<TeachingSession> {
	try {
		const updated = await updateTeachingSessionMetaRecord(input, actor);
		if (!updated) {
			throw new ServiceError(
				"Pertemuan mengajar tidak ditemukan.",
				"NOT_FOUND",
				404,
			);
		}
		return updated;
	} catch (error) {
		throwIfDomainError(resolveSessionConstraintError(error), 400);
		throw error;
	}
}

export async function approveTeachingSessionService(
	sessionId: number,
	actor: SessionActor,
): Promise<TeachingSession> {
	try {
		const updated = await approveTeachingSessionRecord(sessionId, actor);
		if (!updated) {
			throw new ServiceError(
				"Pertemuan mengajar tidak ditemukan.",
				"NOT_FOUND",
				404,
			);
		}
		return updated;
	} catch (error) {
		throwIfDomainError(resolveSessionConstraintError(error), 400);
		throw error;
	}
}

export async function reopenTeachingSessionService(
	sessionId: number,
	actor: SessionActor,
): Promise<TeachingSession> {
	try {
		const updated = await reopenTeachingSessionRecord(sessionId, actor);
		if (!updated) {
			throw new ServiceError(
				"Pertemuan mengajar tidak ditemukan.",
				"NOT_FOUND",
				404,
			);
		}
		return updated;
	} catch (error) {
		throwIfDomainError(resolveSessionConstraintError(error), 400);
		throw error;
	}
}

export async function deleteTeachingSessionService(
	sessionId: number,
	actor: SessionActor,
): Promise<{ id: number }> {
	try {
		const result = await deleteTeachingSessionRecord(sessionId, actor);
		if (!result.deleted) {
			throw new ServiceError(
				"Pertemuan mengajar tidak ditemukan.",
				"NOT_FOUND",
				404,
			);
		}
		return { id: sessionId };
	} catch (error) {
		throwIfDomainError(resolveSessionConstraintError(error), 409);
		throw error;
	}
}

export async function saveSessionAttendanceService(
	input: SaveSessionAttendanceInput,
	actor: SessionActor,
): Promise<{ savedCount: number }> {
	try {
		return await saveSessionAttendanceRecord(input, actor);
	} catch (error) {
		throwIfDomainError(resolveSessionConstraintError(error), 400);
		throw error;
	}
}

export async function createBehaviorLogService(
	input: CreateBehaviorLogInput,
	actor: SessionActor,
): Promise<SessionBehaviorItem> {
	try {
		return await createBehaviorLogRecord(input, actor);
	} catch (error) {
		throwIfDomainError(resolveSessionConstraintError(error), 400);
		throw error;
	}
}

export async function updateBehaviorLogService(
	input: UpdateBehaviorLogInput,
	actor: SessionActor,
): Promise<{ id: number }> {
	try {
		const updated = await updateBehaviorLogRecord(input, actor);
		if (!updated) {
			throw new ServiceError(
				"Catatan akhlak tidak ditemukan pada pertemuan ini.",
				"NOT_FOUND",
				404,
			);
		}
		return { id: input.id };
	} catch (error) {
		throwIfDomainError(resolveSessionConstraintError(error), 400);
		throw error;
	}
}

export async function deleteBehaviorLogService(
	id: number,
	sessionId: number,
	actor: SessionActor,
): Promise<{ id: number }> {
	try {
		const deleted = await deleteBehaviorLogRecord(id, sessionId, actor);
		if (!deleted) {
			throw new ServiceError(
				"Catatan akhlak tidak ditemukan pada pertemuan ini.",
				"NOT_FOUND",
				404,
			);
		}
		return { id };
	} catch (error) {
		throwIfDomainError(resolveSessionConstraintError(error), 400);
		throw error;
	}
}

export async function createLessonTopicService(
	input: CreateLessonTopicInput,
	actor: SessionActor,
): Promise<LessonTopic> {
	try {
		return await createLessonTopicRecord(input, actor);
	} catch (error) {
		throwIfDomainError(resolveSessionConstraintError(error), 400);
		throw error;
	}
}

export async function updateLessonTopicService(
	input: UpdateLessonTopicInput,
	actor: SessionActor,
): Promise<{ id: number }> {
	try {
		const updated = await updateLessonTopicRecord(input, actor);
		if (!updated) {
			throw new ServiceError(
				"Materi ajar tidak ditemukan pada pertemuan ini.",
				"NOT_FOUND",
				404,
			);
		}
		return { id: input.id };
	} catch (error) {
		throwIfDomainError(resolveSessionConstraintError(error), 400);
		throw error;
	}
}

export async function deleteLessonTopicService(
	id: number,
	sessionId: number,
	actor: SessionActor,
): Promise<{ id: number }> {
	try {
		const result = await deleteLessonTopicRecord(id, sessionId, actor);
		if (!result.deleted) {
			if (result.reason === "used_in_questions") {
				throw new ServiceError(
					"Materi tidak dapat dihapus karena sudah digunakan sebagai sumber Bank Soal.",
					"USED_IN_QUESTIONS",
					409,
				);
			}
			throw new ServiceError(
				"Materi ajar tidak ditemukan pada pertemuan ini.",
				"NOT_FOUND",
				404,
			);
		}
		return { id };
	} catch (error) {
		throwIfDomainError(resolveSessionConstraintError(error), 400);
		throw error;
	}
}
