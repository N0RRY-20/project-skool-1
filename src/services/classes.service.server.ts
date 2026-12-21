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
import {
	ServiceError,
	throwIfDomainError,
} from "#/services/service-error.server";
import type {
	ClassDetailData,
	ClassEnrollment,
	ClassesOverviewData,
	ClassRoom,
	ClassSubject,
} from "#/types";
import type {
	ClassEnrollmentBatchInput,
	ClassEnrollmentUpdateInput,
	ClassFormInput,
	ClassSubjectFormInput,
	ClassSubjectUpdateInput,
	ClassUpdateInput,
} from "#/validation";

export async function getClassesOverviewService(): Promise<ClassesOverviewData> {
	return getClassesOverviewData();
}

export async function getClassDetailService(
	id: number,
): Promise<ClassDetailData | null> {
	return getClassDetailData(id);
}

export async function countClassesSummaryService(): Promise<{
	totalClasses: number;
	activeTermClasses: number;
}> {
	return countClassesSummaryRecord();
}

export async function createClassService(
	input: ClassFormInput,
): Promise<ClassRoom> {
	try {
		return await createClassRecord(input);
	} catch (error) {
		throwIfDomainError(resolveClassConstraintError(error), 400);
		throw error;
	}
}

export async function updateClassService(
	input: ClassUpdateInput,
): Promise<ClassRoom> {
	try {
		const updated = await updateClassRecord(input);
		if (!updated) {
			throw new ServiceError("Data kelas tidak ditemukan.", "NOT_FOUND", 404);
		}
		return updated;
	} catch (error) {
		throwIfDomainError(resolveClassConstraintError(error), 400);
		throw error;
	}
}

export async function deleteClassService(id: number): Promise<{ id: number }> {
	try {
		const result = await deleteClassRecord(id);
		if (!result.deleted) {
			if (result.reason === "has_records") {
				throw new ServiceError(
					"Kelas tidak dapat dihapus karena masih memiliki mata pelajaran terhubung, data santri, materi, atau catatan pertemuan.",
					"HAS_RECORDS",
					409,
				);
			}
			throw new ServiceError("Data kelas tidak ditemukan.", "NOT_FOUND", 404);
		}
		return { id };
	} catch (error) {
		throwIfDomainError(resolveClassConstraintError(error), 400);
		throw error;
	}
}

export async function createClassSubjectService(
	input: ClassSubjectFormInput,
): Promise<ClassSubject> {
	try {
		return await createClassSubjectRecord(input);
	} catch (error) {
		throwIfDomainError(resolveClassConstraintError(error), 400);
		throw error;
	}
}

export async function updateClassSubjectService(
	input: ClassSubjectUpdateInput,
): Promise<ClassSubject> {
	try {
		const updated = await updateClassSubjectRecord(input);
		if (!updated) {
			throw new ServiceError(
				"Relasi mata pelajaran kelas tidak ditemukan.",
				"NOT_FOUND",
				404,
			);
		}
		return updated;
	} catch (error) {
		throwIfDomainError(resolveClassConstraintError(error), 400);
		throw error;
	}
}

export async function deleteClassSubjectService(
	id: number,
): Promise<{ id: number }> {
	try {
		const result = await deleteClassSubjectRecord(id);
		if (!result.deleted) {
			if (result.reason === "has_records") {
				throw new ServiceError(
					"Mata pelajaran tidak dapat dilepas karena sudah memiliki jadwal pelajaran, data ujian, nilai rapor, atau pertemuan mengajar.",
					"HAS_RECORDS",
					409,
				);
			}
			throw new ServiceError(
				"Relasi mata pelajaran kelas tidak ditemukan.",
				"NOT_FOUND",
				404,
			);
		}
		return { id };
	} catch (error) {
		throwIfDomainError(resolveClassConstraintError(error), 400);
		throw error;
	}
}

export async function enrollStudentsToClassService(
	input: ClassEnrollmentBatchInput,
): Promise<{ count: number }> {
	try {
		const inserted = await enrollStudentsToClassRecord(input);
		return { count: inserted.length };
	} catch (error) {
		if (
			error instanceof Error &&
			error.message ===
				"Seluruh santri yang dipilih sudah terdaftar di kelas ini."
		) {
			throw new ServiceError(error.message, "ALREADY_ENROLLED", 409);
		}
		throwIfDomainError(resolveClassConstraintError(error), 400);
		throw error;
	}
}

export async function updateClassEnrollmentService(
	input: ClassEnrollmentUpdateInput,
): Promise<ClassEnrollment> {
	try {
		const updated = await updateClassEnrollmentRecord(input);
		if (!updated) {
			throw new ServiceError(
				"Data anggota kelas tidak ditemukan.",
				"NOT_FOUND",
				404,
			);
		}
		return updated;
	} catch (error) {
		throwIfDomainError(resolveClassConstraintError(error), 400);
		throw error;
	}
}

export async function deleteClassEnrollmentService(
	id: number,
): Promise<{ id: number }> {
	try {
		const result = await deleteClassEnrollmentRecord(id);
		if (!result.deleted) {
			if (result.reason === "has_records") {
				throw new ServiceError(
					"Santri tidak dapat dikeluarkan karena sudah memiliki data absensi, adab, ujian, atau nilai di kelas ini.",
					"HAS_RECORDS",
					409,
				);
			}
			throw new ServiceError(
				"Data anggota kelas tidak ditemukan.",
				"NOT_FOUND",
				404,
			);
		}
		return { id };
	} catch (error) {
		throwIfDomainError(resolveClassConstraintError(error), 400);
		throw error;
	}
}
