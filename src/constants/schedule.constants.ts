export const SCHEDULE_DAYS = [
	{ value: 1, label: "Senin", shortLabel: "Sen" },
	{ value: 2, label: "Selasa", shortLabel: "Sel" },
	{ value: 3, label: "Rabu", shortLabel: "Rab" },
	{ value: 4, label: "Kamis", shortLabel: "Kam" },
	{ value: 5, label: "Jumat", shortLabel: "Jum" },
	{ value: 6, label: "Sabtu", shortLabel: "Sab" },
	{ value: 7, label: "Ahad", shortLabel: "Aha" },
] as const;

export type ScheduleDayValue = (typeof SCHEDULE_DAYS)[number]["value"];

export const TEACHER_ACCOUNT_ROLE_OPTIONS = [
	{
		value: "guru",
		label: "Guru",
		description: "Mengakses Area Guru dan jadwal mengajar.",
	},
	{
		value: "admin,guru",
		label: "Admin & Guru",
		description: "Mengelola seluruh Area Admin sekaligus merangkap mengajar.",
	},
	{
		value: "admin",
		label: "Admin",
		description: "Mengelola Area Admin (tetap dapat membuka Area Guru).",
	},
] as const;

export type TeacherAccountRoleValue =
	(typeof TEACHER_ACCOUNT_ROLE_OPTIONS)[number]["value"];

export function getScheduleDayLabel(dayOfWeek: number): string {
	return (
		SCHEDULE_DAYS.find((day) => day.value === dayOfWeek)?.label ??
		`Hari ${dayOfWeek}`
	);
}

export function formatScheduleTimeLabel(slot: {
	periodNumber: number | null;
	startTime: string | null;
	endTime: string | null;
}): string {
	const parts: string[] = [];
	if (slot.periodNumber !== null) {
		parts.push(`Jam ke-${slot.periodNumber}`);
	}
	if (slot.startTime && slot.endTime) {
		parts.push(`${slot.startTime}–${slot.endTime}`);
	}
	return parts.length > 0 ? parts.join(" • ") : "-";
}

export function getCurrentIsoDayOfWeek(date: Date = new Date()): number {
	const jsDay = date.getDay();
	return jsDay === 0 ? 7 : jsDay;
}

export function normalizeRoomKey(
	room: string | null | undefined,
): string | null {
	if (!room) {
		return null;
	}
	const collapsed = room.trim().replace(/\s+/g, " ").toLowerCase();
	return collapsed.length > 0 ? collapsed : null;
}

export function doScheduleSlotsOverlap(
	a: {
		periodNumber: number | null;
		startTime: string | null;
		endTime: string | null;
	},
	b: {
		periodNumber: number | null;
		startTime: string | null;
		endTime: string | null;
	},
): boolean {
	const periodOverlap =
		a.periodNumber !== null &&
		b.periodNumber !== null &&
		a.periodNumber === b.periodNumber;

	const timeOverlap =
		a.startTime !== null &&
		a.endTime !== null &&
		b.startTime !== null &&
		b.endTime !== null &&
		a.startTime < b.endTime &&
		b.startTime < a.endTime;

	return periodOverlap || timeOverlap;
}
