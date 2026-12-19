import { generateId } from "better-auth";
import { hashPassword } from "better-auth/crypto";
import { and, asc, count, desc, eq, ne, sql } from "drizzle-orm";
import { db } from "#/db/index.server";
import {
	account,
	classSchedules,
	classSubjects,
	session,
	teachingSessions,
	user,
} from "#/db/schemas";
import { canBeAssignedAsTeacher, isAdminRole } from "#/lib/auth-role";
import type {
	TeacherAccountWithStats,
	TeacherOption,
	TeachersSummaryStats,
} from "#/types";
import { extractPgErrorInfo } from "#/utils/server-error.server";
import type {
	CreateTeacherInput,
	ResetTeacherPasswordInput,
	ToggleTeacherStatusInput,
	UpdateTeacherInput,
} from "#/validation";

type DbOrTx = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export class TeacherDomainError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "TeacherDomainError";
	}
}

export function resolveTeacherConstraintError(error: unknown): string | null {
	if (error instanceof TeacherDomainError) {
		return error.message;
	}

	const { code, constraint } = extractPgErrorInfo(error);
	if (
		code === "23505" &&
		(constraint === "user_email_unique" || constraint?.includes("email"))
	) {
		return "Email tersebut sudah terdaftar pada akun lain.";
	}

	return null;
}

async function countOtherActiveAdmins(
	tx: DbOrTx,
	excludeUserId: string,
): Promise<number> {
	const rows = await tx
		.select({
			id: user.id,
			role: user.role,
			banned: user.banned,
		})
		.from(user)
		.where(ne(user.id, excludeUserId));

	return rows.filter((row) => isAdminRole(row.role) && !row.banned).length;
}

/**
 * Memastikan ID guru merujuk ke akun aktif (tidak diblokir) dengan role guru atau admin.
 * Mengembalikan pesan error Bahasa Indonesia jika tidak valid, atau `null` jika valid.
 */
export async function validateAssignableTeacherId(
	txOrDb: DbOrTx,
	teacherId: string,
): Promise<string | null> {
	const [found] = await txOrDb
		.select({
			id: user.id,
			name: user.name,
			role: user.role,
			banned: user.banned,
		})
		.from(user)
		.where(eq(user.id, teacherId))
		.limit(1);

	if (!found) {
		return "Akun guru pengampu yang dipilih tidak ditemukan.";
	}

	if (found.banned) {
		return `Akun "${found.name}" sedang dinonaktifkan sehingga tidak dapat ditugaskan sebagai pengampu.`;
	}

	if (!canBeAssignedAsTeacher(found.role)) {
		return `Akun "${found.name}" tidak memiliki peran Guru atau Admin.`;
	}

	return null;
}

/**
 * Mengambil daftar akun aktif yang dapat dipilih sebagai pengampu mapel atau jadwal.
 */
export async function listAssignableTeachers(): Promise<TeacherOption[]> {
	const rows = await db
		.select({
			id: user.id,
			name: user.name,
			email: user.email,
			role: user.role,
			banned: user.banned,
		})
		.from(user)
		.orderBy(asc(user.name), asc(user.email));

	return rows
		.filter((row) => !row.banned && canBeAssignedAsTeacher(row.role))
		.map((row) => ({
			id: row.id,
			name: row.name,
			email: row.email,
			role: row.role,
		}));
}

/**
 * Mengambil seluruh akun pengguna beserta statistik mapel diampu dan slot jadwal efektifnya.
 */
export async function listTeachersWithStats(): Promise<
	TeacherAccountWithStats[]
> {
	const [userRows, subjectCountRows, overrideCountRows, effectiveCountRows] =
		await Promise.all([
			db
				.select({
					id: user.id,
					name: user.name,
					email: user.email,
					role: user.role,
					banned: user.banned,
					banReason: user.banReason,
					createdAt: user.createdAt,
					updatedAt: user.updatedAt,
				})
				.from(user)
				.orderBy(desc(user.createdAt), asc(user.name)),
			db
				.select({
					teacherId: classSubjects.teacherId,
					total: count(classSubjects.id),
				})
				.from(classSubjects)
				.where(sql`${classSubjects.teacherId} is not null`)
				.groupBy(classSubjects.teacherId),
			db
				.select({
					teacherId: classSchedules.teacherId,
					total: count(classSchedules.id),
				})
				.from(classSchedules)
				.where(sql`${classSchedules.teacherId} is not null`)
				.groupBy(classSchedules.teacherId),
			db
				.select({
					teacherId: sql<
						string | null
					>`coalesce(${classSchedules.teacherId}, ${classSubjects.teacherId})`,
					total: count(classSchedules.id),
				})
				.from(classSchedules)
				.innerJoin(
					classSubjects,
					eq(classSchedules.classSubjectId, classSubjects.id),
				)
				.where(
					sql`coalesce(${classSchedules.teacherId}, ${classSubjects.teacherId}) is not null`,
				)
				.groupBy(
					sql`coalesce(${classSchedules.teacherId}, ${classSubjects.teacherId})`,
				),
		]);

	const subjectCounts = new Map<string, number>();
	for (const row of subjectCountRows) {
		if (row.teacherId) {
			subjectCounts.set(row.teacherId, Number(row.total));
		}
	}

	const overrideCounts = new Map<string, number>();
	for (const row of overrideCountRows) {
		if (row.teacherId) {
			overrideCounts.set(row.teacherId, Number(row.total));
		}
	}

	const effectiveCounts = new Map<string, number>();
	for (const row of effectiveCountRows) {
		if (row.teacherId) {
			effectiveCounts.set(row.teacherId, Number(row.total));
		}
	}

	return userRows.map((row) => ({
		id: row.id,
		name: row.name,
		email: row.email,
		role: row.role,
		banned: Boolean(row.banned),
		banReason: row.banReason ?? null,
		createdAt: row.createdAt,
		updatedAt: row.updatedAt,
		assignedSubjectCount: subjectCounts.get(row.id) ?? 0,
		overrideScheduleCount: overrideCounts.get(row.id) ?? 0,
		effectiveScheduleCount: effectiveCounts.get(row.id) ?? 0,
	}));
}

/**
 * Mengambil ringkasan jumlah akun guru dan admin untuk Dashboard Admin.
 */
export async function countTeachersSummaryRecord(): Promise<TeachersSummaryStats> {
	const rows = await db
		.select({
			role: user.role,
			banned: user.banned,
		})
		.from(user);

	let activeTeachers = 0;
	let inactiveAccounts = 0;
	let adminAccounts = 0;

	for (const row of rows) {
		if (isAdminRole(row.role)) {
			adminAccounts += 1;
		}
		if (row.banned) {
			inactiveAccounts += 1;
		} else if (canBeAssignedAsTeacher(row.role)) {
			activeTeachers += 1;
		}
	}

	return {
		totalAccounts: rows.length,
		activeTeachers,
		inactiveAccounts,
		adminAccounts,
	};
}

/**
 * Membuat akun guru/admin baru beserta kredensial password ter-hash Better Auth.
 */
export async function createTeacherRecord(
	input: CreateTeacherInput,
): Promise<TeacherOption> {
	const hashedPassword = await hashPassword(input.password);
	const email = input.email.trim().toLowerCase();
	const name = input.name.trim();

	return db.transaction(async (tx) => {
		const [existing] = await tx
			.select({ id: user.id })
			.from(user)
			.where(eq(user.email, email))
			.limit(1);

		if (existing) {
			throw new TeacherDomainError(
				"Email tersebut sudah terdaftar pada akun lain.",
			);
		}

		const userId = generateId();

		const [created] = await tx
			.insert(user)
			.values({
				id: userId,
				name,
				email,
				emailVerified: true,
				role: input.role,
				banned: false,
				banReason: null,
				banExpires: null,
			})
			.returning({
				id: user.id,
				name: user.name,
				email: user.email,
				role: user.role,
			});

		if (!created) {
			throw new Error("Gagal membuat akun pengguna baru.");
		}

		await tx.insert(account).values({
			id: generateId(),
			accountId: userId,
			providerId: "credential",
			userId,
			password: hashedPassword,
		});

		return created;
	});
}

/**
 * Memperbarui nama, email, dan peran akun guru/admin dengan proteksi terhadap
 * pencabutan peran admin dari diri sendiri atau dari satu-satunya admin aktif.
 */
export async function updateTeacherRecord(
	input: UpdateTeacherInput,
	actorUserId: string,
): Promise<TeacherOption | null> {
	const email = input.email.trim().toLowerCase();
	const name = input.name.trim();

	return db.transaction(async (tx) => {
		const [existing] = await tx
			.select({
				id: user.id,
				role: user.role,
				banned: user.banned,
			})
			.from(user)
			.where(eq(user.id, input.id))
			.limit(1);

		if (!existing) {
			return null;
		}

		const wasAdmin = isAdminRole(existing.role);
		const willBeAdmin = isAdminRole(input.role);

		if (input.id === actorUserId && wasAdmin && !willBeAdmin) {
			throw new TeacherDomainError(
				"Anda tidak dapat mencabut peran Admin dari akun yang sedang digunakan.",
			);
		}

		if (wasAdmin && !willBeAdmin && !existing.banned) {
			const otherAdmins = await countOtherActiveAdmins(tx, input.id);
			if (otherAdmins === 0) {
				throw new TeacherDomainError(
					"Minimal harus ada satu akun Admin aktif di dalam sistem.",
				);
			}
		}

		const [duplicateEmail] = await tx
			.select({ id: user.id })
			.from(user)
			.where(and(eq(user.email, email), ne(user.id, input.id)))
			.limit(1);

		if (duplicateEmail) {
			throw new TeacherDomainError(
				"Email tersebut sudah terdaftar pada akun lain.",
			);
		}

		const [updated] = await tx
			.update(user)
			.set({
				name,
				email,
				role: input.role,
			})
			.where(eq(user.id, input.id))
			.returning({
				id: user.id,
				name: user.name,
				email: user.email,
				role: user.role,
			});

		return updated ?? null;
	});
}

/**
 * Mengatur ulang kata sandi kredensial akun dan mencabut sesi lama bila milik akun lain.
 */
export async function resetTeacherPasswordRecord(
	input: ResetTeacherPasswordInput,
	actorUserId: string,
): Promise<{ updated: boolean }> {
	const hashedPassword = await hashPassword(input.newPassword);

	return db.transaction(async (tx) => {
		const [existingUser] = await tx
			.select({ id: user.id })
			.from(user)
			.where(eq(user.id, input.id))
			.limit(1);

		if (!existingUser) {
			return { updated: false };
		}

		const [existingAccount] = await tx
			.select({ id: account.id })
			.from(account)
			.where(
				and(eq(account.userId, input.id), eq(account.providerId, "credential")),
			)
			.limit(1);

		if (existingAccount) {
			await tx
				.update(account)
				.set({
					accountId: input.id,
					password: hashedPassword,
				})
				.where(eq(account.id, existingAccount.id));
		} else {
			await tx.insert(account).values({
				id: generateId(),
				accountId: input.id,
				providerId: "credential",
				userId: input.id,
				password: hashedPassword,
			});
		}

		if (input.id !== actorUserId) {
			await tx.delete(session).where(eq(session.userId, input.id));
		}

		return { updated: true };
	});
}

/**
 * Mengaktifkan atau menonaktifkan akun guru/admin. Akun nonaktif otomatis dicabut sesinya.
 */
export async function toggleTeacherStatusRecord(
	input: ToggleTeacherStatusInput,
	actorUserId: string,
): Promise<TeacherOption | null> {
	return db.transaction(async (tx) => {
		const [existing] = await tx
			.select({
				id: user.id,
				role: user.role,
				banned: user.banned,
			})
			.from(user)
			.where(eq(user.id, input.id))
			.limit(1);

		if (!existing) {
			return null;
		}

		if (input.banned) {
			if (input.id === actorUserId) {
				throw new TeacherDomainError(
					"Anda tidak dapat menonaktifkan akun Anda sendiri.",
				);
			}

			if (isAdminRole(existing.role) && !existing.banned) {
				const otherAdmins = await countOtherActiveAdmins(tx, input.id);
				if (otherAdmins === 0) {
					throw new TeacherDomainError(
						"Tidak dapat menonaktifkan satu-satunya akun Admin aktif.",
					);
				}
			}
		}

		const reason = input.banned
			? input.banReason?.trim() || "Dinonaktifkan oleh Admin."
			: null;

		const [updated] = await tx
			.update(user)
			.set({
				banned: input.banned,
				banReason: reason,
				banExpires: null,
			})
			.where(eq(user.id, input.id))
			.returning({
				id: user.id,
				name: user.name,
				email: user.email,
				role: user.role,
			});

		if (input.banned) {
			await tx.delete(session).where(eq(session.userId, input.id));
		}

		return updated ?? null;
	});
}

/**
 * Menghapus akun jika tidak sedang login, bukan satu-satunya admin aktif,
 * dan belum terhubung ke mata pelajaran kelas maupun jadwal override.
 */
export async function deleteTeacherRecord(
	id: string,
	actorUserId: string,
): Promise<{
	deleted: boolean;
	reason?: "not_found" | "self" | "last_admin" | "has_records";
}> {
	return db.transaction(async (tx) => {
		const [existing] = await tx
			.select({
				id: user.id,
				role: user.role,
				banned: user.banned,
			})
			.from(user)
			.where(eq(user.id, id))
			.limit(1);

		if (!existing) {
			return { deleted: false, reason: "not_found" };
		}

		if (id === actorUserId) {
			return { deleted: false, reason: "self" };
		}

		if (isAdminRole(existing.role) && !existing.banned) {
			const otherAdmins = await countOtherActiveAdmins(tx, id);
			if (otherAdmins === 0) {
				return { deleted: false, reason: "last_admin" };
			}
		}

		const [subjectRef, scheduleRef, sessionRef] = await Promise.all([
			tx
				.select({ id: classSubjects.id })
				.from(classSubjects)
				.where(eq(classSubjects.teacherId, id))
				.limit(1),
			tx
				.select({ id: classSchedules.id })
				.from(classSchedules)
				.where(eq(classSchedules.teacherId, id))
				.limit(1),
			tx
				.select({ id: teachingSessions.id })
				.from(teachingSessions)
				.where(eq(teachingSessions.teacherId, id))
				.limit(1),
		]);

		if (subjectRef[0] || scheduleRef[0] || sessionRef[0]) {
			return { deleted: false, reason: "has_records" };
		}

		const deletedRows = await tx
			.delete(user)
			.where(eq(user.id, id))
			.returning({ id: user.id });

		return { deleted: deletedRows.length > 0 };
	});
}
