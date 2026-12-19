import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
	AlertCircle,
	ArrowRight,
	BookOpen,
	CheckCircle2,
	GraduationCap,
	Pencil,
	Plus,
	Search,
	Trash2,
	X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { RouteErrorFallback } from "#/components/route-error-fallback";
import {
	createClassFn,
	deleteClassFn,
	getClassesOverviewFn,
	updateClassFn,
} from "#/servers/classes.functions";
import type { ClassRoomWithDetails } from "#/types";
import { getErrorMessage } from "#/utils/error";
import { classFormSchema } from "#/validation";

export const Route = createFileRoute("/admin/classes/")({
	loader: () => getClassesOverviewFn(),
	head: () => ({
		meta: [
			{
				title: "Manajemen Kelas — Asisten Guru",
			},
		],
	}),
	errorComponent: ({ error, reset }) => (
		<RouteErrorFallback
			error={error}
			reset={reset}
			title="Gagal Memuat Data Kelas"
			description="Terjadi kendala saat mengambil daftar kelas dan semester dari database."
		/>
	),
	component: ClassesPage,
});

function ClassesPage() {
	const { classes: classList, terms, activeTerm } = Route.useLoaderData();
	const router = useRouter();

	const createClass = useServerFn(createClassFn);
	const updateClass = useServerFn(updateClassFn);
	const deleteClass = useServerFn(deleteClassFn);

	const defaultTermId = String(activeTerm?.id ?? terms[0]?.id ?? "");

	const [editingId, setEditingId] = useState<number | null>(null);
	const [termIdInput, setTermIdInput] = useState(defaultTermId);
	const [name, setName] = useState("");
	const [gradeLevelInput, setGradeLevelInput] = useState("1");
	const [defaultSheetTab, setDefaultSheetTab] = useState("");

	const [searchQuery, setSearchQuery] = useState("");
	const [filterTermId, setFilterTermId] = useState<string>("all");

	const [isSubmitting, setIsSubmitting] = useState(false);
	const [busyClassId, setBusyClassId] = useState<number | null>(null);
	const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [successMessage, setSuccessMessage] = useState<string | null>(null);

	const activeTermClassCount = useMemo(
		() => classList.filter((item) => item.termIsActive).length,
		[classList],
	);

	const filteredClasses = useMemo(() => {
		const keyword = searchQuery.trim().toLowerCase();
		return classList.filter((item) => {
			if (filterTermId !== "all" && String(item.termId) !== filterTermId) {
				return false;
			}
			if (!keyword) {
				return true;
			}
			const hasMatchingSubject = item.assignedSubjects.some(
				(subject) =>
					subject.subjectName.toLowerCase().includes(keyword) ||
					(subject.teacherName?.toLowerCase().includes(keyword) ?? false),
			);
			return (
				item.name.toLowerCase().includes(keyword) ||
				item.termName.toLowerCase().includes(keyword) ||
				(item.defaultSheetTab?.toLowerCase().includes(keyword) ?? false) ||
				hasMatchingSubject
			);
		});
	}, [classList, searchQuery, filterTermId]);

	const hasTerms = terms.length > 0;

	function resetForm() {
		setEditingId(null);
		setTermIdInput(String(activeTerm?.id ?? terms[0]?.id ?? ""));
		setName("");
		setGradeLevelInput("1");
		setDefaultSheetTab("");
	}

	function startEditing(item: ClassRoomWithDetails) {
		setEditingId(item.id);
		setTermIdInput(String(item.termId));
		setName(item.name);
		setGradeLevelInput(String(item.gradeLevel));
		setDefaultSheetTab(item.defaultSheetTab ?? "");
		setConfirmDeleteId(null);
		setErrorMessage(null);
		setSuccessMessage(null);
	}

	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setErrorMessage(null);
		setSuccessMessage(null);

		if (!hasTerms) {
			setErrorMessage(
				"Tambahkan minimal satu tahun ajaran / semester sebelum membuat kelas.",
			);
			return;
		}

		const parsedTermId =
			termIdInput.trim() === "" ? Number.NaN : Number(termIdInput.trim());
		const parsedGradeLevel =
			gradeLevelInput.trim() === ""
				? Number.NaN
				: Number(gradeLevelInput.trim());
		const trimmedSheetTab = defaultSheetTab.trim();

		const validation = classFormSchema.safeParse({
			termId: parsedTermId,
			name,
			gradeLevel: parsedGradeLevel,
			defaultSheetTab: trimmedSheetTab.length > 0 ? trimmedSheetTab : null,
		});

		if (!validation.success) {
			const firstIssue = validation.error.issues[0];
			setErrorMessage(
				firstIssue?.message ?? "Periksa kembali seluruh isian data kelas.",
			);
			return;
		}

		setIsSubmitting(true);
		try {
			const payload = validation.data;
			const result =
				editingId === null
					? await createClass({ data: payload })
					: await updateClass({ data: { id: editingId, ...payload } });

			if (!result.success) {
				setErrorMessage(result.error);
				return;
			}

			const wasEditing = editingId !== null;
			await router.invalidate({ sync: true });
			resetForm();
			setSuccessMessage(
				wasEditing
					? `Data kelas "${result.data.name}" berhasil diperbarui.`
					: `Kelas "${result.data.name}" berhasil ditambahkan. Klik "Mapel & Santri" untuk menghubungkan mata pelajaran, guru pengampu, dan anggota kelas.`,
			);
		} catch (error) {
			setErrorMessage(
				getErrorMessage(
					error,
					"Gagal menyimpan data kelas. Silakan coba lagi.",
				),
			);
		} finally {
			setIsSubmitting(false);
		}
	}

	async function handleDelete(item: ClassRoomWithDetails) {
		setErrorMessage(null);
		setSuccessMessage(null);
		setBusyClassId(item.id);

		try {
			const result = await deleteClass({ data: { id: item.id } });
			if (!result.success) {
				setErrorMessage(result.error);
				return;
			}

			setConfirmDeleteId(null);
			if (editingId === item.id) {
				resetForm();
			}
			await router.invalidate({ sync: true });
			setSuccessMessage(`Kelas "${item.name}" berhasil dihapus.`);
		} catch (error) {
			setErrorMessage(
				getErrorMessage(error, "Gagal menghapus kelas. Silakan coba lagi."),
			);
		} finally {
			setBusyClassId(null);
		}
	}

	return (
		<div className="space-y-6 rise-in">
			<section className="island-shell rounded-2xl p-6 sm:p-8">
				<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-2">
						<span className="island-kicker inline-flex items-center gap-1.5">
							<GraduationCap className="h-3.5 w-3.5" />
							Fondasi Akademik
						</span>
						<h1 className="display-title text-2xl sm:text-3xl font-bold text-[var(--sea-ink)]">
							Manajemen Kelas (Rombel)
						</h1>
						<p className="text-sm sm:text-base text-[var(--sea-ink-soft)] max-w-2xl">
							Buat daftar rombongan belajar per semester terlebih dahulu.
							Setelah kelas dibuat, klik{" "}
							<strong className="text-[var(--sea-ink)]">
								Mapel &amp; Santri
							</strong>{" "}
							pada masing-masing kelas untuk menyambungkan mata pelajaran, guru
							pengampu, serta mendaftarkan santri anggotanya.
						</p>
					</div>

					<div className="rounded-2xl border border-[var(--chip-line)] bg-[var(--chip-bg)] px-4 py-3 shrink-0">
						<p className="text-[11px] font-bold uppercase tracking-wider text-[var(--kicker)]">
							Ringkasan Kelas
						</p>
						<div className="mt-1 flex items-center gap-2">
							<GraduationCap className="h-4 w-4 text-[var(--lagoon-deep)] shrink-0" />
							<div className="leading-tight">
								<p className="text-sm font-bold text-[var(--sea-ink)]">
									{classList.length} Kelas Terdaftar
								</p>
								<p className="text-xs text-[var(--sea-ink-soft)]">
									{activeTerm
										? `${activeTermClassCount} pada semester aktif`
										: "Belum ada semester aktif"}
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
					aria-label="Form Manajemen Kelas"
					className="island-shell rounded-2xl p-6 lg:col-span-5"
				>
					<div className="flex items-center justify-between gap-3 mb-4">
						<div>
							<h2 className="text-lg font-bold text-[var(--sea-ink)]">
								{editingId === null ? "Tambah Kelas Baru" : "Edit Data Kelas"}
							</h2>
							<p className="text-xs text-[var(--sea-ink-soft)]">
								{editingId === null
									? "Cukup isi identitas rombel kelas (mis. Kelas 1 B)."
									: "Perbarui semester, nama kelas, tingkat, atau tab rapor."}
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

					{!hasTerms ? (
						<div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 space-y-2.5 text-xs text-amber-950">
							<p className="font-bold text-sm">
								Tambahkan Tahun Ajaran Terlebih Dahulu
							</p>
							<p className="text-amber-900">
								Setiap kelas harus terikat ke satu periode semester / tahun
								ajaran.
							</p>
							<Link
								to="/admin/terms"
								className="inline-flex items-center rounded-xl bg-[var(--lagoon-deep)] px-3 py-1.5 font-semibold !text-white no-underline hover:bg-[#246f76]"
							>
								Tambah Tahun Ajaran &rarr;
							</Link>
						</div>
					) : (
						<form onSubmit={handleSubmit} className="space-y-4">
							<div className="space-y-1.5">
								<label
									htmlFor="class-term"
									className="block text-sm font-semibold text-[var(--sea-ink)]"
								>
									Tahun Ajaran / Semester
								</label>
								<select
									id="class-term"
									name="termId"
									required
									value={termIdInput}
									onChange={(e) => setTermIdInput(e.target.value)}
									className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
								>
									<option value="">— Pilih semester —</option>
									{terms.map((term) => (
										<option key={term.id} value={String(term.id)}>
											{term.name}
											{term.isActive ? " (Aktif)" : ""}
										</option>
									))}
								</select>
							</div>

							<div className="grid gap-3 sm:grid-cols-3">
								<div className="space-y-1.5 sm:col-span-2">
									<label
										htmlFor="class-name"
										className="block text-sm font-semibold text-[var(--sea-ink)]"
									>
										Nama Kelas
									</label>
									<input
										id="class-name"
										name="name"
										type="text"
										required
										minLength={2}
										maxLength={100}
										value={name}
										onChange={(e) => setName(e.target.value)}
										placeholder="Contoh: Kelas 1 B"
										className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
									/>
								</div>

								<div className="space-y-1.5">
									<label
										htmlFor="class-grade-level"
										className="block text-sm font-semibold text-[var(--sea-ink)]"
									>
										Tingkat
									</label>
									<input
										id="class-grade-level"
										name="gradeLevel"
										type="number"
										required
										min={1}
										max={12}
										step={1}
										value={gradeLevelInput}
										onChange={(e) => setGradeLevelInput(e.target.value)}
										className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
									/>
								</div>
							</div>

							<div className="space-y-1.5">
								<label
									htmlFor="class-sheet-tab"
									className="block text-sm font-semibold text-[var(--sea-ink)]"
								>
									Tab Blanko Rapor Default{" "}
									<span className="font-normal text-xs text-[var(--sea-ink-soft)]">
										(Opsional)
									</span>
								</label>
								<input
									id="class-sheet-tab"
									name="defaultSheetTab"
									type="text"
									maxLength={50}
									value={defaultSheetTab}
									onChange={(e) => setDefaultSheetTab(e.target.value)}
									placeholder="Contoh: I.B atau II.B"
									className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
								/>
								<p className="text-xs text-[var(--sea-ink-soft)]">
									Nama tab pada file blanko Google Sheet pondok/sekolah (jika
									ada).
								</p>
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
											? "Simpan Kelas"
											: "Simpan Perubahan"}
								</span>
							</button>
						</form>
					)}
				</section>

				<section
					aria-label="Daftar Kelas"
					className="island-shell rounded-2xl p-6 lg:col-span-7 space-y-4"
				>
					<div className="space-y-3">
						<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<div>
								<h2 className="text-lg font-bold text-[var(--sea-ink)]">
									Daftar Kelas (Rombel)
								</h2>
								<p className="text-xs text-[var(--sea-ink-soft)]">
									Total {classList.length} kelas tersimpan di database.
								</p>
							</div>

							{classList.length > 0 ? (
								<div className="relative w-full sm:w-64">
									<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sea-ink-soft)]" />
									<input
										type="search"
										value={searchQuery}
										onChange={(e) => setSearchQuery(e.target.value)}
										placeholder="Cari kelas, mapel, atau guru..."
										aria-label="Cari kelas"
										className="w-full rounded-xl border border-[var(--line)] bg-white/90 py-2 pl-9 pr-3 text-xs text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
									/>
								</div>
							) : null}
						</div>

						{classList.length > 0 && terms.length > 1 ? (
							<div className="flex flex-wrap gap-2">
								<select
									aria-label="Filter berdasarkan semester"
									value={filterTermId}
									onChange={(e) => setFilterTermId(e.target.value)}
									className="rounded-xl border border-[var(--line)] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none"
								>
									<option value="all">Semua Semester</option>
									{terms.map((term) => (
										<option key={term.id} value={String(term.id)}>
											{term.name}
											{term.isActive ? " (Aktif)" : ""}
										</option>
									))}
								</select>
							</div>
						) : null}
					</div>

					{classList.length === 0 ? (
						<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-8 text-center space-y-2">
							<GraduationCap className="h-8 w-8 mx-auto text-[var(--lagoon-deep)]" />
							<p className="text-sm font-bold text-[var(--sea-ink)]">
								Belum ada kelas terdaftar
							</p>
							<p className="text-xs text-[var(--sea-ink-soft)] max-w-md mx-auto">
								Tambahkan kelas pertama melalui form di samping (misalnya{" "}
								<code className="font-mono">Kelas 1 B</code> tingkat{" "}
								<code className="font-mono">1</code>).
							</p>
						</div>
					) : filteredClasses.length === 0 ? (
						<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-6 text-center space-y-1.5">
							<p className="text-sm font-bold text-[var(--sea-ink)]">
								Tidak ada kelas yang sesuai filter
							</p>
							<p className="text-xs text-[var(--sea-ink-soft)]">
								Coba ubah kata kunci pencarian atau pilihan semester.{" "}
								<button
									type="button"
									onClick={() => {
										setSearchQuery("");
										setFilterTermId("all");
									}}
									className="font-semibold text-[var(--lagoon-deep)] hover:underline cursor-pointer"
								>
									Reset filter
								</button>
							</p>
						</div>
					) : (
						<div className="space-y-3">
							{filteredClasses.map((item) => {
								const isBusy = busyClassId === item.id;
								const isEditingRow = editingId === item.id;
								const isConfirmingDelete = confirmDeleteId === item.id;
								const isInUse =
									item.subjectCount + item.enrollmentCount + item.sessionCount >
									0;

								return (
									<article
										key={item.id}
										className={`rounded-2xl border p-4 transition-colors ${
											item.termIsActive
												? "border-[var(--palm)]/35 bg-white/90 shadow-sm"
												: "border-[var(--line)] bg-[var(--chip-bg)]"
										} ${isEditingRow ? "ring-2 ring-[var(--lagoon)]" : ""}`}
									>
										<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
											<div className="space-y-2">
												<div className="flex flex-wrap items-center gap-2">
													<h3 className="text-base font-bold text-[var(--sea-ink)]">
														{item.name}
													</h3>
													<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5 text-xs font-semibold text-[var(--sea-ink)]">
														Tingkat {item.gradeLevel}
													</span>
													{item.termIsActive ? (
														<span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
															<CheckCircle2 className="h-3 w-3" />
															{item.termName}
														</span>
													) : (
														<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2.5 py-0.5 text-xs font-semibold text-[var(--sea-ink-soft)]">
															{item.termName}
														</span>
													)}
													{item.defaultSheetTab ? (
														<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2.5 py-0.5 font-mono text-xs text-[var(--sea-ink-soft)]">
															Tab: {item.defaultSheetTab}
														</span>
													) : null}
												</div>

												<div className="flex flex-wrap items-center gap-1.5">
													{item.assignedSubjects.length > 0 ? (
														item.assignedSubjects.map((subject) => (
															<span
																key={subject.id}
																className="inline-flex items-center gap-1 rounded-lg border border-[var(--chip-line)] bg-[var(--chip-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--lagoon-deep)]"
															>
																<BookOpen className="h-3 w-3" />
																<span>{subject.subjectName}</span>
																{subject.teacherName ? (
																	<span className="font-normal text-[var(--sea-ink-soft)]">
																		&bull; {subject.teacherName}
																	</span>
																) : null}
															</span>
														))
													) : (
														<span className="inline-flex items-center rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
															Belum ada mata pelajaran terhubung
														</span>
													)}
												</div>

												<div className="flex flex-wrap items-center gap-2 text-xs text-[var(--sea-ink-soft)]">
													<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2.5 py-0.5">
														Mapel:{" "}
														<strong className="ml-1 text-[var(--sea-ink)]">
															{item.subjectCount}
														</strong>
													</span>
													<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2.5 py-0.5">
														Santri:{" "}
														<strong className="ml-1 text-[var(--sea-ink)]">
															{item.enrollmentCount}
														</strong>
													</span>
													<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2.5 py-0.5">
														Pertemuan:{" "}
														<strong className="ml-1 text-[var(--sea-ink)]">
															{item.sessionCount}
														</strong>
													</span>
												</div>
											</div>

											<div className="flex flex-wrap items-center gap-2 shrink-0">
												<Link
													to="/admin/classes/$classId"
													params={{ classId: String(item.id) }}
													className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--lagoon-deep)] px-3 py-1.5 text-xs font-semibold !text-white no-underline hover:bg-[#246f76]"
												>
													<span className="text-white">Mapel &amp; Santri</span>
													<ArrowRight className="h-3.5 w-3.5 text-white" />
												</Link>

												<button
													type="button"
													disabled={isBusy}
													onClick={() => startEditing(item)}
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
															onClick={() => void handleDelete(item)}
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
																? "Lepas semua mapel atau data terkait sebelum menghapus kelas ini."
																: "Hapus kelas ini"
														}
														onClick={() => setConfirmDeleteId(item.id)}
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
