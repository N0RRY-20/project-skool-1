import {
	countSubjectsRecord,
	createSubjectRecord,
	deleteSubjectRecord,
	listSubjectsWithStats,
	resolveSubjectConstraintError,
	updateSubjectRecord,
} from "#/db/repositories/subjects.repository.server";
import {
	ServiceError,
	throwIfDomainError,
} from "#/services/service-error.server";
import type { Subject, SubjectWithStats } from "#/types";
import type { SubjectFormInput, SubjectUpdateInput } from "#/validation";

export async function listSubjectsService(): Promise<SubjectWithStats[]> {
	return listSubjectsWithStats();
}

export async function countSubjectsService(): Promise<number> {
	return countSubjectsRecord();
}

export async function createSubjectService(
	input: SubjectFormInput,
): Promise<Subject> {
	try {
		return await createSubjectRecord(input);
	} catch (error) {
		throwIfDomainError(resolveSubjectConstraintError(error), 400);
		throw error;
	}
}

export async function updateSubjectService(
	input: SubjectUpdateInput,
): Promise<Subject> {
	try {
		const updated = await updateSubjectRecord(input);
		if (!updated) {
			throw new ServiceError(
				"Data mata pelajaran tidak ditemukan.",
				"NOT_FOUND",
				404,
			);
		}
		return updated;
	} catch (error) {
		throwIfDomainError(resolveSubjectConstraintError(error), 400);
		throw error;
	}
}

export async function deleteSubjectService(
	id: number,
): Promise<{ id: number }> {
	try {
		const result = await deleteSubjectRecord(id);
		if (!result.deleted) {
			if (result.reason === "in_use") {
				throw new ServiceError(
					"Mata pelajaran tidak dapat dihapus karena masih dipakai di kelas, materi, atau bank soal.",
					"IN_USE",
					409,
				);
			}
			throw new ServiceError(
				"Data mata pelajaran tidak ditemukan.",
				"NOT_FOUND",
				404,
			);
		}
		return { id };
	} catch (error) {
		throwIfDomainError(resolveSubjectConstraintError(error), 400);
		throw error;
	}
}
