import { createServerFn } from "@tanstack/react-start";
import {
	countClassesSummaryRecord,
	createClassRecord,
	createClassSubjectRecord,
	deleteClassEnrollmentRecord,
	deleteClassRecord,
	deleteClassSubjectRecord,
	enrollStudentsToClassRecord,
	getClassDetailData,
	getClassesOverviewData,
	resolveClassConstraintError,
	updateClassEnrollmentRecord,
	updateClassRecord,
	updateClassSubjectRecord,
} from "#/db/repositories/classes.repository.server";
import { loggingMiddleware, requireAdminMiddleware } from "#/middlewares";
import type {
	ActionResult,
	ClassDetailData,
	ClassEnrollment,
	ClassesOverviewData,
	ClassRoom,
	ClassSubject,
} from "#/types";
import { handleServerError } from "#/utils/server-error.server";
import {
	classEnrollmentBatchSchema,
	classEnrollmentIdSchema,
	classEnrollmentUpdateSchema,
	classFormSchema,
	classIdSchema,
	classSubjectFormSchema,
	classSubjectIdSchema,
	classSubjectUpdateSchema,
	classUpdateSchema,
} from "#/validation";

const CLASSES_LOAD_ERROR =
	"Gagal memuat data kelas mengajar. Silakan coba lagi.";
const CLASSES_SAVE_ERROR =
	"Terjadi kesalahan saat menyimpan data kelas. Silakan coba lagi.";
const CLASSES_DELETE_ERROR =
	"Terjadi kesalahan saat menghapus data kelas. Silakan coba lagi.";

export const getClassesOverviewFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(async (): Promise<ClassesOverviewData> => {
		try {
			return await getClassesOverviewData();
		} catch (error) {
			handleServerError(
				"classes:getClassesOverviewFn",
				error,
				CLASSES_LOAD_ERROR,
			);
		}
	});

export const getClassDetailFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(classIdSchema)
	.handler(async ({ data }): Promise<ClassDetailData | null> => {
		try {
			return await getClassDetailData(data.id);
		} catch (error) {
			handleServerError("classes:getClassDetailFn", error, CLASSES_LOAD_ERROR);
		}
	});

export const countClassesSummaryFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(
		async (): Promise<{
			totalClasses: number;
			activeTermClasses: number;
		}> => {
			try {
				return await countClassesSummaryRecord();
			} catch (error) {
				handleServerError(
					"classes:countClassesSummaryFn",
					error,
					CLASSES_LOAD_ERROR,
				);
			}
		},
	);

export const createClassFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(classFormSchema)
	.handler(async ({ data }): Promise<ActionResult<ClassRoom>> => {
		try {
			const created = await createClassRecord(data);
			return { success: true, data: created };
		} catch (error) {
			const domainError = resolveClassConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError("classes:createClassFn", error, CLASSES_SAVE_ERROR);
		}
	});

export const updateClassFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(classUpdateSchema)
	.handler(async ({ data }): Promise<ActionResult<ClassRoom>> => {
		try {
			const updated = await updateClassRecord(data);
			if (!updated) {
				return {
					success: false,
					error: "Data kelas tidak ditemukan.",
				};
			}
			return { success: true, data: updated };
		} catch (error) {
			const domainError = resolveClassConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError("classes:updateClassFn", error, CLASSES_SAVE_ERROR);
		}
	});

export const deleteClassFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(classIdSchema)
	.handler(async ({ data }): Promise<ActionResult<{ id: number }>> => {
		try {
			const result = await deleteClassRecord(data.id);
			if (!result.deleted) {
				if (result.reason === "has_records") {
					return {
						success: false,
						error:
							"Kelas tidak dapat dihapus karena masih memiliki mata pelajaran terhubung, data santri, materi, atau catatan pertemuan.",
					};
				}
				return {
					success: false,
					error: "Data kelas tidak ditemukan.",
				};
			}
			return { success: true, data: { id: data.id } };
		} catch (error) {
			const domainError = resolveClassConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError("classes:deleteClassFn", error, CLASSES_DELETE_ERROR);
		}
	});

export const createClassSubjectFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(classSubjectFormSchema)
	.handler(async ({ data }): Promise<ActionResult<ClassSubject>> => {
		try {
			const created = await createClassSubjectRecord(data);
			return { success: true, data: created };
		} catch (error) {
			const domainError = resolveClassConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError(
				"classes:createClassSubjectFn",
				error,
				CLASSES_SAVE_ERROR,
			);
		}
	});

export const updateClassSubjectFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(classSubjectUpdateSchema)
	.handler(async ({ data }): Promise<ActionResult<ClassSubject>> => {
		try {
			const updated = await updateClassSubjectRecord(data);
			if (!updated) {
				return {
					success: false,
					error: "Relasi mata pelajaran kelas tidak ditemukan.",
				};
			}
			return { success: true, data: updated };
		} catch (error) {
			const domainError = resolveClassConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError(
				"classes:updateClassSubjectFn",
				error,
				CLASSES_SAVE_ERROR,
			);
		}
	});

export const deleteClassSubjectFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(classSubjectIdSchema)
	.handler(async ({ data }): Promise<ActionResult<{ id: number }>> => {
		try {
			const result = await deleteClassSubjectRecord(data.id);
			if (!result.deleted) {
				if (result.reason === "has_records") {
					return {
						success: false,
						error:
							"Mata pelajaran tidak dapat dilepas karena sudah memiliki jadwal pelajaran, data ujian, nilai rapor, atau pertemuan mengajar.",
					};
				}
				return {
					success: false,
					error: "Relasi mata pelajaran kelas tidak ditemukan.",
				};
			}
			return { success: true, data: { id: data.id } };
		} catch (error) {
			const domainError = resolveClassConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError(
				"classes:deleteClassSubjectFn",
				error,
				CLASSES_DELETE_ERROR,
			);
		}
	});

export const enrollStudentsToClassFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(classEnrollmentBatchSchema)
	.handler(async ({ data }): Promise<ActionResult<{ count: number }>> => {
		try {
			const inserted = await enrollStudentsToClassRecord(data);
			return { success: true, data: { count: inserted.length } };
		} catch (error) {
			if (
				error instanceof Error &&
				error.message ===
					"Seluruh santri yang dipilih sudah terdaftar di kelas ini."
			) {
				return { success: false, error: error.message };
			}
			const domainError = resolveClassConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError(
				"classes:enrollStudentsToClassFn",
				error,
				CLASSES_SAVE_ERROR,
			);
		}
	});

export const updateClassEnrollmentFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(classEnrollmentUpdateSchema)
	.handler(async ({ data }): Promise<ActionResult<ClassEnrollment>> => {
		try {
			const updated = await updateClassEnrollmentRecord(data);
			if (!updated) {
				return {
					success: false,
					error: "Data anggota kelas tidak ditemukan.",
				};
			}
			return { success: true, data: updated };
		} catch (error) {
			const domainError = resolveClassConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError(
				"classes:updateClassEnrollmentFn",
				error,
				CLASSES_SAVE_ERROR,
			);
		}
	});

export const deleteClassEnrollmentFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(classEnrollmentIdSchema)
	.handler(async ({ data }): Promise<ActionResult<{ id: number }>> => {
		try {
			const result = await deleteClassEnrollmentRecord(data.id);
			if (!result.deleted) {
				if (result.reason === "has_records") {
					return {
						success: false,
						error:
							"Santri tidak dapat dikeluarkan karena sudah memiliki data absensi, adab, ujian, atau nilai di kelas ini.",
					};
				}
				return {
					success: false,
					error: "Data anggota kelas tidak ditemukan.",
				};
			}
			return { success: true, data: { id: data.id } };
		} catch (error) {
			const domainError = resolveClassConstraintError(error);
			if (domainError) {
				return { success: false, error: domainError };
			}
			handleServerError(
				"classes:deleteClassEnrollmentFn",
				error,
				CLASSES_DELETE_ERROR,
			);
		}
	});
