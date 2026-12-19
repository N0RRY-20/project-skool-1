import { createServerFn } from "@tanstack/react-start";
import {
	countSubjectsRecord,
	createSubjectRecord,
	deleteSubjectRecord,
	listSubjectsWithStats,
	resolveSubjectConstraintError,
	updateSubjectRecord,
} from "#/db/repositories/subjects.repository.server";
import { loggingMiddleware, requireAdminMiddleware } from "#/middlewares";
import type { ActionResult, Subject, SubjectWithStats } from "#/types";
import { handleServerError } from "#/utils/server-error.server";
import {
	subjectFormSchema,
	subjectIdSchema,
	subjectUpdateSchema,
} from "#/validation";

const SUBJECTS_LOAD_ERROR =
	"Gagal memuat daftar mata pelajaran. Silakan coba lagi.";
const SUBJECTS_SAVE_ERROR =
	"Terjadi kesalahan saat menyimpan data mata pelajaran. Silakan coba lagi.";
const SUBJECTS_DELETE_ERROR =
	"Terjadi kesalahan saat menghapus mata pelajaran. Silakan coba lagi.";

export const listSubjectsFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(async (): Promise<SubjectWithStats[]> => {
		try {
			return await listSubjectsWithStats();
		} catch (error) {
			handleServerError("subjects:listSubjectsFn", error, SUBJECTS_LOAD_ERROR);
		}
	});

export const countSubjectsFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(async (): Promise<number> => {
		try {
			return await countSubjectsRecord();
		} catch (error) {
			handleServerError("subjects:countSubjectsFn", error, SUBJECTS_LOAD_ERROR);
		}
	});

export const createSubjectFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(subjectFormSchema)
	.handler(async ({ data }): Promise<ActionResult<Subject>> => {
		try {
			const created = await createSubjectRecord(data);
			return { success: true, data: created };
		} catch (error) {
			const domainError = resolveSubjectConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError("subjects:createSubjectFn", error, SUBJECTS_SAVE_ERROR);
		}
	});

export const updateSubjectFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(subjectUpdateSchema)
	.handler(async ({ data }): Promise<ActionResult<Subject>> => {
		try {
			const updated = await updateSubjectRecord(data);
			if (!updated) {
				return {
					success: false,
					error: "Data mata pelajaran tidak ditemukan.",
				};
			}
			return { success: true, data: updated };
		} catch (error) {
			const domainError = resolveSubjectConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError("subjects:updateSubjectFn", error, SUBJECTS_SAVE_ERROR);
		}
	});

export const deleteSubjectFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(subjectIdSchema)
	.handler(async ({ data }): Promise<ActionResult<{ id: number }>> => {
		try {
			const result = await deleteSubjectRecord(data.id);
			if (!result.deleted) {
				if (result.reason === "in_use") {
					return {
						success: false,
						error:
							"Mata pelajaran tidak dapat dihapus karena masih dipakai di kelas, materi, atau bank soal.",
					};
				}
				return {
					success: false,
					error: "Data mata pelajaran tidak ditemukan.",
				};
			}
			return { success: true, data: { id: data.id } };
		} catch (error) {
			const domainError = resolveSubjectConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError(
				"subjects:deleteSubjectFn",
				error,
				SUBJECTS_DELETE_ERROR,
			);
		}
	});
