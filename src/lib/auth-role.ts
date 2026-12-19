/**
 * Memeriksa apakah nilai role pengguna mengandung peran `admin`.
 * Mendukung format role tunggal (`"admin"`) maupun dipisah koma (`"admin,guru"`).
 */
export function isAdminRole(role?: string | null): boolean {
	if (!role) {
		return false;
	}

	return role
		.split(",")
		.map((part) => part.trim().toLowerCase())
		.includes("admin");
}

/**
 * Memvalidasi path redirect internal agar hanya mengarah ke path relatif aplikasi.
 */
export function sanitizeRedirectPath(
	target?: string | null,
	fallback = "/dashboard",
): string {
	if (!target) {
		return fallback;
	}

	const trimmed = target.trim();
	if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
		return fallback;
	}

	return trimmed;
}
