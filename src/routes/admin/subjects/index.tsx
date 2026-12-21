import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
	AlertCircle,
	BookOpen,
	CheckCircle2,
	Pencil,
	Plus,
	Search,
	Trash2,
	X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { RouteErrorFallback } from "#/components/route-error-fallback";
import {
	createSubjectFn,
	deleteSubjectFn,
	listSubjectsFn,
	updateSubjectFn,
} from "#/servers/subjects.functions";
import type { SubjectWithStats } from "#/types";
import { getErrorMessage } from "#/utils/error";
import { subjectFormSchema } from "#/validation";

export const Route = createFileRoute("/admin/subjects/")({
	loader: () => listSubjectsFn(),
	head: () => ({
		meta: [
			{
				title: "Mata Pelajaran — Asisten Guru",
			},
		],
	}),
	errorComponent: ({ error, reset }) => (
		<RouteErrorFallback
			error={error}
			reset={reset}
			title="Gagal Memuat Data Mata Pelajaran"
			description="Terjadi kendala saat mengambil daftar mata pelajaran dari database."
		/>
	),
	component: SubjectsPage,
});

function SubjectsPage() {
	const subjects = Route.useLoaderData();
	const router = useRouter();

	const createSubject = useServerFn(createSubjectFn);
	const updateSubject = useServerFn(updateSubjectFn);
	const deleteSubject = useServerFn(deleteSubjectFn);

	const [editingId, setEditingId] = useState<number | null>(null);
	const [name, setName] = useState("");
	const [searchQuery, setSearchQuery] = useState("");

	const [isSubmitting, setIsSubmitting] = useState(false);
	const [busySubjectId, setBusySubjectId] = useState<number | null>(null);
	const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [successMessage, setSuccessMessage] = useState<string | null>(null);

	const totalLinkedClasses = useMemo(
		() => subjects.reduce((total, item) => total + item.classCount, 0),
		[subjects],
	);

	const filteredSubjects = useMemo(() => {
		const keyword = searchQuery.trim().toLowerCase();
		if (!keyword) {
			return subjects;
		}
		return subjects.filter((item) => item.name.toLowerCase().includes(keyword));
	}, [subjects, searchQuery]);

	function resetForm() {
		setEditingId(null);
		setName("");
	}

	function startEditing(subject: SubjectWithStats) {
		setEditingId(subject.id);
		setName(subject.name);
		setConfirmDeleteId(null);
		setErrorMessage(null);
		setSuccessMessage(null);
	}

	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setErrorMessage(null);
		setSuccessMessage(null);

		const validation = subjectFormSchema.safeParse({
			name,
		});

		if (!validation.success) {
			const firstIssue = validation.error.issues[0];
			setErrorMessage(
				firstIssue?.message ?? "Periksa kembali nama mata pelajaran.",
			);
			return;
		}

		setIsSubmitting(true);
		try {
			const payload = validation.data;
			const result =
				editingId === null
					? await createSubject({ data: payload })
					: await updateSubject({ data: { id: editingId, ...payload } });

			if (!result.success) {
				setErrorMessage(result.error);
				return;
			}

			const wasEditing = editingId !== null;
			await router.invalidate({ sync: true });
			resetForm();
			setSuccessMessage(
				wasEditing
					? `Mata pelajaran "${result.data.name}" berhasil diperbarui.`
					: `Mata pelajaran "${result.data.name}" berhasil ditambahkan.`,
			);
		} catch (error) {
			setErrorMessage(
				getErrorMessage(
					error,
					"Gagal menyimpan data mata pelajaran. Silakan coba lagi.",
				),
			);
		} finally {
			setIsSubmitting(false);
		}
	}

	async function handleDelete(subject: SubjectWithStats) {
		setErrorMessage(null);
		setSuccessMessage(null);
		setBusySubjectId(subject.id);

		try {
			const result = await deleteSubject({ data: { id: subject.id } });
			if (!result.success) {
				setErrorMessage(result.error);
				return;
			}

			setConfirmDeleteId(null);
			if (editingId === subject.id) {
				resetForm();
			}
			await router.invalidate({ sync: true });
			setSuccessMessage(`Mata pelajaran "${subject.name}" berhasil dihapus.`);
		} catch (error) {
			setErrorMessage(
				getErrorMessage(
					error,
					"Gagal menghapus mata pelajaran. Silakan coba lagi.",
				),
			);
		} finally {
			setBusySubjectId(null);
		}
	}

	return (
		<div className="space-y-6 rise-in">
			<section className="island-shell rounded-2xl p-6 sm:p-8">
				<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-2">
						<span className="island-kicker inline-flex items-center gap-1.5">
							<BookOpen className="h-3.5 w-3.5" />
							Fondasi Akademik
						</span>
						<h1 className="display-title text-2xl sm:text-3xl font-bold text-[var(--sea-ink)]">
							Master Mata Pelajaran
						</h1>
						<p className="text-sm sm:text-base text-[var(--sea-ink-soft)] max-w-2xl">
							Kelola daftar mata pelajaran agar dapat dipakai untuk membuka
							kelas, mencatat materi pelajaran, dan mengorganisir bank soal
							lintas kelas paralel.
						</p>
					</div>

					<div className="rounded-2xl border border-[var(--chip-line)] bg-[var(--chip-bg)] px-4 py-3 shrink-0">
						<p className="text-[11px] font-bold uppercase tracking-wider text-[var(--kicker)]">
							Ringkasan Mapel
						</p>
						<div className="mt-1 flex items-center gap-2">
							<BookOpen className="h-4 w-4 text-[var(--lagoon-deep)] shrink-0" />
							<div className="leading-tight">
								<p className="text-sm font-bold text-[var(--sea-ink)]">
									{subjects.length} Mata Pelajaran
								</p>
								<p className="text-xs text-[var(--sea-ink-soft)]">
									{totalLinkedClasses} kelas terhubung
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
					aria-label="Form Mata Pelajaran"
					className="island-shell rounded-2xl p-6 lg:col-span-5"
				>
					<div className="flex items-center justify-between gap-3 mb-4">
						<div>
							<h2 className="text-lg font-bold text-[var(--sea-ink)]">
								{editingId === null
									? "Tambah Mata Pelajaran"
									: "Edit Mata Pelajaran"}
							</h2>
							<p className="text-xs text-[var(--sea-ink-soft)]">
								{editingId === null
									? "Contoh: Tajwid, Tahsin, Tahfidz, atau Fiqih."
									: "Perbarui nama mata pelajaran."}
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
								htmlFor="subject-name"
								className="block text-sm font-semibold text-[var(--sea-ink)]"
							>
								Nama Mata Pelajaran
							</label>
							<input
								id="subject-name"
								name="name"
								type="text"
								required
								minLength={2}
								maxLength={100}
								value={name}
								onChange={(e) => setName(e.target.value)}
								placeholder="Contoh: Tajwid"
								className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
							/>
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
										? "Simpan Mata Pelajaran"
										: "Simpan Perubahan"}
							</span>
						</button>
					</form>
				</section>

				<section
					aria-label="Daftar Mata Pelajaran"
					className="island-shell rounded-2xl p-6 lg:col-span-7 space-y-4"
				>
					<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
						<div>
							<h2 className="text-lg font-bold text-[var(--sea-ink)]">
								Daftar Mata Pelajaran
							</h2>
							<p className="text-xs text-[var(--sea-ink-soft)]">
								Total {subjects.length} mata pelajaran tersimpan di database.
							</p>
						</div>

						{subjects.length > 0 ? (
							<div className="relative w-full sm:w-64">
								<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sea-ink-soft)]" />
								<input
									type="search"
									value={searchQuery}
									onChange={(e) => setSearchQuery(e.target.value)}
									placeholder="Cari mata pelajaran..."
									aria-label="Cari mata pelajaran"
									className="w-full rounded-xl border border-[var(--line)] bg-white/90 py-2 pl-9 pr-3 text-xs text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
								/>
							</div>
						) : null}
					</div>

					{subjects.length === 0 ? (
						<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-8 text-center space-y-2">
							<BookOpen className="h-8 w-8 mx-auto text-[var(--lagoon-deep)]" />
							<p className="text-sm font-bold text-[var(--sea-ink)]">
								Belum ada mata pelajaran terdaftar
							</p>
							<p className="text-xs text-[var(--sea-ink-soft)] max-w-md mx-auto">
								Tambahkan mata pelajaran pertama melalui form di samping
								(misalnya <code className="font-mono">Tajwid</code>).
							</p>
						</div>
					) : filteredSubjects.length === 0 ? (
						<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-6 text-center space-y-1.5">
							<p className="text-sm font-bold text-[var(--sea-ink)]">
								Tidak ada mata pelajaran yang cocok
							</p>
							<p className="text-xs text-[var(--sea-ink-soft)]">
								Pencarian "{searchQuery}" tidak ditemukan.{" "}
								<button
									type="button"
									onClick={() => setSearchQuery("")}
									className="font-semibold text-[var(--lagoon-deep)] hover:underline cursor-pointer"
								>
									Reset pencarian
								</button>
							</p>
						</div>
					) : (
						<div className="space-y-3">
							{filteredSubjects.map((subject) => {
								const isBusy = busySubjectId === subject.id;
								const isEditingRow = editingId === subject.id;
								const isConfirmingDelete = confirmDeleteId === subject.id;
								const totalUsage =
									subject.classCount +
									subject.lessonTopicCount +
									subject.questionCount;
								const isInUse = totalUsage > 0;

								return (
									<article
										key={subject.id}
										className={`rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4 transition-colors ${
											isEditingRow
												? "ring-2 ring-[var(--lagoon)] bg-white/90"
												: ""
										}`}
									>
										<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
											<div className="space-y-1.5">
												<h3 className="text-base font-bold text-[var(--sea-ink)]">
													{subject.name}
												</h3>

												<div className="flex flex-wrap items-center gap-2 text-xs text-[var(--sea-ink-soft)]">
													<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2.5 py-0.5">
														Kelas:{" "}
														<strong className="ml-1 text-[var(--sea-ink)]">
															{subject.classCount}
														</strong>
													</span>
													<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2.5 py-0.5">
														Materi:{" "}
														<strong className="ml-1 text-[var(--sea-ink)]">
															{subject.lessonTopicCount}
														</strong>
													</span>
													<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2.5 py-0.5">
														Bank Soal:{" "}
														<strong className="ml-1 text-[var(--sea-ink)]">
															{subject.questionCount}
														</strong>
													</span>
												</div>
											</div>

											<div className="flex flex-wrap items-center gap-2">
												<button
													type="button"
													disabled={isBusy}
													onClick={() => startEditing(subject)}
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
															onClick={() => void handleDelete(subject)}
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
														disabled={isBusy || isInUse}
														title={
															isInUse
																? "Tidak dapat dihapus karena masih dipakai oleh kelas, materi, atau bank soal."
																: "Hapus mata pelajaran ini"
														}
														onClick={() => setConfirmDeleteId(subject.id)}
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
