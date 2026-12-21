import { createServerFn } from "@tanstack/react-start";
import {
	loggingMiddleware,
	requireAdminMiddleware,
	requireTeacherOrAdminMiddleware,
} from "#/middlewares";
import { runServerAction, runServerQuery } from "#/servers/response.server";
import {
	approveTeachingSessionService,
	countTeachingSessionsSummaryService,
	createBehaviorLogService,
	createLessonTopicService,
	createTeachingSessionService,
	deleteBehaviorLogService,
	deleteLessonTopicService,
	deleteTeachingSessionService,
	getAdminSessionsOverviewService,
	getTeacherSessionsOverviewService,
	getTeachingSessionDetailService,
	reopenTeachingSessionService,
	saveSessionAttendanceService,
	updateBehaviorLogService,
	updateLessonTopicService,
	updateTeachingSessionMetaService,
} from "#/services/teaching-sessions.service.server";
import type {
	ActionResult,
	AdminSessionsOverviewData,
	LessonTopic,
	SessionBehaviorItem,
	TeacherSessionsOverviewData,
	TeachingSession,
	TeachingSessionDetailData,
} from "#/types";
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
		return runServerQuery(
			"sessions:getTeacherSessionsOverviewFn",
			SESSIONS_LOAD_ERROR,
			() =>
				getTeacherSessionsOverviewService({
					id: context.user.id,
					role: context.user.role,
				}),
		);
	});

export const getAdminSessionsOverviewFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(async (): Promise<AdminSessionsOverviewData> => {
		return runServerQuery(
			"sessions:getAdminSessionsOverviewFn",
			SESSIONS_LOAD_ERROR,
			() => getAdminSessionsOverviewService(),
		);
	});

export const countTeachingSessionsSummaryFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(
		async (): Promise<{
			totalSessions: number;
			activeTermSessions: number;
			approvedSessions: number;
		}> => {
			return runServerQuery(
				"sessions:countTeachingSessionsSummaryFn",
				SESSIONS_LOAD_ERROR,
				() => countTeachingSessionsSummaryService(),
			);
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
			return runServerAction(
				"sessions:getTeachingSessionDetailFn",
				SESSIONS_LOAD_ERROR,
				() =>
					getTeachingSessionDetailService(data.id, {
						id: context.user.id,
						role: context.user.role,
					}),
			);
		},
	);

export const createTeachingSessionFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(createTeachingSessionSchema)
	.handler(
		async ({ data, context }): Promise<ActionResult<TeachingSession>> => {
			return runServerAction(
				"sessions:createTeachingSessionFn",
				SESSIONS_SAVE_ERROR,
				() =>
					createTeachingSessionService(data, {
						id: context.user.id,
						role: context.user.role,
					}),
			);
		},
	);

export const updateTeachingSessionMetaFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(updateTeachingSessionMetaSchema)
	.handler(
		async ({ data, context }): Promise<ActionResult<TeachingSession>> => {
			return runServerAction(
				"sessions:updateTeachingSessionMetaFn",
				SESSIONS_SAVE_ERROR,
				() =>
					updateTeachingSessionMetaService(data, {
						id: context.user.id,
						role: context.user.role,
					}),
			);
		},
	);

export const approveTeachingSessionFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(sessionIdSchema)
	.handler(
		async ({ data, context }): Promise<ActionResult<TeachingSession>> => {
			return runServerAction(
				"sessions:approveTeachingSessionFn",
				SESSIONS_SAVE_ERROR,
				() =>
					approveTeachingSessionService(data.id, {
						id: context.user.id,
						role: context.user.role,
					}),
			);
		},
	);

export const reopenTeachingSessionFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(sessionIdSchema)
	.handler(
		async ({ data, context }): Promise<ActionResult<TeachingSession>> => {
			return runServerAction(
				"sessions:reopenTeachingSessionFn",
				SESSIONS_SAVE_ERROR,
				() =>
					reopenTeachingSessionService(data.id, {
						id: context.user.id,
						role: context.user.role,
					}),
			);
		},
	);

export const deleteTeachingSessionFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(sessionIdSchema)
	.handler(async ({ data, context }): Promise<ActionResult<{ id: number }>> => {
		return runServerAction(
			"sessions:deleteTeachingSessionFn",
			SESSIONS_DELETE_ERROR,
			() =>
				deleteTeachingSessionService(data.id, {
					id: context.user.id,
					role: context.user.role,
				}),
		);
	});

export const saveSessionAttendanceFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(saveSessionAttendanceSchema)
	.handler(
		async ({
			data,
			context,
		}): Promise<ActionResult<{ savedCount: number }>> => {
			return runServerAction(
				"sessions:saveSessionAttendanceFn",
				SESSIONS_SAVE_ERROR,
				() =>
					saveSessionAttendanceService(data, {
						id: context.user.id,
						role: context.user.role,
					}),
			);
		},
	);

export const createBehaviorLogFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(createBehaviorLogSchema)
	.handler(
		async ({ data, context }): Promise<ActionResult<SessionBehaviorItem>> => {
			return runServerAction(
				"sessions:createBehaviorLogFn",
				SESSIONS_SAVE_ERROR,
				() =>
					createBehaviorLogService(data, {
						id: context.user.id,
						role: context.user.role,
					}),
			);
		},
	);

export const updateBehaviorLogFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(updateBehaviorLogSchema)
	.handler(async ({ data, context }): Promise<ActionResult<{ id: number }>> => {
		return runServerAction(
			"sessions:updateBehaviorLogFn",
			SESSIONS_SAVE_ERROR,
			() =>
				updateBehaviorLogService(data, {
					id: context.user.id,
					role: context.user.role,
				}),
		);
	});

export const deleteBehaviorLogFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(behaviorLogIdSchema)
	.handler(async ({ data, context }): Promise<ActionResult<{ id: number }>> => {
		return runServerAction(
			"sessions:deleteBehaviorLogFn",
			SESSIONS_DELETE_ERROR,
			() =>
				deleteBehaviorLogService(data.id, data.sessionId, {
					id: context.user.id,
					role: context.user.role,
				}),
		);
	});

export const createLessonTopicFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(createLessonTopicSchema)
	.handler(async ({ data, context }): Promise<ActionResult<LessonTopic>> => {
		return runServerAction(
			"sessions:createLessonTopicFn",
			SESSIONS_SAVE_ERROR,
			() =>
				createLessonTopicService(data, {
					id: context.user.id,
					role: context.user.role,
				}),
		);
	});

export const updateLessonTopicFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(updateLessonTopicSchema)
	.handler(async ({ data, context }): Promise<ActionResult<{ id: number }>> => {
		return runServerAction(
			"sessions:updateLessonTopicFn",
			SESSIONS_SAVE_ERROR,
			() =>
				updateLessonTopicService(data, {
					id: context.user.id,
					role: context.user.role,
				}),
		);
	});

export const deleteLessonTopicFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.validator(lessonTopicIdSchema)
	.handler(async ({ data, context }): Promise<ActionResult<{ id: number }>> => {
		return runServerAction(
			"sessions:deleteLessonTopicFn",
			SESSIONS_DELETE_ERROR,
			() =>
				deleteLessonTopicService(data.id, data.sessionId, {
					id: context.user.id,
					role: context.user.role,
				}),
		);
	});
