import { z } from "zod";
import {
	MAX_SESSION_AUDIO_SIZE_BYTES,
	MAX_SESSION_AUDIO_SIZE_MB,
} from "#/utils/audio";

export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoDateString(value: string): boolean {
	if (!ISO_DATE_REGEX.test(value)) {
		return false;
	}
	const [yearStr, monthStr, dayStr] = value.split("-");
	const year = Number(yearStr);
	const month = Number(monthStr);
	const day = Number(dayStr);
	const parsed = new Date(year, month - 1, day);
	return (
		parsed.getFullYear() === year &&
		parsed.getMonth() === month - 1 &&
		parsed.getDate() === day
	);
}

const isoDateSchema = z
	.string()
	.trim()
	.refine(isValidIsoDateString, "Format tanggal tidak valid (YYYY-MM-DD).");

export const sessionIdSchema = z.object({
	id: z.number().int().positive("ID pertemuan tidak valid."),
});

export const createTeachingSessionSchema = z.object({
	classSubjectId: z
		.number({ error: "Pilih mata pelajaran kelas terlebih dahulu." })
		.int("ID mapel kelas tidak valid.")
		.positive("Pilih mata pelajaran kelas terlebih dahulu."),
	scheduleId: z
		.number()
		.int("ID jadwal tidak valid.")
		.positive("ID jadwal tidak valid.")
		.nullable()
		.optional(),
	sessionDate: isoDateSchema,
	meetingNo: z
		.number({ error: "Nomor pertemuan harus berupa angka bulat." })
		.int("Nomor pertemuan harus berupa angka bulat.")
		.min(1, "Nomor pertemuan minimal bernilai 1.")
		.max(500, "Nomor pertemuan maksimal 500.")
		.nullable()
		.optional(),
	sessionNotes: z
		.string()
		.trim()
		.max(500, "Catatan pertemuan maksimal 500 karakter.")
		.nullable()
		.optional(),
});

export const updateTeachingSessionMetaSchema = z.object({
	id: z.number().int().positive("ID pertemuan tidak valid."),
	sessionDate: isoDateSchema,
	meetingNo: z
		.number({ error: "Nomor pertemuan harus berupa angka bulat." })
		.int("Nomor pertemuan harus berupa angka bulat.")
		.min(1, "Nomor pertemuan minimal bernilai 1.")
		.max(500, "Nomor pertemuan maksimal 500.")
		.nullable(),
	sessionNotes: z
		.string()
		.trim()
		.max(500, "Catatan pertemuan maksimal 500 karakter.")
		.nullable(),
});

export const attendanceStatusSchema = z.enum([
	"present",
	"sick",
	"permission",
	"absent",
	"late",
	"unmentioned",
]);

export const saveSessionAttendanceSchema = z.object({
	sessionId: z.number().int().positive("ID pertemuan tidak valid."),
	records: z
		.array(
			z.object({
				studentId: z.number().int().positive("ID santri tidak valid."),
				status: attendanceStatusSchema,
			}),
		)
		.min(1, "Minimal satu data kehadiran santri harus dikirim.")
		.max(300, "Maksimal 300 santri dalam satu kali simpan."),
});

export const behaviorSentimentSchema = z.enum([
	"positive",
	"negative",
	"neutral",
]);

export const behaviorCategorySchema = z.enum([
	"adab",
	"keaktifan",
	"disiplin",
	"hafalan",
	"lainnya",
]);

export const createBehaviorLogSchema = z.object({
	sessionId: z.number().int().positive("ID pertemuan tidak valid."),
	studentId: z
		.number({ error: "Pilih santri terlebih dahulu." })
		.int("ID santri tidak valid.")
		.positive("Pilih santri terlebih dahulu."),
	sentiment: behaviorSentimentSchema,
	category: behaviorCategorySchema,
	scoreDelta: z
		.number({ error: "Poin dampak harus berupa angka bulat." })
		.int("Poin dampak harus berupa angka bulat.")
		.min(-50, "Poin dampak minimal -50.")
		.max(50, "Poin dampak maksimal +50."),
	description: z
		.string()
		.trim()
		.min(3, "Deskripsi kejadian minimal 3 karakter.")
		.max(500, "Deskripsi kejadian maksimal 500 karakter."),
});

export const updateBehaviorLogSchema = createBehaviorLogSchema.extend({
	id: z.number().int().positive("ID catatan akhlak tidak valid."),
});

export const behaviorLogIdSchema = z.object({
	id: z.number().int().positive("ID catatan akhlak tidak valid."),
	sessionId: z.number().int().positive("ID pertemuan tidak valid."),
});

export const lessonKeyConceptSchema = z.object({
	term: z
		.string()
		.trim()
		.min(1, "Istilah/kaidah wajib diisi.")
		.max(120, "Istilah maksimal 120 karakter."),
	arabicTerm: z
		.string()
		.trim()
		.max(200, "Istilah Arab maksimal 200 karakter.")
		.optional()
		.transform((value) => (value && value.length > 0 ? value : undefined)),
	explanation: z
		.string()
		.trim()
		.min(1, "Penjelasan kaidah wajib diisi.")
		.max(500, "Penjelasan kaidah maksimal 500 karakter."),
});

export const lessonExampleSchema = z.object({
	arabicText: z
		.string()
		.trim()
		.min(1, "Teks Arab contoh ayat/lafadz wajib diisi.")
		.max(500, "Teks Arab maksimal 500 karakter."),
	transliteration: z
		.string()
		.trim()
		.max(300, "Transliterasi maksimal 300 karakter.")
		.optional()
		.transform((value) => (value && value.length > 0 ? value : undefined)),
	note: z
		.string()
		.trim()
		.max(300, "Catatan contoh maksimal 300 karakter.")
		.optional()
		.transform((value) => (value && value.length > 0 ? value : undefined)),
	sourceRef: z
		.string()
		.trim()
		.max(120, "Rujukan ayat/kitab maksimal 120 karakter.")
		.optional()
		.transform((value) => (value && value.length > 0 ? value : undefined)),
});

export const createLessonTopicSchema = z.object({
	sessionId: z.number().int().positive("ID pertemuan tidak valid."),
	title: z
		.string()
		.trim()
		.min(2, "Judul topik/bab minimal 2 karakter.")
		.max(160, "Judul topik/bab maksimal 160 karakter."),
	description: z
		.string()
		.trim()
		.min(5, "Deskripsi materi minimal 5 karakter.")
		.max(2000, "Deskripsi materi maksimal 2000 karakter."),
	keyConceptsJson: z.array(lessonKeyConceptSchema).max(30).default([]),
	examplesJson: z.array(lessonExampleSchema).max(30).default([]),
	homeworkNote: z
		.string()
		.trim()
		.max(500, "Catatan PR/tugas maksimal 500 karakter.")
		.nullable()
		.optional(),
});

export const updateLessonTopicSchema = createLessonTopicSchema.extend({
	id: z.number().int().positive("ID materi ajar tidak valid."),
});

export const lessonTopicIdSchema = z.object({
	id: z.number().int().positive("ID materi ajar tidak valid."),
	sessionId: z.number().int().positive("ID pertemuan tidak valid."),
});

export type SessionIdInput = z.infer<typeof sessionIdSchema>;
export type CreateTeachingSessionInput = z.infer<
	typeof createTeachingSessionSchema
>;
export type UpdateTeachingSessionMetaInput = z.infer<
	typeof updateTeachingSessionMetaSchema
>;
export type SaveSessionAttendanceInput = z.infer<
	typeof saveSessionAttendanceSchema
>;
export type CreateBehaviorLogInput = z.infer<typeof createBehaviorLogSchema>;
export type UpdateBehaviorLogInput = z.infer<typeof updateBehaviorLogSchema>;
export type BehaviorLogIdInput = z.infer<typeof behaviorLogIdSchema>;
export type CreateLessonTopicInput = z.infer<typeof createLessonTopicSchema>;
export type UpdateLessonTopicInput = z.infer<typeof updateLessonTopicSchema>;
export const requestSessionAudioUploadSchema = z.object({
	fileName: z
		.string()
		.trim()
		.min(1, "Nama berkas audio wajib diisi.")
		.max(255, "Nama berkas audio maksimal 255 karakter."),
	contentType: z
		.string()
		.trim()
		.max(120, "Tipe konten terlalu panjang.")
		.optional()
		.default(""),
	sizeBytes: z
		.number({ error: "Ukuran berkas tidak valid." })
		.int("Ukuran berkas harus berupa bilangan bulat.")
		.positive("Berkas audio tidak boleh kosong.")
		.max(
			MAX_SESSION_AUDIO_SIZE_BYTES,
			`Ukuran berkas melebihi batas maksimal ${MAX_SESSION_AUDIO_SIZE_MB} MB.`,
		),
});

export const confirmSessionAudioUploadSchema = z.object({
	key: z
		.string()
		.trim()
		.min(1, "Object key audio wajib diisi.")
		.max(512, "Object key audio terlalu panjang."),
	contentType: z
		.string()
		.trim()
		.max(120, "Tipe konten terlalu panjang.")
		.optional()
		.default(""),
	durationSec: z
		.number({ error: "Durasi audio tidak valid." })
		.int("Durasi audio harus berupa detik bulat.")
		.min(0, "Durasi audio tidak boleh negatif.")
		.max(86400, "Durasi audio melebihi batas maksimum.")
		.nullable()
		.optional(),
});

export type LessonTopicIdInput = z.infer<typeof lessonTopicIdSchema>;
export type RequestSessionAudioUploadInput = z.infer<
	typeof requestSessionAudioUploadSchema
>;
export type ConfirmSessionAudioUploadInput = z.infer<
	typeof confirmSessionAudioUploadSchema
>;
