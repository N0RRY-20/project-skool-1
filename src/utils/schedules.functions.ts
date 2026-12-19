import { createServerFn } from "@tanstack/react-start";
import {
	countSchedulesSummaryRecord,
	createScheduleRecord,
	deleteScheduleRecord,
	getAdminSchedulesOverviewData,
	getTeacherWorkspaceData,
	resolveScheduleConstraintError,
	updateScheduleRecord,
} from "#/db/repositories/schedules.repository.server";
import {
	loggingMiddleware,
	requireAdminMiddleware,
	requireTeacherOrAdminMiddleware,
} from "#/middlewares";
import type {
	ActionResult,
	AdminSchedulesOverviewData,
	ClassSchedule,
	TeacherWorkspaceData,
} from "#/types";
import { handleServerError } from "#/utils/server-error.server";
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
		try {
			return await getAdminSchedulesOverviewData();
		} catch (error) {
			handleServerError(
				"schedules:getAdminSchedulesOverviewFn",
				error,
				SCHEDULES_LOAD_ERROR,
			);
		}
	});

export const countSchedulesSummaryFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(
		async (): Promise<{
			totalSchedules: number;
			activeTermSchedules: number;
		}> => {
			try {
				return await countSchedulesSummaryRecord();
			} catch (error) {
				handleServerError(
					"schedules:countSchedulesSummaryFn",
					error,
					SCHEDULES_LOAD_ERROR,
				);
			}
		},
	);

export const createScheduleFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(scheduleFormSchema)
	.handler(async ({ data }): Promise<ActionResult<ClassSchedule>> => {
		try {
			const created = await createScheduleRecord(data);
			return { success: true, data: created };
		} catch (error) {
			const domainError = resolveScheduleConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError(
				"schedules:createScheduleFn",
				error,
				SCHEDULES_SAVE_ERROR,
			);
		}
	});

export const updateScheduleFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(scheduleUpdateSchema)
	.handler(async ({ data }): Promise<ActionResult<ClassSchedule>> => {
		try {
			const updated = await updateScheduleRecord(data);
			if (!updated) {
				return {
					success: false,
					error: "Data jadwal pelajaran tidak ditemukan.",
				};
			}
			return { success: true, data: updated };
		} catch (error) {
			const domainError = resolveScheduleConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError(
				"schedules:updateScheduleFn",
				error,
				SCHEDULES_SAVE_ERROR,
			);
		}
	});

export const deleteScheduleFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(scheduleIdSchema)
	.handler(async ({ data }): Promise<ActionResult<{ id: number }>> => {
		try {
			const result = await deleteScheduleRecord(data.id);
			if (!result.deleted) {
				return {
					success: false,
					error: "Data jadwal pelajaran tidak ditemukan.",
				};
			}
			return { success: true, data: { id: data.id } };
		} catch (error) {
			handleServerError(
				"schedules:deleteScheduleFn",
				error,
				SCHEDULES_DELETE_ERROR,
			);
		}
	});

export const getMyTeacherWorkspaceFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.handler(async ({ context }): Promise<TeacherWorkspaceData> => {
		try {
			return await getTeacherWorkspaceData(context.user.id);
		} catch (error) {
			handleServerError(
				"schedules:getMyTeacherWorkspaceFn",
				error,
				SCHEDULES_LOAD_ERROR,
			);
		}
	});
