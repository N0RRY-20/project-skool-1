import {
	createFileRoute,
	getRouteApi,
	useRouter,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
	AlertCircle,
	Ban,
	CheckCircle2,
	KeyRound,
	Pencil,
	Plus,
	Search,
	ShieldCheck,
	Trash2,
	UserCheck,
	UserCog,
	X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { RouteErrorFallback } from "#/components/route-error-fallback";
import {
	TEACHER_ACCOUNT_ROLE_OPTIONS,
	type TeacherAccountRoleValue,
} from "#/constants";
import {
	formatRoleBadgeLabel,
	isAdminRole,
	isTeacherRole,
} from "#/lib/auth-role";
import {
	createTeacherFn,
	deleteTeacherFn,
	listTeachersFn,
	resetTeacherPasswordFn,
	toggleTeacherStatusFn,
	updateTeacherFn,
} from "#/servers/teachers.functions";
import type { TeacherAccountWithStats } from "#/types";
import { getErrorMessage } from "#/utils/error";
import {
	createTeacherSchema,
	resetTeacherPasswordSchema,
	updateTeacherSchema,
} from "#/validation";

const adminLayoutApi = getRouteApi("/admin");

export const Route = createFileRoute("/admin/teachers/")({
	loader: () => listTeachersFn(),
	head: () => ({
		meta: [
			{
				title: "Akun Guru — Asisten Guru",
			},
		],
	}),
	errorComponent: ({ error, reset }) => (
		<RouteErrorFallback
			error={error}
			reset={reset}
			title="Gagal Memuat Daftar Akun Guru"
			description="Terjadi kendala saat mengambil daftar akun guru dan admin dari database."
		/>
	),
	component: TeachersPage,
});

function toEditableRole(role: string | null): TeacherAccountRoleValue {
	const admin = isAdminRole(role);
	const teacher = isTeacherRole(role);
	if (admin && teacher) {
		return "admin,guru";
	}
	if (admin) {
		return "admin";
	}
	return "guru";
}

function TeachersPage() {
	const accounts = Route.useLoaderData();
	const { session } = adminLayoutApi.useRouteContext();
	const currentUserId = session.user.id;
	const router = useRouter();

	const createTeacher = useServerFn(createTeacherFn);
	const updateTeacher = useServerFn(updateTeacherFn);
	const resetPassword = useServerFn(resetTeacherPasswordFn);
	const toggleStatus = useServerFn(toggleTeacherStatusFn);
	const deleteTeacher = useServerFn(deleteTeacherFn);

	const [editingId, setEditingId] = useState<string | null>(null);
	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [role, setRole] = useState<TeacherAccountRoleValue>("guru");

	const [resetTargetId, setResetTargetId] = useState<string | null>(null);
	const [newPassword, setNewPassword] = useState("");

	const [searchQuery, setSearchQuery] = useState("");
	const [filterRole, setFilterRole] = useState<string>("all");
	const [filterStatus, setFilterStatus] = useState<string>("all");

	const [isSubmitting, setIsSubmitting] = useState(false);
	const [busyUserId, setBusyUserId] = useState<string | null>(null);
	const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [successMessage, setSuccessMessage] = useState<string | null>(null);

	const summary = useMemo(() => {
		let activeCount = 0;
		let adminCount = 0;
		let guruOnlyCount = 0;
		for (const acc of accounts) {
			if (!acc.banned) {
				activeCount += 1;
			}
			if (isAdminRole(acc.role)) {
				adminCount += 1;
			} else if (isTeacherRole(acc.role)) {
				guruOnlyCount += 1;
			}
		}
		return { activeCount, adminCount, guruOnlyCount };
	}, [accounts]);

	const filteredAccounts = useMemo(() => {
		const keyword = searchQuery.trim().toLowerCase();
		return accounts.filter((acc) => {
			if (filterStatus === "active" && acc.banned) {
				return false;
			}
			if (filterStatus === "inactive" && !acc.banned) {
				return false;
			}
			if (filterRole === "guru" && !isTeacherRole(acc.role)) {
				return false;
			}
			if (filterRole === "admin" && !isAdminRole(acc.role)) {
				return false;
			}
			if (!keyword) {
				return true;
			}
			return (
				acc.name.toLowerCase().includes(keyword) ||
				acc.email.toLowerCase().includes(keyword)
			);
		});
	}, [accounts, searchQuery, filterRole, filterStatus]);

	function resetForm() {
		setEditingId(null);
		setName("");
		setEmail("");
		setPassword("");
		setRole("guru");
	}

	function startEditing(account: TeacherAccountWithStats) {
		setEditingId(account.id);
		setName(account.name);
		setEmail(account.email);
		setPassword("");
		setRole(toEditableRole(account.role));
		setConfirmDeleteId(null);
		setResetTargetId(null);
		setNewPassword("");
		setErrorMessage(null);
		setSuccessMessage(null);
	}

	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setErrorMessage(null);
		setSuccessMessage(null);

		if (editingId === null) {
			const validation = createTeacherSchema.safeParse({
				name,
				email,
				password,
				role,
			});

			if (!validation.success) {
				setErrorMessage(
					validation.error.issues[0]?.message ??
						"Periksa kembali seluruh isian akun guru.",
				);
				return;
			}

			setIsSubmitting(true);
			try {
				const result = await createTeacher({ data: validation.data });
				if (!result.success) {
					setErrorMessage(result.error);
					return;
				}
				await router.invalidate({ sync: true });
				resetForm();
				setSuccessMessage(
					`Akun "${result.data.name}" (${formatRoleBadgeLabel(result.data.role)}) berhasil dibuat.`,
				);
			} catch (error) {
				setErrorMessage(
					getErrorMessage(error, "Gagal membuat akun guru. Silakan coba lagi."),
				);
			} finally {
				setIsSubmitting(false);
			}
			return;
		}

		const validation = updateTeacherSchema.safeParse({
			id: editingId,
			name,
			email,
			role,
		});

		if (!validation.success) {
			setErrorMessage(
				validation.error.issues[0]?.message ??
					"Periksa kembali perubahan data akun.",
			);
			return;
		}

		setIsSubmitting(true);
		try {
			const result = await updateTeacher({ data: validation.data });
			if (!result.success) {
				setErrorMessage(result.error);
				return;
			}
			await router.invalidate({ sync: true });
			resetForm();
			setSuccessMessage(`Akun "${result.data.name}" berhasil diperbarui.`);
		} catch (error) {
			setErrorMessage(
				getErrorMessage(error, "Gagal memperbarui akun. Silakan coba lagi."),
			);
		} finally {
			setIsSubmitting(false);
		}
	}

	async function handleResetPasswordSubmit(
		event: React.FormEvent<HTMLFormElement>,
		account: TeacherAccountWithStats,
	) {
		event.preventDefault();
		setErrorMessage(null);
		setSuccessMessage(null);

		const validation = resetTeacherPasswordSchema.safeParse({
			id: account.id,
			newPassword,
		});

		if (!validation.success) {
			setErrorMessage(
				validation.error.issues[0]?.message ??
					"Periksa kembali kata sandi baru.",
			);
			return;
		}

		setBusyUserId(account.id);
		try {
			const result = await resetPassword({ data: validation.data });
			if (!result.success) {
				setErrorMessage(result.error);
				return;
			}
			setResetTargetId(null);
			setNewPassword("");
			setSuccessMessage(
				`Kata sandi untuk "${account.name}" berhasil diperbarui.`,
			);
		} catch (error) {
			setErrorMessage(
				getErrorMessage(
					error,
					"Gagal mengatur ulang kata sandi. Silakan coba lagi.",
				),
			);
		} finally {
			setBusyUserId(null);
		}
	}

	async function handleToggleStatus(account: TeacherAccountWithStats) {
		setErrorMessage(null);
		setSuccessMessage(null);
		setConfirmDeleteId(null);
		setBusyUserId(account.id);

		try {
			const nextBanned = !account.banned;
			const result = await toggleStatus({
				data: {
					id: account.id,
					banned: nextBanned,
					banReason: nextBanned ? "Dinonaktifkan oleh Admin." : null,
				},
			});

			if (!result.success) {
				setErrorMessage(result.error);
				return;
			}

			await router.invalidate({ sync: true });
			setSuccessMessage(
				nextBanned
					? `Akun "${account.name}" berhasil dinonaktifkan dan sesi loginnya dicabut.`
					: `Akun "${account.name}" berhasil diaktifkan kembali.`,
			);
		} catch (error) {
			setErrorMessage(
				getErrorMessage(
					error,
					"Gagal mengubah status akun. Silakan coba lagi.",
				),
			);
		} finally {
			setBusyUserId(null);
		}
	}

	async function handleDelete(account: TeacherAccountWithStats) {
		setErrorMessage(null);
		setSuccessMessage(null);
		setBusyUserId(account.id);

		try {
			const result = await deleteTeacher({ data: { id: account.id } });
			if (!result.success) {
				setErrorMessage(result.error);
				return;
			}

			setConfirmDeleteId(null);
			if (editingId === account.id) {
				resetForm();
			}
			await router.invalidate({ sync: true });
			setSuccessMessage(`Akun "${account.name}" berhasil dihapus.`);
		} catch (error) {
			setErrorMessage(
				getErrorMessage(error, "Gagal menghapus akun. Silakan coba lagi."),
			);
		} finally {
			setBusyUserId(null);
		}
	}

	return (
		<div className="space-y-6 rise-in">
			<section className="island-shell rounded-2xl p-6 sm:p-8">
				<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-2">
						<span className="island-kicker inline-flex items-center gap-1.5">
							<UserCog className="h-3.5 w-3.5" />
							Multi-Guru &amp; Hak Akses
						</span>
						<h1 className="display-title text-2xl sm:text-3xl font-bold text-[var(--sea-ink)]">
							Manajemen Akun Guru &amp; Admin
						</h1>
						<p className="text-sm sm:text-base text-[var(--sea-ink-soft)] max-w-2xl">
							Tambahkan akun guru untuk mengakses Area Guru dan jadwal mengajar
							masing-masing. Admin dapat merangkap mengajar dengan peran{" "}
							<strong className="text-[var(--sea-ink)]">
								Admin &amp; Guru
							</strong>{" "}
							maupun <strong className="text-[var(--sea-ink)]">Admin</strong>.
						</p>
					</div>

					<div className="rounded-2xl border border-[var(--chip-line)] bg-[var(--chip-bg)] px-4 py-3 shrink-0">
						<p className="text-[11px] font-bold uppercase tracking-wider text-[var(--kicker)]">
							Ringkasan Akun
						</p>
						<div className="mt-1 flex items-center gap-2">
							<UserCog className="h-4 w-4 text-[var(--lagoon-deep)] shrink-0" />
							<div className="leading-tight">
								<p className="text-sm font-bold text-[var(--sea-ink)]">
									{summary.activeCount} Aktif dari {accounts.length} Akun
								</p>
								<p className="text-xs text-[var(--sea-ink-soft)]">
									{summary.adminCount} Admin &bull; {summary.guruOnlyCount} Guru
								</p>
							</div>
						</div>
					</div>
				</div>
			</section>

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

			{successMessage ? (
				<output className="flex items-start gap-3 rounded-2xl border border-emerald-300 bg-emerald-50/90 px-4 py-3 text-sm text-emerald-900">
					<CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" />
					<span className="flex-1">{successMessage}</span>
					<button
						type="button"
						onClick={() => setSuccessMessage(null)}
						aria-label="Tutup notifikasi"
						className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
					>
						<X className="h-4 w-4" />
					</button>
				</output>
			) : null}

			<div className="grid gap-6 lg:grid-cols-12 items-start">
				<section
					aria-label="Form Akun Guru"
					className="island-shell rounded-2xl p-6 lg:col-span-5"
				>
					<div className="flex items-center justify-between gap-3 mb-4">
						<div>
							<h2 className="text-lg font-bold text-[var(--sea-ink)]">
								{editingId === null ? "Tambah Akun Guru Baru" : "Edit Akun"}
							</h2>
							<p className="text-xs text-[var(--sea-ink-soft)]">
								{editingId === null
									? "Buat kredensial login untuk guru atau admin tambahan."
									: "Perbarui nama, email login, atau peran akun."}
							</p>
						</div>
						{editingId !== null ? (
							<button
								type="button"
								onClick={() => {
									resetForm();
									setErrorMessage(null);
								}}
								className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--chip-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)] cursor-pointer"
							>
								<X className="h-3.5 w-3.5" />
								<span>Batal</span>
							</button>
						) : null}
					</div>

					<form onSubmit={handleSubmit} className="space-y-4">
						<div className="space-y-1.5">
							<label
								htmlFor="teacher-name"
								className="block text-sm font-semibold text-[var(--sea-ink)]"
							>
								Nama Lengkap
							</label>
							<input
								id="teacher-name"
								name="name"
								type="text"
								required
								minLength={2}
								maxLength={120}
								value={name}
								onChange={(e) => setName(e.target.value)}
								placeholder="Contoh: Ustadz Abdullah"
								className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
							/>
						</div>

						<div className="space-y-1.5">
							<label
								htmlFor="teacher-email"
								className="block text-sm font-semibold text-[var(--sea-ink)]"
							>
								Email Login
							</label>
							<input
								id="teacher-email"
								name="email"
								type="email"
								required
								value={email}
								onChange={(e) => setEmail(e.target.value)}
								placeholder="contoh: abdullah@pondok.id"
								className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
							/>
						</div>

						{editingId === null ? (
							<div className="space-y-1.5">
								<label
									htmlFor="teacher-password"
									className="block text-sm font-semibold text-[var(--sea-ink)]"
								>
									Kata Sandi Awal
								</label>
								<input
									id="teacher-password"
									name="password"
									type="password"
									required
									minLength={8}
									maxLength={100}
									value={password}
									onChange={(e) => setPassword(e.target.value)}
									placeholder="Minimal 8 karakter"
									className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
								/>
							</div>
						) : null}

						<div className="space-y-2">
							<span className="block text-sm font-semibold text-[var(--sea-ink)]">
								Peran Akun
							</span>
							<div className="space-y-2">
								{TEACHER_ACCOUNT_ROLE_OPTIONS.map((option) => {
									const selected = role === option.value;
									return (
										<label
											key={option.value}
											className={`flex items-start gap-3 rounded-xl border p-3 text-xs cursor-pointer transition-colors ${
												selected
													? "border-[var(--lagoon-deep)] bg-[var(--chip-bg)] ring-1 ring-[var(--lagoon)]"
													: "border-[var(--line)] bg-white/90 hover:bg-[var(--link-bg-hover)]"
											}`}
										>
											<input
												type="radio"
												name="role"
												value={option.value}
												checked={selected}
												onChange={() => setRole(option.value)}
												className="mt-0.5 h-4 w-4 accent-[var(--lagoon-deep)]"
											/>
											<div className="space-y-0.5">
												<span className="block text-sm font-semibold text-[var(--sea-ink)]">
													{option.label}
												</span>
												<span className="block text-[var(--sea-ink-soft)]">
													{option.description}
												</span>
											</div>
										</label>
									);
								})}
							</div>
						</div>

						<button
							type="submit"
							disabled={isSubmitting}
							className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#246f76] disabled:opacity-60 cursor-pointer"
						>
							{editingId === null ? (
								<Plus className="h-4 w-4 text-white" />
							) : (
								<CheckCircle2 className="h-4 w-4 text-white" />
							)}
							<span>
								{isSubmitting
									? "Menyimpan..."
									: editingId === null
										? "Simpan Akun Guru"
										: "Simpan Perubahan"}
							</span>
						</button>
					</form>
				</section>

				<section
					aria-label="Daftar Akun Guru"
					className="island-shell rounded-2xl p-6 lg:col-span-7 space-y-4"
				>
					<div className="space-y-3">
						<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<div>
								<h2 className="text-lg font-bold text-[var(--sea-ink)]">
									Daftar Akun Pengguna
								</h2>
								<p className="text-xs text-[var(--sea-ink-soft)]">
									Total {accounts.length} akun terdaftar di sistem.
								</p>
							</div>

							{accounts.length > 0 ? (
								<div className="relative w-full sm:w-64">
									<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sea-ink-soft)]" />
									<input
										type="search"
										value={searchQuery}
										onChange={(e) => setSearchQuery(e.target.value)}
										placeholder="Cari nama atau email..."
										aria-label="Cari akun guru"
										className="w-full rounded-xl border border-[var(--line)] bg-white/90 py-2 pl-9 pr-3 text-xs text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
									/>
								</div>
							) : null}
						</div>

						{accounts.length > 0 ? (
							<div className="flex flex-wrap gap-2">
								<select
									aria-label="Filter peran akun"
									value={filterRole}
									onChange={(e) => setFilterRole(e.target.value)}
									className="rounded-xl border border-[var(--line)] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none"
								>
									<option value="all">Semua Peran</option>
									<option value="guru">Mengandung Peran Guru</option>
									<option value="admin">Mengandung Peran Admin</option>
								</select>

								<select
									aria-label="Filter status akun"
									value={filterStatus}
									onChange={(e) => setFilterStatus(e.target.value)}
									className="rounded-xl border border-[var(--line)] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none"
								>
									<option value="all">Semua Status</option>
									<option value="active">Aktif</option>
									<option value="inactive">Nonaktif</option>
								</select>
							</div>
						) : null}
					</div>

					{filteredAccounts.length === 0 ? (
						<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-6 text-center space-y-1.5">
							<p className="text-sm font-bold text-[var(--sea-ink)]">
								Tidak ada akun yang cocok
							</p>
							<p className="text-xs text-[var(--sea-ink-soft)]">
								Ubah kata kunci pencarian atau filter pilihan.{" "}
								<button
									type="button"
									onClick={() => {
										setSearchQuery("");
										setFilterRole("all");
										setFilterStatus("all");
									}}
									className="font-semibold text-[var(--lagoon-deep)] hover:underline cursor-pointer"
								>
									Reset filter
								</button>
							</p>
						</div>
					) : (
						<div className="space-y-3">
							{filteredAccounts.map((acc) => {
								const isSelf = acc.id === currentUserId;
								const isBusy = busyUserId === acc.id;
								const isEditingRow = editingId === acc.id;
								const isResetting = resetTargetId === acc.id;
								const isConfirmingDelete = confirmDeleteId === acc.id;
								const hasReferences =
									acc.assignedSubjectCount + acc.overrideScheduleCount > 0;

								return (
									<article
										key={acc.id}
										className={`rounded-2xl border p-4 space-y-3 transition-colors ${
											acc.banned
												? "border-red-200 bg-red-50/40"
												: "border-[var(--line)] bg-[var(--chip-bg)]"
										} ${isEditingRow ? "ring-2 ring-[var(--lagoon)] bg-white/95" : ""}`}
									>
										<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
											<div className="space-y-1.5 min-w-0">
												<div className="flex flex-wrap items-center gap-2">
													<h3 className="text-base font-bold text-[var(--sea-ink)]">
														{acc.name}
													</h3>
													<span className="inline-flex items-center gap-1 rounded-full border border-[var(--chip-line)] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[var(--lagoon-deep)]">
														<ShieldCheck className="h-3 w-3" />
														{formatRoleBadgeLabel(acc.role)}
													</span>
													{isSelf ? (
														<span className="inline-flex items-center rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-800">
															Akun Anda
														</span>
													) : null}
													{acc.banned ? (
														<span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-800">
															<Ban className="h-3 w-3" />
															Nonaktif
														</span>
													) : (
														<span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
															<CheckCircle2 className="h-3 w-3" />
															Aktif
														</span>
													)}
												</div>

												<p className="text-xs text-[var(--sea-ink-soft)] truncate">
													{acc.email}
												</p>

												<div className="flex flex-wrap items-center gap-2 text-xs text-[var(--sea-ink-soft)]">
													<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2.5 py-0.5">
														Mapel Utama:{" "}
														<strong className="ml-1 text-[var(--sea-ink)]">
															{acc.assignedSubjectCount}
														</strong>
													</span>
													<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2.5 py-0.5">
														Slot Mengajar:{" "}
														<strong className="ml-1 text-[var(--sea-ink)]">
															{acc.effectiveScheduleCount}
														</strong>
													</span>
													{acc.overrideScheduleCount > 0 ? (
														<span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-amber-900">
															Pengganti: {acc.overrideScheduleCount}
														</span>
													) : null}
												</div>
											</div>

											<div className="flex flex-wrap items-center gap-2 shrink-0">
												<button
													type="button"
													disabled={isBusy}
													onClick={() => startEditing(acc)}
													className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)] disabled:opacity-50 cursor-pointer"
												>
													<Pencil className="h-3.5 w-3.5 text-[var(--lagoon-deep)]" />
													<span>Edit</span>
												</button>

												<button
													type="button"
													disabled={isBusy}
													onClick={() => {
														if (isResetting) {
															setResetTargetId(null);
															setNewPassword("");
														} else {
															setResetTargetId(acc.id);
															setNewPassword("");
															setConfirmDeleteId(null);
														}
													}}
													className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)] disabled:opacity-50 cursor-pointer"
												>
													<KeyRound className="h-3.5 w-3.5 text-[var(--lagoon-deep)]" />
													<span>Reset Sandi</span>
												</button>

												{!isSelf ? (
													<button
														type="button"
														disabled={isBusy}
														onClick={() => void handleToggleStatus(acc)}
														className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 cursor-pointer ${
															acc.banned
																? "border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-50"
																: "border-amber-300 bg-white text-amber-900 hover:bg-amber-50"
														}`}
													>
														{acc.banned ? (
															<>
																<UserCheck className="h-3.5 w-3.5" />
																<span>Aktifkan</span>
															</>
														) : (
															<>
																<Ban className="h-3.5 w-3.5" />
																<span>Nonaktifkan</span>
															</>
														)}
													</button>
												) : null}

												{isConfirmingDelete ? (
													<div className="inline-flex items-center gap-1.5">
														<button
															type="button"
															disabled={isBusy}
															onClick={() => void handleDelete(acc)}
															className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
														>
															<span>
																{isBusy ? "Menghapus..." : "Ya, Hapus"}
															</span>
														</button>
														<button
															type="button"
															disabled={isBusy}
															onClick={() => setConfirmDeleteId(null)}
															className="inline-flex items-center rounded-xl border border-[var(--line)] bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)] cursor-pointer"
														>
															Batal
														</button>
													</div>
												) : (
													<button
														type="button"
														disabled={isBusy || isSelf || hasReferences}
														title={
															isSelf
																? "Tidak dapat menghapus akun yang sedang digunakan."
																: hasReferences
																	? "Tidak dapat dihapus karena masih ditugaskan pada mapel kelas atau jadwal. Alihkan pengampu atau nonaktifkan akun."
																	: "Hapus akun ini"
														}
														onClick={() => setConfirmDeleteId(acc.id)}
														className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
													>
														<Trash2 className="h-3.5 w-3.5" />
														<span>Hapus</span>
													</button>
												)}
											</div>
										</div>

										{isResetting ? (
											<form
												onSubmit={(e) => void handleResetPasswordSubmit(e, acc)}
												className="flex flex-col gap-2 rounded-xl border border-[var(--line)] bg-white p-3 sm:flex-row sm:items-center"
											>
												<input
													type="password"
													required
													minLength={8}
													maxLength={100}
													value={newPassword}
													onChange={(e) => setNewPassword(e.target.value)}
													placeholder="Kata sandi baru (minimal 8 karakter)"
													aria-label={`Kata sandi baru untuk ${acc.name}`}
													className="flex-1 rounded-lg border border-[var(--line)] bg-white px-3 py-1.5 text-xs text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
												/>
												<div className="flex items-center gap-2 shrink-0">
													<button
														type="submit"
														disabled={isBusy}
														className="rounded-lg bg-[var(--lagoon-deep)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#246f76] disabled:opacity-60 cursor-pointer"
													>
														{isBusy ? "Menyimpan..." : "Simpan Sandi"}
													</button>
													<button
														type="button"
														onClick={() => {
															setResetTargetId(null);
															setNewPassword("");
														}}
														className="rounded-lg border border-[var(--line)] bg-[var(--chip-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--sea-ink)] cursor-pointer"
													>
														Batal
													</button>
												</div>
											</form>
										) : null}
									</article>
								);
							})}
						</div>
					)}
				</section>
			</div>
		</div>
	);
}
