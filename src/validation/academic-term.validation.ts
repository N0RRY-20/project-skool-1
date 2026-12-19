import { z } from "zod";

export const academicTermFormSchema = z.object({
	name: z
		.string()
		.trim()
		.min(3, "Nama tahun ajaran/semester minimal 3 karakter.")
		.max(100, "Nama tahun ajaran/semester maksimal 100 karakter."),
	kkmDefault: z
		.number({
			error: "KKM harus berupa angka bulat.",
		})
		.int("KKM harus berupa bilangan bulat.")
		.min(0, "KKM minimal bernilai 0.")
		.max(100, "KKM maksimal bernilai 100."),
	isActive: z.boolean(),
});

export const academicTermUpdateSchema = academicTermFormSchema.extend({
	id: z.number().int().positive("ID tahun ajaran tidak valid."),
});

export const academicTermIdSchema = z.object({
	id: z.number().int().positive("ID tahun ajaran tidak valid."),
});

export type AcademicTermFormInput = z.infer<typeof academicTermFormSchema>;
export type AcademicTermUpdateInput = z.infer<typeof academicTermUpdateSchema>;
export type AcademicTermIdInput = z.infer<typeof academicTermIdSchema>;
