export const ATTENDANCE_STATUS_OPTIONS = [
	{ value: "present", label: "Hadir", shortLabel: "H" },
	{ value: "sick", label: "Sakit", shortLabel: "S" },
	{ value: "permission", label: "Izin", shortLabel: "I" },
	{ value: "absent", label: "Alpa", shortLabel: "A" },
	{ value: "late", label: "Terlambat", shortLabel: "T" },
	{ value: "unmentioned", label: "Belum Diabsen", shortLabel: "-" },
] as const;

export const QUICK_ATTENDANCE_OPTIONS = ATTENDANCE_STATUS_OPTIONS.filter(
	(item) => item.value !== "unmentioned",
);

export const BEHAVIOR_SENTIMENT_OPTIONS = [
	{ value: "positive", label: "Positif (+)", defaultDelta: 5 },
	{ value: "negative", label: "Perlu Pembinaan (-)", defaultDelta: -5 },
	{ value: "neutral", label: "Netral (0)", defaultDelta: 0 },
] as const;

export const BEHAVIOR_CATEGORY_OPTIONS = [
	{ value: "adab", label: "Adab & Akhlak" },
	{ value: "keaktifan", label: "Keaktifan" },
	{ value: "disiplin", label: "Disiplin" },
	{ value: "hafalan", label: "Hafalan" },
	{ value: "lainnya", label: "Lainnya" },
] as const;

export const SESSION_STATUS_LABELS: Record<string, string> = {
	uploaded: "Diunggah",
	processing: "Diproses",
	needs_review: "Draf / Sedang Diisi",
	approved: "Disahkan",
	failed: "Gagal",
};

const INDONESIAN_WEEKDAYS = [
	"Ahad",
	"Senin",
	"Selasa",
	"Rabu",
	"Kamis",
	"Jumat",
	"Sabtu",
] as const;

const INDONESIAN_MONTHS = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"Mei",
	"Jun",
	"Jul",
	"Agu",
	"Sep",
	"Okt",
	"Nov",
	"Des",
] as const;

/**
 * Menghasilkan string tanggal lokal `YYYY-MM-DD` tanpa pergeseran zona waktu UTC
 * agar akurat untuk zona waktu WIB (UTC+7).
 */
export function getTodayDateString(date: Date = new Date()): string {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
}

/**
 * Memformat tanggal ISO `YYYY-MM-DD` menjadi format Indonesia yang ringkas
 * (contoh: `"Sabtu, 19 Des 2026"`) dengan parsing manual agar bebas bug timezone.
 */
export function formatIndonesianDate(isoDate: string): string {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
	if (!match) {
		return isoDate;
	}

	const year = Number(match[1]);
	const monthIndex = Number(match[2]) - 1;
	const day = Number(match[3]);

	if (monthIndex < 0 || monthIndex > 11 || day < 1 || day > 31) {
		return isoDate;
	}

	const parsed = new Date(year, monthIndex, day);
	const weekday = INDONESIAN_WEEKDAYS[parsed.getDay()] ?? "";
	const monthLabel = INDONESIAN_MONTHS[monthIndex] ?? "";

	return `${weekday}, ${day} ${monthLabel} ${year}`;
}

export function getAttendanceStatusLabel(status: string): string {
	return (
		ATTENDANCE_STATUS_OPTIONS.find((item) => item.value === status)?.label ??
		status
	);
}

export function getBehaviorSentimentLabel(sentiment: string): string {
	return (
		BEHAVIOR_SENTIMENT_OPTIONS.find((item) => item.value === sentiment)
			?.label ?? sentiment
	);
}

export function getBehaviorCategoryLabel(category: string): string {
	return (
		BEHAVIOR_CATEGORY_OPTIONS.find((item) => item.value === category)?.label ??
		category
	);
}

export function getSessionStatusLabel(status: string): string {
	return SESSION_STATUS_LABELS[status] ?? status;
}

/**
 * Mengurai teks jam (`HH:MM` atau `HH:MM:SS`) menjadi total menit sejak 00:00.
 */
export function parseClockMinutes(
	hhmm: string | null | undefined,
): number | null {
	if (!hhmm) {
		return null;
	}
	const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(hhmm.trim());
	if (!match) {
		return null;
	}
	const hours = Number(match[1]);
	const minutes = Number(match[2]);
	if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
		return null;
	}
	return hours * 60 + minutes;
}

/**
 * Memformat objek Date atau string timestamp menjadi jam lokal `HH:MM`.
 */
export function formatClockTime(value: Date | string): string {
	const parsed = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(parsed.getTime())) {
		return "-";
	}
	const hours = String(parsed.getHours()).padStart(2, "0");
	const minutes = String(parsed.getMinutes()).padStart(2, "0");
	return `${hours}:${minutes}`;
}

/**
 * Memformat selisih menit keterlambatan menjadi label ringkas bahasa Indonesia.
 */
export function formatLateMinutesLabel(minutes: number): string {
	const total = Math.max(0, Math.round(minutes));
	if (total < 60) {
		return `${total} mnt`;
	}
	const hours = Math.floor(total / 60);
	const remMinutes = total % 60;
	if (remMinutes === 0) {
		return `${hours} jam`;
	}
	return `${hours} jam ${remMinutes} mnt`;
}

export interface SessionPunctualityResult {
	status: "on_time" | "late";
	lateMinutes: number;
	startedTimeLabel: string;
}

/**
 * Menghitung ketepatan waktu mulai pertemuan dibanding jam jadwal (tanpa DB).
 * Hanya dievaluasi bila tanggal mulai aktual sama dengan `sessionDate`.
 */
export function evaluateSessionPunctuality(params: {
	sessionDate: string;
	scheduleStartTime: string | null;
	startedAt: Date | string;
}): SessionPunctualityResult | null {
	const startedDate =
		params.startedAt instanceof Date
			? params.startedAt
			: new Date(params.startedAt);
	if (Number.isNaN(startedDate.getTime())) {
		return null;
	}

	const scheduleStartMin = parseClockMinutes(params.scheduleStartTime);
	if (scheduleStartMin === null) {
		return null;
	}

	if (getTodayDateString(startedDate) !== params.sessionDate) {
		return null;
	}

	const startedMin = startedDate.getHours() * 60 + startedDate.getMinutes();
	const diff = startedMin - scheduleStartMin;
	const startedTimeLabel = formatClockTime(startedDate);

	if (diff > 0) {
		return {
			status: "late",
			lateMinutes: diff,
			startedTimeLabel,
		};
	}

	return {
		status: "on_time",
		lateMinutes: 0,
		startedTimeLabel,
	};
}

export interface LiveScheduleDelayResult {
	status: "upcoming" | "ongoing_late" | "ended";
	lateMinutes: number;
}

/**
 * Mengevaluasi apakah slot jadwal hari ini yang belum dimulai sudah terlambat
 * dibanding waktu sekarang di perangkat guru.
 */
export function evaluateLiveScheduleDelay(params: {
	startTime: string | null;
	endTime: string | null;
	now: Date;
}): LiveScheduleDelayResult | null {
	const startMin = parseClockMinutes(params.startTime);
	if (startMin === null) {
		return null;
	}

	const nowMin = params.now.getHours() * 60 + params.now.getMinutes();
	if (nowMin <= startMin) {
		return { status: "upcoming", lateMinutes: 0 };
	}

	const lateMinutes = nowMin - startMin;
	const endMin = parseClockMinutes(params.endTime);
	if (endMin !== null && nowMin > endMin) {
		return { status: "ended", lateMinutes };
	}

	return { status: "ongoing_late", lateMinutes };
}
