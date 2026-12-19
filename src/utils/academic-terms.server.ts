import { count, desc, eq } from "drizzle-orm";
import { db } from "#/db/index.server";
import { academicTerms, classes } from "#/db/schemas";
import type {
	AcademicTerm,
	AcademicTermWithStats,
	ActiveAcademicTermSummary,
} from "#/types";
import { extractPgErrorInfo } from "#/utils/server-error.server";
import type {
	AcademicTermFormInput,
	AcademicTermUpdateInput,
} from "#/validation";

export function resolveAcademicTermConstraintError(
	error: unknown,
): string | null {
	const { code, constraint } = extractPgErrorInfo(error);

	if (code === "23505" && constraint === "academic_terms_name_unique") {
		return "Nama tahun ajaran / semester tersebut sudah terdaftar.";
	}

	if (code === "23503") {
		return "Semester tidak dapat dihapus karena masih memiliki data kelas.";
	}

	if (code === "23514") {
		return "Nilai KKM harus berada pada rentang 0 hingga 100.";
	}

	return null;
}

/**
 * Mengambil seluruh daftar tahun ajaran / semester beserta jumlah kelas yang terhubung.
 */
export async function listAcademicTermsWithStats(): Promise<
	AcademicTermWithStats[]
> {
	const rows = await db
		.select({
			id: academicTerms.id,
			name: academicTerms.name,
			kkmDefault: academicTerms.kkmDefault,
			isActive: academicTerms.isActive,
			createdAt: academicTerms.createdAt,
			updatedAt: academicTerms.updatedAt,
			classCount: count(classes.id),
		})
		.from(academicTerms)
		.leftJoin(classes, eq(classes.termId, academicTerms.id))
		.groupBy(academicTerms.id)
		.orderBy(
			desc(academicTerms.isActive),
			desc(academicTerms.createdAt),
			desc(academicTerms.id),
		);

	return rows.map((row) => ({
		...row,
		classCount: Number(row.classCount),
	}));
}

/**
 * Mengambil semester yang sedang aktif saat ini beserta jumlah total semester.
 */
export async function getActiveAcademicTermSummary(): Promise<ActiveAcademicTermSummary> {
	const [activeRows, countRows] = await Promise.all([
		db
			.select()
			.from(academicTerms)
			.where(eq(academicTerms.isActive, true))
			.limit(1),
		db.select({ total: count(academicTerms.id) }).from(academicTerms),
	]);

	return {
		activeTerm: activeRows[0] ?? null,
		totalTerms: Number(countRows[0]?.total ?? 0),
	};
}

/**
 * Menambahkan tahun ajaran / semester baru secara atomik.
 * Jika `isActive` bernilai true, semester aktif sebelumnya otomatis dinonaktifkan dalam transaksi yang sama.
 */
export async function createAcademicTermRecord(
	input: AcademicTermFormInput,
): Promise<AcademicTerm> {
	return db.transaction(async (tx) => {
		if (input.isActive) {
			await tx
				.update(academicTerms)
				.set({ isActive: false })
				.where(eq(academicTerms.isActive, true));
		}

		const [created] = await tx
			.insert(academicTerms)
			.values({
				name: input.name,
				kkmDefault: input.kkmDefault,
				isActive: input.isActive,
			})
			.returning();

		if (!created) {
			throw new Error("Gagal menyimpan data tahun ajaran baru.");
		}

		return created;
	});
}

/**
 * Memperbarui data tahun ajaran / semester secara atomik.
 */
export async function updateAcademicTermRecord(
	input: AcademicTermUpdateInput,
): Promise<AcademicTerm | null> {
	return db.transaction(async (tx) => {
		const [existing] = await tx
			.select()
			.from(academicTerms)
			.where(eq(academicTerms.id, input.id))
			.limit(1);

		if (!existing) {
			return null;
		}

		if (input.isActive && !existing.isActive) {
			await tx
				.update(academicTerms)
				.set({ isActive: false })
				.where(eq(academicTerms.isActive, true));
		}

		const [updated] = await tx
			.update(academicTerms)
			.set({
				name: input.name,
				kkmDefault: input.kkmDefault,
				isActive: input.isActive,
			})
			.where(eq(academicTerms.id, input.id))
			.returning();

		return updated ?? null;
	});
}

/**
 * Mengaktifkan satu tahun ajaran / semester tertentu dan menonaktifkan yang lainnya secara atomik.
 */
export async function activateAcademicTermRecord(
	id: number,
): Promise<AcademicTerm | null> {
	return db.transaction(async (tx) => {
		const [existing] = await tx
			.select()
			.from(academicTerms)
			.where(eq(academicTerms.id, id))
			.limit(1);

		if (!existing) {
			return null;
		}

		if (existing.isActive) {
			return existing;
		}

		await tx
			.update(academicTerms)
			.set({ isActive: false })
			.where(eq(academicTerms.isActive, true));

		const [activated] = await tx
			.update(academicTerms)
			.set({ isActive: true })
			.where(eq(academicTerms.id, id))
			.returning();

		return activated ?? null;
	});
}

/**
 * Menghapus tahun ajaran / semester apabila belum memiliki kelas terhubung.
 */
export async function deleteAcademicTermRecord(
	id: number,
): Promise<{ deleted: boolean; reason?: "not_found" | "has_classes" }> {
	const [existing] = await db
		.select({ id: academicTerms.id })
		.from(academicTerms)
		.where(eq(academicTerms.id, id))
		.limit(1);

	if (!existing) {
		return { deleted: false, reason: "not_found" };
	}

	const [classRef] = await db
		.select({ id: classes.id })
		.from(classes)
		.where(eq(classes.termId, id))
		.limit(1);

	if (classRef) {
		return { deleted: false, reason: "has_classes" };
	}

	const deletedRows = await db
		.delete(academicTerms)
		.where(eq(academicTerms.id, id))
		.returning({ id: academicTerms.id });

	return { deleted: deletedRows.length > 0 };
}
