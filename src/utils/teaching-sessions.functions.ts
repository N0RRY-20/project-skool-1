import { createServerFn } from "@tanstack/react-start";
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
	saveSessionAttendanceRecord,
	updateBehaviorLogRecord,
	updateLessonTopicRecord,
	updateTeachingSessionMetaRecord,
} from "#/db/repositories/teaching-sessions.repository.server";
import {
	loggingMiddleware,
	requireAdminMiddleware,
	requireTeacherOrAdminMiddleware,
} from "#/middlewares";
import type {
	ActionResult,
	AdminSessionsOverviewData,
	LessonTopic,
	SessionBehaviorItem,
	TeacherSessionsOverviewData,
	TeachingSession,
	TeachingSessionDetailData,
} from "#/types";
import { handleServerError } from "#/utils/server-error.server";
import {
	behaviorLogIdSchema,
	createBehaviorLogSchema,
	createLessonTopicSchema,
	createTeachingSessionSchema,
	lessonTopicIdSchema,
	saveSessionAttendanceSchema,
	sessionIdSchema,
	updateBehaviorLogSchema,
	updateLessonTopicSchema,
	updateTeachingSessionMetaSchema,
} from "#/validation";

const SESSIONS_LOAD_ERROR =
	"Gagal memuat data pertemuan mengajar. Silakan coba lagi.";
const SESSIONS_SAVE_ERROR =
	"Terjadi kesalahan saat menyimpan data pertemuan. Silakan coba lagi.";
const SESSIONS_DELETE_ERROR =
	"Terjadi kesalahan saat menghapus data pertemuan. Silakan coba lagi.";

export const getTeacherSessionsOverviewFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.handler(async ({ context }): Promise<TeacherSessionsOverviewData> => {
		try {
			return await getTeacherSessionsOverviewData({
				id: context.user.id,
				role: context.user.role,
			});
		} catch (error) {
			handleServerError(
				"sessions:getTeacherSessionsOverviewFn",
				error,
				SESSIONS_LOAD_ERROR,
			);
		}
	});

export const getAdminSessionsOverviewFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(async (): Promise<AdminSessionsOverviewData> => {
		try {
			return await getAdminSessionsOverviewData();
		} catch (error) {
			handleServerError(
				"sessions:getAdminSessionsOverviewFn",
				error,
				SESSIONS_LOAD_ERROR,
			);
		}
	});

export const countTeachingSessionsSummaryFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(
		async (): Promise<{
			totalSessions: number;
			activeTermSessions: number;
			approvedSessions: number;
		}> => {
			try {
				return await countTeachingSessionsSummaryRecord();
			} catch (error) {
				handleServerError(
					"sessions:countTeachingSessionsSummaryFn",
					error,
					SESSIONS_LOAD_ERROR,
				);
			}
		},
	);

export const getTeachingSessionDetailFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(sessionIdSchema)
	.handler(
		async ({
			data,
			context,
		}): Promise<ActionResult<TeachingSessionDetailData | null>> => {
			try {
				const detail = await getTeachingSessionDetailData(data.id, {
					id: context.user.id,
					role: context.user.role,
				});
				return { success: true, data: detail };
			} catch (error) {
				const domainError = resolveSessionConstraintError(error);
				if (domainError) {
					return { success: false, error: domainError };
				}
				handleServerError(
					"sessions:getTeachingSessionDetailFn",
					error,
					SESSIONS_LOAD_ERROR,
				);
			}
		},
	);

export const createTeachingSessionFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(createTeachingSessionSchema)
	.handler(
		async ({ data, context }): Promise<ActionResult<TeachingSession>> => {
			try {
				const created = await createTeachingSessionRecord(data, {
					id: context.user.id,
					role: context.user.role,
				});
				return { success: true, data: created };
			} catch (error) {
				const domainError = resolveSessionConstraintError(error);
				if (domainError) {
					return { success: false, error: domainError };
				}
				handleServerError(
					"sessions:createTeachingSessionFn",
					error,
					SESSIONS_SAVE_ERROR,
				);
			}
		},
	);

export const updateTeachingSessionMetaFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(updateTeachingSessionMetaSchema)
	.handler(
		async ({ data, context }): Promise<ActionResult<TeachingSession>> => {
			try {
				const updated = await updateTeachingSessionMetaRecord(data, {
					id: context.user.id,
					role: context.user.role,
				});
				if (!updated) {
					return {
						success: false,
						error: "Pertemuan mengajar tidak ditemukan.",
					};
				}
				return { success: true, data: updated };
			} catch (error) {
				const domainError = resolveSessionConstraintError(error);
				if (domainError) {
					return { success: false, error: domainError };
				}
				handleServerError(
					"sessions:updateTeachingSessionMetaFn",
					error,
					SESSIONS_SAVE_ERROR,
				);
			}
		},
	);

export const approveTeachingSessionFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(sessionIdSchema)
	.handler(
		async ({ data, context }): Promise<ActionResult<TeachingSession>> => {
			try {
				const updated = await approveTeachingSessionRecord(data.id, {
					id: context.user.id,
					role: context.user.role,
				});
				if (!updated) {
					return {
						success: false,
						error: "Pertemuan mengajar tidak ditemukan.",
					};
				}
				return { success: true, data: updated };
			} catch (error) {
				const domainError = resolveSessionConstraintError(error);
				if (domainError) {
					return { success: false, error: domainError };
				}
				handleServerError(
					"sessions:approveTeachingSessionFn",
					error,
					SESSIONS_SAVE_ERROR,
				);
			}
		},
	);

export const reopenTeachingSessionFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(sessionIdSchema)
	.handler(
		async ({ data, context }): Promise<ActionResult<TeachingSession>> => {
			try {
				const updated = await reopenTeachingSessionRecord(data.id, {
					id: context.user.id,
					role: context.user.role,
				});
				if (!updated) {
					return {
						success: false,
						error: "Pertemuan mengajar tidak ditemukan.",
					};
				}
				return { success: true, data: updated };
			} catch (error) {
				const domainError = resolveSessionConstraintError(error);
				if (domainError) {
					return { success: false, error: domainError };
				}
				handleServerError(
					"sessions:reopenTeachingSessionFn",
					error,
					SESSIONS_SAVE_ERROR,
				);
			}
		},
	);

export const deleteTeachingSessionFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(sessionIdSchema)
	.handler(async ({ data, context }): Promise<ActionResult<{ id: number }>> => {
		try {
			const result = await deleteTeachingSessionRecord(data.id, {
				id: context.user.id,
				role: context.user.role,
			});
			if (!result.deleted) {
				return {
					success: false,
					error: "Pertemuan mengajar tidak ditemukan.",
				};
			}
			return { success: true, data: { id: data.id } };
		} catch (error) {
			const domainError = resolveSessionConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError(
				"sessions:deleteTeachingSessionFn",
				error,
				SESSIONS_DELETE_ERROR,
			);
		}
	});

export const saveSessionAttendanceFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(saveSessionAttendanceSchema)
	.handler(
		async ({
			data,
			context,
		}): Promise<ActionResult<{ savedCount: number }>> => {
			try {
				const result = await saveSessionAttendanceRecord(data, {
					id: context.user.id,
					role: context.user.role,
				});
				return { success: true, data: result };
			} catch (error) {
				const domainError = resolveSessionConstraintError(error);
				if (domainError) {
					return { success: false, error: domainError };
				}
				handleServerError(
					"sessions:saveSessionAttendanceFn",
					error,
					SESSIONS_SAVE_ERROR,
				);
			}
		},
	);

export const createBehaviorLogFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(createBehaviorLogSchema)
	.handler(
		async ({ data, context }): Promise<ActionResult<SessionBehaviorItem>> => {
			try {
				const created = await createBehaviorLogRecord(data, {
					id: context.user.id,
					role: context.user.role,
				});
				return { success: true, data: created };
			} catch (error) {
				const domainError = resolveSessionConstraintError(error);
				if (domainError) {
					return { success: false, error: domainError };
				}
				handleServerError(
					"sessions:createBehaviorLogFn",
					error,
					SESSIONS_SAVE_ERROR,
				);
			}
		},
	);

export const updateBehaviorLogFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(updateBehaviorLogSchema)
	.handler(async ({ data, context }): Promise<ActionResult<{ id: number }>> => {
		try {
			const updated = await updateBehaviorLogRecord(data, {
				id: context.user.id,
				role: context.user.role,
			});
			if (!updated) {
				return {
					success: false,
					error: "Catatan akhlak tidak ditemukan pada pertemuan ini.",
				};
			}
			return { success: true, data: { id: data.id } };
		} catch (error) {
			const domainError = resolveSessionConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError(
				"sessions:updateBehaviorLogFn",
				error,
				SESSIONS_SAVE_ERROR,
			);
		}
	});

export const deleteBehaviorLogFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(behaviorLogIdSchema)
	.handler(async ({ data, context }): Promise<ActionResult<{ id: number }>> => {
		try {
			const deleted = await deleteBehaviorLogRecord(data.id, data.sessionId, {
				id: context.user.id,
				role: context.user.role,
			});
			if (!deleted) {
				return {
					success: false,
					error: "Catatan akhlak tidak ditemukan pada pertemuan ini.",
				};
			}
			return { success: true, data: { id: data.id } };
		} catch (error) {
			const domainError = resolveSessionConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError(
				"sessions:deleteBehaviorLogFn",
				error,
				SESSIONS_DELETE_ERROR,
			);
		}
	});

export const createLessonTopicFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(createLessonTopicSchema)
	.handler(async ({ data, context }): Promise<ActionResult<LessonTopic>> => {
		try {
			const created = await createLessonTopicRecord(data, {
				id: context.user.id,
				role: context.user.role,
			});
			return { success: true, data: created };
		} catch (error) {
			const domainError = resolveSessionConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError(
				"sessions:createLessonTopicFn",
				error,
				SESSIONS_SAVE_ERROR,
			);
		}
	});

export const updateLessonTopicFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(updateLessonTopicSchema)
	.handler(async ({ data, context }): Promise<ActionResult<{ id: number }>> => {
		try {
			const updated = await updateLessonTopicRecord(data, {
				id: context.user.id,
				role: context.user.role,
			});
			if (!updated) {
				return {
					success: false,
					error: "Materi ajar tidak ditemukan pada pertemuan ini.",
				};
			}
			return { success: true, data: { id: data.id } };
		} catch (error) {
			const domainError = resolveSessionConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError(
				"sessions:updateLessonTopicFn",
				error,
				SESSIONS_SAVE_ERROR,
			);
		}
	});

export const deleteLessonTopicFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(lessonTopicIdSchema)
	.handler(async ({ data, context }): Promise<ActionResult<{ id: number }>> => {
		try {
			const result = await deleteLessonTopicRecord(data.id, data.sessionId, {
				id: context.user.id,
				role: context.user.role,
			});
			if (!result.deleted) {
				if (result.reason === "used_in_questions") {
					return {
						success: false,
						error:
							"Materi tidak dapat dihapus karena sudah digunakan sebagai sumber Bank Soal.",
					};
				}
				return {
					success: false,
					error: "Materi ajar tidak ditemukan pada pertemuan ini.",
				};
			}
			return { success: true, data: { id: data.id } };
		} catch (error) {
			const domainError = resolveSessionConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError(
				"sessions:deleteLessonTopicFn",
				error,
				SESSIONS_DELETE_ERROR,
			);
		}
	});
