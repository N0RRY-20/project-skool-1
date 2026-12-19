import { Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
	CheckCircle2,
	Pencil,
	Plus,
	Search,
	Trash2,
	Users,
	X,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
	deleteClassEnrollmentFn,
	enrollStudentsToClassFn,
	updateClassEnrollmentFn,
} from "#/servers/classes.functions";
import type {
	ClassEnrollmentWithStudent,
	ClassRoomWithDetails,
	Student,
} from "#/types";
import { getErrorMessage } from "#/utils/error";
import {
	classEnrollmentBatchSchema,
	classEnrollmentUpdateSchema,
} from "#/validation";

interface ClassEnrollmentsPanelProps {
	classRoom: ClassRoomWithDetails;
	enrolledStudents: ClassEnrollmentWithStudent[];
	availableStudents: Student[];
	onFeedback: (type: "error" | "success" | "clear", message?: string) => void;
}

export function ClassEnrollmentsPanel({
	classRoom,
	enrolledStudents,
	availableStudents,
	onFeedback,
}: ClassEnrollmentsPanelProps) {
	const router = useRouter();
	const enrollStudents = useServerFn(enrollStudentsToClassFn);
	const updateEnrollment = useServerFn(updateClassEnrollmentFn);
	const deleteEnrollment = useServerFn(deleteClassEnrollmentFn);

	const [availableSearch, setAvailableSearch] = useState("");
	const [enrolledSearch, setEnrolledSearch] = useState("");
	const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);

	const [editingEnrollment, setEditingEnrollment] =
		useState<ClassEnrollmentWithStudent | null>(null);
	const [rollNumberInput, setRollNumberInput] = useState("");
	const [excludeFromRemedial, setExcludeFromRemedial] = useState(false);
	const [reportSheetTab, setReportSheetTab] = useState("");
	const [reportSheetRowInput, setReportSheetRowInput] = useState("");

	const [isSubmitting, setIsSubmitting] = useState(false);
	const [busyEnrollmentId, setBusyEnrollmentId] = useState<number | null>(null);
	const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

	const filteredAvailable = useMemo(() => {
		const keyword = availableSearch.trim().toLowerCase();
		if (!keyword) {
			return availableStudents;
		}
		return availableStudents.filter((student) =>
			student.fullName.toLowerCase().includes(keyword),
		);
	}, [availableStudents, availableSearch]);

	const filteredEnrolled = useMemo(() => {
		const keyword = enrolledSearch.trim().toLowerCase();
		if (!keyword) {
			return enrolledStudents;
		}
		return enrolledStudents.filter(
			(item) =>
				item.studentName.toLowerCase().includes(keyword) ||
				String(item.rollNumber ?? "").includes(keyword),
		);
	}, [enrolledStudents, enrolledSearch]);

	const selectedSet = useMemo(
		() => new Set(selectedStudentIds),
		[selectedStudentIds],
	);

	function resetEditForm() {
		setEditingEnrollment(null);
		setRollNumberInput("");
		setExcludeFromRemedial(false);
		setReportSheetTab("");
		setReportSheetRowInput("");
	}

	function startEditing(item: ClassEnrollmentWithStudent) {
		setEditingEnrollment(item);
		setRollNumberInput(item.rollNumber !== null ? String(item.rollNumber) : "");
		setExcludeFromRemedial(item.excludeFromRemedial);
		setReportSheetTab(item.reportSheetTab ?? "");
		setReportSheetRowInput(
			item.reportSheetRow !== null ? String(item.reportSheetRow) : "",
		);
		setConfirmDeleteId(null);
		onFeedback("clear");
	}

	function toggleStudentSelection(studentId: number) {
		setSelectedStudentIds((prev) =>
			prev.includes(studentId)
				? prev.filter((id) => id !== studentId)
				: [...prev, studentId],
		);
	}

	function toggleSelectAllFiltered() {
		const visibleIds = filteredAvailable.map((s) => s.id);
		const allVisibleSelected =
			visibleIds.length > 0 && visibleIds.every((id) => selectedSet.has(id));

		if (allVisibleSelected) {
			const visibleSet = new Set(visibleIds);
			setSelectedStudentIds((prev) => prev.filter((id) => !visibleSet.has(id)));
			return;
		}

		setSelectedStudentIds((prev) => {
			const next = new Set(prev);
			for (const id of visibleIds) {
				next.add(id);
			}
			return [...next];
		});
	}

	async function handleEnrollSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		onFeedback("clear");

		const validation = classEnrollmentBatchSchema.safeParse({
			classId: classRoom.id,
			studentIds: selectedStudentIds,
		});

		if (!validation.success) {
			onFeedback(
				"error",
				validation.error.issues[0]?.message ??
					"Pilih minimal satu santri untuk didaftarkan.",
			);
			return;
		}

		setIsSubmitting(true);
		try {
			const result = await enrollStudents({ data: validation.data });
			if (!result.success) {
				onFeedback("error", result.error);
				return;
			}

			setSelectedStudentIds([]);
			setAvailableSearch("");
			await router.invalidate({ sync: true });
			onFeedback(
				"success",
				`${result.data.count} santri berhasil didaftarkan ke kelas ${classRoom.name}.`,
			);
		} catch (error) {
			onFeedback(
				"error",
				getErrorMessage(error, "Gagal mendaftarkan santri ke kelas."),
			);
		} finally {
			setIsSubmitting(false);
		}
	}

	async function handleEditSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!editingEnrollment) {
			return;
		}
		onFeedback("clear");

		const trimmedRoll = rollNumberInput.trim();
		const parsedRoll = trimmedRoll === "" ? null : Number(trimmedRoll);
		const trimmedRow = reportSheetRowInput.trim();
		const parsedRow = trimmedRow === "" ? null : Number(trimmedRow);
		const trimmedTab = reportSheetTab.trim();

		const validation = classEnrollmentUpdateSchema.safeParse({
			id: editingEnrollment.id,
			rollNumber: parsedRoll,
			reportSheetTab: trimmedTab.length > 0 ? trimmedTab : null,
			reportSheetRow: parsedRow,
			excludeFromRemedial,
		});

		if (!validation.success) {
			onFeedback(
				"error",
				validation.error.issues[0]?.message ??
					"Periksa kembali pengaturan anggota kelas.",
			);
			return;
		}

		setIsSubmitting(true);
		try {
			const result = await updateEnrollment({ data: validation.data });
			if (!result.success) {
				onFeedback("error", result.error);
				return;
			}

			const name = editingEnrollment.studentName;
			await router.invalidate({ sync: true });
			resetEditForm();
			onFeedback(
				"success",
				`Pengaturan anggota kelas untuk "${name}" berhasil diperbarui.`,
			);
		} catch (error) {
			onFeedback(
				"error",
				getErrorMessage(error, "Gagal memperbarui data anggota kelas."),
			);
		} finally {
			setIsSubmitting(false);
		}
	}

	async function handleRemove(item: ClassEnrollmentWithStudent) {
		onFeedback("clear");
		setBusyEnrollmentId(item.id);

		try {
			const result = await deleteEnrollment({ data: { id: item.id } });
			if (!result.success) {
				onFeedback("error", result.error);
				return;
			}

			setConfirmDeleteId(null);
			if (editingEnrollment?.id === item.id) {
				resetEditForm();
			}
			await router.invalidate({ sync: true });
			onFeedback(
				"success",
				`"${item.studentName}" berhasil dikeluarkan dari kelas ${classRoom.name}.`,
			);
		} catch (error) {
			onFeedback(
				"error",
				getErrorMessage(error, "Gagal mengeluarkan santri dari kelas."),
			);
		} finally {
			setBusyEnrollmentId(null);
		}
	}

	const allFilteredSelected =
		filteredAvailable.length > 0 &&
		filteredAvailable.every((student) => selectedSet.has(student.id));

	return (
		<div className="grid gap-6 lg:grid-cols-12 items-start">
			<section
				aria-label="Form Anggota Kelas"
				className="island-shell rounded-2xl p-6 lg:col-span-5"
			>
				<div className="flex items-center justify-between gap-3 mb-4">
					<div>
						<h2 className="text-lg font-bold text-[var(--sea-ink)]">
							{editingEnrollment
								? `Atur Anggota: ${editingEnrollment.studentName}`
								: "Daftarkan Santri ke Kelas"}
						</h2>
						<p className="text-xs text-[var(--sea-ink-soft)]">
							{editingEnrollment
								? "Sesuaikan nomor absen dan pengaturan nilai remedial."
								: "Centang satu atau beberapa santri dari Master Data Santri."}
						</p>
					</div>

					{editingEnrollment ? (
						<button
							type="button"
							onClick={() => {
								resetEditForm();
								onFeedback("clear");
							}}
							className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--chip-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)] cursor-pointer"
						>
							<X className="h-3.5 w-3.5" />
							<span>Batal</span>
						</button>
					) : null}
				</div>

				{editingEnrollment ? (
					<form onSubmit={handleEditSubmit} className="space-y-4">
						<div className="space-y-1.5">
							<label
								htmlFor="enrollment-roll-number"
								className="block text-sm font-semibold text-[var(--sea-ink)]"
							>
								Nomor Urut / Absen{" "}
								<span className="font-normal text-xs text-[var(--sea-ink-soft)]">
									(Opsional)
								</span>
							</label>
							<input
								id="enrollment-roll-number"
								type="number"
								min={1}
								max={9999}
								step={1}
								value={rollNumberInput}
								onChange={(e) => setRollNumberInput(e.target.value)}
								placeholder="Contoh: 1"
								className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
							/>
						</div>

						<label
							htmlFor="enrollment-exclude-remedial"
							className="flex items-start gap-3 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] p-3.5 cursor-pointer"
						>
							<input
								id="enrollment-exclude-remedial"
								type="checkbox"
								checked={excludeFromRemedial}
								onChange={(e) => setExcludeFromRemedial(e.target.checked)}
								className="mt-0.5 h-4 w-4 rounded border-[var(--line)] accent-[var(--lagoon-deep)]"
							/>
							<div className="space-y-0.5 text-xs">
								<span className="block text-sm font-semibold text-[var(--sea-ink)]">
									Kecualikan dari Perbaikan (Remedial)
								</span>
								<span className="block text-[var(--sea-ink-soft)]">
									Santri tidak masuk daftar remedial meskipun nilai di bawah
									KKM.
								</span>
							</div>
						</label>

						<details
							open={Boolean(
								editingEnrollment.reportSheetTab ||
									editingEnrollment.reportSheetRow !== null,
							)}
							className="rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] p-3.5 text-xs"
						>
							<summary className="font-semibold text-[var(--sea-ink)] cursor-pointer">
								Pemetaan Blanko Rapor Khusus (Opsional)
							</summary>
							<div className="mt-3 space-y-3">
								<div className="space-y-1">
									<label
										htmlFor="enrollment-sheet-tab"
										className="block text-xs font-semibold text-[var(--sea-ink)]"
									>
										Tab Blanko Rapor
									</label>
									<input
										id="enrollment-sheet-tab"
										type="text"
										maxLength={50}
										value={reportSheetTab}
										onChange={(e) => setReportSheetTab(e.target.value)}
										placeholder="Contoh: 1 MA LONCATAN"
										className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2 text-sm text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
									/>
								</div>
								<div className="space-y-1">
									<label
										htmlFor="enrollment-sheet-row"
										className="block text-xs font-semibold text-[var(--sea-ink)]"
									>
										Nomor Baris Spreadsheet
									</label>
									<input
										id="enrollment-sheet-row"
										type="number"
										min={1}
										max={99999}
										step={1}
										value={reportSheetRowInput}
										onChange={(e) => setReportSheetRowInput(e.target.value)}
										placeholder="Contoh: 12"
										className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2 text-sm text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
									/>
								</div>
							</div>
						</details>

						<button
							type="submit"
							disabled={isSubmitting}
							className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#246f76] disabled:opacity-60 cursor-pointer"
						>
							<CheckCircle2 className="h-4 w-4 text-white" />
							<span>
								{isSubmitting ? "Menyimpan..." : "Simpan Pengaturan Santri"}
							</span>
						</button>
					</form>
				) : availableStudents.length === 0 ? (
					enrolledStudents.length === 0 ? (
						<div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 space-y-2.5 text-xs text-amber-950">
							<p className="font-bold text-sm">Belum Ada Data Master Santri</p>
							<p className="text-amber-900">
								Tambahkan data santri di menu <strong>Data Santri</strong>{" "}
								terlebih dahulu sebelum memasukkannya ke kelas ini.
							</p>
							<Link
								to="/admin/students"
								className="inline-flex items-center rounded-xl bg-[var(--lagoon-deep)] px-3 py-1.5 font-semibold !text-white no-underline hover:bg-[#246f76]"
							>
								Buka Master Data Santri &rarr;
							</Link>
						</div>
					) : (
						<div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 space-y-2 text-xs text-emerald-950">
							<p className="font-bold text-sm">Semua Santri Sudah Terdaftar</p>
							<p className="text-emerald-900">
								Seluruh santri di Data Santri sudah menjadi anggota kelas{" "}
								<strong>{classRoom.name}</strong>.
							</p>
							<Link
								to="/admin/students"
								className="inline-flex items-center font-semibold text-[var(--lagoon-deep)] hover:underline"
							>
								Tambah santri baru di Data Santri &rarr;
							</Link>
						</div>
					)
				) : (
					<form onSubmit={handleEnrollSubmit} className="space-y-4">
						<div className="relative">
							<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sea-ink-soft)]" />
							<input
								type="search"
								value={availableSearch}
								onChange={(e) => setAvailableSearch(e.target.value)}
								placeholder="Cari santri yang belum masuk kelas..."
								aria-label="Cari santri tersedia"
								className="w-full rounded-xl border border-[var(--line)] bg-white/90 py-2 pl-9 pr-3 text-xs text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
							/>
						</div>

						<div className="flex items-center justify-between gap-2 text-xs">
							<span className="font-semibold text-[var(--sea-ink-soft)]">
								{selectedStudentIds.length} dipilih dari{" "}
								{availableStudents.length} santri tersedia
							</span>
							<button
								type="button"
								onClick={toggleSelectAllFiltered}
								className="font-semibold text-[var(--lagoon-deep)] hover:underline cursor-pointer"
							>
								{allFilteredSelected ? "Batal pilih tampil" : "Pilih semua"}
							</button>
						</div>

						{filteredAvailable.length === 0 ? (
							<div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-4 text-center text-xs text-[var(--sea-ink-soft)]">
								Tidak ada nama santri yang cocok dengan "{availableSearch}".
							</div>
						) : (
							<div className="max-h-80 overflow-y-auto space-y-2 pr-1">
								{filteredAvailable.map((student) => {
									const isChecked = selectedSet.has(student.id);
									return (
										<label
											key={student.id}
											className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-xs cursor-pointer transition-colors ${
												isChecked
													? "border-[var(--lagoon-deep)] bg-[var(--chip-bg)] ring-1 ring-[var(--lagoon)]"
													: "border-[var(--line)] bg-white/90 hover:bg-[var(--link-bg-hover)]"
											}`}
										>
											<div className="flex items-center gap-2.5 min-w-0">
												<input
													type="checkbox"
													checked={isChecked}
													onChange={() => toggleStudentSelection(student.id)}
													className="h-4 w-4 rounded border-[var(--line)] accent-[var(--lagoon-deep)] shrink-0"
												/>
												<span className="font-semibold text-sm text-[var(--sea-ink)] truncate">
													{student.fullName}
												</span>
											</div>

											<div className="flex items-center gap-1.5 shrink-0">
												<span className="inline-flex items-center rounded-full border border-[var(--chip-line)] bg-white px-2 py-0.5 text-[11px] font-semibold text-[var(--lagoon-deep)]">
													{student.gender === "M" ? "Putra" : "Putri"}
												</span>
												{student.isMaLoncatan ? (
													<span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-900">
														MA Loncatan
													</span>
												) : null}
											</div>
										</label>
									);
								})}
							</div>
						)}

						<button
							type="submit"
							disabled={isSubmitting || selectedStudentIds.length === 0}
							className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#246f76] disabled:opacity-55 cursor-pointer"
						>
							<Plus className="h-4 w-4 text-white" />
							<span>
								{isSubmitting
									? "Mendaftarkan..."
									: selectedStudentIds.length > 0
										? `Tambahkan ${selectedStudentIds.length} Santri ke Kelas`
										: "Pilih Santri Terlebih Dahulu"}
							</span>
						</button>
					</form>
				)}
			</section>

			<section
				aria-label="Daftar Anggota Kelas"
				className="island-shell rounded-2xl p-6 lg:col-span-7 space-y-4"
			>
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<div>
						<h2 className="text-lg font-bold text-[var(--sea-ink)]">
							Anggota Kelas {classRoom.name}
						</h2>
						<p className="text-xs text-[var(--sea-ink-soft)]">
							{enrolledStudents.length} santri terdaftar pada rombel ini.
						</p>
					</div>

					{enrolledStudents.length > 0 ? (
						<div className="relative w-full sm:w-64">
							<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sea-ink-soft)]" />
							<input
								type="search"
								value={enrolledSearch}
								onChange={(e) => setEnrolledSearch(e.target.value)}
								placeholder="Cari nama atau nomor absen..."
								aria-label="Cari anggota kelas"
								className="w-full rounded-xl border border-[var(--line)] bg-white/90 py-2 pl-9 pr-3 text-xs text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
							/>
						</div>
					) : null}
				</div>

				{enrolledStudents.length === 0 ? (
					<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-8 text-center space-y-2">
						<Users className="h-8 w-8 mx-auto text-[var(--lagoon-deep)]" />
						<p className="text-sm font-bold text-[var(--sea-ink)]">
							Belum ada santri di kelas ini
						</p>
						<p className="text-xs text-[var(--sea-ink-soft)] max-w-md mx-auto">
							Pilih santri dari daftar di samping untuk mendaftarkan anggota
							rombel <strong>{classRoom.name}</strong>.
						</p>
					</div>
				) : filteredEnrolled.length === 0 ? (
					<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-6 text-center space-y-1.5">
						<p className="text-sm font-bold text-[var(--sea-ink)]">
							Anggota kelas tidak ditemukan
						</p>
						<p className="text-xs text-[var(--sea-ink-soft)]">
							Pencarian "{enrolledSearch}" tidak cocok.{" "}
							<button
								type="button"
								onClick={() => setEnrolledSearch("")}
								className="font-semibold text-[var(--lagoon-deep)] hover:underline cursor-pointer"
							>
								Reset pencarian
							</button>
						</p>
					</div>
				) : (
					<div className="space-y-3">
						{filteredEnrolled.map((item) => {
							const isBusy = busyEnrollmentId === item.id;
							const isEditingRow = editingEnrollment?.id === item.id;
							const isConfirmingDelete = confirmDeleteId === item.id;
							const isInUse = item.activityCount > 0;

							return (
								<article
									key={item.id}
									className={`rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4 transition-colors ${
										isEditingRow
											? "ring-2 ring-[var(--lagoon)] bg-white/95"
											: ""
									}`}
								>
									<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
										<div className="space-y-1.5">
											<div className="flex flex-wrap items-center gap-2">
												<span className="inline-flex items-center rounded-lg border border-[var(--chip-line)] bg-white px-2.5 py-0.5 font-mono text-xs font-bold text-[var(--lagoon-deep)]">
													{item.rollNumber !== null
														? `No. ${item.rollNumber}`
														: "Tanpa No."}
												</span>
												<h3 className="text-base font-bold text-[var(--sea-ink)]">
													{item.studentName}
												</h3>
												<span className="inline-flex items-center rounded-full border border-[var(--chip-line)] bg-white px-2.5 py-0.5 text-xs font-semibold text-[var(--lagoon-deep)]">
													{item.studentGender === "M"
														? "Putra (L)"
														: "Putri (P)"}
												</span>
												{item.studentIsMaLoncatan ? (
													<span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-900">
														MA Loncatan
													</span>
												) : null}
											</div>

											{(item.excludeFromRemedial ||
												item.reportSheetTab ||
												item.reportSheetRow !== null ||
												item.activityCount > 0) && (
												<div className="flex flex-wrap items-center gap-2 text-xs text-[var(--sea-ink-soft)]">
													{item.excludeFromRemedial ? (
														<span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-900">
															Dikecualikan dari Remedial
														</span>
													) : null}
													{item.reportSheetTab ||
													item.reportSheetRow !== null ? (
														<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2.5 py-0.5 font-mono">
															Blanko:{" "}
															{item.reportSheetTab ??
																classRoom.defaultSheetTab ??
																"-"}
															{item.reportSheetRow !== null
																? ` (Baris ${item.reportSheetRow})`
																: ""}
														</span>
													) : null}
													{item.activityCount > 0 ? (
														<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2.5 py-0.5">
															Riwayat kelas:{" "}
															<strong className="ml-1 text-[var(--sea-ink)]">
																{item.activityCount}
															</strong>
														</span>
													) : null}
												</div>
											)}
										</div>

										<div className="flex flex-wrap items-center gap-2 shrink-0">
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
														onClick={() => void handleRemove(item)}
														className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
													>
														<span>
															{isBusy ? "Mengeluarkan..." : "Ya, Keluarkan"}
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
															? "Tidak dapat dikeluarkan karena santri sudah memiliki data absensi, adab, atau nilai di kelas ini."
															: "Keluarkan santri dari kelas ini"
													}
													onClick={() => setConfirmDeleteId(item.id)}
													className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
												>
													<Trash2 className="h-3.5 w-3.5" />
													<span>Keluarkan</span>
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
	);
}
