import {
	countSchedulesSummaryRecord,
	createScheduleRecord,
	deleteScheduleRecord,
	getAdminSchedulesOverviewData,
	getTeacherWorkspaceData,
	resolveScheduleConstraintError,
	updateScheduleRecord,
} from "#/db/repositories/schedules.repository.server";
import {
	ServiceError,
	throwIfDomainError,
} from "#/services/service-error.server";
import type {
	AdminSchedulesOverviewData,
	ClassSchedule,
	TeacherWorkspaceData,
} from "#/types";
import type { ScheduleFormInput, ScheduleUpdateInput } from "#/validation";

export async function getAdminSchedulesOverviewService(): Promise<AdminSchedulesOverviewData> {
	return getAdminSchedulesOverviewData();
}

export async function countSchedulesSummaryService(): Promise<{
	totalSchedules: number;
	activeTermSchedules: number;
}> {
	return countSchedulesSummaryRecord();
}

export async function createScheduleService(
	input: ScheduleFormInput,
): Promise<ClassSchedule> {
	try {
		return await createScheduleRecord(input);
	} catch (error) {
		throwIfDomainError(resolveScheduleConstraintError(error), 409);
		throw error;
	}
}

export async function updateScheduleService(
	input: ScheduleUpdateInput,
): Promise<ClassSchedule> {
	try {
		const updated = await updateScheduleRecord(input);
		if (!updated) {
			throw new ServiceError(
				"Data jadwal pelajaran tidak ditemukan.",
				"NOT_FOUND",
				404,
			);
		}
		return updated;
	} catch (error) {
		throwIfDomainError(resolveScheduleConstraintError(error), 409);
		throw error;
	}
}

export async function deleteScheduleService(
	id: number,
): Promise<{ id: number }> {
	const result = await deleteScheduleRecord(id);
	if (!result.deleted) {
		throw new ServiceError(
			"Data jadwal pelajaran tidak ditemukan.",
			"NOT_FOUND",
			404,
		);
	}
	return { id };
}

export async function getMyTeacherWorkspaceService(
	teacherId: string,
): Promise<TeacherWorkspaceData> {
	return getTeacherWorkspaceData(teacherId);
}
