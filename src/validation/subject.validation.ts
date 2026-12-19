import { z } from "zod";

export const subjectFormSchema = z.object({
	name: z
		.string()
		.trim()
		.min(2, "Nama mata pelajaran minimal 2 karakter.")
		.max(100, "Nama mata pelajaran maksimal 100 karakter."),
});

export const subjectUpdateSchema = subjectFormSchema.extend({
	id: z.number().int().positive("ID mata pelajaran tidak valid."),
});

export const subjectIdSchema = z.object({
	id: z.number().int().positive("ID mata pelajaran tidak valid."),
});

export type SubjectFormInput = z.infer<typeof subjectFormSchema>;
export type SubjectUpdateInput = z.infer<typeof subjectUpdateSchema>;
export type SubjectIdInput = z.infer<typeof subjectIdSchema>;
