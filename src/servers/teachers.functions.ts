import { createServerFn } from "@tanstack/react-start";
import { loggingMiddleware, requireAdminMiddleware } from "#/middlewares";
import { runServerAction, runServerQuery } from "#/servers/response.server";
import {
	countTeachersSummaryService,
	createTeacherService,
	deleteTeacherService,
	listTeachersService,
	resetTeacherPasswordService,
	toggleTeacherStatusService,
	updateTeacherService,
} from "#/services/teachers.service.server";
import type {
	ActionResult,
	TeacherAccountWithStats,
	TeacherOption,
	TeachersSummaryStats,
} from "#/types";
import {
	createTeacherSchema,
	resetTeacherPasswordSchema,
	teacherIdSchema,
	toggleTeacherStatusSchema,
	updateTeacherSchema,
} from "#/validation";

const TEACHERS_LOAD_ERROR = "Gagal memuat daftar akun guru. Silakan coba lagi.";
const TEACHERS_SAVE_ERROR =
	"Terjadi kesalahan saat menyimpan data akun guru. Silakan coba lagi.";
const TEACHERS_DELETE_ERROR =
	"Terjadi kesalahan saat menghapus akun guru. Silakan coba lagi.";

export const listTeachersFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(async (): Promise<TeacherAccountWithStats[]> => {
		return runServerQuery("teachers:listTeachersFn", TEACHERS_LOAD_ERROR, () =>
			listTeachersService(),
		);
	});

export const countTeachersSummaryFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(async (): Promise<TeachersSummaryStats> => {
		return runServerQuery(
			"teachers:countTeachersSummaryFn",
			TEACHERS_LOAD_ERROR,
			() => countTeachersSummaryService(),
		);
	});

export const createTeacherFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(createTeacherSchema)
	.handler(async ({ data }): Promise<ActionResult<TeacherOption>> => {
		return runServerAction(
			"teachers:createTeacherFn",
			TEACHERS_SAVE_ERROR,
			() => createTeacherService(data),
		);
	});

export const updateTeacherFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(updateTeacherSchema)
	.handler(async ({ data, context }): Promise<ActionResult<TeacherOption>> => {
		return runServerAction(
			"teachers:updateTeacherFn",
			TEACHERS_SAVE_ERROR,
			() => updateTeacherService(data, context.user.id),
		);
	});

export const resetTeacherPasswordFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(resetTeacherPasswordSchema)
	.handler(async ({ data, context }): Promise<ActionResult<{ id: string }>> => {
		return runServerAction(
			"teachers:resetTeacherPasswordFn",
			TEACHERS_SAVE_ERROR,
			() => resetTeacherPasswordService(data, context.user.id),
		);
	});

export const toggleTeacherStatusFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(toggleTeacherStatusSchema)
	.handler(async ({ data, context }): Promise<ActionResult<TeacherOption>> => {
		return runServerAction(
			"teachers:toggleTeacherStatusFn",
			TEACHERS_SAVE_ERROR,
			() => toggleTeacherStatusService(data, context.user.id),
		);
	});

export const deleteTeacherFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(teacherIdSchema)
	.handler(async ({ data, context }): Promise<ActionResult<{ id: string }>> => {
		return runServerAction(
			"teachers:deleteTeacherFn",
			TEACHERS_DELETE_ERROR,
			() => deleteTeacherService(data.id, context.user.id),
		);
	});
