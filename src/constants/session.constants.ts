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
