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
	ServiceError,
	throwIfDomainError,
} from "#/services/service-error.server";
import type {
	AcademicTerm,
	AcademicTermWithStats,
	ActiveAcademicTermSummary,
} from "#/types";
import type {
	AcademicTermFormInput,
	AcademicTermUpdateInput,
} from "#/validation";

export async function listAcademicTermsService(): Promise<
	AcademicTermWithStats[]
> {
	return listAcademicTermsWithStats();
}

export async function getActiveAcademicTermService(): Promise<ActiveAcademicTermSummary> {
	return getActiveAcademicTermSummary();
}

export async function createAcademicTermService(
	input: AcademicTermFormInput,
): Promise<AcademicTerm> {
	try {
		return await createAcademicTermRecord(input);
	} catch (error) {
		throwIfDomainError(resolveAcademicTermConstraintError(error), 400);
		throw error;
	}
}

export async function updateAcademicTermService(
	input: AcademicTermUpdateInput,
): Promise<AcademicTerm> {
	try {
		const updated = await updateAcademicTermRecord(input);
		if (!updated) {
			throw new ServiceError(
				"Data tahun ajaran / semester tidak ditemukan.",
				"NOT_FOUND",
				404,
			);
		}
		return updated;
	} catch (error) {
		throwIfDomainError(resolveAcademicTermConstraintError(error), 400);
		throw error;
	}
}

export async function activateAcademicTermService(
	id: number,
): Promise<AcademicTerm> {
	const activated = await activateAcademicTermRecord(id);
	if (!activated) {
		throw new ServiceError(
			"Data tahun ajaran / semester tidak ditemukan.",
			"NOT_FOUND",
			404,
		);
	}
	return activated;
}

export async function deleteAcademicTermService(
	id: number,
): Promise<{ id: number }> {
	try {
		const result = await deleteAcademicTermRecord(id);
		if (!result.deleted) {
			if (result.reason === "has_classes") {
				throw new ServiceError(
					"Semester ini tidak dapat dihapus karena masih memiliki data kelas.",
					"HAS_CLASSES",
					409,
				);
			}
			throw new ServiceError(
				"Data tahun ajaran / semester tidak ditemukan.",
				"NOT_FOUND",
				404,
			);
		}
		return { id };
	} catch (error) {
		throwIfDomainError(resolveAcademicTermConstraintError(error), 400);
		throw error;
	}
}
