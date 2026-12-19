import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
	AlertCircle,
	CheckCircle2,
	Pencil,
	Plus,
	Search,
	Trash2,
	Users,
	X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { RouteErrorFallback } from "#/components/route-error-fallback";
import { STUDENT_GENDER_OPTIONS } from "#/constants";
import {
	createStudentFn,
	deleteStudentFn,
	listStudentsFn,
	updateStudentFn,
} from "#/servers/students.functions";
import type { StudentWithStats } from "#/types";
import { getErrorMessage } from "#/utils/error";
import { studentFormSchema } from "#/validation";

type StudentGenderValue = (typeof STUDENT_GENDER_OPTIONS)[number]["value"];

export const Route = createFileRoute("/admin/students/")({
	loader: () => listStudentsFn(),
	head: () => ({
		meta: [
			{
				title: "Data Santri — Asisten Guru",
			},
		],
	}),
	errorComponent: ({ error, reset }) => (
		<RouteErrorFallback
			error={error}
			reset={reset}
			title="Gagal Memuat Data Santri"
			description="Terjadi kendala saat mengambil daftar master santri dari database."
		/>
	),
	component: StudentsPage,
});

function StudentsPage() {
	const studentList = Route.useLoaderData();
	const router = useRouter();

	const createStudent = useServerFn(createStudentFn);
	const updateStudent = useServerFn(updateStudentFn);
	const deleteStudent = useServerFn(deleteStudentFn);

	const [editingId, setEditingId] = useState<number | null>(null);
	const [fullName, setFullName] = useState("");
	const [gender, setGender] = useState<StudentGenderValue>("M");
	const [isMaLoncatan, setIsMaLoncatan] = useState(false);

	const [searchQuery, setSearchQuery] = useState("");
	const [filterGender, setFilterGender] = useState<string>("all");
	const [filterProgram, setFilterProgram] = useState<string>("all");

	const [isSubmitting, setIsSubmitting] = useState(false);
	const [busyStudentId, setBusyStudentId] = useState<number | null>(null);
	const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [successMessage, setSuccessMessage] = useState<string | null>(null);

	const maleCount = useMemo(
		() => studentList.filter((item) => item.gender === "M").length,
		[studentList],
	);
	const femaleCount = studentList.length - maleCount;
	const maLoncatanCount = useMemo(
		() => studentList.filter((item) => item.isMaLoncatan).length,
		[studentList],
	);

	const filteredStudents = useMemo(() => {
		const keyword = searchQuery.trim().toLowerCase();
		return studentList.filter((item) => {
			if (filterGender !== "all" && item.gender !== filterGender) {
				return false;
			}
			if (filterProgram === "loncatan" && !item.isMaLoncatan) {
				return false;
			}
			if (filterProgram === "reguler" && item.isMaLoncatan) {
				return false;
			}
			if (!keyword) {
				return true;
			}
			return item.fullName.toLowerCase().includes(keyword);
		});
	}, [studentList, searchQuery, filterGender, filterProgram]);

	function resetForm() {
		setEditingId(null);
		setFullName("");
		setGender("M");
		setIsMaLoncatan(false);
	}

	function startEditing(student: StudentWithStats) {
		setEditingId(student.id);
		setFullName(student.fullName);
		setGender(student.gender);
		setIsMaLoncatan(student.isMaLoncatan);
		setConfirmDeleteId(null);
		setErrorMessage(null);
		setSuccessMessage(null);
	}

	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setErrorMessage(null);
		setSuccessMessage(null);

		const validation = studentFormSchema.safeParse({
			fullName,
			gender,
			isMaLoncatan,
		});

		if (!validation.success) {
			setErrorMessage(
				validation.error.issues[0]?.message ??
					"Periksa kembali isian data santri.",
			);
			return;
		}

		setIsSubmitting(true);
		try {
			const payload = validation.data;
			const result =
				editingId === null
					? await createStudent({ data: payload })
					: await updateStudent({ data: { id: editingId, ...payload } });

			if (!result.success) {
				setErrorMessage(result.error);
				return;
			}

			const wasEditing = editingId !== null;
			await router.invalidate({ sync: true });
			resetForm();
			setSuccessMessage(
				wasEditing
					? `Data santri "${result.data.fullName}" berhasil diperbarui.`
					: `Santri "${result.data.fullName}" berhasil ditambahkan.`,
			);
		} catch (error) {
			setErrorMessage(
				getErrorMessage(
					error,
					"Gagal menyimpan data santri. Silakan coba lagi.",
				),
			);
		} finally {
			setIsSubmitting(false);
		}
	}

	async function handleDelete(student: StudentWithStats) {
		setErrorMessage(null);
		setSuccessMessage(null);
		setBusyStudentId(student.id);

		try {
			const result = await deleteStudent({ data: { id: student.id } });
			if (!result.success) {
				setErrorMessage(result.error);
				return;
			}

			setConfirmDeleteId(null);
			if (editingId === student.id) {
				resetForm();
			}
			await router.invalidate({ sync: true });
			setSuccessMessage(`Data santri "${student.fullName}" berhasil dihapus.`);
		} catch (error) {
			setErrorMessage(
				getErrorMessage(
					error,
					"Gagal menghapus data santri. Silakan coba lagi.",
				),
			);
		} finally {
			setBusyStudentId(null);
		}
	}

	return (
		<div className="space-y-6 rise-in">
			<section className="island-shell rounded-2xl p-6 sm:p-8">
				<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-2">
						<span className="island-kicker inline-flex items-center gap-1.5">
							<Users className="h-3.5 w-3.5" />
							Fondasi Akademik
						</span>
						<h1 className="display-title text-2xl sm:text-3xl font-bold text-[var(--sea-ink)]">
							Master Data Santri
						</h1>
						<p className="text-sm sm:text-base text-[var(--sea-ink-soft)] max-w-2xl">
							Kelola data induk santri sekolah/pondok termasuk penanda program
							MA Loncatan agar siap didaftarkan ke kelas belajar lintas
							semester.
						</p>
					</div>

					<div className="rounded-2xl border border-[var(--chip-line)] bg-[var(--chip-bg)] px-4 py-3 shrink-0">
						<p className="text-[11px] font-bold uppercase tracking-wider text-[var(--kicker)]">
							Ringkasan Santri
						</p>
						<div className="mt-1 flex items-center gap-2">
							<Users className="h-4 w-4 text-[var(--lagoon-deep)] shrink-0" />
							<div className="leading-tight">
								<p className="text-sm font-bold text-[var(--sea-ink)]">
									{studentList.length} Total Santri
								</p>
								<p className="text-xs text-[var(--sea-ink-soft)]">
									{maleCount} Putra / {femaleCount} Putri
									{maLoncatanCount > 0
										? ` / ${maLoncatanCount} MA Loncatan`
										: ""}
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
					aria-label="Form Data Santri"
					className="island-shell rounded-2xl p-6 lg:col-span-5 space-y-4"
				>
					<div className="flex items-center justify-between gap-3">
						<div>
							<h2 className="text-lg font-bold text-[var(--sea-ink)]">
								{editingId === null ? "Tambah Santri Baru" : "Edit Data Santri"}
							</h2>
							<p className="text-xs text-[var(--sea-ink-soft)]">
								{editingId === null
									? "Masukkan nama lengkap, jenis kelamin, dan status program."
									: "Perbarui nama lengkap, jenis kelamin, atau status program."}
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
								htmlFor="student-full-name"
								className="block text-sm font-semibold text-[var(--sea-ink)]"
							>
								Nama Lengkap Santri
							</label>
							<input
								id="student-full-name"
								name="fullName"
								type="text"
								required
								minLength={2}
								maxLength={120}
								value={fullName}
								onChange={(e) => setFullName(e.target.value)}
								placeholder="Contoh: Ahmad Fauzan Al-Farisi"
								className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
							/>
						</div>

						<div className="space-y-1.5">
							<span className="block text-sm font-semibold text-[var(--sea-ink)]">
								Jenis Kelamin
							</span>
							<div className="grid grid-cols-2 gap-2">
								{STUDENT_GENDER_OPTIONS.map((option) => {
									const isSelected = gender === option.value;
									return (
										<label
											key={option.value}
											className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors ${
												isSelected
													? "border-[var(--lagoon-deep)] bg-[var(--lagoon-deep)] text-white"
													: "border-[var(--line)] bg-white/90 text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)]"
											}`}
										>
											<input
												type="radio"
												name="gender"
												value={option.value}
												checked={isSelected}
												onChange={() => setGender(option.value)}
												className="sr-only"
											/>
											<span>{option.label}</span>
										</label>
									);
								})}
							</div>
						</div>

						<label
							htmlFor="student-ma-loncatan"
							className="flex items-start gap-3 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] p-3.5 cursor-pointer"
						>
							<input
								id="student-ma-loncatan"
								name="isMaLoncatan"
								type="checkbox"
								checked={isMaLoncatan}
								onChange={(e) => setIsMaLoncatan(e.target.checked)}
								className="mt-0.5 h-4 w-4 rounded border-[var(--line)] accent-[var(--lagoon-deep)]"
							/>
							<div className="space-y-0.5 text-xs">
								<span className="block text-sm font-semibold text-[var(--sea-ink)]">
									Program MA Loncatan
								</span>
								<span className="block text-[var(--sea-ink-soft)]">
									Centang jika santri mengikuti belajar di kelas ini tetapi
									tercatat sebagai santri MA Loncatan.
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
										? "Simpan Data Santri"
										: "Simpan Perubahan"}
							</span>
						</button>
					</form>
				</section>

				<section
					aria-label="Daftar Master Santri"
					className="island-shell rounded-2xl p-6 lg:col-span-7 space-y-4"
				>
					<div className="space-y-3">
						<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<div>
								<h2 className="text-lg font-bold text-[var(--sea-ink)]">
									Daftar Santri Terdaftar
								</h2>
								<p className="text-xs text-[var(--sea-ink-soft)]">
									Total {studentList.length} santri tersimpan di database.
								</p>
							</div>

							{studentList.length > 0 ? (
								<div className="relative w-full sm:w-64">
									<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sea-ink-soft)]" />
									<input
										type="search"
										value={searchQuery}
										onChange={(e) => setSearchQuery(e.target.value)}
										placeholder="Cari nama santri..."
										aria-label="Cari santri"
										className="w-full rounded-xl border border-[var(--line)] bg-white/90 py-2 pl-9 pr-3 text-xs text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
									/>
								</div>
							) : null}
						</div>

						{studentList.length > 0 ? (
							<div className="flex flex-wrap gap-2">
								<select
									aria-label="Filter jenis kelamin"
									value={filterGender}
									onChange={(e) => setFilterGender(e.target.value)}
									className="rounded-xl border border-[var(--line)] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none"
								>
									<option value="all">Semua Jenis Kelamin</option>
									<option value="M">Putra (L)</option>
									<option value="F">Putri (P)</option>
								</select>

								<select
									aria-label="Filter program"
									value={filterProgram}
									onChange={(e) => setFilterProgram(e.target.value)}
									className="rounded-xl border border-[var(--line)] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none"
								>
									<option value="all">Semua Program</option>
									<option value="reguler">Reguler</option>
									<option value="loncatan">MA Loncatan</option>
								</select>
							</div>
						) : null}
					</div>

					{studentList.length === 0 ? (
						<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-8 text-center space-y-2">
							<Users className="h-8 w-8 mx-auto text-[var(--lagoon-deep)]" />
							<p className="text-sm font-bold text-[var(--sea-ink)]">
								Belum ada data santri terdaftar
							</p>
							<p className="text-xs text-[var(--sea-ink-soft)] max-w-md mx-auto">
								Tambahkan santri pertama melalui form di samping (misalnya{" "}
								<code className="font-mono">Ahmad Fauzan</code>).
							</p>
						</div>
					) : filteredStudents.length === 0 ? (
						<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-6 text-center space-y-1.5">
							<p className="text-sm font-bold text-[var(--sea-ink)]">
								Tidak ada santri yang sesuai filter
							</p>
							<p className="text-xs text-[var(--sea-ink-soft)]">
								Ubah kata kunci pencarian atau filter pilihan.{" "}
								<button
									type="button"
									onClick={() => {
										setSearchQuery("");
										setFilterGender("all");
										setFilterProgram("all");
									}}
									className="font-semibold text-[var(--lagoon-deep)] hover:underline cursor-pointer"
								>
									Reset filter
								</button>
							</p>
						</div>
					) : (
						<div className="space-y-3">
							{filteredStudents.map((student) => {
								const isBusy = busyStudentId === student.id;
								const isEditingRow = editingId === student.id;
								const isConfirmingDelete = confirmDeleteId === student.id;
								const isInUse =
									student.enrollmentCount + student.recordCount > 0;

								return (
									<article
										key={student.id}
										className={`rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4 transition-colors ${
											isEditingRow
												? "ring-2 ring-[var(--lagoon)] bg-white/95"
												: ""
										}`}
									>
										<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
											<div className="space-y-2">
												<div className="flex flex-wrap items-center gap-2">
													<h3 className="text-base font-bold text-[var(--sea-ink)]">
														{student.fullName}
													</h3>
													<span className="inline-flex items-center rounded-full border border-[var(--chip-line)] bg-white px-2.5 py-0.5 text-xs font-semibold text-[var(--lagoon-deep)]">
														{student.gender === "M" ? "Putra (L)" : "Putri (P)"}
													</span>
													{student.isMaLoncatan ? (
														<span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-900">
															MA Loncatan
														</span>
													) : null}
												</div>

												<div className="flex flex-wrap items-center gap-2 text-xs text-[var(--sea-ink-soft)]">
													<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2.5 py-0.5">
														Kelas diikuti:{" "}
														<strong className="ml-1 text-[var(--sea-ink)]">
															{student.enrollmentCount}
														</strong>
													</span>
													<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2.5 py-0.5">
														Catatan/Nilai:{" "}
														<strong className="ml-1 text-[var(--sea-ink)]">
															{student.recordCount}
														</strong>
													</span>
												</div>
											</div>

											<div className="flex flex-wrap items-center gap-2 shrink-0">
												<button
													type="button"
													disabled={isBusy}
													onClick={() => startEditing(student)}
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
															onClick={() => void handleDelete(student)}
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
																? "Tidak dapat dihapus karena santri sudah terdaftar di kelas atau memiliki catatan nilai."
																: "Hapus data santri ini"
														}
														onClick={() => setConfirmDeleteId(student.id)}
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
