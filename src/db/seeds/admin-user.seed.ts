import { generateId } from "better-auth";
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { db } from "#/db/index.server";
import { account, user } from "#/db/schemas";

const DEFAULT_ADMIN_NAME = "Admin";
const DEFAULT_ADMIN_EMAIL = "admin@mail.com";
const DEFAULT_ADMIN_PASSWORD = "password";

export interface SeedAdminUserResult {
	status: "created" | "updated";
	userId: string;
	email: string;
	role: string;
}

/**
 * Membuat atau memperbarui akun admin awal secara idempoten dengan hash kata sandi Better Auth.
 */
export async function seedAdminUser(): Promise<SeedAdminUserResult> {
	const name = process.env.SEED_ADMIN_NAME?.trim() || DEFAULT_ADMIN_NAME;
	const email = (
		process.env.SEED_ADMIN_EMAIL?.trim() || DEFAULT_ADMIN_EMAIL
	).toLowerCase();
	const plainPassword =
		process.env.SEED_ADMIN_PASSWORD ?? DEFAULT_ADMIN_PASSWORD;

	const hashedPassword = await hashPassword(plainPassword);

	return db.transaction(async (tx) => {
		const [existingUser] = await tx
			.select({ id: user.id })
			.from(user)
			.where(eq(user.email, email))
			.limit(1);

		if (!existingUser) {
			const userId = generateId();

			await tx.insert(user).values({
				id: userId,
				name,
				email,
				emailVerified: true,
				role: "admin",
				banned: false,
			});

			await tx.insert(account).values({
				id: generateId(),
				accountId: userId,
				providerId: "credential",
				userId,
				password: hashedPassword,
			});

			return {
				status: "created",
				userId,
				email,
				role: "admin",
			};
		}

		await tx
			.update(user)
			.set({
				name,
				emailVerified: true,
				role: "admin",
				banned: false,
				banReason: null,
				banExpires: null,
			})
			.where(eq(user.id, existingUser.id));

		const [existingAccount] = await tx
			.select({ id: account.id })
			.from(account)
			.where(
				and(
					eq(account.userId, existingUser.id),
					eq(account.providerId, "credential"),
				),
			)
			.limit(1);

		if (existingAccount) {
			await tx
				.update(account)
				.set({
					accountId: existingUser.id,
					password: hashedPassword,
				})
				.where(eq(account.id, existingAccount.id));
		} else {
			await tx.insert(account).values({
				id: generateId(),
				accountId: existingUser.id,
				providerId: "credential",
				userId: existingUser.id,
				password: hashedPassword,
			});
		}

		return {
			status: "updated",
			userId: existingUser.id,
			email,
			role: "admin",
		};
	});
}
