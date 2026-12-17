export function getErrorMessage(
	error: unknown,
	fallback = "Terjadi kesalahan yang tidak terduga.",
): string {
	if (error instanceof Error && error.message.trim()) {
		return error.message;
	}
	if (typeof error === "string" && error.trim()) {
		return error;
	}
	return fallback;
}
