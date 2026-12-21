import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
	CheckCircle2,
	HeartHandshake,
	Pencil,
	Plus,
	Search,
	Trash2,
	X,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
	BEHAVIOR_CATEGORY_OPTIONS,
	BEHAVIOR_SENTIMENT_OPTIONS,
	getBehaviorCategoryLabel,
	getBehaviorSentimentLabel,
} from "#/constants";
import {
	createBehaviorLogFn,
	deleteBehaviorLogFn,
	updateBehaviorLogFn,
} from "#/servers/teaching-sessions.functions";
import type { SessionAttendanceRow, SessionBehaviorItem } from "#/types";
import { getErrorMessage } from "#/utils/error";
import { createBehaviorLogSchema } from "#/validation";

type SentimentValue = (typeof BEHAVIOR_SENTIMENT_OPTIONS)[number]["value"];
type CategoryValue = (typeof BEHAVIOR_CATEGORY_OPTIONS)[number]["value"];

interface SessionBehaviorPanelProps {
	sessionId: number;
	isApproved: boolean;
	canEdit: boolean;
	students: SessionAttendanceRow[];
	behaviorLogs: SessionBehaviorItem[];
	onFeedback: (type: "error" | "success" | "clear", message?: string) => void;
}

export function SessionBehaviorPanel({
	sessionId,
	isApproved,
	canEdit,
	students,
	behaviorLogs,
	onFeedback,
}: SessionBehaviorPanelProps) {
	const router = useRouter();
	const createLog = useServerFn(createBehaviorLogFn);
	const updateLog = useServerFn(updateBehaviorLogFn);
	const deleteLog = useServerFn(deleteBehaviorLogFn);

	const readOnly = isApproved || !canEdit;

	const [editingItem, setEditingItem] = useState<SessionBehaviorItem | null>(
		null,
	);
	const [studentIdInput, setStudentIdInput] = useState(
		students.length === 1 ? String(students[0]?.studentId ?? "") : "",
	);
	const [sentiment, setSentiment] = useState<SentimentValue>("positive");
	const [category, setCategory] = useState<CategoryValue>("adab");
	const [scoreDeltaInput, setScoreDeltaInput] = useState("5");
	const [description, setDescription] = useState("");

	const [filterSentiment, setFilterSentiment] = useState("all");
	const [searchQuery, setSearchQuery] = useState("");

	const [isSubmitting, setIsSubmitting] = useState(false);
	const [busyLogId, setBusyLogId] = useState<number | null>(null);
	const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

	const filteredLogs = useMemo(() => {
		const keyword = searchQuery.trim().toLowerCase();
		return behaviorLogs.filter((item) => {
			if (filterSentiment !== "all" && item.sentiment !== filterSentiment) {
				return false;
			}
			if (!keyword) {
				return true;
			}
			return (
				item.studentName.toLowerCase().includes(keyword) ||
				item.description.toLowerCase().includes(keyword) ||
				getBehaviorCategoryLabel(item.category).toLowerCase().includes(keyword)
			);
		});
	}, [behaviorLogs, filterSentiment, searchQuery]);

	function resetForm() {
		setEditingItem(null);
		setStudentIdInput(
			students.length === 1 ? String(students[0]?.studentId ?? "") : "",
		);
		setSentiment("positive");
		setCategory("adab");
		setScoreDeltaInput("5");
		setDescription("");
	}

	function startEditing(item: SessionBehaviorItem) {
		setEditingItem(item);
		setStudentIdInput(String(item.studentId));
		setSentiment(item.sentiment);
		setCategory(item.category);
		setScoreDeltaInput(String(item.scoreDelta));
		setDescription(item.description);
		setConfirmDeleteId(null);
		onFeedback("clear");
	}

	function handleSentimentChange(next: SentimentValue) {
		setSentiment(next);
		if (!editingItem) {
			const preset = BEHAVIOR_SENTIMENT_OPTIONS.find(
				(opt) => opt.value === next,
			);
			if (preset) {
				setScoreDeltaInput(String(preset.defaultDelta));
			}
		}
	}

	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (readOnly) return;
		onFeedback("clear");

		const parsedStudentId =
			studentIdInput.trim() === "" ? Number.NaN : Number(studentIdInput.trim());
		const parsedDelta =
			scoreDeltaInput.trim() === ""
				? Number.NaN
				: Number(scoreDeltaInput.trim());

		const validation = createBehaviorLogSchema.safeParse({
			sessionId,
			studentId: parsedStudentId,
			sentiment,
			category,
			scoreDelta: parsedDelta,
			description,
		});

		if (!validation.success) {
			onFeedback(
				"error",
				validation.error.issues[0]?.message ??
					"Periksa kembali isian catatan akhlak.",
			);
			return;
		}

		setIsSubmitting(true);
		try {
			const payload = validation.data;
			const result = editingItem
				? await updateLog({ data: { id: editingItem.id, ...payload } })
				: await createLog({ data: payload });

			if (!result.success) {
				onFeedback("error", result.error);
				return;
			}

			const wasEditing = editingItem !== null;
			await router.invalidate({ sync: true });
			resetForm();
			onFeedback(
				"success",
				wasEditing
					? "Catatan akhlak berhasil diperbarui."
					: "Catatan akhlak santri berhasil ditambahkan.",
			);
		} catch (error) {
			onFeedback(
				"error",
				getErrorMessage(error, "Gagal menyimpan catatan akhlak."),
			);
		} finally {
			setIsSubmitting(false);
		}
	}

	async function handleDelete(item: SessionBehaviorItem) {
		if (readOnly) return;
		onFeedback("clear");
		setBusyLogId(item.id);

		try {
			const result = await deleteLog({
				data: { id: item.id, sessionId },
			});
			if (!result.success) {
				onFeedback("error", result.error);
				return;
			}
			setConfirmDeleteId(null);
			if (editingItem?.id === item.id) {
				resetForm();
			}
			await router.invalidate({ sync: true });
			onFeedback(
				"success",
				`Catatan akhlak untuk "${item.studentName}" berhasil dihapus.`,
			);
		} catch (error) {
			onFeedback(
				"error",
				getErrorMessage(error, "Gagal menghapus catatan akhlak."),
			);
		} finally {
			setBusyLogId(null);
		}
	}

	return (
		<div className="grid gap-6 lg:grid-cols-12 items-start">
			<section
				aria-label="Form Catatan Akhlak"
				className="island-shell rounded-2xl p-6 lg:col-span-5"
			>
				<div className="flex items-center justify-between gap-3 mb-4">
					<div>
						<h2 className="text-lg font-bold text-[var(--sea-ink)]">
							{editingItem ? "Edit Catatan Akhlak" : "Tambah Catatan Akhlak"}
						</h2>
						<p className="text-xs text-[var(--sea-ink-soft)]">
							{readOnly
								? isApproved
									? "Pertemuan sudah disahkan (mode baca saja)."
									: "Anda tidak memiliki izin mengubah catatan sesi ini."
								: "Catat sikap positif maupun hal yang perlu pembinaan."}
						</p>
					</div>

					{editingItem && !readOnly ? (
						<button
							type="button"
							onClick={() => {
								resetForm();
								onFeedback("clear");
							}}
							className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--chip-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)] cursor-pointer"
						>
							<X className="h-3.5 w-3.5" />
							<span>Batal</span>
						</button>
					) : null}
				</div>

				{students.length === 0 ? (
					<div className="rounded-xl border border-amber-300 bg-amber-50/90 p-4 text-xs text-amber-900">
						Belum ada santri terdaftar pada kelas ini sehingga catatan akhlak
						belum dapat ditambahkan.
					</div>
				) : (
					<form onSubmit={handleSubmit} className="space-y-4">
						<div className="space-y-1.5">
							<label
								htmlFor="behavior-student"
								className="block text-sm font-semibold text-[var(--sea-ink)]"
							>
								Santri
							</label>
							<select
								id="behavior-student"
								required
								disabled={readOnly}
								value={studentIdInput}
								onChange={(e) => setStudentIdInput(e.target.value)}
								className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] disabled:opacity-65 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
							>
								<option value="">— Pilih santri —</option>
								{students.map((student) => (
									<option
										key={student.studentId}
										value={String(student.studentId)}
									>
										{student.rollNumber !== null
											? `${student.rollNumber}. `
											: ""}
										{student.studentName}
									</option>
								))}
							</select>
						</div>

						<div className="space-y-1.5">
							<span className="block text-sm font-semibold text-[var(--sea-ink)]">
								Arah Sikap
							</span>
							<div className="grid grid-cols-3 gap-2">
								{BEHAVIOR_SENTIMENT_OPTIONS.map((opt) => {
									const selected = sentiment === opt.value;
									const activeClass =
										opt.value === "positive"
											? "border-emerald-600 bg-emerald-600 text-white"
											: opt.value === "negative"
												? "border-red-600 bg-red-600 text-white"
												: "border-slate-600 bg-slate-600 text-white";
									return (
										<button
											key={opt.value}
											type="button"
											disabled={readOnly}
											onClick={() => handleSentimentChange(opt.value)}
											className={`rounded-xl border px-2 py-2 text-xs font-semibold transition-colors disabled:opacity-65 cursor-pointer ${
												selected
													? activeClass
													: "border-[var(--line)] bg-white text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)]"
											}`}
										>
											{opt.value === "positive"
												? "Positif"
												: opt.value === "negative"
													? "Pembinaan"
													: "Netral"}
										</button>
									);
								})}
							</div>
						</div>

						<div className="grid gap-3 sm:grid-cols-2">
							<div className="space-y-1.5">
								<label
									htmlFor="behavior-category"
									className="block text-sm font-semibold text-[var(--sea-ink)]"
								>
									Kategori
								</label>
								<select
									id="behavior-category"
									required
									disabled={readOnly}
									value={category}
									onChange={(e) => setCategory(e.target.value as CategoryValue)}
									className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3 py-2.5 text-sm text-[var(--sea-ink)] disabled:opacity-65 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
								>
									{BEHAVIOR_CATEGORY_OPTIONS.map((opt) => (
										<option key={opt.value} value={opt.value}>
											{opt.label}
										</option>
									))}
								</select>
							</div>

							<div className="space-y-1.5">
								<label
									htmlFor="behavior-delta"
									className="block text-sm font-semibold text-[var(--sea-ink)]"
								>
									Poin Dampak
								</label>
								<input
									id="behavior-delta"
									type="number"
									required
									min={-50}
									max={50}
									step={1}
									disabled={readOnly}
									value={scoreDeltaInput}
									onChange={(e) => setScoreDeltaInput(e.target.value)}
									className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3 py-2.5 text-sm text-[var(--sea-ink)] disabled:opacity-65 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
								/>
							</div>
						</div>

						<div className="space-y-1.5">
							<label
								htmlFor="behavior-description"
								className="block text-sm font-semibold text-[var(--sea-ink)]"
							>
								Deskripsi Kejadian
							</label>
							<textarea
								id="behavior-description"
								required
								rows={3}
								minLength={3}
								maxLength={500}
								disabled={readOnly}
								value={description}
								onChange={(e) => setDescription(e.target.value)}
								placeholder="Contoh: Aktif menjawab hukum nun sukun dengan adab yang baik."
								className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] disabled:opacity-65 placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
							/>
						</div>

						{!readOnly ? (
							<button
								type="submit"
								disabled={isSubmitting}
								className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#246f76] disabled:opacity-60 cursor-pointer"
							>
								{editingItem ? (
									<CheckCircle2 className="h-4 w-4 text-white" />
								) : (
									<Plus className="h-4 w-4 text-white" />
								)}
								<span>
									{isSubmitting
										? "Menyimpan..."
										: editingItem
											? "Simpan Perubahan"
											: "Simpan Catatan Akhlak"}
								</span>
							</button>
						) : null}
					</form>
				)}
			</section>

			<section
				aria-label="Daftar Catatan Akhlak"
				className="island-shell rounded-2xl p-6 lg:col-span-7 space-y-4"
			>
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<div>
						<h2 className="text-lg font-bold text-[var(--sea-ink)]">
							Catatan Akhlak &amp; Adab Sesi Ini
						</h2>
						<p className="text-xs text-[var(--sea-ink-soft)]">
							{behaviorLogs.length} catatan tersimpan.
						</p>
					</div>

					<div className="flex flex-wrap gap-2">
						<select
							aria-label="Filter arah sikap"
							value={filterSentiment}
							onChange={(e) => setFilterSentiment(e.target.value)}
							className="rounded-xl border border-[var(--line)] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none"
						>
							<option value="all">Semua Sikap</option>
							<option value="positive">Positif</option>
							<option value="negative">Perlu Pembinaan</option>
							<option value="neutral">Netral</option>
						</select>

						{behaviorLogs.length > 0 ? (
							<div className="relative w-full sm:w-48">
								<Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--sea-ink-soft)]" />
								<input
									type="search"
									value={searchQuery}
									onChange={(e) => setSearchQuery(e.target.value)}
									placeholder="Cari santri/catatan..."
									aria-label="Cari catatan akhlak"
									className="w-full rounded-xl border border-[var(--line)] bg-white/90 py-1.5 pl-8 pr-3 text-xs text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none"
								/>
							</div>
						) : null}
					</div>
				</div>

				{behaviorLogs.length === 0 ? (
					<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-8 text-center space-y-2">
						<HeartHandshake className="h-8 w-8 mx-auto text-[var(--lagoon-deep)]" />
						<p className="text-sm font-bold text-[var(--sea-ink)]">
							Belum ada catatan akhlak pada sesi ini
						</p>
						<p className="text-xs text-[var(--sea-ink-soft)] max-w-md mx-auto">
							Gunakan formulir di samping bila ada santri yang menonjol atau
							perlu pembinaan selama pelajaran berlangsung.
						</p>
					</div>
				) : filteredLogs.length === 0 ? (
					<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-6 text-center text-xs text-[var(--sea-ink-soft)]">
						Tidak ada catatan yang cocok dengan filter.{" "}
						<button
							type="button"
							onClick={() => {
								setFilterSentiment("all");
								setSearchQuery("");
							}}
							className="font-semibold text-[var(--lagoon-deep)] hover:underline cursor-pointer"
						>
							Reset filter
						</button>
					</div>
				) : (
					<div className="space-y-3">
						{filteredLogs.map((item) => {
							const isBusy = busyLogId === item.id;
							const isEditingRow = editingItem?.id === item.id;
							const isConfirmingDelete = confirmDeleteId === item.id;

							const badgeClass =
								item.sentiment === "positive"
									? "bg-emerald-100 text-emerald-800"
									: item.sentiment === "negative"
										? "bg-red-100 text-red-800"
										: "bg-slate-200 text-slate-800";

							return (
								<article
									key={item.id}
									className={`rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4 transition-colors ${
										isEditingRow ? "ring-2 ring-[var(--lagoon)] bg-white" : ""
									}`}
								>
									<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
										<div className="space-y-2 min-w-0">
											<div className="flex flex-wrap items-center gap-2">
												<span className="text-sm font-bold text-[var(--sea-ink)]">
													{item.rollNumber !== null
														? `${item.rollNumber}. `
														: ""}
													{item.studentName}
												</span>
												<span
													className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badgeClass}`}
												>
													{getBehaviorSentimentLabel(item.sentiment)}
												</span>
												<span className="rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[var(--sea-ink)]">
													{getBehaviorCategoryLabel(item.category)}
												</span>
												<span className="rounded-full border border-[var(--chip-line)] bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-[var(--lagoon-deep)]">
													{item.scoreDelta > 0
														? `+${item.scoreDelta}`
														: item.scoreDelta}{" "}
													poin
												</span>
											</div>
											<p className="text-sm text-[var(--sea-ink-soft)] leading-relaxed">
												{item.description}
											</p>
										</div>

										{!readOnly ? (
											<div className="flex flex-wrap items-center gap-2 shrink-0">
												<button
													type="button"
													disabled={isBusy}
													onClick={() => startEditing(item)}
													className="inline-flex items-center gap-1 rounded-xl border border-[var(--line)] bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)] cursor-pointer"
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
															className="rounded-xl bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
														>
															{isBusy ? "Menghapus..." : "Ya, Hapus"}
														</button>
														<button
															type="button"
															disabled={isBusy}
															onClick={() => setConfirmDeleteId(null)}
															className="rounded-xl border border-[var(--line)] bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--sea-ink)] cursor-pointer"
														>
															Batal
														</button>
													</div>
												) : (
													<button
														type="button"
														disabled={isBusy}
														onClick={() => setConfirmDeleteId(item.id)}
														className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
													>
														<Trash2 className="h-3.5 w-3.5" />
														<span>Hapus</span>
													</button>
												)}
											</div>
										) : null}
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
