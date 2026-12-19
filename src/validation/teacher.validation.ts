import { z } from "zod";

export const teacherRoleValueSchema = z.enum(["guru", "admin,guru", "admin"], {
	error: "Pilih peran akun yang valid (Guru, Admin & Guru, atau Admin).",
});

export const teacherIdSchema = z.object({
	id: z.string().trim().min(1, "ID akun tidak valid."),
});

export const createTeacherSchema = z.object({
	name: z
		.string()
		.trim()
		.min(2, "Nama lengkap minimal 2 karakter.")
		.max(120, "Nama lengkap maksimal 120 karakter."),
	email: z
		.string()
		.trim()
		.min(1, "Email wajib diisi.")
		.email("Format email tidak valid.")
		.transform((value) => value.toLowerCase()),
	password: z
		.string()
		.min(8, "Kata sandi minimal 8 karakter.")
		.max(100, "Kata sandi maksimal 100 karakter."),
	role: teacherRoleValueSchema,
});

export const updateTeacherSchema = z.object({
	id: z.string().trim().min(1, "ID akun tidak valid."),
	name: z
		.string()
		.trim()
		.min(2, "Nama lengkap minimal 2 karakter.")
		.max(120, "Nama lengkap maksimal 120 karakter."),
	email: z
		.string()
		.trim()
		.min(1, "Email wajib diisi.")
		.email("Format email tidak valid.")
		.transform((value) => value.toLowerCase()),
	role: teacherRoleValueSchema,
});

export const resetTeacherPasswordSchema = z.object({
	id: z.string().trim().min(1, "ID akun tidak valid."),
	newPassword: z
		.string()
		.min(8, "Kata sandi baru minimal 8 karakter.")
		.max(100, "Kata sandi baru maksimal 100 karakter."),
});

export const toggleTeacherStatusSchema = z.object({
	id: z.string().trim().min(1, "ID akun tidak valid."),
	banned: z.boolean(),
	banReason: z
		.string()
		.trim()
		.max(200, "Alasan penonaktifan maksimal 200 karakter.")
		.nullable()
		.optional(),
});

export type TeacherRoleValueInput = z.infer<typeof teacherRoleValueSchema>;
export type CreateTeacherInput = z.infer<typeof createTeacherSchema>;
export type UpdateTeacherInput = z.infer<typeof updateTeacherSchema>;
export type ResetTeacherPasswordInput = z.infer<
	typeof resetTeacherPasswordSchema
>;
export type ToggleTeacherStatusInput = z.infer<
	typeof toggleTeacherStatusSchema
>;
export type TeacherIdInput = z.infer<typeof teacherIdSchema>;
