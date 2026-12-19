import { createServerFn } from "@tanstack/react-start";
import {
	countStudentsSummaryRecord,
	createStudentRecord,
	deleteStudentRecord,
	listStudentsWithStats,
	resolveStudentConstraintError,
	updateStudentRecord,
} from "#/db/repositories/students.repository.server";
import { loggingMiddleware, requireAdminMiddleware } from "#/middlewares";
import type {
	ActionResult,
	Student,
	StudentsSummaryStats,
	StudentWithStats,
} from "#/types";
import { handleServerError } from "#/utils/server-error.server";
import {
	studentFormSchema,
	studentIdSchema,
	studentUpdateSchema,
} from "#/validation";

const STUDENTS_LOAD_ERROR =
	"Gagal memuat data master santri. Silakan coba lagi.";
const STUDENTS_SAVE_ERROR =
	"Terjadi kesalahan saat menyimpan data santri. Silakan coba lagi.";
const STUDENTS_DELETE_ERROR =
	"Terjadi kesalahan saat menghapus data santri. Silakan coba lagi.";

export const listStudentsFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(async (): Promise<StudentWithStats[]> => {
		try {
			return await listStudentsWithStats();
		} catch (error) {
			handleServerError("students:listStudentsFn", error, STUDENTS_LOAD_ERROR);
		}
	});

export const countStudentsSummaryFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(async (): Promise<StudentsSummaryStats> => {
		try {
			return await countStudentsSummaryRecord();
		} catch (error) {
			handleServerError(
				"students:countStudentsSummaryFn",
				error,
				STUDENTS_LOAD_ERROR,
			);
		}
	});

export const createStudentFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(studentFormSchema)
	.handler(async ({ data }): Promise<ActionResult<Student>> => {
		try {
			const created = await createStudentRecord(data);
			return { success: true, data: created };
		} catch (error) {
			const domainError = resolveStudentConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError("students:createStudentFn", error, STUDENTS_SAVE_ERROR);
		}
	});

export const updateStudentFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(studentUpdateSchema)
	.handler(async ({ data }): Promise<ActionResult<Student>> => {
		try {
			const updated = await updateStudentRecord(data);
			if (!updated) {
				return {
					success: false,
					error: "Data santri tidak ditemukan.",
				};
			}
			return { success: true, data: updated };
		} catch (error) {
			const domainError = resolveStudentConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError("students:updateStudentFn", error, STUDENTS_SAVE_ERROR);
		}
	});

export const deleteStudentFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(studentIdSchema)
	.handler(async ({ data }): Promise<ActionResult<{ id: number }>> => {
		try {
			const result = await deleteStudentRecord(data.id);
			if (!result.deleted) {
				if (result.reason === "has_records") {
					return {
						success: false,
						error:
							"Santri tidak dapat dihapus karena sudah terdaftar di kelas atau memiliki riwayat absensi, adab, dan nilai.",
					};
				}
				return {
					success: false,
					error: "Data santri tidak ditemukan.",
				};
			}
			return { success: true, data: { id: data.id } };
		} catch (error) {
			const domainError = resolveStudentConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError(
				"students:deleteStudentFn",
				error,
				STUDENTS_DELETE_ERROR,
			);
		}
	});
