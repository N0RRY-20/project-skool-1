import { createServerFn } from "@tanstack/react-start";
import {
	countTeachersSummaryRecord,
	createTeacherRecord,
	deleteTeacherRecord,
	listTeachersWithStats,
	resetTeacherPasswordRecord,
	resolveTeacherConstraintError,
	toggleTeacherStatusRecord,
	updateTeacherRecord,
} from "#/db/repositories/teachers.repository.server";
import { loggingMiddleware, requireAdminMiddleware } from "#/middlewares";
import type {
	ActionResult,
	TeacherAccountWithStats,
	TeacherOption,
	TeachersSummaryStats,
} from "#/types";
import { handleServerError } from "#/utils/server-error.server";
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
		try {
			return await listTeachersWithStats();
		} catch (error) {
			handleServerError("teachers:listTeachersFn", error, TEACHERS_LOAD_ERROR);
		}
	});

export const countTeachersSummaryFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(async (): Promise<TeachersSummaryStats> => {
		try {
			return await countTeachersSummaryRecord();
		} catch (error) {
			handleServerError(
				"teachers:countTeachersSummaryFn",
				error,
				TEACHERS_LOAD_ERROR,
			);
		}
	});

export const createTeacherFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(createTeacherSchema)
	.handler(async ({ data }): Promise<ActionResult<TeacherOption>> => {
		try {
			const created = await createTeacherRecord(data);
			return { success: true, data: created };
		} catch (error) {
			const domainError = resolveTeacherConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError("teachers:createTeacherFn", error, TEACHERS_SAVE_ERROR);
		}
	});

export const updateTeacherFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(updateTeacherSchema)
	.handler(async ({ data, context }): Promise<ActionResult<TeacherOption>> => {
		try {
			const updated = await updateTeacherRecord(data, context.user.id);
			if (!updated) {
				return {
					success: false,
					error: "Akun guru tidak ditemukan.",
				};
			}
			return { success: true, data: updated };
		} catch (error) {
			const domainError = resolveTeacherConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError("teachers:updateTeacherFn", error, TEACHERS_SAVE_ERROR);
		}
	});

export const resetTeacherPasswordFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(resetTeacherPasswordSchema)
	.handler(async ({ data, context }): Promise<ActionResult<{ id: string }>> => {
		try {
			const result = await resetTeacherPasswordRecord(data, context.user.id);
			if (!result.updated) {
				return {
					success: false,
					error: "Akun guru tidak ditemukan.",
				};
			}
			return { success: true, data: { id: data.id } };
		} catch (error) {
			handleServerError(
				"teachers:resetTeacherPasswordFn",
				error,
				TEACHERS_SAVE_ERROR,
			);
		}
	});

export const toggleTeacherStatusFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(toggleTeacherStatusSchema)
	.handler(async ({ data, context }): Promise<ActionResult<TeacherOption>> => {
		try {
			const updated = await toggleTeacherStatusRecord(data, context.user.id);
			if (!updated) {
				return {
					success: false,
					error: "Akun guru tidak ditemukan.",
				};
			}
			return { success: true, data: updated };
		} catch (error) {
			const domainError = resolveTeacherConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError(
				"teachers:toggleTeacherStatusFn",
				error,
				TEACHERS_SAVE_ERROR,
			);
		}
	});

export const deleteTeacherFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(teacherIdSchema)
	.handler(async ({ data, context }): Promise<ActionResult<{ id: string }>> => {
		try {
			const result = await deleteTeacherRecord(data.id, context.user.id);
			if (!result.deleted) {
				if (result.reason === "self") {
					return {
						success: false,
						error: "Anda tidak dapat menghapus akun yang sedang digunakan.",
					};
				}
				if (result.reason === "last_admin") {
					return {
						success: false,
						error:
							"Tidak dapat menghapus satu-satunya akun Admin aktif di dalam sistem.",
					};
				}
				if (result.reason === "has_records") {
					return {
						success: false,
						error:
							"Akun tidak dapat dihapus karena masih ditugaskan pada mata pelajaran kelas, jadwal override, atau riwayat pertemuan mengajar. Alihkan pengampu terlebih dahulu atau nonaktifkan akun.",
					};
				}
				return {
					success: false,
					error: "Akun guru tidak ditemukan.",
				};
			}
			return { success: true, data: { id: data.id } };
		} catch (error) {
			handleServerError(
				"teachers:deleteTeacherFn",
				error,
				TEACHERS_DELETE_ERROR,
			);
		}
	});
