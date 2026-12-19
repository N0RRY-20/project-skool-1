import {
	createFileRoute,
	Link,
	redirect,
	useNavigate,
	useRouter,
} from "@tanstack/react-router";
import {
	AlertCircle,
	ArrowRight,
	Eye,
	EyeOff,
	Loader2,
	Lock,
	LogOut,
	Mail,
	ShieldAlert,
	ShieldCheck,
	X,
} from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { signIn, signOut } from "#/lib/auth-client";
import { isAdminRole, sanitizeRedirectPath } from "#/lib/auth-role";
import { getSessionFn } from "#/utils/auth.functions";
import { getErrorMessage } from "#/utils/error";
import { loginFormSchema } from "#/validation";

const loginSearchSchema = z.object({
	redirect: z.string().optional(),
	reason: z.enum(["admin-only"]).optional(),
});

export const Route = createFileRoute("/_auth/login")({
	validateSearch: loginSearchSchema,
	beforeLoad: ({ context, search }) => {
		if (context.session?.user && isAdminRole(context.session.user.role)) {
			const target = sanitizeRedirectPath(search.redirect, "/dashboard");
			throw redirect({
				to: target as "/dashboard",
			});
		}
	},
	head: () => ({
		meta: [
			{
				title: "Masuk — Asisten Guru",
			},
		],
	}),
	component: LoginPage,
});

function LoginPage() {
	const { session } = Route.useRouteContext();
	const search = Route.useSearch();
	const router = useRouter();
	const navigate = useNavigate();

	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [rememberMe, setRememberMe] = useState(true);
	const [showPassword, setShowPassword] = useState(false);

	const [isSubmitting, setIsSubmitting] = useState(false);
	const [isSigningOut, setIsSigningOut] = useState(false);
	const [errorMessage, setErrorMessage] = useState<string | null>(null);

	const signedInNonAdmin =
		session?.user && !isAdminRole(session.user.role) ? session.user : null;

	async function handleSignOut() {
		setErrorMessage(null);
		setIsSigningOut(true);
		try {
			await signOut();
			await router.invalidate({ sync: true });
		} catch (error) {
			setErrorMessage(
				getErrorMessage(error, "Gagal keluar dari sesi saat ini."),
			);
		} finally {
			setIsSigningOut(false);
		}
	}

	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setErrorMessage(null);

		const validation = loginFormSchema.safeParse({
			email,
			password,
			rememberMe,
		});

		if (!validation.success) {
			const firstIssue = validation.error.issues[0];
			setErrorMessage(
				firstIssue?.message ?? "Periksa kembali email dan kata sandi Anda.",
			);
			return;
		}

		setIsSubmitting(true);
		try {
			const result = await signIn.email({
				email: validation.data.email,
				password: validation.data.password,
				rememberMe: validation.data.rememberMe,
			});

			if (result.error) {
				setErrorMessage(
					result.error.code === "INVALID_EMAIL_OR_PASSWORD"
						? "Email atau kata sandi tidak sesuai. Silakan periksa kembali."
						: (result.error.message ??
								"Gagal masuk. Periksa kembali kredensial Anda."),
				);
				return;
			}

			const currentSession = await getSessionFn();
			await router.invalidate({ sync: true });

			if (currentSession?.user && isAdminRole(currentSession.user.role)) {
				const target = sanitizeRedirectPath(search.redirect, "/dashboard");
				await navigate({
					to: target as "/dashboard",
					replace: true,
				});
				return;
			}

			setErrorMessage(
				"Login berhasil, tetapi akun ini tidak memiliki role Admin untuk mengakses Area Admin.",
			);
		} catch (error) {
			setErrorMessage(
				getErrorMessage(
					error,
					"Terjadi gangguan saat mencoba masuk. Silakan coba lagi.",
				),
			);
		} finally {
			setIsSubmitting(false);
		}
	}

	if (signedInNonAdmin) {
		return (
			<section className="island-shell rise-in rounded-3xl p-6 sm:p-8 space-y-5">
				<div className="space-y-2">
					<span className="island-kicker inline-flex items-center gap-1.5 text-amber-700">
						<ShieldAlert className="h-3.5 w-3.5" />
						Akses Terbatas
					</span>
					<h1 className="display-title text-2xl font-bold text-[var(--sea-ink)]">
						Area Ini Khusus Admin
					</h1>
					<p className="text-sm leading-relaxed text-[var(--sea-ink-soft)]">
						Anda sedang masuk sebagai{" "}
						<strong className="text-[var(--sea-ink)]">
							{signedInNonAdmin.name}
						</strong>{" "}
						({signedInNonAdmin.email}) dengan role{" "}
						<code>{signedInNonAdmin.role ?? "user"}</code>. Area kerja akademik
						saat ini hanya dapat diakses oleh akun dengan role{" "}
						<code>admin</code>.
					</p>
				</div>

				{errorMessage ? (
					<div
						role="alert"
						className="flex items-start gap-3 rounded-2xl border border-red-300 bg-red-50/90 px-4 py-3 text-sm text-red-900"
					>
						<AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
						<span className="flex-1">{errorMessage}</span>
					</div>
				) : null}

				<div className="flex flex-col gap-2.5 sm:flex-row">
					<button
						type="button"
						onClick={handleSignOut}
						disabled={isSigningOut}
						className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#246f76] disabled:opacity-60 cursor-pointer"
					>
						<LogOut className="h-4 w-4 text-white" />
						<span>
							{isSigningOut ? "Keluar..." : "Keluar & Masuk Akun Admin"}
						</span>
					</button>

					<Link
						to="/"
						className="inline-flex items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
					>
						Beranda
					</Link>
				</div>
			</section>
		);
	}

	return (
		<section className="island-shell rise-in rounded-3xl p-6 sm:p-8 space-y-6">
			<div className="space-y-2">
				<span className="island-kicker inline-flex items-center gap-1.5">
					<ShieldCheck className="h-3.5 w-3.5" />
					Masuk Akun
				</span>
				<h1 className="display-title text-2xl sm:text-3xl font-bold text-[var(--sea-ink)]">
					Masuk ke Asisten Guru
				</h1>
				<p className="text-sm text-[var(--sea-ink-soft)]">
					Gunakan email dan kata sandi akun Admin untuk mengelola fondasi
					akademik sekolah.
				</p>
			</div>

			{search.reason === "admin-only" && !errorMessage ? (
				<div
					role="alert"
					className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50/90 px-4 py-3 text-sm text-amber-900"
				>
					<ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
					<span className="flex-1">
						Halaman tersebut hanya dapat diakses oleh akun dengan role Admin.
					</span>
				</div>
			) : null}

			{errorMessage ? (
				<div
					role="alert"
					className="flex items-start gap-3 rounded-2xl border border-red-300 bg-red-50/90 px-4 py-3 text-sm text-red-900"
				>
					<AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
					<span className="flex-1">{errorMessage}</span>
					<button
						type="button"
						onClick={() => setErrorMessage(null)}
						aria-label="Tutup pesan error"
						className="text-red-700 hover:text-red-900 cursor-pointer"
					>
						<X className="h-4 w-4" />
					</button>
				</div>
			) : null}

			<form onSubmit={handleSubmit} className="space-y-4">
				<div className="space-y-1.5">
					<label
						htmlFor="login-email"
						className="block text-sm font-semibold text-[var(--sea-ink)]"
					>
						Email
					</label>
					<div className="relative">
						<Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sea-ink-soft)]" />
						<input
							id="login-email"
							name="email"
							type="email"
							autoComplete="email"
							required
							value={email}
							onChange={(event) => setEmail(event.target.value)}
							placeholder="admin@sekolah.id"
							className="w-full rounded-xl border border-[var(--line)] bg-white/90 py-2.5 pl-10 pr-3.5 text-sm text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
						/>
					</div>
				</div>

				<div className="space-y-1.5">
					<label
						htmlFor="login-password"
						className="block text-sm font-semibold text-[var(--sea-ink)]"
					>
						Kata Sandi
					</label>
					<div className="relative">
						<Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sea-ink-soft)]" />
						<input
							id="login-password"
							name="password"
							type={showPassword ? "text" : "password"}
							autoComplete="current-password"
							required
							value={password}
							onChange={(event) => setPassword(event.target.value)}
							placeholder="Masukkan kata sandi"
							className="w-full rounded-xl border border-[var(--line)] bg-white/90 py-2.5 pl-10 pr-10 text-sm text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
						/>
						<button
							type="button"
							onClick={() => setShowPassword((prev) => !prev)}
							aria-label={
								showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
							}
							className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--sea-ink-soft)] hover:text-[var(--sea-ink)] cursor-pointer"
						>
							{showPassword ? (
								<EyeOff className="h-4 w-4" />
							) : (
								<Eye className="h-4 w-4" />
							)}
						</button>
					</div>
				</div>

				<label className="flex items-center gap-2.5 text-sm text-[var(--sea-ink-soft)] cursor-pointer select-none">
					<input
						type="checkbox"
						checked={rememberMe}
						onChange={(event) => setRememberMe(event.target.checked)}
						className="h-4 w-4 rounded border-[var(--line)] accent-[var(--lagoon-deep)]"
					/>
					<span>Ingat sesi saya di perangkat ini</span>
				</label>

				<button
					type="submit"
					disabled={isSubmitting}
					className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#246f76] disabled:opacity-60 cursor-pointer"
				>
					{isSubmitting ? (
						<>
							<Loader2 className="h-4 w-4 animate-spin text-white" />
							<span>Memproses...</span>
						</>
					) : (
						<>
							<span>Masuk</span>
							<ArrowRight className="h-4 w-4 text-white" />
						</>
					)}
				</button>
			</form>
		</section>
	);
}
