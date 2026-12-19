/**
 * Memecah string role Better Auth (mis. `"admin"`, `"guru"`, `"admin,guru"`)
 * menjadi array role huruf kecil tanpa duplikasi spasi.
 */
export function parseRoleList(role?: string | null): string[] {
	if (!role) {
		return [];
	}

	return role
		.split(",")
		.map((part) => part.trim().toLowerCase())
		.filter((part) => part.length > 0);
}

/**
 * Memeriksa apakah nilai role pengguna mengandung peran `admin`.
 */
export function isAdminRole(role?: string | null): boolean {
	return parseRoleList(role).includes("admin");
}

/**
 * Memeriksa apakah nilai role pengguna mengandung peran `guru`.
 */
export function isTeacherRole(role?: string | null): boolean {
	return parseRoleList(role).includes("guru");
}

/**
 * Memeriksa apakah pengguna dapat mengakses Area Guru (`/guru/...`).
 * Admin boleh merangkap sehingga tetap dapat membuka Area Guru.
 */
export function canAccessTeacherArea(role?: string | null): boolean {
	return isAdminRole(role) || isTeacherRole(role);
}

/**
 * Memeriksa apakah pengguna dapat ditugaskan sebagai pengampu mata pelajaran / jadwal.
 */
export function canBeAssignedAsTeacher(role?: string | null): boolean {
	return isAdminRole(role) || isTeacherRole(role);
}

/**
 * Menentukan halaman dashboard bawaan berdasarkan role pengguna.
 */
export function getDefaultRouteForRole(
	role?: string | null,
): "/admin/dashboard" | "/guru/dashboard" | null {
	if (isAdminRole(role)) {
		return "/admin/dashboard";
	}
	if (isTeacherRole(role)) {
		return "/guru/dashboard";
	}
	return null;
}

/**
 * Menghasilkan label badge role yang mudah dibaca di antarmuka.
 */
export function formatRoleBadgeLabel(role?: string | null): string {
	const admin = isAdminRole(role);
	const teacher = isTeacherRole(role);

	if (admin && teacher) {
		return "Admin & Guru";
	}
	if (admin) {
		return "Admin";
	}
	if (teacher) {
		return "Guru";
	}
	return "Pengguna";
}

/**
 * Memvalidasi path redirect internal agar hanya mengarah ke path relatif aplikasi.
 */
export function sanitizeRedirectPath(
	target?: string | null,
	fallback = "/admin/dashboard",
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

/**
 * Menentukan tujuan redirect pasca login yang aman sesuai role pengguna
 * agar guru non-admin tidak pernah diarahkan ke `/admin/...` atau loop ke `/login`.
 */
export function resolvePostLoginRedirect(
	role?: string | null,
	requestedRedirect?: string | null,
): string | null {
	if (!canAccessTeacherArea(role)) {
		return null;
	}

	const defaultRoute = isAdminRole(role)
		? "/admin/dashboard"
		: "/guru/dashboard";

	if (!requestedRedirect) {
		return defaultRoute;
	}

	const trimmed = requestedRedirect.trim();
	if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
		return defaultRoute;
	}

	const pathname = trimmed.split("?")[0]?.split("#")[0] ?? trimmed;
	if (pathname === "/login") {
		return defaultRoute;
	}

	if (
		!isAdminRole(role) &&
		(pathname === "/admin" || pathname.startsWith("/admin/"))
	) {
		return defaultRoute;
	}

	return trimmed;
}
