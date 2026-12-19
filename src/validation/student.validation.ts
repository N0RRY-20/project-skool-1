import { z } from "zod";

export const studentGenderSchema = z.enum(["M", "F"], {
	error: "Pilih jenis kelamin santri.",
});

export const studentFormSchema = z.object({
	fullName: z
		.string()
		.trim()
		.min(2, "Nama lengkap santri minimal 2 karakter.")
		.max(120, "Nama lengkap santri maksimal 120 karakter."),
	gender: studentGenderSchema,
	isMaLoncatan: z.boolean(),
});

export const studentUpdateSchema = studentFormSchema.extend({
	id: z.number().int().positive("ID santri tidak valid."),
});

export const studentIdSchema = z.object({
	id: z.number().int().positive("ID santri tidak valid."),
});

export type StudentFormInput = z.infer<typeof studentFormSchema>;
export type StudentUpdateInput = z.infer<typeof studentUpdateSchema>;
export type StudentIdInput = z.infer<typeof studentIdSchema>;
