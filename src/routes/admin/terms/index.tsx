import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
	AlertCircle,
	CalendarCheck2,
	CalendarRange,
	CheckCircle2,
	Pencil,
	Plus,
	Power,
	Trash2,
	X,
} from "lucide-react";
import { useState } from "react";
import { RouteErrorFallback } from "#/components/route-error-fallback";
import { DEFAULT_KKM } from "#/constants";
import {
	activateAcademicTermFn,
	createAcademicTermFn,
	deleteAcademicTermFn,
	listAcademicTermsFn,
	updateAcademicTermFn,
} from "#/servers/academic-terms.functions";
import type { AcademicTermWithStats } from "#/types";
import { getErrorMessage } from "#/utils/error";
import { academicTermFormSchema } from "#/validation";

export const Route = createFileRoute("/admin/terms/")({
	loader: () => listAcademicTermsFn(),
	head: () => ({
		meta: [
			{
				title: "Tahun Ajaran & KKM — Asisten Guru",
			},
		],
	}),
	errorComponent: ({ error, reset }) => (
		<RouteErrorFallback
			error={error}
			reset={reset}
			title="Gagal Memuat Data Tahun Ajaran"
			description="Terjadi kendala saat mengambil daftar semester dan KKM dari database."
		/>
	),
	component: AcademicTermsPage,
});

function AcademicTermsPage() {
	const terms = Route.useLoaderData();
	const router = useRouter();

	const createTerm = useServerFn(createAcademicTermFn);
	const updateTerm = useServerFn(updateAcademicTermFn);
	const activateTerm = useServerFn(activateAcademicTermFn);
	const deleteTerm = useServerFn(deleteAcademicTermFn);

	const activeTerm = terms.find((term) => term.isActive) ?? null;

	const [editingId, setEditingId] = useState<number | null>(null);
	const [name, setName] = useState("");
	const [kkmInput, setKkmInput] = useState(String(DEFAULT_KKM));
	const [isActive, setIsActive] = useState(terms.length === 0);

	const [isSubmitting, setIsSubmitting] = useState(false);
	const [busyTermId, setBusyTermId] = useState<number | null>(null);
	const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [successMessage, setSuccessMessage] = useState<string | null>(null);

	function resetForm(nextDefaultActive = false) {
		setEditingId(null);
		setName("");
		setKkmInput(String(DEFAULT_KKM));
		setIsActive(nextDefaultActive);
	}

	function startEditing(term: AcademicTermWithStats) {
		setEditingId(term.id);
		setName(term.name);
		setKkmInput(String(term.kkmDefault));
		setIsActive(term.isActive);
		setConfirmDeleteId(null);
		setErrorMessage(null);
		setSuccessMessage(null);
	}

	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setErrorMessage(null);
		setSuccessMessage(null);

		const trimmedKkm = kkmInput.trim();
		const parsedKkm = trimmedKkm === "" ? Number.NaN : Number(trimmedKkm);

		const validation = academicTermFormSchema.safeParse({
			name,
			kkmDefault: parsedKkm,
			isActive,
		});

		if (!validation.success) {
			const firstIssue = validation.error.issues[0];
			setErrorMessage(
				firstIssue?.message ?? "Periksa kembali isian tahun ajaran dan KKM.",
			);
			return;
		}

		setIsSubmitting(true);
		try {
			const payload = validation.data;
			const result =
				editingId === null
					? await createTerm({ data: payload })
					: await updateTerm({ data: { id: editingId, ...payload } });

			if (!result.success) {
				setErrorMessage(result.error);
				return;
			}

			const wasEditing = editingId !== null;
			await router.invalidate({ sync: true });
			resetForm(false);
			setSuccessMessage(
				wasEditing
					? `Tahun ajaran "${result.data.name}" berhasil diperbarui.`
					: `Tahun ajaran "${result.data.name}" berhasil ditambahkan.`,
			);
		} catch (error) {
			setErrorMessage(
				getErrorMessage(
					error,
					"Gagal menyimpan tahun ajaran. Silakan coba lagi.",
				),
			);
		} finally {
			setIsSubmitting(false);
		}
	}

	async function handleActivate(term: AcademicTermWithStats) {
		setErrorMessage(null);
		setSuccessMessage(null);
		setConfirmDeleteId(null);
		setBusyTermId(term.id);

		try {
			const result = await activateTerm({ data: { id: term.id } });
			if (!result.success) {
				setErrorMessage(result.error);
				return;
			}

			await router.invalidate({ sync: true });
			if (editingId === term.id) {
				setIsActive(true);
			}
			setSuccessMessage(
				`"${result.data.name}" kini menjadi semester aktif (KKM ${result.data.kkmDefault}).`,
			);
		} catch (error) {
			setErrorMessage(
				getErrorMessage(
					error,
					"Gagal mengaktifkan semester. Silakan coba lagi.",
				),
			);
		} finally {
			setBusyTermId(null);
		}
	}

	async function handleDelete(term: AcademicTermWithStats) {
		setErrorMessage(null);
		setSuccessMessage(null);
		setBusyTermId(term.id);

		try {
			const result = await deleteTerm({ data: { id: term.id } });
			if (!result.success) {
				setErrorMessage(result.error);
				return;
			}

			setConfirmDeleteId(null);
			if (editingId === term.id) {
				resetForm(terms.length <= 1);
			}
			await router.invalidate({ sync: true });
			setSuccessMessage(`Tahun ajaran "${term.name}" berhasil dihapus.`);
		} catch (error) {
			setErrorMessage(
				getErrorMessage(
					error,
					"Gagal menghapus tahun ajaran. Silakan coba lagi.",
				),
			);
		} finally {
			setBusyTermId(null);
		}
	}

	return (
		<div className="space-y-6 rise-in">
			<section className="island-shell rounded-2xl p-6 sm:p-8">
				<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-2">
						<span className="island-kicker inline-flex items-center gap-1.5">
							<CalendarRange className="h-3.5 w-3.5" />
							Fondasi Akademik
						</span>
						<h1 className="display-title text-2xl sm:text-3xl font-bold text-[var(--sea-ink)]">
							Tahun Ajaran, Semester Aktif &amp; KKM
						</h1>
						<p className="text-sm sm:text-base text-[var(--sea-ink-soft)] max-w-2xl">
							Atur periode semester yang sedang berjalan beserta batas
							ketuntasan minimal (KKM) default. Hanya satu semester yang dapat
							berstatus aktif pada satu waktu.
						</p>
					</div>

					<div className="rounded-2xl border border-[var(--chip-line)] bg-[var(--chip-bg)] px-4 py-3 shrink-0">
						<p className="text-[11px] font-bold uppercase tracking-wider text-[var(--kicker)]">
							Status Saat Ini
						</p>
						{activeTerm ? (
							<div className="mt-1 flex items-center gap-2">
								<CheckCircle2 className="h-4 w-4 text-[var(--palm)] shrink-0" />
								<div className="leading-tight">
									<p className="text-sm font-bold text-[var(--sea-ink)]">
										{activeTerm.name}
									</p>
									<p className="text-xs text-[var(--sea-ink-soft)]">
										KKM Default: {activeTerm.kkmDefault}
									</p>
								</div>
							</div>
						) : (
							<p className="mt-1 text-sm font-semibold text-amber-800">
								Belum ada semester aktif
							</p>
						)}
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
					aria-label="Form Tahun Ajaran"
					className="island-shell rounded-2xl p-6 lg:col-span-5"
				>
					<div className="flex items-center justify-between gap-3 mb-4">
						<div>
							<h2 className="text-lg font-bold text-[var(--sea-ink)]">
								{editingId === null
									? "Tambah Tahun Ajaran / Semester"
									: "Edit Tahun Ajaran / Semester"}
							</h2>
							<p className="text-xs text-[var(--sea-ink-soft)]">
								{editingId === null
									? "Contoh penamaan: Ganjil 2026/2027 atau Genap 2026/2027."
									: "Perbarui nama semester, nilai KKM, atau status aktif."}
							</p>
						</div>
						{editingId !== null ? (
							<button
								type="button"
								onClick={() => {
									resetForm(false);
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
								htmlFor="term-name"
								className="block text-sm font-semibold text-[var(--sea-ink)]"
							>
								Nama Tahun Ajaran / Semester
							</label>
							<input
								id="term-name"
								name="name"
								type="text"
								required
								minLength={3}
								maxLength={100}
								value={name}
								onChange={(e) => setName(e.target.value)}
								placeholder="Contoh: Ganjil 2026/2027"
								className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
							/>
						</div>

						<div className="space-y-1.5">
							<div className="flex items-center justify-between gap-2">
								<label
									htmlFor="term-kkm"
									className="block text-sm font-semibold text-[var(--sea-ink)]"
								>
									KKM Default (0–100)
								</label>
								<button
									type="button"
									onClick={() => setKkmInput(String(DEFAULT_KKM))}
									className="text-xs font-semibold text-[var(--lagoon-deep)] hover:underline cursor-pointer"
								>
									Reset ke {DEFAULT_KKM}
								</button>
							</div>
							<input
								id="term-kkm"
								name="kkmDefault"
								type="number"
								required
								min={0}
								max={100}
								step={1}
								value={kkmInput}
								onChange={(e) => setKkmInput(e.target.value)}
								className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
							/>
							<p className="text-xs text-[var(--sea-ink-soft)]">
								Nilai akhir santri di bawah batas KKM akan masuk daftar
								perbaikan (remedial).
							</p>
						</div>

						<label
							htmlFor="term-active"
							className="flex items-start gap-3 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] p-3.5 cursor-pointer"
						>
							<input
								id="term-active"
								name="isActive"
								type="checkbox"
								checked={isActive}
								onChange={(e) => setIsActive(e.target.checked)}
								className="mt-0.5 h-4 w-4 rounded border-[var(--line)] accent-[var(--lagoon-deep)]"
							/>
							<div className="space-y-0.5 text-xs">
								<span className="block text-sm font-semibold text-[var(--sea-ink)]">
									Jadikan sebagai semester aktif
								</span>
								<span className="block text-[var(--sea-ink-soft)]">
									Jika dicentang, semester aktif sebelumnya otomatis
									dinonaktifkan.
								</span>
							</div>
						</label>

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
										? "Simpan Tahun Ajaran"
										: "Simpan Perubahan"}
							</span>
						</button>
					</form>
				</section>

				<section
					aria-label="Daftar Tahun Ajaran"
					className="island-shell rounded-2xl p-6 lg:col-span-7 space-y-4"
				>
					<div className="flex items-center justify-between gap-3">
						<div>
							<h2 className="text-lg font-bold text-[var(--sea-ink)]">
								Daftar Tahun Ajaran &amp; Semester
							</h2>
							<p className="text-xs text-[var(--sea-ink-soft)]">
								Total {terms.length} periode tersimpan di database.
							</p>
						</div>
					</div>

					{terms.length === 0 ? (
						<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-8 text-center space-y-2">
							<CalendarCheck2 className="h-8 w-8 mx-auto text-[var(--lagoon-deep)]" />
							<p className="text-sm font-bold text-[var(--sea-ink)]">
								Belum ada tahun ajaran terdaftar
							</p>
							<p className="text-xs text-[var(--sea-ink-soft)] max-w-md mx-auto">
								Tambahkan tahun ajaran pertama melalui form di samping (misalnya{" "}
								<code className="font-mono">Ganjil 2026/2027</code> dengan KKM{" "}
								<code className="font-mono">60</code>).
							</p>
						</div>
					) : (
						<div className="space-y-3">
							{terms.map((term) => {
								const isBusy = busyTermId === term.id;
								const isEditingRow = editingId === term.id;
								const isConfirmingDelete = confirmDeleteId === term.id;
								const hasClasses = term.classCount > 0;

								return (
									<article
										key={term.id}
										className={`rounded-2xl border p-4 transition-colors ${
											term.isActive
												? "border-[var(--palm)]/40 bg-white/90 shadow-sm"
												: "border-[var(--line)] bg-[var(--chip-bg)]"
										} ${isEditingRow ? "ring-2 ring-[var(--lagoon)]" : ""}`}
									>
										<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
											<div className="space-y-1">
												<div className="flex flex-wrap items-center gap-2">
													<h3 className="text-base font-bold text-[var(--sea-ink)]">
														{term.name}
													</h3>
													{term.isActive ? (
														<span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
															<CheckCircle2 className="h-3 w-3" />
															Aktif
														</span>
													) : (
														<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/70 px-2.5 py-0.5 text-xs font-semibold text-[var(--sea-ink-soft)]">
															Nonaktif
														</span>
													)}
												</div>

												<div className="flex flex-wrap items-center gap-2 text-xs text-[var(--sea-ink-soft)]">
													<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2.5 py-0.5">
														KKM Default:{" "}
														<strong className="ml-1 text-[var(--sea-ink)]">
															{term.kkmDefault}
														</strong>
													</span>
													<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2.5 py-0.5">
														Kelas terhubung:{" "}
														<strong className="ml-1 text-[var(--sea-ink)]">
															{term.classCount}
														</strong>
													</span>
												</div>
											</div>

											<div className="flex flex-wrap items-center gap-2">
												{!term.isActive ? (
													<button
														type="button"
														disabled={isBusy}
														onClick={() => void handleActivate(term)}
														className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--palm)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
													>
														<Power className="h-3.5 w-3.5" />
														<span>{isBusy ? "Memproses..." : "Aktifkan"}</span>
													</button>
												) : null}

												<button
													type="button"
													disabled={isBusy}
													onClick={() => startEditing(term)}
													className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)] disabled:opacity-50 cursor-pointer"
												>
													<Pencil className="h-3.5 w-3.5 text-[var(--lagoon-deep)]" />
													<span>Edit</span>
												</button>

												{isConfirmingDelete ? (
													<div className="inline-flex items-center gap-1.5">
														<button
															type="button"
															disabled={isBusy}
															onClick={() => void handleDelete(term)}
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
														disabled={isBusy || hasClasses}
														title={
															hasClasses
																? "Tidak dapat dihapus karena masih memiliki data kelas."
																: "Hapus tahun ajaran ini"
														}
														onClick={() => setConfirmDeleteId(term.id)}
														className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
													>
														<Trash2 className="h-3.5 w-3.5" />
														<span>Hapus</span>
													</button>
												)}
											</div>
										</div>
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
