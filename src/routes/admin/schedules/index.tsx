import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
	AlertCircle,
	CalendarDays,
	CheckCircle2,
	Clock,
	MapPin,
	Pencil,
	Plus,
	Search,
	Trash2,
	UserRound,
	X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { RouteErrorFallback } from "#/components/route-error-fallback";
import {
	formatScheduleTimeLabel,
	getScheduleDayLabel,
	SCHEDULE_DAYS,
} from "#/constants";
import { formatRoleBadgeLabel } from "#/lib/auth-role";
import {
	createScheduleFn,
	deleteScheduleFn,
	getAdminSchedulesOverviewFn,
	updateScheduleFn,
} from "#/servers/schedules.functions";
import type { ClassScheduleWithDetails } from "#/types";
import { getErrorMessage } from "#/utils/error";
import { scheduleFormSchema } from "#/validation";

interface SchedulesSearch {
	classId?: number;
	teacherId?: string;
	day?: number;
	termId?: number;
}

export const Route = createFileRoute("/admin/schedules/")({
	validateSearch: (search: Record<string, unknown>): SchedulesSearch => {
		const result: SchedulesSearch = {};

		const rawClassId = Number(search.classId);
		if (Number.isInteger(rawClassId) && rawClassId > 0) {
			result.classId = rawClassId;
		}

		if (typeof search.teacherId === "string" && search.teacherId.trim()) {
			result.teacherId = search.teacherId.trim();
		}

		const rawDay = Number(search.day);
		if (Number.isInteger(rawDay) && rawDay >= 1 && rawDay <= 7) {
			result.day = rawDay;
		}

		const rawTermId = Number(search.termId);
		if (Number.isInteger(rawTermId) && rawTermId > 0) {
			result.termId = rawTermId;
		}

		return result;
	},
	loader: () => getAdminSchedulesOverviewFn(),
	head: () => ({
		meta: [
			{
				title: "Jadwal Mapel — Asisten Guru",
			},
		],
	}),
	errorComponent: ({ error, reset }) => (
		<RouteErrorFallback
			error={error}
			reset={reset}
			title="Gagal Memuat Jadwal Mapel"
			description="Terjadi kendala saat mengambil data jadwal pelajaran dari database."
		/>
	),
	component: AdminSchedulesPage,
});

function AdminSchedulesPage() {
	const data = Route.useLoaderData();
	const search = Route.useSearch();
	const router = useRouter();

	const createSchedule = useServerFn(createScheduleFn);
	const updateSchedule = useServerFn(updateScheduleFn);
	const deleteSchedule = useServerFn(deleteScheduleFn);

	const defaultTermId = String(
		search.termId ?? data.activeTerm?.id ?? data.terms[0]?.id ?? "",
	);

	const [editingItem, setEditingItem] =
		useState<ClassScheduleWithDetails | null>(null);

	const [formTermId, setFormTermId] = useState(defaultTermId);
	const [formClassId, setFormClassId] = useState(
		search.classId ? String(search.classId) : "",
	);
	const [formClassSubjectId, setFormClassSubjectId] = useState("");
	const [formOverrideTeacherId, setFormOverrideTeacherId] = useState("");
	const [formDayOfWeek, setFormDayOfWeek] = useState(
		search.day ? String(search.day) : "1",
	);
	const [formPeriodNumber, setFormPeriodNumber] = useState("");
	const [formStartTime, setFormStartTime] = useState("");
	const [formEndTime, setFormEndTime] = useState("");
	const [formRoom, setFormRoom] = useState("");
	const [formNotes, setFormNotes] = useState("");

	const [filterTermId, setFilterTermId] = useState(
		search.termId
			? String(search.termId)
			: data.activeTerm
				? String(data.activeTerm.id)
				: "all",
	);
	const [filterDay, setFilterDay] = useState(
		search.day ? String(search.day) : "all",
	);
	const [filterClassId, setFilterClassId] = useState(
		search.classId ? String(search.classId) : "all",
	);
	const [filterTeacherId, setFilterTeacherId] = useState(
		search.teacherId ?? "all",
	);
	const [searchQuery, setSearchQuery] = useState("");

	const [isSubmitting, setIsSubmitting] = useState(false);
	const [busyScheduleId, setBusyScheduleId] = useState<number | null>(null);
	const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [successMessage, setSuccessMessage] = useState<string | null>(null);

	const formClasses = useMemo(() => {
		if (!formTermId) {
			return data.classes;
		}
		return data.classes.filter((item) => String(item.termId) === formTermId);
	}, [data.classes, formTermId]);

	const formClassSubjects = useMemo(() => {
		if (!formClassId) {
			return [];
		}
		return data.classSubjects.filter(
			(item) => String(item.classId) === formClassId,
		);
	}, [data.classSubjects, formClassId]);

	const selectedClassSubject = useMemo(
		() =>
			data.classSubjects.find(
				(item) => String(item.id) === formClassSubjectId,
			) ?? null,
		[data.classSubjects, formClassSubjectId],
	);

	const filterClasses = useMemo(() => {
		if (filterTermId === "all") {
			return data.classes;
		}
		return data.classes.filter((item) => String(item.termId) === filterTermId);
	}, [data.classes, filterTermId]);

	const filteredSchedules = useMemo(() => {
		const keyword = searchQuery.trim().toLowerCase();
		return data.schedules.filter((item) => {
			if (filterTermId !== "all" && String(item.termId) !== filterTermId) {
				return false;
			}
			if (filterDay !== "all" && String(item.dayOfWeek) !== filterDay) {
				return false;
			}
			if (filterClassId !== "all" && String(item.classId) !== filterClassId) {
				return false;
			}
			if (filterTeacherId !== "all") {
				if (filterTeacherId === "unassigned") {
					if (item.effectiveTeacherId !== null) {
						return false;
					}
				} else if (item.effectiveTeacherId !== filterTeacherId) {
					return false;
				}
			}
			if (!keyword) {
				return true;
			}
			return (
				item.className.toLowerCase().includes(keyword) ||
				item.subjectName.toLowerCase().includes(keyword) ||
				(item.effectiveTeacherName?.toLowerCase().includes(keyword) ?? false) ||
				(item.room?.toLowerCase().includes(keyword) ?? false) ||
				(item.notes?.toLowerCase().includes(keyword) ?? false)
			);
		});
	}, [
		data.schedules,
		filterTermId,
		filterDay,
		filterClassId,
		filterTeacherId,
		searchQuery,
	]);

	const groupedByDay = useMemo(() => {
		const map = new Map<number, ClassScheduleWithDetails[]>();
		for (const item of filteredSchedules) {
			const list = map.get(item.dayOfWeek) ?? [];
			list.push(item);
			map.set(item.dayOfWeek, list);
		}
		return SCHEDULE_DAYS.map((day) => ({
			...day,
			items: map.get(day.value) ?? [],
		})).filter((group) => group.items.length > 0);
	}, [filteredSchedules]);

	function resetForm() {
		setEditingItem(null);
		setFormClassSubjectId("");
		setFormOverrideTeacherId("");
		setFormPeriodNumber("");
		setFormStartTime("");
		setFormEndTime("");
		setFormRoom("");
		setFormNotes("");
	}

	function startEditing(item: ClassScheduleWithDetails) {
		setEditingItem(item);
		setFormTermId(String(item.termId));
		setFormClassId(String(item.classId));
		setFormClassSubjectId(String(item.classSubjectId));
		setFormOverrideTeacherId(item.overrideTeacherId ?? "");
		setFormDayOfWeek(String(item.dayOfWeek));
		setFormPeriodNumber(
			item.periodNumber !== null ? String(item.periodNumber) : "",
		);
		setFormStartTime(item.startTime ?? "");
		setFormEndTime(item.endTime ?? "");
		setFormRoom(item.room ?? "");
		setFormNotes(item.notes ?? "");
		setConfirmDeleteId(null);
		setErrorMessage(null);
		setSuccessMessage(null);
	}

	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setErrorMessage(null);
		setSuccessMessage(null);

		const parsedClassSubjectId =
			formClassSubjectId.trim() === ""
				? Number.NaN
				: Number(formClassSubjectId.trim());
		const parsedDay =
			formDayOfWeek.trim() === "" ? Number.NaN : Number(formDayOfWeek.trim());
		const parsedPeriod =
			formPeriodNumber.trim() === "" ? null : Number(formPeriodNumber.trim());
		const trimmedStart = formStartTime.trim();
		const trimmedEnd = formEndTime.trim();
		const trimmedRoom = formRoom.trim();
		const trimmedNotes = formNotes.trim();
		const trimmedOverride = formOverrideTeacherId.trim();

		const validation = scheduleFormSchema.safeParse({
			classSubjectId: parsedClassSubjectId,
			teacherId: trimmedOverride.length > 0 ? trimmedOverride : null,
			dayOfWeek: parsedDay,
			periodNumber: parsedPeriod,
			startTime: trimmedStart.length > 0 ? trimmedStart : null,
			endTime: trimmedEnd.length > 0 ? trimmedEnd : null,
			room: trimmedRoom.length > 0 ? trimmedRoom : null,
			notes: trimmedNotes.length > 0 ? trimmedNotes : null,
		});

		if (!validation.success) {
			setErrorMessage(
				validation.error.issues[0]?.message ??
					"Periksa kembali seluruh isian jadwal pelajaran.",
			);
			return;
		}

		setIsSubmitting(true);
		try {
			const payload = validation.data;
			const result = editingItem
				? await updateSchedule({ data: { id: editingItem.id, ...payload } })
				: await createSchedule({ data: payload });

			if (!result.success) {
				setErrorMessage(result.error);
				return;
			}

			const wasEditing = editingItem !== null;
			await router.invalidate({ sync: true });
			resetForm();
			setSuccessMessage(
				wasEditing
					? "Slot jadwal pelajaran berhasil diperbarui tanpa bentrok."
					: "Slot jadwal pelajaran baru berhasil ditambahkan tanpa bentrok.",
			);
		} catch (error) {
			setErrorMessage(
				getErrorMessage(
					error,
					"Gagal menyimpan jadwal pelajaran. Silakan coba lagi.",
				),
			);
		} finally {
			setIsSubmitting(false);
		}
	}

	async function handleDelete(item: ClassScheduleWithDetails) {
		setErrorMessage(null);
		setSuccessMessage(null);
		setBusyScheduleId(item.id);

		try {
			const result = await deleteSchedule({ data: { id: item.id } });
			if (!result.success) {
				setErrorMessage(result.error);
				return;
			}
			setConfirmDeleteId(null);
			if (editingItem?.id === item.id) {
				resetForm();
			}
			await router.invalidate({ sync: true });
			setSuccessMessage(
				`Jadwal ${item.subjectName} (${item.className}, ${getScheduleDayLabel(item.dayOfWeek)}) berhasil dihapus.`,
			);
		} catch (error) {
			setErrorMessage(
				getErrorMessage(
					error,
					"Gagal menghapus jadwal pelajaran. Silakan coba lagi.",
				),
			);
		} finally {
			setBusyScheduleId(null);
		}
	}

	const hasClassSubjects = data.classSubjects.length > 0;

	return (
		<div className="space-y-6 rise-in">
			<section className="island-shell rounded-2xl p-6 sm:p-8">
				<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-2">
						<span className="island-kicker inline-flex items-center gap-1.5">
							<CalendarDays className="h-3.5 w-3.5" />
							Penjadwalan Pondok &amp; Sekolah
						</span>
						<h1 className="display-title text-2xl sm:text-3xl font-bold text-[var(--sea-ink)]">
							Jadwal Mata Pelajaran (Anti-Bentrok)
						</h1>
						<p className="text-sm sm:text-base text-[var(--sea-ink-soft)] max-w-2xl">
							Susun jadwal Senin–Ahad berbasis jam ke- dan/atau rentang waktu
							HH:mm. Sistem otomatis mencegah bentrok{" "}
							<strong className="text-[var(--sea-ink)]">kelas</strong>,{" "}
							<strong className="text-[var(--sea-ink)]">guru pengampu</strong>,
							maupun <strong className="text-[var(--sea-ink)]">ruang</strong>{" "}
							pada semester dan hari yang sama.
						</p>
					</div>

					<div className="rounded-2xl border border-[var(--chip-line)] bg-[var(--chip-bg)] px-4 py-3 shrink-0">
						<p className="text-[11px] font-bold uppercase tracking-wider text-[var(--kicker)]">
							Ringkasan Jadwal
						</p>
						<div className="mt-1 flex items-center gap-2">
							<CalendarDays className="h-4 w-4 text-[var(--lagoon-deep)] shrink-0" />
							<div className="leading-tight">
								<p className="text-sm font-bold text-[var(--sea-ink)]">
									{data.schedules.length} Total Slot
								</p>
								<p className="text-xs text-[var(--sea-ink-soft)]">
									{filteredSchedules.length} ditampilkan sesuai filter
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
					aria-label="Form Jadwal Pelajaran"
					className="island-shell rounded-2xl p-6 lg:col-span-5"
				>
					<div className="flex items-center justify-between gap-3 mb-4">
						<div>
							<h2 className="text-lg font-bold text-[var(--sea-ink)]">
								{editingItem ? "Edit Slot Jadwal" : "Tambah Slot Jadwal Baru"}
							</h2>
							<p className="text-xs text-[var(--sea-ink-soft)]">
								{editingItem
									? "Perubahan akan dicek ulang terhadap bentrok kelas, guru, dan ruang."
									: "Isi minimal salah satu: Jam ke- atau rentang waktu mulai–selesai."}
							</p>
						</div>

						{editingItem ? (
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

					{!hasClassSubjects ? (
						<div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 space-y-2.5 text-xs text-amber-950">
							<p className="font-bold text-sm">
								Belum Ada Mapel yang Terhubung ke Kelas
							</p>
							<p className="text-amber-900">
								Jadwal pelajaran wajib mengacu ke mata pelajaran kelas. Buka
								menu <strong>Manajemen Kelas</strong> lalu hubungkan mapel ke
								kelas terlebih dahulu.
							</p>
							<Link
								to="/admin/classes"
								className="inline-flex items-center rounded-xl bg-[var(--lagoon-deep)] px-3 py-1.5 font-semibold !text-white no-underline hover:bg-[#246f76]"
							>
								Buka Manajemen Kelas &rarr;
							</Link>
						</div>
					) : (
						<form onSubmit={handleSubmit} className="space-y-4">
							<div className="grid gap-3 sm:grid-cols-2">
								<div className="space-y-1.5">
									<label
										htmlFor="schedule-term"
										className="block text-sm font-semibold text-[var(--sea-ink)]"
									>
										Semester
									</label>
									<select
										id="schedule-term"
										value={formTermId}
										onChange={(e) => {
											setFormTermId(e.target.value);
											setFormClassId("");
											setFormClassSubjectId("");
										}}
										className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3 py-2.5 text-sm text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
									>
										<option value="">Semua Semester</option>
										{data.terms.map((term) => (
											<option key={term.id} value={String(term.id)}>
												{term.name}
												{term.isActive ? " (Aktif)" : ""}
											</option>
										))}
									</select>
								</div>

								<div className="space-y-1.5">
									<label
										htmlFor="schedule-class"
										className="block text-sm font-semibold text-[var(--sea-ink)]"
									>
										Kelas
									</label>
									<select
										id="schedule-class"
										required
										value={formClassId}
										onChange={(e) => {
											setFormClassId(e.target.value);
											setFormClassSubjectId("");
										}}
										className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3 py-2.5 text-sm text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
									>
										<option value="">— Pilih kelas —</option>
										{formClasses.map((cls) => (
											<option key={cls.id} value={String(cls.id)}>
												{cls.name}
											</option>
										))}
									</select>
								</div>
							</div>

							<div className="space-y-1.5">
								<label
									htmlFor="schedule-class-subject"
									className="block text-sm font-semibold text-[var(--sea-ink)]"
								>
									Mata Pelajaran di Kelas
								</label>
								<select
									id="schedule-class-subject"
									required
									disabled={!formClassId || formClassSubjects.length === 0}
									value={formClassSubjectId}
									onChange={(e) => setFormClassSubjectId(e.target.value)}
									className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] disabled:opacity-60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
								>
									<option value="">
										{!formClassId
											? "— Pilih kelas terlebih dahulu —"
											: formClassSubjects.length === 0
												? "— Kelas ini belum memiliki mapel —"
												: "— Pilih mata pelajaran —"}
									</option>
									{formClassSubjects.map((cs) => (
										<option key={cs.id} value={String(cs.id)}>
											{cs.subjectName}
											{cs.teacherName ? ` (${cs.teacherName})` : ""}
										</option>
									))}
								</select>

								{selectedClassSubject ? (
									<p className="text-xs text-[var(--sea-ink-soft)]">
										Pengampu utama:{" "}
										<strong className="text-[var(--sea-ink)]">
											{selectedClassSubject.teacherName ?? "Belum ditentukan"}
										</strong>
									</p>
								) : null}
							</div>

							<div className="space-y-1.5">
								<label
									htmlFor="schedule-override-teacher"
									className="block text-sm font-semibold text-[var(--sea-ink)]"
								>
									Guru Pengganti / Override{" "}
									<span className="font-normal text-xs text-[var(--sea-ink-soft)]">
										(Opsional)
									</span>
								</label>
								<select
									id="schedule-override-teacher"
									value={formOverrideTeacherId}
									onChange={(e) => setFormOverrideTeacherId(e.target.value)}
									className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
								>
									<option value="">— Ikuti pengampu utama mapel kelas —</option>
									{editingItem?.overrideTeacherId &&
									!data.teachers.some(
										(teacher) => teacher.id === editingItem.overrideTeacherId,
									) ? (
										<option value={editingItem.overrideTeacherId}>
											{editingItem.overrideTeacherName ?? "Guru pengganti"}{" "}
											(Nonaktif)
										</option>
									) : null}
									{data.teachers.map((teacher) => (
										<option key={teacher.id} value={teacher.id}>
											{teacher.name} ({formatRoleBadgeLabel(teacher.role)})
										</option>
									))}
								</select>
							</div>

							<div className="grid gap-3 sm:grid-cols-2">
								<div className="space-y-1.5">
									<label
										htmlFor="schedule-day"
										className="block text-sm font-semibold text-[var(--sea-ink)]"
									>
										Hari (Senin–Ahad)
									</label>
									<select
										id="schedule-day"
										required
										value={formDayOfWeek}
										onChange={(e) => setFormDayOfWeek(e.target.value)}
										className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
									>
										{SCHEDULE_DAYS.map((day) => (
											<option key={day.value} value={String(day.value)}>
												{day.label}
											</option>
										))}
									</select>
								</div>

								<div className="space-y-1.5">
									<label
										htmlFor="schedule-period"
										className="block text-sm font-semibold text-[var(--sea-ink)]"
									>
										Jam ke-{" "}
										<span className="font-normal text-xs text-[var(--sea-ink-soft)]">
											(Opsional)
										</span>
									</label>
									<input
										id="schedule-period"
										type="number"
										min={1}
										max={20}
										step={1}
										value={formPeriodNumber}
										onChange={(e) => setFormPeriodNumber(e.target.value)}
										placeholder="1–20"
										className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
									/>
								</div>
							</div>

							<div className="grid gap-3 sm:grid-cols-2">
								<div className="space-y-1.5">
									<label
										htmlFor="schedule-start-time"
										className="block text-sm font-semibold text-[var(--sea-ink)]"
									>
										Jam Mulai{" "}
										<span className="font-normal text-xs text-[var(--sea-ink-soft)]">
											(Opsional)
										</span>
									</label>
									<input
										id="schedule-start-time"
										type="time"
										value={formStartTime}
										onChange={(e) => setFormStartTime(e.target.value)}
										className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
									/>
								</div>

								<div className="space-y-1.5">
									<label
										htmlFor="schedule-end-time"
										className="block text-sm font-semibold text-[var(--sea-ink)]"
									>
										Jam Selesai{" "}
										<span className="font-normal text-xs text-[var(--sea-ink-soft)]">
											(Opsional)
										</span>
									</label>
									<input
										id="schedule-end-time"
										type="time"
										value={formEndTime}
										onChange={(e) => setFormEndTime(e.target.value)}
										className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
									/>
								</div>
							</div>

							<div className="space-y-1.5">
								<label
									htmlFor="schedule-room"
									className="block text-sm font-semibold text-[var(--sea-ink)]"
								>
									Ruang / Tempat{" "}
									<span className="font-normal text-xs text-[var(--sea-ink-soft)]">
										(Opsional)
									</span>
								</label>
								<input
									id="schedule-room"
									type="text"
									maxLength={60}
									value={formRoom}
									onChange={(e) => setFormRoom(e.target.value)}
									placeholder="Contoh: Ruang 1B, Masjid Utama"
									className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
								/>
							</div>

							<div className="space-y-1.5">
								<label
									htmlFor="schedule-notes"
									className="block text-sm font-semibold text-[var(--sea-ink)]"
								>
									Catatan Jadwal{" "}
									<span className="font-normal text-xs text-[var(--sea-ink-soft)]">
										(Opsional)
									</span>
								</label>
								<textarea
									id="schedule-notes"
									rows={2}
									maxLength={200}
									value={formNotes}
									onChange={(e) => setFormNotes(e.target.value)}
									placeholder="Contoh: Halaqah ba'da Subuh, bawa kitab Tajwid"
									className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
								/>
							</div>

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
										? "Memeriksa & Menyimpan..."
										: editingItem
											? "Simpan Perubahan Jadwal"
											: "Simpan Slot Jadwal"}
								</span>
							</button>
						</form>
					)}
				</section>

				<section
					aria-label="Daftar Jadwal Mingguan"
					className="island-shell rounded-2xl p-6 lg:col-span-7 space-y-4"
				>
					<div className="space-y-3">
						<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<div>
								<h2 className="text-lg font-bold text-[var(--sea-ink)]">
									Jadwal Mingguan (Senin–Ahad)
								</h2>
								<p className="text-xs text-[var(--sea-ink-soft)]">
									Menampilkan {filteredSchedules.length} dari{" "}
									{data.schedules.length} slot jadwal tersimpan.
								</p>
							</div>

							<div className="relative w-full sm:w-60">
								<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sea-ink-soft)]" />
								<input
									type="search"
									value={searchQuery}
									onChange={(e) => setSearchQuery(e.target.value)}
									placeholder="Cari mapel, kelas, guru..."
									aria-label="Cari jadwal"
									className="w-full rounded-xl border border-[var(--line)] bg-white/90 py-2 pl-9 pr-3 text-xs text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
								/>
							</div>
						</div>

						<div className="flex flex-wrap gap-2">
							<select
								aria-label="Filter semester"
								value={filterTermId}
								onChange={(e) => {
									setFilterTermId(e.target.value);
									setFilterClassId("all");
								}}
								className="rounded-xl border border-[var(--line)] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none"
							>
								<option value="all">Semua Semester</option>
								{data.terms.map((term) => (
									<option key={term.id} value={String(term.id)}>
										{term.name}
										{term.isActive ? " (Aktif)" : ""}
									</option>
								))}
							</select>

							<select
								aria-label="Filter hari"
								value={filterDay}
								onChange={(e) => setFilterDay(e.target.value)}
								className="rounded-xl border border-[var(--line)] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none"
							>
								<option value="all">Semua Hari</option>
								{SCHEDULE_DAYS.map((day) => (
									<option key={day.value} value={String(day.value)}>
										{day.label}
									</option>
								))}
							</select>

							<select
								aria-label="Filter kelas"
								value={filterClassId}
								onChange={(e) => setFilterClassId(e.target.value)}
								className="rounded-xl border border-[var(--line)] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none"
							>
								<option value="all">Semua Kelas</option>
								{filterClasses.map((cls) => (
									<option key={cls.id} value={String(cls.id)}>
										{cls.name}
									</option>
								))}
							</select>

							<select
								aria-label="Filter guru"
								value={filterTeacherId}
								onChange={(e) => setFilterTeacherId(e.target.value)}
								className="rounded-xl border border-[var(--line)] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none"
							>
								<option value="all">Semua Guru</option>
								<option value="unassigned">Belum Ada Pengampu</option>
								{data.teachers.map((teacher) => (
									<option key={teacher.id} value={teacher.id}>
										{teacher.name}
									</option>
								))}
							</select>
						</div>
					</div>

					{data.schedules.length === 0 ? (
						<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-8 text-center space-y-2">
							<CalendarDays className="h-8 w-8 mx-auto text-[var(--lagoon-deep)]" />
							<p className="text-sm font-bold text-[var(--sea-ink)]">
								Belum ada jadwal pelajaran tersimpan
							</p>
							<p className="text-xs text-[var(--sea-ink-soft)] max-w-md mx-auto">
								Tambahkan slot jadwal pertama melalui formulir di samping.
							</p>
						</div>
					) : groupedByDay.length === 0 ? (
						<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-6 text-center space-y-1.5">
							<p className="text-sm font-bold text-[var(--sea-ink)]">
								Tidak ada jadwal yang sesuai filter
							</p>
							<p className="text-xs text-[var(--sea-ink-soft)]">
								Ubah kata kunci atau reset filter.{" "}
								<button
									type="button"
									onClick={() => {
										setFilterTermId("all");
										setFilterDay("all");
										setFilterClassId("all");
										setFilterTeacherId("all");
										setSearchQuery("");
									}}
									className="font-semibold text-[var(--lagoon-deep)] hover:underline cursor-pointer"
								>
									Reset semua filter
								</button>
							</p>
						</div>
					) : (
						<div className="space-y-5">
							{groupedByDay.map((group) => (
								<div key={group.value} className="space-y-2.5">
									<div className="flex items-center justify-between gap-2 border-b border-[var(--line)] pb-1.5">
										<h3 className="text-sm font-bold text-[var(--sea-ink)]">
											{group.label}
										</h3>
										<span className="rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--lagoon-deep)]">
											{group.items.length} slot
										</span>
									</div>

									<div className="space-y-2.5">
										{group.items.map((item) => {
											const isBusy = busyScheduleId === item.id;
											const isEditingRow = editingItem?.id === item.id;
											const isConfirmingDelete = confirmDeleteId === item.id;

											return (
												<article
													key={item.id}
													className={`rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4 transition-colors ${
														isEditingRow
															? "ring-2 ring-[var(--lagoon)] bg-white/95"
															: ""
													}`}
												>
													<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
														<div className="space-y-2">
															<div className="flex flex-wrap items-center gap-2">
																<span className="inline-flex items-center gap-1 rounded-lg border border-[var(--chip-line)] bg-white px-2.5 py-0.5 text-xs font-bold text-[var(--lagoon-deep)]">
																	<Clock className="h-3.5 w-3.5" />
																	{formatScheduleTimeLabel(item)}
																</span>
																<span className="text-sm font-bold text-[var(--sea-ink)]">
																	{item.subjectName}
																</span>
																<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5 text-xs font-semibold text-[var(--sea-ink)]">
																	{item.className}
																</span>
																{!item.termIsActive ? (
																	<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white/80 px-2 py-0.5 text-[11px] text-[var(--sea-ink-soft)]">
																		{item.termName}
																	</span>
																) : null}
															</div>

															<div className="flex flex-wrap items-center gap-2 text-xs">
																<span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white/90 px-2.5 py-0.5 text-[var(--sea-ink)]">
																	<UserRound className="h-3.5 w-3.5 text-[var(--lagoon-deep)]" />
																	{item.effectiveTeacherName ?? (
																		<span className="text-amber-800 font-semibold">
																			Belum ada pengampu
																		</span>
																	)}
																</span>

																{item.isTeacherOverride ? (
																	<span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-900">
																		Pengganti / Override
																		{item.defaultTeacherName
																			? ` (Utama: ${item.defaultTeacherName})`
																			: ""}
																	</span>
																) : null}

																{item.room ? (
																	<span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white/90 px-2.5 py-0.5 text-[var(--sea-ink-soft)]">
																		<MapPin className="h-3.5 w-3.5 text-[var(--palm)]" />
																		{item.room}
																	</span>
																) : null}
															</div>

															{item.notes ? (
																<p className="text-xs text-[var(--sea-ink-soft)]">
																	Catatan: {item.notes}
																</p>
															) : null}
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
																	disabled={isBusy}
																	onClick={() => setConfirmDeleteId(item.id)}
																	className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-45 cursor-pointer"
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
								</div>
							))}
						</div>
					)}
				</section>
			</div>
		</div>
	);
}
