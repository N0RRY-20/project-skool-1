import { createServerFn } from "@tanstack/react-start";
import {
	loggingMiddleware,
	requireAdminMiddleware,
	requireTeacherOrAdminMiddleware,
} from "#/middlewares";
import { runServerAction, runServerQuery } from "#/servers/response.server";
import {
	countSchedulesSummaryService,
	createScheduleService,
	deleteScheduleService,
	getAdminSchedulesOverviewService,
	getMyTeacherWorkspaceService,
	updateScheduleService,
} from "#/services/schedules.service.server";
import type {
	ActionResult,
	AdminSchedulesOverviewData,
	ClassSchedule,
	TeacherWorkspaceData,
} from "#/types";
import {
	scheduleFormSchema,
	scheduleIdSchema,
	scheduleUpdateSchema,
} from "#/validation";

const SCHEDULES_LOAD_ERROR =
	"Gagal memuat data jadwal pelajaran. Silakan coba lagi.";
const SCHEDULES_SAVE_ERROR =
	"Terjadi kesalahan saat menyimpan jadwal pelajaran. Silakan coba lagi.";
const SCHEDULES_DELETE_ERROR =
	"Terjadi kesalahan saat menghapus jadwal pelajaran. Silakan coba lagi.";

export const getAdminSchedulesOverviewFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(async (): Promise<AdminSchedulesOverviewData> => {
		return runServerQuery(
			"schedules:getAdminSchedulesOverviewFn",
			SCHEDULES_LOAD_ERROR,
			() => getAdminSchedulesOverviewService(),
		);
	});

export const countSchedulesSummaryFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(
		async (): Promise<{
			totalSchedules: number;
			activeTermSchedules: number;
		}> => {
			return runServerQuery(
				"schedules:countSchedulesSummaryFn",
				SCHEDULES_LOAD_ERROR,
				() => countSchedulesSummaryService(),
			);
		},
	);

export const createScheduleFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(scheduleFormSchema)
	.handler(async ({ data }): Promise<ActionResult<ClassSchedule>> => {
		return runServerAction(
			"schedules:createScheduleFn",
			SCHEDULES_SAVE_ERROR,
			() => createScheduleService(data),
		);
	});

export const updateScheduleFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(scheduleUpdateSchema)
	.handler(async ({ data }): Promise<ActionResult<ClassSchedule>> => {
		return runServerAction(
			"schedules:updateScheduleFn",
			SCHEDULES_SAVE_ERROR,
			() => updateScheduleService(data),
		);
	});

export const deleteScheduleFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(scheduleIdSchema)
	.handler(async ({ data }): Promise<ActionResult<{ id: number }>> => {
		return runServerAction(
			"schedules:deleteScheduleFn",
			SCHEDULES_DELETE_ERROR,
			() => deleteScheduleService(data.id),
		);
	});

export const getMyTeacherWorkspaceFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.handler(async ({ context }): Promise<TeacherWorkspaceData> => {
		return runServerQuery(
			"schedules:getMyTeacherWorkspaceFn",
			SCHEDULES_LOAD_ERROR,
			() => getMyTeacherWorkspaceService(context.user.id),
		);
	});
