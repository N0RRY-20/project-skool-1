import { z } from "zod";

export const gradeComponentKeySchema = z.enum([
	"uh1",
	"uh2",
	"uh3",
	"task_adab",
	"exam_score",
]);

export const gradingConfigSchema = z
	.object({
		activeComponents: z
			.array(gradeComponentKeySchema)
			.min(1, "Pilih minimal 1 komponen nilai aktif.")
			.refine((items) => new Set(items).size === items.length, {
				message: "Komponen nilai tidak boleh duplikat.",
			}),
		weights: z.object({
			dailyAverage: z
				.number({ error: "Bobot harian harus berupa angka." })
				.min(0, "Bobot harian minimal 0%.")
				.max(1, "Bobot harian maksimal 100%."),
			examScore: z
				.number({ error: "Bobot ujian harus berupa angka." })
				.min(0, "Bobot ujian minimal 0%.")
				.max(1, "Bobot ujian maksimal 100%."),
		}),
		kkm: z
			.number({ error: "KKM kelas harus berupa angka bulat." })
			.int("KKM kelas harus berupa bilangan bulat.")
			.min(0, "KKM kelas minimal bernilai 0.")
			.max(100, "KKM kelas maksimal bernilai 100.")
			.optional(),
		normalizeOver100: z.boolean().optional(),
	})
	.refine(
		(config) =>
			Math.abs(config.weights.dailyAverage + config.weights.examScore - 1) <=
			0.001,
		{
			message: "Total bobot nilai harian dan ujian harus 100%.",
			path: ["weights"],
		},
	);

export const classFormSchema = z.object({
	termId: z
		.number({ error: "Tahun ajaran / semester tidak valid." })
		.int()
		.positive("Pilih tahun ajaran / semester terlebih dahulu."),
	name: z
		.string()
		.trim()
		.min(2, "Nama kelas minimal 2 karakter.")
		.max(100, "Nama kelas maksimal 100 karakter."),
	gradeLevel: z
		.number({ error: "Tingkat kelas harus berupa angka bulat." })
		.int("Tingkat kelas harus berupa bilangan bulat.")
		.min(1, "Tingkat kelas minimal bernilai 1.")
		.max(12, "Tingkat kelas maksimal bernilai 12."),
	defaultSheetTab: z
		.string()
		.trim()
		.max(50, "Nama tab sheet maksimal 50 karakter.")
		.nullable(),
});

export const classUpdateSchema = classFormSchema.extend({
	id: z.number().int().positive("ID kelas tidak valid."),
});

export const classIdSchema = z.object({
	id: z.number().int().positive("ID kelas tidak valid."),
});

export const classSubjectFormSchema = z.object({
	classId: z.number().int().positive("ID kelas tidak valid."),
	subjectId: z
		.number({ error: "Mata pelajaran tidak valid." })
		.int()
		.positive("Pilih mata pelajaran terlebih dahulu."),
	teacherId: z
		.string()
		.trim()
		.min(1, "Pilihan guru pengampu tidak valid.")
		.nullable()
		.optional(),
	defaultSheetTab: z
		.string()
		.trim()
		.max(50, "Nama tab sheet maksimal 50 karakter.")
		.nullable(),
	gradingConfigJson: gradingConfigSchema,
});

export const classSubjectUpdateSchema = z.object({
	id: z.number().int().positive("ID mapel kelas tidak valid."),
	teacherId: z
		.string()
		.trim()
		.min(1, "Pilihan guru pengampu tidak valid.")
		.nullable()
		.optional(),
	defaultSheetTab: z
		.string()
		.trim()
		.max(50, "Nama tab sheet maksimal 50 karakter.")
		.nullable(),
	gradingConfigJson: gradingConfigSchema,
});

export const classSubjectIdSchema = z.object({
	id: z.number().int().positive("ID mapel kelas tidak valid."),
});

export const classEnrollmentBatchSchema = z.object({
	classId: z.number().int().positive("ID kelas tidak valid."),
	studentIds: z
		.array(z.number().int().positive("ID santri tidak valid."))
		.min(1, "Pilih minimal 1 santri untuk dimasukkan ke kelas.")
		.max(200, "Maksimal 200 santri dalam sekali pendaftaran."),
});

export const classEnrollmentUpdateSchema = z.object({
	id: z.number().int().positive("ID anggota kelas tidak valid."),
	rollNumber: z
		.number({ error: "Nomor absen harus berupa angka bulat." })
		.int("Nomor absen harus berupa bilangan bulat.")
		.min(1, "Nomor absen minimal bernilai 1.")
		.max(9999, "Nomor absen maksimal 9999.")
		.nullable(),
	reportSheetTab: z
		.string()
		.trim()
		.max(50, "Nama tab rapor maksimal 50 karakter.")
		.nullable(),
	reportSheetRow: z
		.number({ error: "Nomor baris blanko harus berupa angka bulat." })
		.int("Nomor baris blanko harus berupa bilangan bulat.")
		.min(1, "Nomor baris blanko minimal bernilai 1.")
		.max(99999, "Nomor baris blanko terlalu besar.")
		.nullable(),
	excludeFromRemedial: z.boolean(),
});

export const classEnrollmentIdSchema = z.object({
	id: z.number().int().positive("ID anggota kelas tidak valid."),
});

export type ClassFormInput = z.infer<typeof classFormSchema>;
export type ClassUpdateInput = z.infer<typeof classUpdateSchema>;
export type ClassIdInput = z.infer<typeof classIdSchema>;
export type ClassSubjectFormInput = z.infer<typeof classSubjectFormSchema>;
export type ClassSubjectUpdateInput = z.infer<typeof classSubjectUpdateSchema>;
export type ClassSubjectIdInput = z.infer<typeof classSubjectIdSchema>;
export type ClassEnrollmentBatchInput = z.infer<
	typeof classEnrollmentBatchSchema
>;
export type ClassEnrollmentUpdateInput = z.infer<
	typeof classEnrollmentUpdateSchema
>;
export type ClassEnrollmentIdInput = z.infer<typeof classEnrollmentIdSchema>;
