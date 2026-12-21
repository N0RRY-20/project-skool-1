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
import {
	ServiceError,
	throwIfDomainError,
} from "#/services/service-error.server";
import type {
	TeacherAccountWithStats,
	TeacherOption,
	TeachersSummaryStats,
} from "#/types";
import type {
	CreateTeacherInput,
	ResetTeacherPasswordInput,
	ToggleTeacherStatusInput,
	UpdateTeacherInput,
} from "#/validation";

export async function listTeachersService(): Promise<
	TeacherAccountWithStats[]
> {
	return listTeachersWithStats();
}

export async function countTeachersSummaryService(): Promise<TeachersSummaryStats> {
	return countTeachersSummaryRecord();
}

export async function createTeacherService(
	input: CreateTeacherInput,
): Promise<TeacherOption> {
	try {
		return await createTeacherRecord(input);
	} catch (error) {
		throwIfDomainError(resolveTeacherConstraintError(error), 400);
		throw error;
	}
}

export async function updateTeacherService(
	input: UpdateTeacherInput,
	actorId: string,
): Promise<TeacherOption> {
	try {
		const updated = await updateTeacherRecord(input, actorId);
		if (!updated) {
			throw new ServiceError("Akun guru tidak ditemukan.", "NOT_FOUND", 404);
		}
		return updated;
	} catch (error) {
		throwIfDomainError(resolveTeacherConstraintError(error), 400);
		throw error;
	}
}

export async function resetTeacherPasswordService(
	input: ResetTeacherPasswordInput,
	actorId: string,
): Promise<{ id: string }> {
	const result = await resetTeacherPasswordRecord(input, actorId);
	if (!result.updated) {
		throw new ServiceError("Akun guru tidak ditemukan.", "NOT_FOUND", 404);
	}
	return { id: input.id };
}

export async function toggleTeacherStatusService(
	input: ToggleTeacherStatusInput,
	actorId: string,
): Promise<TeacherOption> {
	try {
		const updated = await toggleTeacherStatusRecord(input, actorId);
		if (!updated) {
			throw new ServiceError("Akun guru tidak ditemukan.", "NOT_FOUND", 404);
		}
		return updated;
	} catch (error) {
		throwIfDomainError(resolveTeacherConstraintError(error), 400);
		throw error;
	}
}

export async function deleteTeacherService(
	id: string,
	actorId: string,
): Promise<{ id: string }> {
	const result = await deleteTeacherRecord(id, actorId);
	if (!result.deleted) {
		if (result.reason === "self") {
			throw new ServiceError(
				"Anda tidak dapat menghapus akun yang sedang digunakan.",
				"SELF_DELETE",
				409,
			);
		}
		if (result.reason === "last_admin") {
			throw new ServiceError(
				"Tidak dapat menghapus satu-satunya akun Admin aktif di dalam sistem.",
				"LAST_ADMIN",
				409,
			);
		}
		if (result.reason === "has_records") {
			throw new ServiceError(
				"Akun tidak dapat dihapus karena masih ditugaskan pada mata pelajaran kelas, jadwal override, atau riwayat pertemuan mengajar. Alihkan pengampu terlebih dahulu atau nonaktifkan akun.",
				"HAS_RECORDS",
				409,
			);
		}
		throw new ServiceError("Akun guru tidak ditemukan.", "NOT_FOUND", 404);
	}
	return { id };
}
