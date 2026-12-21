import {
	countStudentsSummaryRecord,
	createStudentRecord,
	deleteStudentRecord,
	listStudentsWithStats,
	resolveStudentConstraintError,
	updateStudentRecord,
} from "#/db/repositories/students.repository.server";
import {
	ServiceError,
	throwIfDomainError,
} from "#/services/service-error.server";
import type { Student, StudentsSummaryStats, StudentWithStats } from "#/types";
import type { StudentFormInput, StudentUpdateInput } from "#/validation";

export async function listStudentsService(): Promise<StudentWithStats[]> {
	return listStudentsWithStats();
}

export async function countStudentsSummaryService(): Promise<StudentsSummaryStats> {
	return countStudentsSummaryRecord();
}

export async function createStudentService(
	input: StudentFormInput,
): Promise<Student> {
	try {
		return await createStudentRecord(input);
	} catch (error) {
		throwIfDomainError(resolveStudentConstraintError(error), 400);
		throw error;
	}
}

export async function updateStudentService(
	input: StudentUpdateInput,
): Promise<Student> {
	try {
		const updated = await updateStudentRecord(input);
		if (!updated) {
			throw new ServiceError("Data santri tidak ditemukan.", "NOT_FOUND", 404);
		}
		return updated;
	} catch (error) {
		throwIfDomainError(resolveStudentConstraintError(error), 400);
		throw error;
	}
}

export async function deleteStudentService(
	id: number,
): Promise<{ id: number }> {
	try {
		const result = await deleteStudentRecord(id);
		if (!result.deleted) {
			if (result.reason === "has_records") {
				throw new ServiceError(
					"Santri tidak dapat dihapus karena sudah terdaftar di kelas atau memiliki riwayat absensi, adab, dan nilai.",
					"HAS_RECORDS",
					409,
				);
			}
			throw new ServiceError("Data santri tidak ditemukan.", "NOT_FOUND", 404);
		}
		return { id };
	} catch (error) {
		throwIfDomainError(resolveStudentConstraintError(error), 400);
		throw error;
	}
}
