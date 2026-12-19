import { z } from "zod";

export const TIME_HH_MM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const scheduleFormBaseObject = z.object({
	classSubjectId: z
		.number({ error: "Pilih mata pelajaran kelas terlebih dahulu." })
		.int("ID mapel kelas tidak valid.")
		.positive("Pilih mata pelajaran kelas terlebih dahulu."),
	teacherId: z
		.string()
		.trim()
		.min(1, "Pilihan guru pengganti tidak valid.")
		.nullable(),
	dayOfWeek: z
		.number({ error: "Pilih hari mengajar terlebih dahulu." })
		.int("Hari harus berupa angka bulat 1–7.")
		.min(1, "Hari harus berada antara Senin (1) hingga Ahad (7).")
		.max(7, "Hari harus berada antara Senin (1) hingga Ahad (7)."),
	periodNumber: z
		.number({ error: "Jam ke- harus berupa angka bulat." })
		.int("Jam ke- harus berupa angka bulat.")
		.min(1, "Jam ke- minimal bernilai 1.")
		.max(20, "Jam ke- maksimal bernilai 20.")
		.nullable(),
	startTime: z
		.string()
		.trim()
		.regex(TIME_HH_MM_REGEX, "Format jam mulai harus HH:mm (contoh: 07:30).")
		.nullable(),
	endTime: z
		.string()
		.trim()
		.regex(TIME_HH_MM_REGEX, "Format jam selesai harus HH:mm (contoh: 08:45).")
		.nullable(),
	room: z
		.string()
		.trim()
		.max(60, "Nama ruang maksimal 60 karakter.")
		.nullable(),
	notes: z
		.string()
		.trim()
		.max(200, "Catatan jadwal maksimal 200 karakter.")
		.nullable(),
});

function applyScheduleSlotValidation(
	value: {
		periodNumber: number | null;
		startTime: string | null;
		endTime: string | null;
	},
	ctx: z.RefinementCtx,
) {
	const hasStart = value.startTime !== null;
	const hasEnd = value.endTime !== null;

	if (hasStart !== hasEnd) {
		ctx.addIssue({
			code: "custom",
			path: [hasStart ? "endTime" : "startTime"],
			message:
				"Jika mengisi rentang waktu, jam mulai dan jam selesai wajib diisi keduanya.",
		});
		return;
	}

	if (
		value.startTime !== null &&
		value.endTime !== null &&
		value.startTime >= value.endTime
	) {
		ctx.addIssue({
			code: "custom",
			path: ["endTime"],
			message: "Jam selesai harus lebih besar daripada jam mulai.",
		});
	}

	if (value.periodNumber === null && !hasStart) {
		ctx.addIssue({
			code: "custom",
			path: ["periodNumber"],
			message:
				"Isi minimal salah satu: Jam ke- atau rentang waktu mulai–selesai.",
		});
	}
}

export const scheduleFormSchema = scheduleFormBaseObject.superRefine(
	applyScheduleSlotValidation,
);

export const scheduleUpdateSchema = scheduleFormBaseObject
	.extend({
		id: z.number().int().positive("ID jadwal tidak valid."),
	})
	.superRefine(applyScheduleSlotValidation);

export const scheduleIdSchema = z.object({
	id: z.number().int().positive("ID jadwal tidak valid."),
});

export type ScheduleFormInput = z.infer<typeof scheduleFormSchema>;
export type ScheduleUpdateInput = z.infer<typeof scheduleUpdateSchema>;
export type ScheduleIdInput = z.infer<typeof scheduleIdSchema>;
