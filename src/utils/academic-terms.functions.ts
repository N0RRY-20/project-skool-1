import { createServerFn } from "@tanstack/react-start";
import {
	activateAcademicTermRecord,
	createAcademicTermRecord,
	deleteAcademicTermRecord,
	getActiveAcademicTermSummary,
	listAcademicTermsWithStats,
	resolveAcademicTermConstraintError,
	updateAcademicTermRecord,
} from "#/db/repositories/academic-terms.repository.server";
import {
	loggingMiddleware,
	requireAdminMiddleware,
	requireTeacherOrAdminMiddleware,
} from "#/middlewares";
import type {
	AcademicTerm,
	AcademicTermWithStats,
	ActionResult,
	ActiveAcademicTermSummary,
} from "#/types";
import { handleServerError } from "#/utils/server-error.server";
import {
	academicTermFormSchema,
	academicTermIdSchema,
	academicTermUpdateSchema,
} from "#/validation";

const ACADEMIC_TERMS_LOAD_ERROR =
	"Gagal memuat data tahun ajaran dan semester. Silakan coba lagi.";
const ACADEMIC_TERMS_SAVE_ERROR =
	"Terjadi kesalahan saat menyimpan data tahun ajaran. Silakan coba lagi.";
const ACADEMIC_TERMS_DELETE_ERROR =
	"Terjadi kesalahan saat menghapus data tahun ajaran. Silakan coba lagi.";

export const listAcademicTermsFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(async (): Promise<AcademicTermWithStats[]> => {
		try {
			return await listAcademicTermsWithStats();
		} catch (error) {
			handleServerError(
				"academicTerms:listAcademicTermsFn",
				error,
				ACADEMIC_TERMS_LOAD_ERROR,
			);
		}
	});

export const getActiveAcademicTermFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(async (): Promise<ActiveAcademicTermSummary> => {
		try {
			return await getActiveAcademicTermSummary();
		} catch (error) {
			handleServerError(
				"academicTerms:getActiveAcademicTermFn",
				error,
				ACADEMIC_TERMS_LOAD_ERROR,
			);
		}
	});

export const getActiveAcademicTermForStaffFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.handler(async (): Promise<ActiveAcademicTermSummary> => {
		try {
			return await getActiveAcademicTermSummary();
		} catch (error) {
			handleServerError(
				"academicTerms:getActiveAcademicTermForStaffFn",
				error,
				ACADEMIC_TERMS_LOAD_ERROR,
			);
		}
	});

export const createAcademicTermFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(academicTermFormSchema)
	.handler(async ({ data }): Promise<ActionResult<AcademicTerm>> => {
		try {
			const created = await createAcademicTermRecord(data);
			return { success: true, data: created };
		} catch (error) {
			const domainError = resolveAcademicTermConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError(
				"academicTerms:createAcademicTermFn",
				error,
				ACADEMIC_TERMS_SAVE_ERROR,
			);
		}
	});

export const updateAcademicTermFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(academicTermUpdateSchema)
	.handler(async ({ data }): Promise<ActionResult<AcademicTerm>> => {
		try {
			const updated = await updateAcademicTermRecord(data);
			if (!updated) {
				return {
					success: false,
					error: "Data tahun ajaran / semester tidak ditemukan.",
				};
			}
			return { success: true, data: updated };
		} catch (error) {
			const domainError = resolveAcademicTermConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError(
				"academicTerms:updateAcademicTermFn",
				error,
				ACADEMIC_TERMS_SAVE_ERROR,
			);
		}
	});

export const activateAcademicTermFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(academicTermIdSchema)
	.handler(async ({ data }): Promise<ActionResult<AcademicTerm>> => {
		try {
			const activated = await activateAcademicTermRecord(data.id);
			if (!activated) {
				return {
					success: false,
					error: "Data tahun ajaran / semester tidak ditemukan.",
				};
			}
			return { success: true, data: activated };
		} catch (error) {
			handleServerError(
				"academicTerms:activateAcademicTermFn",
				error,
				ACADEMIC_TERMS_SAVE_ERROR,
			);
		}
	});

export const deleteAcademicTermFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(academicTermIdSchema)
	.handler(async ({ data }): Promise<ActionResult<{ id: number }>> => {
		try {
			const result = await deleteAcademicTermRecord(data.id);
			if (!result.deleted) {
				if (result.reason === "has_classes") {
					return {
						success: false,
						error:
							"Semester ini tidak dapat dihapus karena masih memiliki data kelas.",
					};
				}
				return {
					success: false,
					error: "Data tahun ajaran / semester tidak ditemukan.",
				};
			}
			return { success: true, data: { id: data.id } };
		} catch (error) {
			const domainError = resolveAcademicTermConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError(
				"academicTerms:deleteAcademicTermFn",
				error,
				ACADEMIC_TERMS_DELETE_ERROR,
			);
		}
	});
