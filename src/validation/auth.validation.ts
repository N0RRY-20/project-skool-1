import { z } from "zod";

export const loginFormSchema = z.object({
	email: z
		.string()
		.trim()
		.min(1, "Email wajib diisi.")
		.email("Format email tidak valid.")
		.transform((value) => value.toLowerCase()),
	password: z.string().min(1, "Kata sandi wajib diisi."),
	rememberMe: z.boolean(),
});

export type LoginFormInput = z.infer<typeof loginFormSchema>;
