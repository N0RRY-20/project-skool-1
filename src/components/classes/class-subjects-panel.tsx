import { Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
	BookOpen,
	CalendarDays,
	CheckCircle2,
	Pencil,
	Plus,
	SlidersHorizontal,
	Trash2,
	UserRound,
	X,
} from "lucide-react";
import { useState } from "react";
import { DEFAULT_GRADING_CONFIG, GRADE_COMPONENT_OPTIONS } from "#/constants";
import { formatRoleBadgeLabel } from "#/lib/auth-role";
import {
	createClassSubjectFn,
	deleteClassSubjectFn,
	updateClassSubjectFn,
} from "#/servers/classes.functions";
import type {
	ClassRoomWithDetails,
	ClassSubjectWithDetails,
	Subject,
	TeacherOption,
} from "#/types";
import type { GradeComponentKey } from "#/types/db-json";
import { getErrorMessage } from "#/utils/error";
import { classSubjectFormSchema, classSubjectUpdateSchema } from "#/validation";

const COMPONENT_LABEL_MAP = new Map<GradeComponentKey, string>(
	GRADE_COMPONENT_OPTIONS.map((item) => [item.key, item.label]),
);

const WEIGHT_PRESETS: ReadonlyArray<{ daily: number; exam: number }> = [
	{ daily: 50, exam: 50 },
	{ daily: 60, exam: 40 },
	{ daily: 40, exam: 60 },
];

function sortComponentKeys(keys: GradeComponentKey[]): GradeComponentKey[] {
	const selected = new Set(keys);
	return GRADE_COMPONENT_OPTIONS.map((option) => option.key).filter((key) =>
		selected.has(key),
	);
}

interface ClassSubjectsPanelProps {
	classRoom: ClassRoomWithDetails;
	assignedSubjects: ClassSubjectWithDetails[];
	availableSubjects: Subject[];
	availableTeachers: TeacherOption[];
	onFeedback: (type: "error" | "success" | "clear", message?: string) => void;
}

export function ClassSubjectsPanel({
	classRoom,
	assignedSubjects,
	availableSubjects,
	availableTeachers,
	onFeedback,
}: ClassSubjectsPanelProps) {
	const router = useRouter();
	const createClassSubject = useServerFn(createClassSubjectFn);
	const updateClassSubject = useServerFn(updateClassSubjectFn);
	const deleteClassSubject = useServerFn(deleteClassSubjectFn);

	const defaultSubjectId =
		availableSubjects.length === 1
			? String(availableSubjects[0]?.id ?? "")
			: "";

	const [editingLink, setEditingLink] =
		useState<ClassSubjectWithDetails | null>(null);
	const [subjectIdInput, setSubjectIdInput] = useState(defaultSubjectId);
	const [teacherIdInput, setTeacherIdInput] = useState("");
	const [defaultSheetTab, setDefaultSheetTab] = useState("");
	const [activeComponents, setActiveComponents] = useState<GradeComponentKey[]>(
		DEFAULT_GRADING_CONFIG.activeComponents,
	);
	const [dailyWeightInput, setDailyWeightInput] = useState("50");
	const [examWeightInput, setExamWeightInput] = useState("50");
	const [classKkmInput, setClassKkmInput] = useState("");
	const [normalizeOver100, setNormalizeOver100] = useState(
		DEFAULT_GRADING_CONFIG.normalizeOver100 ?? true,
	);

	const [isSubmitting, setIsSubmitting] = useState(false);
	const [busyLinkId, setBusyLinkId] = useState<number | null>(null);
	const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

	function resetForm(nextAvailableSubjects = availableSubjects) {
		setEditingLink(null);
		setSubjectIdInput(
			nextAvailableSubjects.length === 1
				? String(nextAvailableSubjects[0]?.id ?? "")
				: "",
		);
		setTeacherIdInput("");
		setDefaultSheetTab("");
		setActiveComponents(DEFAULT_GRADING_CONFIG.activeComponents);
		setDailyWeightInput("50");
		setExamWeightInput("50");
		setClassKkmInput("");
		setNormalizeOver100(DEFAULT_GRADING_CONFIG.normalizeOver100 ?? true);
	}

	function startEditing(item: ClassSubjectWithDetails) {
		const config = item.gradingConfigJson;
		const dailyPercent = Math.round((config.weights.dailyAverage ?? 0.5) * 100);
		const examPercent = Math.round((config.weights.examScore ?? 0.5) * 100);

		setEditingLink(item);
		setSubjectIdInput(String(item.subjectId));
		setTeacherIdInput(item.teacherId ?? "");
		setDefaultSheetTab(item.defaultSheetTab ?? "");
		setActiveComponents(sortComponentKeys(config.activeComponents));
		setDailyWeightInput(String(dailyPercent));
		setExamWeightInput(String(examPercent));
		setClassKkmInput(config.kkm !== undefined ? String(config.kkm) : "");
		setNormalizeOver100(config.normalizeOver100 ?? true);
		setConfirmDeleteId(null);
		onFeedback("clear");
	}

	function toggleComponent(key: GradeComponentKey) {
		setActiveComponents((prev) => {
			if (prev.includes(key)) {
				if (prev.length === 1) {
					return prev;
				}
				return prev.filter((item) => item !== key);
			}
			return sortComponentKeys([...prev, key]);
		});
	}

	function handleWeightChange(kind: "daily" | "exam", rawValue: string) {
		if (kind === "daily") {
			setDailyWeightInput(rawValue);
		} else {
			setExamWeightInput(rawValue);
		}

		const trimmed = rawValue.trim();
		if (trimmed === "") {
			return;
		}
		const parsed = Number(trimmed);
		if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 100) {
			if (kind === "daily") {
				setExamWeightInput(String(100 - parsed));
			} else {
				setDailyWeightInput(String(100 - parsed));
			}
		}
	}

	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		onFeedback("clear");

		const parsedDaily =
			dailyWeightInput.trim() === ""
				? Number.NaN
				: Number(dailyWeightInput.trim());
		const parsedExam =
			examWeightInput.trim() === ""
				? Number.NaN
				: Number(examWeightInput.trim());
		const trimmedKkm = classKkmInput.trim();
		const parsedClassKkm = trimmedKkm === "" ? undefined : Number(trimmedKkm);
		const trimmedSheetTab = defaultSheetTab.trim();

		const gradingConfigJson = {
			activeComponents,
			weights: {
				dailyAverage: Number((parsedDaily / 100).toFixed(2)),
				examScore: Number((parsedExam / 100).toFixed(2)),
			},
			...(parsedClassKkm !== undefined ? { kkm: parsedClassKkm } : {}),
			normalizeOver100,
		};

		const normalizedTeacherId =
			teacherIdInput.trim().length > 0 ? teacherIdInput.trim() : null;

		if (editingLink) {
			const validation = classSubjectUpdateSchema.safeParse({
				id: editingLink.id,
				teacherId: normalizedTeacherId,
				defaultSheetTab: trimmedSheetTab.length > 0 ? trimmedSheetTab : null,
				gradingConfigJson,
			});

			if (!validation.success) {
				onFeedback(
					"error",
					validation.error.issues[0]?.message ??
						"Periksa kembali aturan nilai mata pelajaran.",
				);
				return;
			}

			setIsSubmitting(true);
			try {
				const result = await updateClassSubject({ data: validation.data });
				if (!result.success) {
					onFeedback("error", result.error);
					return;
				}
				const editedName = editingLink.subjectName;
				await router.invalidate({ sync: true });
				resetForm();
				onFeedback(
					"success",
					`Aturan penilaian mapel "${editedName}" berhasil diperbarui.`,
				);
			} catch (error) {
				onFeedback(
					"error",
					getErrorMessage(
						error,
						"Gagal memperbarui aturan mata pelajaran kelas.",
					),
				);
			} finally {
				setIsSubmitting(false);
			}
			return;
		}

		const parsedSubjectId =
			subjectIdInput.trim() === "" ? Number.NaN : Number(subjectIdInput.trim());

		const validation = classSubjectFormSchema.safeParse({
			classId: classRoom.id,
			subjectId: parsedSubjectId,
			teacherId: normalizedTeacherId,
			defaultSheetTab: trimmedSheetTab.length > 0 ? trimmedSheetTab : null,
			gradingConfigJson,
		});

		if (!validation.success) {
			onFeedback(
				"error",
				validation.error.issues[0]?.message ??
					"Pilih mata pelajaran dan periksa aturan nilainya.",
			);
			return;
		}

		setIsSubmitting(true);
		try {
			const addedSubjectName =
				availableSubjects.find((s) => s.id === validation.data.subjectId)
					?.name ?? "Mata pelajaran";
			const nextRemaining = availableSubjects.filter(
				(s) => s.id !== validation.data.subjectId,
			);
			const result = await createClassSubject({ data: validation.data });
			if (!result.success) {
				onFeedback("error", result.error);
				return;
			}

			await router.invalidate({ sync: true });
			resetForm(nextRemaining);
			onFeedback(
				"success",
				`"${addedSubjectName}" berhasil ditambahkan ke kelas ${classRoom.name}.`,
			);
		} catch (error) {
			onFeedback(
				"error",
				getErrorMessage(error, "Gagal menghubungkan mata pelajaran ke kelas."),
			);
		} finally {
			setIsSubmitting(false);
		}
	}

	async function handleDelete(item: ClassSubjectWithDetails) {
		onFeedback("clear");
		setBusyLinkId(item.id);

		try {
			const result = await deleteClassSubject({ data: { id: item.id } });
			if (!result.success) {
				onFeedback("error", result.error);
				return;
			}

			setConfirmDeleteId(null);
			if (editingLink?.id === item.id) {
				resetForm();
			}
			await router.invalidate({ sync: true });
			onFeedback(
				"success",
				`Mata pelajaran "${item.subjectName}" berhasil dilepas dari kelas ${classRoom.name}.`,
			);
		} catch (error) {
			onFeedback(
				"error",
				getErrorMessage(error, "Gagal melepas mata pelajaran dari kelas."),
			);
		} finally {
			setBusyLinkId(null);
		}
	}

	const isAddingBlocked =
		editingLink === null && availableSubjects.length === 0;

	return (
		<div className="grid gap-6 lg:grid-cols-12 items-start">
			<section
				aria-label="Form Mapel Kelas"
				className="island-shell rounded-2xl p-6 lg:col-span-5"
			>
				<div className="flex items-center justify-between gap-3 mb-4">
					<div>
						<h2 className="text-lg font-bold text-[var(--sea-ink)]">
							{editingLink
								? `Atur Nilai: ${editingLink.subjectName}`
								: "Tambah Mapel ke Kelas"}
						</h2>
						<p className="text-xs text-[var(--sea-ink-soft)]">
							{editingLink
								? "Sesuaikan komponen nilai, bobot, dan KKM khusus mapel ini."
								: "Pilih mata pelajaran dari master mapel lalu tentukan aturan nilainya."}
						</p>
					</div>
					{editingLink ? (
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

				{isAddingBlocked ? (
					assignedSubjects.length === 0 ? (
						<div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 space-y-2.5 text-xs text-amber-950">
							<p className="font-bold text-sm">
								Belum Ada Master Mata Pelajaran
							</p>
							<p className="text-amber-900">
								Tambahkan minimal satu mata pelajaran di menu{" "}
								<strong>Mata Pelajaran</strong> sebelum menghubungkannya ke
								kelas ini.
							</p>
							<Link
								to="/admin/subjects"
								className="inline-flex items-center rounded-xl bg-[var(--lagoon-deep)] px-3 py-1.5 font-semibold !text-white no-underline hover:bg-[#246f76]"
							>
								Tambah Mata Pelajaran &rarr;
							</Link>
						</div>
					) : (
						<div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 space-y-2 text-xs text-emerald-950">
							<p className="font-bold text-sm">Semua Mapel Sudah Terhubung</p>
							<p className="text-emerald-900">
								Seluruh mata pelajaran yang terdaftar sudah terpasang di kelas{" "}
								<strong>{classRoom.name}</strong>.
							</p>
							<Link
								to="/admin/subjects"
								className="inline-flex items-center font-semibold text-[var(--lagoon-deep)] hover:underline"
							>
								Kelola Master Mata Pelajaran &rarr;
							</Link>
						</div>
					)
				) : (
					<form onSubmit={handleSubmit} className="space-y-4">
						{!editingLink ? (
							<div className="space-y-1.5">
								<label
									htmlFor="class-subject-select"
									className="block text-sm font-semibold text-[var(--sea-ink)]"
								>
									Mata Pelajaran
								</label>
								<select
									id="class-subject-select"
									name="subjectId"
									required
									value={subjectIdInput}
									onChange={(e) => setSubjectIdInput(e.target.value)}
									className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
								>
									<option value="">— Pilih mata pelajaran —</option>
									{availableSubjects.map((subject) => (
										<option key={subject.id} value={String(subject.id)}>
											{subject.name}
										</option>
									))}
								</select>
							</div>
						) : null}

						<div className="space-y-1.5">
							<label
								htmlFor="class-subject-teacher"
								className="block text-sm font-semibold text-[var(--sea-ink)]"
							>
								Guru Pengampu Utama{" "}
								<span className="font-normal text-xs text-[var(--sea-ink-soft)]">
									(Opsional)
								</span>
							</label>
							<select
								id="class-subject-teacher"
								name="teacherId"
								value={teacherIdInput}
								onChange={(e) => setTeacherIdInput(e.target.value)}
								className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
							>
								<option value="">— Belum ditentukan —</option>
								{editingLink?.teacherId &&
								!availableTeachers.some(
									(teacher) => teacher.id === editingLink.teacherId,
								) ? (
									<option value={editingLink.teacherId}>
										{editingLink.teacherName ?? "Pengampu saat ini"} (Nonaktif)
									</option>
								) : null}
								{availableTeachers.map((teacher) => (
									<option key={teacher.id} value={teacher.id}>
										{teacher.name} ({formatRoleBadgeLabel(teacher.role)})
									</option>
								))}
							</select>
							<p className="text-xs text-[var(--sea-ink-soft)]">
								Menjadi pengampu bawaan di seluruh slot jadwal mapel ini. Jika
								ada guru pengganti, dapat diatur per slot di menu{" "}
								<Link
									to="/admin/schedules"
									search={{ classId: classRoom.id, termId: classRoom.termId }}
									className="font-semibold text-[var(--lagoon-deep)] hover:underline"
								>
									Jadwal Mapel
								</Link>
								.
							</p>
						</div>

						<div className="space-y-1.5">
							<label
								htmlFor="class-subject-sheet-tab"
								className="block text-sm font-semibold text-[var(--sea-ink)]"
							>
								Tab Blanko Khusus Mapel{" "}
								<span className="font-normal text-xs text-[var(--sea-ink-soft)]">
									(Opsional)
								</span>
							</label>
							<input
								id="class-subject-sheet-tab"
								name="defaultSheetTab"
								type="text"
								maxLength={50}
								value={defaultSheetTab}
								onChange={(e) => setDefaultSheetTab(e.target.value)}
								placeholder={
									classRoom.defaultSheetTab
										? `Ikuti tab kelas (${classRoom.defaultSheetTab})`
										: "Contoh: I.B - Tajwid"
								}
								className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
							/>
						</div>

						<div className="rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4 space-y-4">
							<div className="flex items-center gap-2">
								<SlidersHorizontal className="h-4 w-4 text-[var(--lagoon-deep)]" />
								<h3 className="text-sm font-bold text-[var(--sea-ink)]">
									Konfigurasi Penilaian Mapel
								</h3>
							</div>

							<div className="space-y-2">
								<p className="text-xs font-semibold text-[var(--sea-ink)]">
									Komponen Nilai Aktif
								</p>
								<div className="flex flex-wrap gap-2">
									{GRADE_COMPONENT_OPTIONS.map((option) => {
										const checked = activeComponents.includes(option.key);
										return (
											<label
												key={option.key}
												className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
													checked
														? "border-[var(--lagoon-deep)] bg-[var(--lagoon-deep)] text-white"
														: "border-[var(--line)] bg-white text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)]"
												}`}
											>
												<input
													type="checkbox"
													checked={checked}
													onChange={() => toggleComponent(option.key)}
													className="sr-only"
												/>
												<span>{option.label}</span>
											</label>
										);
									})}
								</div>
							</div>

							<div className="space-y-2">
								<div className="flex items-center justify-between gap-2">
									<span className="text-xs font-semibold text-[var(--sea-ink)]">
										Bobot Nilai (%)
									</span>
									<div className="flex items-center gap-1">
										{WEIGHT_PRESETS.map((preset) => (
											<button
												key={`${preset.daily}-${preset.exam}`}
												type="button"
												onClick={() => {
													setDailyWeightInput(String(preset.daily));
													setExamWeightInput(String(preset.exam));
												}}
												className="rounded-lg border border-[var(--line)] bg-white px-2 py-0.5 text-[11px] font-semibold text-[var(--lagoon-deep)] hover:bg-[var(--link-bg-hover)] cursor-pointer"
											>
												{preset.daily}/{preset.exam}
											</button>
										))}
									</div>
								</div>

								<div className="grid grid-cols-2 gap-3">
									<div className="space-y-1">
										<label
											htmlFor="class-subject-daily-weight"
											className="block text-xs text-[var(--sea-ink-soft)]"
										>
											Rata-rata Harian (%)
										</label>
										<input
											id="class-subject-daily-weight"
											type="number"
											required
											min={0}
											max={100}
											step={1}
											value={dailyWeightInput}
											onChange={(e) =>
												handleWeightChange("daily", e.target.value)
											}
											className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2 text-sm text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
										/>
									</div>

									<div className="space-y-1">
										<label
											htmlFor="class-subject-exam-weight"
											className="block text-xs text-[var(--sea-ink-soft)]"
										>
											Ujian Semester (%)
										</label>
										<input
											id="class-subject-exam-weight"
											type="number"
											required
											min={0}
											max={100}
											step={1}
											value={examWeightInput}
											onChange={(e) =>
												handleWeightChange("exam", e.target.value)
											}
											className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2 text-sm text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
										/>
									</div>
								</div>
							</div>

							<div className="space-y-1.5">
								<label
									htmlFor="class-subject-kkm"
									className="block text-xs font-semibold text-[var(--sea-ink)]"
								>
									KKM Khusus Mapel{" "}
									<span className="font-normal text-[var(--sea-ink-soft)]">
										(Opsional)
									</span>
								</label>
								<input
									id="class-subject-kkm"
									name="classKkm"
									type="number"
									min={0}
									max={100}
									step={1}
									value={classKkmInput}
									onChange={(e) => setClassKkmInput(e.target.value)}
									placeholder={`Kosongkan untuk ikut KKM semester (${classRoom.termKkmDefault})`}
									className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2 text-sm text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
								/>
							</div>

							<label
								htmlFor="class-subject-normalize"
								className="flex items-center gap-2.5 text-xs text-[var(--sea-ink)] cursor-pointer"
							>
								<input
									id="class-subject-normalize"
									type="checkbox"
									checked={normalizeOver100}
									onChange={(e) => setNormalizeOver100(e.target.checked)}
									className="h-4 w-4 rounded border-[var(--line)] accent-[var(--lagoon-deep)]"
								/>
								<span>Normalisasi nilai akhir ke skala 0–100</span>
							</label>
						</div>

						<button
							type="submit"
							disabled={isSubmitting}
							className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#246f76] disabled:opacity-60 cursor-pointer"
						>
							{editingLink ? (
								<CheckCircle2 className="h-4 w-4 text-white" />
							) : (
								<Plus className="h-4 w-4 text-white" />
							)}
							<span>
								{isSubmitting
									? "Menyimpan..."
									: editingLink
										? "Simpan Aturan Mapel"
										: "Hubungkan Mapel ke Kelas"}
							</span>
						</button>
					</form>
				)}
			</section>

			<section
				aria-label="Daftar Mata Pelajaran Terhubung"
				className="island-shell rounded-2xl p-6 lg:col-span-7 space-y-4"
			>
				<div>
					<h2 className="text-lg font-bold text-[var(--sea-ink)]">
						Mata Pelajaran di Kelas {classRoom.name}
					</h2>
					<p className="text-xs text-[var(--sea-ink-soft)]">
						{assignedSubjects.length} mata pelajaran terhubung pada kelas ini.
					</p>
				</div>

				{assignedSubjects.length === 0 ? (
					<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-8 text-center space-y-2">
						<BookOpen className="h-8 w-8 mx-auto text-[var(--lagoon-deep)]" />
						<p className="text-sm font-bold text-[var(--sea-ink)]">
							Belum ada mata pelajaran terhubung
						</p>
						<p className="text-xs text-[var(--sea-ink-soft)] max-w-md mx-auto">
							Pilih mata pelajaran dari form di samping untuk menghubungkan
							mapel ke kelas <strong>{classRoom.name}</strong>.
						</p>
					</div>
				) : (
					<div className="space-y-3">
						{assignedSubjects.map((item) => {
							const isBusy = busyLinkId === item.id;
							const isEditingRow = editingLink?.id === item.id;
							const isConfirmingDelete = confirmDeleteId === item.id;
							const isInUse =
								item.assessmentCount +
									item.termGradeCount +
									item.sessionCount +
									item.scheduleCount >
								0;

							const config = item.gradingConfigJson;
							const effectiveKkm = config.kkm ?? classRoom.termKkmDefault;
							const dailyPercent = Math.round(
								(config.weights.dailyAverage ?? 0.5) * 100,
							);
							const examPercent = Math.round(
								(config.weights.examScore ?? 0.5) * 100,
							);

							return (
								<article
									key={item.id}
									className={`rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4 transition-colors ${
										isEditingRow
											? "ring-2 ring-[var(--lagoon)] bg-white/90"
											: ""
									}`}
								>
									<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
										<div className="space-y-2">
											<div className="flex flex-wrap items-center gap-2">
												<BookOpen className="h-4 w-4 text-[var(--lagoon-deep)]" />
												<h3 className="text-base font-bold text-[var(--sea-ink)]">
													{item.subjectName}
												</h3>
												{item.defaultSheetTab ? (
													<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5 font-mono text-xs text-[var(--sea-ink-soft)]">
														Tab: {item.defaultSheetTab}
													</span>
												) : null}
											</div>

											<div className="flex flex-wrap items-center gap-2 text-xs">
												{item.teacherName ? (
													<span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--chip-line)] bg-white px-2.5 py-0.5 font-semibold text-[var(--lagoon-deep)]">
														<UserRound className="h-3.5 w-3.5" />
														<span>Pengampu: {item.teacherName}</span>
													</span>
												) : (
													<span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800">
														<UserRound className="h-3.5 w-3.5" />
														<span>Belum ada pengampu</span>
													</span>
												)}
												<Link
													to="/admin/schedules"
													search={{
														classId: classRoom.id,
														termId: classRoom.termId,
													}}
													className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5 font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
												>
													<CalendarDays className="h-3 w-3 text-[var(--lagoon-deep)]" />
													<span>Jadwal: {item.scheduleCount} slot</span>
												</Link>
											</div>

											<div className="flex flex-wrap items-center gap-2 text-xs text-[var(--sea-ink-soft)]">
												<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2.5 py-0.5">
													KKM:{" "}
													<strong className="ml-1 text-[var(--sea-ink)]">
														{effectiveKkm}
													</strong>
													<span className="ml-1 text-[11px]">
														({config.kkm !== undefined ? "Khusus" : "Semester"})
													</span>
												</span>
												<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2.5 py-0.5">
													Bobot:{" "}
													<strong className="ml-1 text-[var(--sea-ink)]">
														{dailyPercent}% Harian / {examPercent}% Ujian
													</strong>
												</span>
											</div>

											<div className="flex flex-wrap items-center gap-1.5">
												{config.activeComponents.map((key) => (
													<span
														key={key}
														className="inline-flex items-center rounded-lg border border-[var(--line)] bg-white px-2 py-0.5 text-[11px] font-semibold text-[var(--sea-ink)]"
													>
														{COMPONENT_LABEL_MAP.get(key) ?? key}
													</span>
												))}
											</div>

											<div className="flex flex-wrap items-center gap-2 text-xs text-[var(--sea-ink-soft)]">
												<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2.5 py-0.5">
													Ujian:{" "}
													<strong className="ml-1 text-[var(--sea-ink)]">
														{item.assessmentCount}
													</strong>
												</span>
												<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2.5 py-0.5">
													Nilai Rapor:{" "}
													<strong className="ml-1 text-[var(--sea-ink)]">
														{item.termGradeCount}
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
											<button
												type="button"
												disabled={isBusy}
												onClick={() => startEditing(item)}
												className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)] disabled:opacity-50 cursor-pointer"
											>
												<Pencil className="h-3.5 w-3.5 text-[var(--lagoon-deep)]" />
												<span>Edit Aturan</span>
											</button>

											{isConfirmingDelete ? (
												<div className="inline-flex items-center gap-1.5">
													<button
														type="button"
														disabled={isBusy}
														onClick={() => void handleDelete(item)}
														className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
													>
														<span>{isBusy ? "Melepas..." : "Ya, Lepas"}</span>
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
															? "Tidak dapat dilepas karena sudah memiliki jadwal pelajaran, data ujian, nilai rapor, atau pertemuan."
															: "Lepas mata pelajaran dari kelas ini"
													}
													onClick={() => setConfirmDeleteId(item.id)}
													className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
												>
													<Trash2 className="h-3.5 w-3.5" />
													<span>Lepas</span>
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
