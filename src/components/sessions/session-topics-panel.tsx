import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
	BookOpenCheck,
	BookText,
	CheckCircle2,
	Pencil,
	Plus,
	Trash2,
	X,
} from "lucide-react";
import { useState } from "react";
import {
	createLessonTopicFn,
	deleteLessonTopicFn,
	updateLessonTopicFn,
} from "#/servers/teaching-sessions.functions";
import type { SessionTopicItem } from "#/types";
import { getErrorMessage } from "#/utils/error";
import { createLessonTopicSchema } from "#/validation";

interface DraftKeyConcept {
	uid: string;
	term: string;
	arabicTerm: string;
	explanation: string;
}

interface DraftExample {
	uid: string;
	arabicText: string;
	transliteration: string;
	sourceRef: string;
	note: string;
}

let uidSeq = 0;
function nextUid(prefix: string): string {
	uidSeq += 1;
	return `${prefix}-${Date.now()}-${uidSeq}`;
}

interface SessionTopicsPanelProps {
	sessionId: number;
	isApproved: boolean;
	canEdit: boolean;
	lessonTopics: SessionTopicItem[];
	onFeedback: (type: "error" | "success" | "clear", message?: string) => void;
}

export function SessionTopicsPanel({
	sessionId,
	isApproved,
	canEdit,
	lessonTopics,
	onFeedback,
}: SessionTopicsPanelProps) {
	const router = useRouter();
	const createTopic = useServerFn(createLessonTopicFn);
	const updateTopic = useServerFn(updateLessonTopicFn);
	const deleteTopic = useServerFn(deleteLessonTopicFn);

	const readOnly = isApproved || !canEdit;

	const [editingItem, setEditingItem] = useState<SessionTopicItem | null>(null);
	const [title, setTitle] = useState("");
	const [description, setDescription] = useState("");
	const [homeworkNote, setHomeworkNote] = useState("");
	const [keyConcepts, setKeyConcepts] = useState<DraftKeyConcept[]>([]);
	const [examples, setExamples] = useState<DraftExample[]>([]);

	const [isSubmitting, setIsSubmitting] = useState(false);
	const [busyTopicId, setBusyTopicId] = useState<number | null>(null);
	const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

	function resetForm() {
		setEditingItem(null);
		setTitle("");
		setDescription("");
		setHomeworkNote("");
		setKeyConcepts([]);
		setExamples([]);
	}

	function startEditing(item: SessionTopicItem) {
		setEditingItem(item);
		setTitle(item.title);
		setDescription(item.description);
		setHomeworkNote(item.homeworkNote ?? "");
		setKeyConcepts(
			item.keyConceptsJson.map((kc) => ({
				uid: nextUid("kc"),
				term: kc.term,
				arabicTerm: kc.arabicTerm ?? "",
				explanation: kc.explanation,
			})),
		);
		setExamples(
			item.examplesJson.map((ex) => ({
				uid: nextUid("ex"),
				arabicText: ex.arabicText,
				transliteration: ex.transliteration ?? "",
				sourceRef: ex.sourceRef ?? "",
				note: ex.note ?? "",
			})),
		);
		setConfirmDeleteId(null);
		onFeedback("clear");
	}

	function addKeyConcept() {
		setKeyConcepts((prev) => [
			...prev,
			{ uid: nextUid("kc"), term: "", arabicTerm: "", explanation: "" },
		]);
	}

	function updateKeyConcept(
		uid: string,
		field: "term" | "arabicTerm" | "explanation",
		value: string,
	) {
		setKeyConcepts((prev) =>
			prev.map((item) =>
				item.uid === uid ? { ...item, [field]: value } : item,
			),
		);
	}

	function removeKeyConcept(uid: string) {
		setKeyConcepts((prev) => prev.filter((item) => item.uid !== uid));
	}

	function addExample() {
		setExamples((prev) => [
			...prev,
			{
				uid: nextUid("ex"),
				arabicText: "",
				transliteration: "",
				sourceRef: "",
				note: "",
			},
		]);
	}

	function updateExample(
		uid: string,
		field: "arabicText" | "transliteration" | "sourceRef" | "note",
		value: string,
	) {
		setExamples((prev) =>
			prev.map((item) =>
				item.uid === uid ? { ...item, [field]: value } : item,
			),
		);
	}

	function removeExample(uid: string) {
		setExamples((prev) => prev.filter((item) => item.uid !== uid));
	}

	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (readOnly) return;
		onFeedback("clear");

		const cleanedConcepts = keyConcepts
			.filter(
				(kc) =>
					kc.term.trim().length > 0 ||
					kc.arabicTerm.trim().length > 0 ||
					kc.explanation.trim().length > 0,
			)
			.map((kc) => ({
				term: kc.term,
				arabicTerm: kc.arabicTerm.trim() || undefined,
				explanation: kc.explanation,
			}));

		const cleanedExamples = examples
			.filter(
				(ex) =>
					ex.arabicText.trim().length > 0 ||
					ex.transliteration.trim().length > 0 ||
					ex.sourceRef.trim().length > 0 ||
					ex.note.trim().length > 0,
			)
			.map((ex) => ({
				arabicText: ex.arabicText,
				transliteration: ex.transliteration.trim() || undefined,
				sourceRef: ex.sourceRef.trim() || undefined,
				note: ex.note.trim() || undefined,
			}));

		const validation = createLessonTopicSchema.safeParse({
			sessionId,
			title,
			description,
			keyConceptsJson: cleanedConcepts,
			examplesJson: cleanedExamples,
			homeworkNote: homeworkNote.trim().length > 0 ? homeworkNote.trim() : null,
		});

		if (!validation.success) {
			onFeedback(
				"error",
				validation.error.issues[0]?.message ??
					"Periksa kembali isian materi ajar.",
			);
			return;
		}

		setIsSubmitting(true);
		try {
			const payload = validation.data;
			const result = editingItem
				? await updateTopic({ data: { id: editingItem.id, ...payload } })
				: await createTopic({ data: payload });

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
					? "Materi ajar berhasil diperbarui."
					: "Materi ajar berhasil disimpan ke pertemuan ini.",
			);
		} catch (error) {
			onFeedback(
				"error",
				getErrorMessage(error, "Gagal menyimpan materi ajar."),
			);
		} finally {
			setIsSubmitting(false);
		}
	}

	async function handleDelete(item: SessionTopicItem) {
		if (readOnly) return;
		onFeedback("clear");
		setBusyTopicId(item.id);

		try {
			const result = await deleteTopic({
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
			onFeedback("success", `Materi "${item.title}" berhasil dihapus.`);
		} catch (error) {
			onFeedback(
				"error",
				getErrorMessage(error, "Gagal menghapus materi ajar."),
			);
		} finally {
			setBusyTopicId(null);
		}
	}

	return (
		<div className="grid gap-6 lg:grid-cols-12 items-start">
			<section
				aria-label="Form Materi Ajar"
				className="island-shell rounded-2xl p-6 lg:col-span-5"
			>
				<div className="flex items-center justify-between gap-3 mb-4">
					<div>
						<h2 className="text-lg font-bold text-[var(--sea-ink)]">
							{editingItem ? "Edit Materi Ajar" : "Tambah Materi Ajar"}
						</h2>
						<p className="text-xs text-[var(--sea-ink-soft)]">
							{readOnly
								? isApproved
									? "Pertemuan sudah disahkan (mode baca saja)."
									: "Anda tidak memiliki izin mengubah materi sesi ini."
								: "Mendukung teks campuran Bahasa Indonesia dan Arab (RTL)."}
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

				<form onSubmit={handleSubmit} className="space-y-4">
					<div className="space-y-1.5">
						<label
							htmlFor="topic-title"
							className="block text-sm font-semibold text-[var(--sea-ink)]"
						>
							Judul Topik / Bab
						</label>
						<input
							id="topic-title"
							type="text"
							required
							minLength={2}
							maxLength={160}
							disabled={readOnly}
							value={title}
							onChange={(e) => setTitle(e.target.value)}
							placeholder="Contoh: Hukum Nun Sukun dan Tanwin (Idgham)"
							className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] disabled:opacity-65 placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
						/>
					</div>

					<div className="space-y-1.5">
						<label
							htmlFor="topic-description"
							className="block text-sm font-semibold text-[var(--sea-ink)]"
						>
							Ringkasan Materi
						</label>
						<textarea
							id="topic-description"
							required
							rows={3}
							minLength={5}
							maxLength={2000}
							disabled={readOnly}
							value={description}
							onChange={(e) => setDescription(e.target.value)}
							placeholder="Jelaskan inti materi yang disampaikan di kelas hari ini..."
							className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] disabled:opacity-65 placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
						/>
					</div>

					<div className="rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] p-3.5 space-y-3">
						<div className="flex items-center justify-between gap-2">
							<span className="text-xs font-bold text-[var(--sea-ink)]">
								Kaidah / Istilah Penting ({keyConcepts.length})
							</span>
							{!readOnly ? (
								<button
									type="button"
									onClick={addKeyConcept}
									className="inline-flex items-center gap-1 rounded-lg border border-[var(--chip-line)] bg-white px-2 py-1 text-[11px] font-semibold text-[var(--lagoon-deep)] hover:bg-[var(--link-bg-hover)] cursor-pointer"
								>
									<Plus className="h-3 w-3" />
									<span>Tambah Istilah</span>
								</button>
							) : null}
						</div>

						{keyConcepts.length === 0 ? (
							<p className="text-[11px] text-[var(--sea-ink-soft)]">
								Opsional: tambahkan poin kaidah atau istilah Arab yang dibahas.
							</p>
						) : (
							<div className="space-y-2.5">
								{keyConcepts.map((kc) => (
									<div
										key={kc.uid}
										className="rounded-xl border border-[var(--line)] bg-white p-2.5 space-y-2"
									>
										<div className="flex items-center justify-between gap-2">
											<input
												type="text"
												placeholder="Istilah (mis. Idgham Bighunnah)"
												disabled={readOnly}
												value={kc.term}
												onChange={(e) =>
													updateKeyConcept(kc.uid, "term", e.target.value)
												}
												className="flex-1 rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-xs text-[var(--sea-ink)]"
											/>
											{!readOnly ? (
												<button
													type="button"
													aria-label="Hapus istilah"
													onClick={() => removeKeyConcept(kc.uid)}
													className="text-red-600 hover:text-red-800 cursor-pointer"
												>
													<X className="h-4 w-4" />
												</button>
											) : null}
										</div>
										<input
											type="text"
											dir="rtl"
											placeholder="Istilah Arab (opsional)"
											disabled={readOnly}
											value={kc.arabicTerm}
											onChange={(e) =>
												updateKeyConcept(kc.uid, "arabicTerm", e.target.value)
											}
											className="w-full rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-sm text-[var(--sea-ink)]"
										/>
										<textarea
											rows={2}
											placeholder="Penjelasan ringkas kaidah..."
											disabled={readOnly}
											value={kc.explanation}
											onChange={(e) =>
												updateKeyConcept(kc.uid, "explanation", e.target.value)
											}
											className="w-full rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-xs text-[var(--sea-ink)]"
										/>
									</div>
								))}
							</div>
						)}
					</div>

					<div className="rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] p-3.5 space-y-3">
						<div className="flex items-center justify-between gap-2">
							<span className="text-xs font-bold text-[var(--sea-ink)]">
								Contoh Ayat / Lafadz ({examples.length})
							</span>
							{!readOnly ? (
								<button
									type="button"
									onClick={addExample}
									className="inline-flex items-center gap-1 rounded-lg border border-[var(--chip-line)] bg-white px-2 py-1 text-[11px] font-semibold text-[var(--lagoon-deep)] hover:bg-[var(--link-bg-hover)] cursor-pointer"
								>
									<Plus className="h-3 w-3" />
									<span>Tambah Contoh</span>
								</button>
							) : null}
						</div>

						{examples.length === 0 ? (
							<p className="text-[11px] text-[var(--sea-ink-soft)]">
								Opsional: tambahkan lafadz atau potongan ayat sebagai rujukan
								pembuatan soal nanti.
							</p>
						) : (
							<div className="space-y-2.5">
								{examples.map((ex) => (
									<div
										key={ex.uid}
										className="rounded-xl border border-[var(--line)] bg-white p-2.5 space-y-2"
									>
										<div className="flex items-start gap-2">
											<input
												type="text"
												dir="rtl"
												placeholder="Teks Arab contoh lafadz / ayat..."
												disabled={readOnly}
												value={ex.arabicText}
												onChange={(e) =>
													updateExample(ex.uid, "arabicText", e.target.value)
												}
												className="flex-1 rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-base text-[var(--sea-ink)]"
											/>
											{!readOnly ? (
												<button
													type="button"
													aria-label="Hapus contoh"
													onClick={() => removeExample(ex.uid)}
													className="text-red-600 hover:text-red-800 mt-1 cursor-pointer"
												>
													<X className="h-4 w-4" />
												</button>
											) : null}
										</div>
										<div className="grid gap-2 sm:grid-cols-2">
											<input
												type="text"
												placeholder="Transliterasi (opsional)"
												disabled={readOnly}
												value={ex.transliteration}
												onChange={(e) =>
													updateExample(
														ex.uid,
														"transliteration",
														e.target.value,
													)
												}
												className="rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-xs text-[var(--sea-ink)]"
											/>
											<input
												type="text"
												placeholder="Rujukan, mis. QS. Al-Baqarah: 5"
												disabled={readOnly}
												value={ex.sourceRef}
												onChange={(e) =>
													updateExample(ex.uid, "sourceRef", e.target.value)
												}
												className="rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-xs text-[var(--sea-ink)]"
											/>
										</div>
										<input
											type="text"
											placeholder="Catatan contoh (opsional)"
											disabled={readOnly}
											value={ex.note}
											onChange={(e) =>
												updateExample(ex.uid, "note", e.target.value)
											}
											className="w-full rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-xs text-[var(--sea-ink)]"
										/>
									</div>
								))}
							</div>
						)}
					</div>

					<div className="space-y-1.5">
						<label
							htmlFor="topic-homework"
							className="block text-sm font-semibold text-[var(--sea-ink)]"
						>
							Catatan PR / Tugas{" "}
							<span className="font-normal text-xs text-[var(--sea-ink-soft)]">
								(Opsional)
							</span>
						</label>
						<textarea
							id="topic-homework"
							rows={2}
							maxLength={500}
							disabled={readOnly}
							value={homeworkNote}
							onChange={(e) => setHomeworkNote(e.target.value)}
							placeholder="Contoh: Cari 5 contoh idgham bighunnah di Juz 30."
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
										? "Simpan Perubahan Materi"
										: "Simpan Materi Ajar"}
							</span>
						</button>
					) : null}
				</form>
			</section>

			<section
				aria-label="Daftar Materi Ajar"
				className="island-shell rounded-2xl p-6 lg:col-span-7 space-y-4"
			>
				<div>
					<h2 className="text-lg font-bold text-[var(--sea-ink)]">
						Materi yang Diajarkan Sesi Ini
					</h2>
					<p className="text-xs text-[var(--sea-ink-soft)]">
						{lessonTopics.length} topik tercatat sebagai arsip materi &amp;
						persiapan Bank Soal.
					</p>
				</div>

				{lessonTopics.length === 0 ? (
					<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-8 text-center space-y-2">
						<BookText className="h-8 w-8 mx-auto text-[var(--lagoon-deep)]" />
						<p className="text-sm font-bold text-[var(--sea-ink)]">
							Belum ada materi ajar tercatat
						</p>
						<p className="text-xs text-[var(--sea-ink-soft)] max-w-md mx-auto">
							Catat topik, ringkasan, istilah Arab/kaidah, serta PR yang
							disampaikan pada pertemuan ini.
						</p>
					</div>
				) : (
					<div className="space-y-4">
						{lessonTopics.map((item) => {
							const isBusy = busyTopicId === item.id;
							const isEditingRow = editingItem?.id === item.id;
							const isConfirmingDelete = confirmDeleteId === item.id;
							const isLockedByQuestions = item.questionCount > 0;

							return (
								<article
									key={item.id}
									className={`rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4 space-y-3 transition-colors ${
										isEditingRow ? "ring-2 ring-[var(--lagoon)] bg-white" : ""
									}`}
								>
									<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
										<div className="space-y-1">
											<div className="flex flex-wrap items-center gap-2">
												<BookOpenCheck className="h-4 w-4 text-[var(--lagoon-deep)]" />
												<h3 className="text-base font-bold text-[var(--sea-ink)]">
													{item.title}
												</h3>
												{isLockedByQuestions ? (
													<span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800">
														{item.questionCount} soal terkait
													</span>
												) : null}
											</div>
											<p className="text-sm text-[var(--sea-ink-soft)] leading-relaxed whitespace-pre-wrap">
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
														disabled={isBusy || isLockedByQuestions}
														title={
															isLockedByQuestions
																? "Materi tidak dapat dihapus karena sudah dipakai pada Bank Soal."
																: "Hapus materi ajar ini"
														}
														onClick={() => setConfirmDeleteId(item.id)}
														className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
													>
														<Trash2 className="h-3.5 w-3.5" />
														<span>Hapus</span>
													</button>
												)}
											</div>
										) : null}
									</div>

									{item.keyConceptsJson.length > 0 ? (
										<div className="space-y-1.5">
											<p className="text-xs font-bold text-[var(--sea-ink)]">
												Kaidah &amp; Istilah Penting:
											</p>
											<div className="grid gap-2">
												{item.keyConceptsJson.map((kc) => (
													<div
														key={`${item.id}-${kc.term}-${kc.arabicTerm ?? ""}`}
														className="rounded-xl border border-[var(--line)] bg-white p-2.5 space-y-1 text-xs"
													>
														<div className="flex flex-wrap items-center justify-between gap-2">
															<span className="font-bold text-[var(--sea-ink)]">
																{kc.term}
															</span>
															{kc.arabicTerm ? (
																<span
																	dir="rtl"
																	className="text-sm font-semibold text-[var(--lagoon-deep)]"
																>
																	{kc.arabicTerm}
																</span>
															) : null}
														</div>
														<p className="text-[var(--sea-ink-soft)]">
															{kc.explanation}
														</p>
													</div>
												))}
											</div>
										</div>
									) : null}

									{item.examplesJson.length > 0 ? (
										<div className="space-y-1.5">
											<p className="text-xs font-bold text-[var(--sea-ink)]">
												Contoh Ayat / Lafadz:
											</p>
											<div className="grid gap-2">
												{item.examplesJson.map((ex) => (
													<div
														key={`${item.id}-${ex.arabicText}-${ex.sourceRef ?? ""}`}
														className="rounded-xl border border-[var(--chip-line)] bg-white p-3 space-y-1"
													>
														<p
															dir="rtl"
															className="text-lg font-semibold leading-loose text-[var(--sea-ink)]"
														>
															{ex.arabicText}
														</p>
														{ex.transliteration ? (
															<p className="text-xs italic text-[var(--sea-ink-soft)]">
																{ex.transliteration}
															</p>
														) : null}
														{ex.sourceRef || ex.note ? (
															<p className="text-xs text-[var(--sea-ink-soft)]">
																{ex.sourceRef ? (
																	<strong className="text-[var(--lagoon-deep)]">
																		{ex.sourceRef}
																	</strong>
																) : null}
																{ex.sourceRef && ex.note ? " • " : null}
																{ex.note ?? ""}
															</p>
														) : null}
													</div>
												))}
											</div>
										</div>
									) : null}

									{item.homeworkNote ? (
										<div className="rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs text-amber-950">
											<strong className="font-bold">Catatan PR / Tugas:</strong>{" "}
											{item.homeworkNote}
										</div>
									) : null}
								</article>
							);
						})}
					</div>
				)}
			</section>
		</div>
	);
}
