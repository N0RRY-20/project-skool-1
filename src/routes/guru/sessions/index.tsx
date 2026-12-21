import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
	AlertCircle,
	ArrowRight,
	BookText,
	CalendarDays,
	CheckCircle2,
	ClipboardList,
	Clock,
	HeartHandshake,
	MapPin,
	Mic,
	PlayCircle,
	Plus,
	Search,
	Users,
	X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { RouteErrorFallback } from "#/components/route-error-fallback";
import {
	evaluateLiveScheduleDelay,
	evaluateSessionPunctuality,
	formatClockTime,
	formatIndonesianDate,
	formatLateMinutesLabel,
	formatScheduleTimeLabel,
	getScheduleDayLabel,
	getSessionStatusLabel,
} from "#/constants";
import {
	createTeachingSessionFn,
	getTeacherSessionsOverviewFn,
} from "#/servers/teaching-sessions.functions";
import type { TeacherTodayScheduleWithSession } from "#/types";
import { formatAudioDuration } from "#/utils/audio";
import { getErrorMessage } from "#/utils/error";
import { createTeachingSessionSchema } from "#/validation";

interface SessionsSearch {
	scheduleId?: number;
	classSubjectId?: number;
	date?: string;
}

export const Route = createFileRoute("/guru/sessions/")({
	validateSearch: (search: Record<string, unknown>): SessionsSearch => {
		const result: SessionsSearch = {};
		const rawScheduleId = Number(search.scheduleId);
		if (Number.isInteger(rawScheduleId) && rawScheduleId > 0) {
			result.scheduleId = rawScheduleId;
		}
		const rawClassSubjectId = Number(search.classSubjectId);
		if (Number.isInteger(rawClassSubjectId) && rawClassSubjectId > 0) {
			result.classSubjectId = rawClassSubjectId;
		}
		if (
			typeof search.date === "string" &&
			/^\d{4}-\d{2}-\d{2}$/.test(search.date)
		) {
			result.date = search.date;
		}
		return result;
	},
	loader: () => getTeacherSessionsOverviewFn(),
	head: () => ({
		meta: [
			{
				title: "Pertemuan Mengajar — Area Guru",
			},
		],
	}),
	errorComponent: ({ error, reset }) => (
		<RouteErrorFallback
			error={error}
			reset={reset}
			title="Gagal Memuat Pertemuan Mengajar"
			description="Terjadi kendala saat mengambil daftar jadwal dan riwayat pertemuan mengajar."
		/>
	),
	component: GuruSessionsPage,
});

function GuruSessionsPage() {
	const data = Route.useLoaderData();
	const search = Route.useSearch();
	const navigate = useNavigate();
	const createSession = useServerFn(createTeachingSessionFn);

	const initialClassSubjectId = useMemo(() => {
		if (search.classSubjectId) {
			return String(search.classSubjectId);
		}
		if (data.availableClassSubjects.length === 1) {
			return String(data.availableClassSubjects[0]?.id ?? "");
		}
		return "";
	}, [search.classSubjectId, data.availableClassSubjects]);

	const [classSubjectIdInput, setClassSubjectIdInput] = useState(
		initialClassSubjectId,
	);
	const [sessionDate, setSessionDate] = useState(search.date ?? data.todayDate);
	const [meetingNoInput, setMeetingNoInput] = useState("");
	const [sessionNotes, setSessionNotes] = useState("");

	const [filterTermId, setFilterTermId] = useState(
		data.activeTerm ? String(data.activeTerm.id) : "all",
	);
	const [filterStatus, setFilterStatus] = useState("all");
	const [filterClassSubjectId, setFilterClassSubjectId] = useState("all");
	const [searchQuery, setSearchQuery] = useState("");

	const [isSubmitting, setIsSubmitting] = useState(false);
	const [busyScheduleId, setBusyScheduleId] = useState<number | null>(null);
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [now, setNow] = useState<Date | null>(null);

	useEffect(() => {
		setNow(new Date());
		const intervalId = window.setInterval(() => {
			setNow(new Date());
		}, 30_000);
		return () => window.clearInterval(intervalId);
	}, []);

	const filteredSessions = useMemo(() => {
		const keyword = searchQuery.trim().toLowerCase();
		return data.sessions.filter((item) => {
			if (filterTermId !== "all" && String(item.termId) !== filterTermId) {
				return false;
			}
			if (filterStatus === "approved" && item.status !== "approved") {
				return false;
			}
			if (filterStatus === "draft" && item.status === "approved") {
				return false;
			}
			if (
				filterClassSubjectId !== "all" &&
				String(item.classSubjectId) !== filterClassSubjectId
			) {
				return false;
			}
			if (!keyword) {
				return true;
			}
			return (
				item.className.toLowerCase().includes(keyword) ||
				item.subjectName.toLowerCase().includes(keyword) ||
				item.topicTitles.some((title) =>
					title.toLowerCase().includes(keyword),
				) ||
				(item.sessionNotes?.toLowerCase().includes(keyword) ?? false)
			);
		});
	}, [
		data.sessions,
		filterTermId,
		filterStatus,
		filterClassSubjectId,
		searchQuery,
	]);

	async function handleStartFromSchedule(
		slot: TeacherTodayScheduleWithSession,
		openAudioTab = false,
	) {
		setErrorMessage(null);
		if (slot.todaySessionId !== null) {
			await navigate({
				to: "/guru/sessions/$sessionId",
				params: { sessionId: String(slot.todaySessionId) },
				search: openAudioTab ? { tab: "audio" } : {},
			});
			return;
		}

		setBusyScheduleId(slot.id);
		try {
			const result = await createSession({
				data: {
					classSubjectId: slot.classSubjectId,
					scheduleId: slot.id,
					sessionDate: data.todayDate,
					meetingNo: null,
					sessionNotes: null,
				},
			});

			if (!result.success) {
				setErrorMessage(result.error);
				return;
			}

			await navigate({
				to: "/guru/sessions/$sessionId",
				params: { sessionId: String(result.data.id) },
				search: openAudioTab ? { tab: "audio" } : {},
			});
		} catch (error) {
			setErrorMessage(
				getErrorMessage(error, "Gagal membuka pertemuan dari jadwal hari ini."),
			);
		} finally {
			setBusyScheduleId(null);
		}
	}

	async function handleManualSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setErrorMessage(null);

		const parsedClassSubjectId =
			classSubjectIdInput.trim() === ""
				? Number.NaN
				: Number(classSubjectIdInput.trim());
		const parsedMeetingNo =
			meetingNoInput.trim() === "" ? null : Number(meetingNoInput.trim());

		const attachedScheduleId =
			search.scheduleId &&
			search.classSubjectId &&
			String(search.classSubjectId) === classSubjectIdInput
				? search.scheduleId
				: null;

		const validation = createTeachingSessionSchema.safeParse({
			classSubjectId: parsedClassSubjectId,
			scheduleId: attachedScheduleId,
			sessionDate,
			meetingNo: parsedMeetingNo,
			sessionNotes: sessionNotes.trim().length > 0 ? sessionNotes.trim() : null,
		});

		if (!validation.success) {
			setErrorMessage(
				validation.error.issues[0]?.message ??
					"Periksa kembali isian formulir pertemuan mengajar.",
			);
			return;
		}

		setIsSubmitting(true);
		try {
			const result = await createSession({ data: validation.data });
			if (!result.success) {
				setErrorMessage(result.error);
				return;
			}

			await navigate({
				to: "/guru/sessions/$sessionId",
				params: { sessionId: String(result.data.id) },
			});
		} catch (error) {
			setErrorMessage(
				getErrorMessage(error, "Gagal membuat pertemuan mengajar baru."),
			);
		} finally {
			setIsSubmitting(false);
		}
	}

	const todayLabel = getScheduleDayLabel(data.todayDayOfWeek);

	return (
		<div className="space-y-6 rise-in">
			<section className="island-shell rounded-2xl p-6 sm:p-8">
				<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-2">
						<span className="island-kicker inline-flex items-center gap-1.5">
							<ClipboardList className="h-3.5 w-3.5" />
							Jurnal Mengajar Harian
						</span>
						<h1 className="display-title text-2xl sm:text-3xl font-bold text-[var(--sea-ink)]">
							Pertemuan Mengajar
						</h1>
						<p className="text-sm sm:text-base text-[var(--sea-ink-soft)] max-w-2xl">
							Mulai jurnal langsung dari jadwal hari ini ({todayLabel},{" "}
							{formatIndonesianDate(data.todayDate)}) untuk mengisi presensi
							santri, catatan akhlak/adab, dan deskripsi materi ajar.
						</p>
					</div>

					<div className="rounded-2xl border border-[var(--chip-line)] bg-[var(--chip-bg)] px-4 py-3 shrink-0">
						<p className="text-[11px] font-bold uppercase tracking-wider text-[var(--kicker)]">
							Ringkasan Jurnal
						</p>
						<p className="mt-1 text-sm font-bold text-[var(--sea-ink)]">
							{data.sessions.length} Total Pertemuan
						</p>
						<p className="text-xs text-[var(--sea-ink-soft)]">
							{
								data.sessions.filter((item) => item.status === "approved")
									.length
							}{" "}
							disahkan &bull;{" "}
							{
								data.sessions.filter((item) => item.status !== "approved")
									.length
							}{" "}
							draf
						</p>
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

			<section
				aria-label="Jadwal Hari Ini"
				className="island-shell rounded-2xl p-6 space-y-4"
			>
				<div className="flex flex-wrap items-center justify-between gap-2">
					<div>
						<h2 className="text-lg font-bold text-[var(--sea-ink)]">
							Mulai Cepat dari Jadwal Hari Ini &bull; {todayLabel}
						</h2>
						<p className="text-xs text-[var(--sea-ink-soft)]">
							Satu klik membuka jurnal pertemuan dengan nomor pertemuan
							otomatis.
						</p>
					</div>
					<Link
						to="/guru/schedules"
						className="text-xs font-semibold text-[var(--lagoon-deep)] hover:underline"
					>
						Lihat Jadwal Lengkap &rarr;
					</Link>
				</div>

				{data.todaySchedules.length === 0 ? (
					<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-5 text-center text-xs text-[var(--sea-ink-soft)]">
						Tidak ada jadwal mengajar terdaftar pada hari {todayLabel}. Anda
						tetap dapat membuka pertemuan manual di formulir bawah.
					</div>
				) : (
					<div className="grid gap-3 md:grid-cols-2">
						{data.todaySchedules.map((slot) => {
							const isBusy = busyScheduleId === slot.id;
							const alreadyStarted = slot.todaySessionId !== null;
							const liveDelay =
								!alreadyStarted && now
									? evaluateLiveScheduleDelay({
											startTime: slot.startTime,
											endTime: slot.endTime,
											now,
										})
									: null;
							return (
								<article
									key={slot.id}
									className="rounded-2xl border border-[var(--palm)]/30 bg-white/95 p-4 flex flex-col justify-between gap-3"
								>
									<div className="space-y-1.5">
										<div className="flex flex-wrap items-center justify-between gap-2">
											<span className="inline-flex items-center gap-1 rounded-lg border border-[var(--chip-line)] bg-[var(--chip-bg)] px-2.5 py-0.5 text-xs font-bold text-[var(--lagoon-deep)]">
												<Clock className="h-3.5 w-3.5" />
												{formatScheduleTimeLabel(slot)}
											</span>
											{alreadyStarted ? (
												<span
													className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
														slot.todaySessionStatus === "approved"
															? "bg-emerald-100 text-emerald-800"
															: "bg-amber-100 text-amber-900"
													}`}
												>
													{getSessionStatusLabel(
														slot.todaySessionStatus ?? "needs_review",
													)}
												</span>
											) : slot.isTeacherOverride ? (
												<span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
													Pengganti
												</span>
											) : null}
										</div>

										{liveDelay?.status === "ongoing_late" ? (
											<output className="flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900">
												<AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-700" />
												<span>
													Terlambat{" "}
													{formatLateMinutesLabel(liveDelay.lateMinutes)} dari
													jam jadwal ({slot.startTime}).
												</span>
											</output>
										) : liveDelay?.status === "ended" ? (
											<output className="flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-red-900">
												<AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-600" />
												<span>
													Jadwal sudah lewat{" "}
													{formatLateMinutesLabel(liveDelay.lateMinutes)} (
													{slot.startTime}–{slot.endTime}).
												</span>
											</output>
										) : null}

										<h3 className="text-base font-bold text-[var(--sea-ink)]">
											{slot.subjectName}
										</h3>
										<div className="flex flex-wrap items-center gap-2 text-xs text-[var(--sea-ink-soft)]">
											<span className="font-semibold text-[var(--sea-ink)]">
												{slot.className}
											</span>
											<span className="inline-flex items-center gap-1">
												<Users className="h-3 w-3 text-[var(--lagoon-deep)]" />
												{slot.enrollmentCount} santri
											</span>
											{slot.room ? (
												<span className="inline-flex items-center gap-1">
													<MapPin className="h-3 w-3 text-[var(--palm)]" />
													{slot.room}
												</span>
											) : null}
										</div>
									</div>

									{alreadyStarted ? (
										<button
											type="button"
											disabled={isBusy}
											onClick={() => void handleStartFromSchedule(slot)}
											className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--lagoon-deep)] bg-[var(--chip-bg)] px-4 py-2 text-xs font-semibold text-[var(--lagoon-deep)] hover:bg-[var(--link-bg-hover)] transition-colors cursor-pointer disabled:opacity-60"
										>
											<span>Buka Jurnal Hari Ini</span>
											<ArrowRight className="h-3.5 w-3.5" />
										</button>
									) : (
										<div className="flex flex-col sm:flex-row gap-2">
											<button
												type="button"
												disabled={isBusy}
												onClick={() => void handleStartFromSchedule(slot, true)}
												className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--palm)] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 transition-colors cursor-pointer disabled:opacity-60"
											>
												<Mic className="h-3.5 w-3.5 text-white" />
												<span>{isBusy ? "Membuka..." : "Mulai & Rekam"}</span>
											</button>
											<button
												type="button"
												disabled={isBusy}
												onClick={() =>
													void handleStartFromSchedule(slot, false)
												}
												className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--lagoon-deep)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#246f76] transition-colors cursor-pointer disabled:opacity-60"
											>
												<PlayCircle className="h-3.5 w-3.5 text-white" />
												<span>Mulai Jurnal</span>
											</button>
										</div>
									)}
								</article>
							);
						})}
					</div>
				)}
			</section>

			<div className="grid gap-6 lg:grid-cols-12 items-start">
				<section
					aria-label="Form Buka Pertemuan Manual"
					className="island-shell rounded-2xl p-6 lg:col-span-5"
				>
					<div className="mb-4">
						<h2 className="text-lg font-bold text-[var(--sea-ink)]">
							Buka Pertemuan Manual
						</h2>
						<p className="text-xs text-[var(--sea-ink-soft)]">
							Cocok untuk kelas pengganti di luar jadwal atau pengisian jurnal
							tanggal sebelumnya.
						</p>
					</div>

					{data.availableClassSubjects.length === 0 ? (
						<div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 text-xs text-amber-900 space-y-1.5">
							<p className="font-bold text-sm">
								Belum Ada Penugasan Kelas &amp; Mapel
							</p>
							<p>
								Hubungi Admin agar akun Anda ditetapkan sebagai pengampu utama
								atau guru pengganti pada mata pelajaran kelas.
							</p>
						</div>
					) : (
						<form onSubmit={handleManualSubmit} className="space-y-4">
							<div className="space-y-1.5">
								<label
									htmlFor="manual-class-subject"
									className="block text-sm font-semibold text-[var(--sea-ink)]"
								>
									Kelas &amp; Mata Pelajaran
								</label>
								<select
									id="manual-class-subject"
									required
									value={classSubjectIdInput}
									onChange={(e) => setClassSubjectIdInput(e.target.value)}
									className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
								>
									<option value="">— Pilih kelas &amp; mapel —</option>
									{data.availableClassSubjects.map((item) => (
										<option key={item.id} value={String(item.id)}>
											{item.className} — {item.subjectName}
											{!item.termIsActive ? ` (${item.termName})` : ""}
										</option>
									))}
								</select>
							</div>

							<div className="grid gap-3 sm:grid-cols-2">
								<div className="space-y-1.5">
									<label
										htmlFor="manual-session-date"
										className="block text-sm font-semibold text-[var(--sea-ink)]"
									>
										Tanggal Pertemuan
									</label>
									<input
										id="manual-session-date"
										type="date"
										required
										value={sessionDate}
										onChange={(e) => setSessionDate(e.target.value)}
										className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
									/>
								</div>

								<div className="space-y-1.5">
									<label
										htmlFor="manual-meeting-no"
										className="block text-sm font-semibold text-[var(--sea-ink)]"
									>
										Pertemuan ke-{" "}
										<span className="font-normal text-xs text-[var(--sea-ink-soft)]">
											(Otomatis)
										</span>
									</label>
									<input
										id="manual-meeting-no"
										type="number"
										min={1}
										max={500}
										step={1}
										value={meetingNoInput}
										onChange={(e) => setMeetingNoInput(e.target.value)}
										placeholder="Kosong = otomatis"
										className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
									/>
								</div>
							</div>

							<div className="space-y-1.5">
								<label
									htmlFor="manual-session-notes"
									className="block text-sm font-semibold text-[var(--sea-ink)]"
								>
									Catatan Singkat{" "}
									<span className="font-normal text-xs text-[var(--sea-ink-soft)]">
										(Opsional)
									</span>
								</label>
								<textarea
									id="manual-session-notes"
									rows={2}
									maxLength={500}
									value={sessionNotes}
									onChange={(e) => setSessionNotes(e.target.value)}
									placeholder="Contoh: Pertemuan tambahan persiapan ulangan harian."
									className="w-full rounded-xl border border-[var(--line)] bg-white/90 px-3.5 py-2.5 text-sm text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
								/>
							</div>

							<button
								type="submit"
								disabled={isSubmitting}
								className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#246f76] disabled:opacity-60 cursor-pointer"
							>
								<Plus className="h-4 w-4 text-white" />
								<span>
									{isSubmitting ? "Membuka Jurnal..." : "Buka Jurnal Pertemuan"}
								</span>
							</button>
						</form>
					)}
				</section>

				<section
					aria-label="Riwayat Pertemuan Mengajar"
					className="island-shell rounded-2xl p-6 lg:col-span-7 space-y-4"
				>
					<div className="space-y-3">
						<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<div>
								<h2 className="text-lg font-bold text-[var(--sea-ink)]">
									Riwayat Pertemuan Mengajar
								</h2>
								<p className="text-xs text-[var(--sea-ink-soft)]">
									Menampilkan {filteredSessions.length} dari{" "}
									{data.sessions.length} pertemuan.
								</p>
							</div>

							<div className="relative w-full sm:w-56">
								<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sea-ink-soft)]" />
								<input
									type="search"
									value={searchQuery}
									onChange={(e) => setSearchQuery(e.target.value)}
									placeholder="Cari kelas, mapel, materi..."
									aria-label="Cari riwayat pertemuan"
									className="w-full rounded-xl border border-[var(--line)] bg-white/90 py-2 pl-9 pr-3 text-xs text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none"
								/>
							</div>
						</div>

						<div className="flex flex-wrap gap-2">
							<select
								aria-label="Filter semester"
								value={filterTermId}
								onChange={(e) => setFilterTermId(e.target.value)}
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
								aria-label="Filter mapel kelas"
								value={filterClassSubjectId}
								onChange={(e) => setFilterClassSubjectId(e.target.value)}
								className="rounded-xl border border-[var(--line)] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none"
							>
								<option value="all">Semua Kelas &amp; Mapel</option>
								{data.availableClassSubjects.map((item) => (
									<option key={item.id} value={String(item.id)}>
										{item.className} — {item.subjectName}
									</option>
								))}
							</select>

							<select
								aria-label="Filter status pertemuan"
								value={filterStatus}
								onChange={(e) => setFilterStatus(e.target.value)}
								className="rounded-xl border border-[var(--line)] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none"
							>
								<option value="all">Semua Status</option>
								<option value="draft">Draf / Sedang Diisi</option>
								<option value="approved">Disahkan</option>
							</select>
						</div>
					</div>

					{data.sessions.length === 0 ? (
						<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-8 text-center space-y-2">
							<ClipboardList className="h-8 w-8 mx-auto text-[var(--lagoon-deep)]" />
							<p className="text-sm font-bold text-[var(--sea-ink)]">
								Belum ada jurnal pertemuan mengajar
							</p>
							<p className="text-xs text-[var(--sea-ink-soft)]">
								Klik <strong>Mulai Pertemuan</strong> pada jadwal hari ini atau
								gunakan formulir manual di samping.
							</p>
						</div>
					) : filteredSessions.length === 0 ? (
						<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-6 text-center text-xs text-[var(--sea-ink-soft)]">
							Tidak ada pertemuan yang sesuai filter.{" "}
							<button
								type="button"
								onClick={() => {
									setFilterTermId("all");
									setFilterStatus("all");
									setFilterClassSubjectId("all");
									setSearchQuery("");
								}}
								className="font-semibold text-[var(--lagoon-deep)] hover:underline cursor-pointer"
							>
								Reset filter
							</button>
						</div>
					) : (
						<div className="space-y-3">
							{filteredSessions.map((item) => {
								const isApproved = item.status === "approved";
								const punctuality = evaluateSessionPunctuality({
									sessionDate: item.sessionDate,
									scheduleStartTime: item.scheduleStartTime,
									startedAt: item.createdAt,
								});
								return (
									<article
										key={item.id}
										className="rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4 space-y-3"
									>
										<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
											<div className="space-y-1.5 min-w-0">
												<div className="flex flex-wrap items-center gap-2">
													<span className="inline-flex items-center gap-1 rounded-lg border border-[var(--chip-line)] bg-white px-2.5 py-0.5 text-xs font-bold text-[var(--lagoon-deep)]">
														<CalendarDays className="h-3.5 w-3.5" />
														{formatIndonesianDate(item.sessionDate)}
													</span>
													{item.scheduleLabel ? (
														<span className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-white px-2.5 py-0.5 text-xs font-semibold text-[var(--sea-ink)]">
															<Clock className="h-3 w-3 text-[var(--palm)]" />
															{item.scheduleLabel}
														</span>
													) : null}
													<span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5 text-xs text-[var(--sea-ink-soft)]">
														Mulai {formatClockTime(item.createdAt)}
													</span>
													{punctuality?.status === "late" ? (
														<span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
															<AlertCircle className="h-3 w-3 text-amber-700" />
															Terlambat +
															{formatLateMinutesLabel(punctuality.lateMinutes)}
														</span>
													) : punctuality?.status === "on_time" ? (
														<span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
															<CheckCircle2 className="h-3 w-3" />
															Tepat Waktu
														</span>
													) : null}
													{item.meetingNo !== null ? (
														<span className="rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5 text-xs font-semibold text-[var(--sea-ink)]">
															Pertemuan ke-{item.meetingNo}
														</span>
													) : null}
													<span
														className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
															isApproved
																? "bg-emerald-100 text-emerald-800"
																: "bg-amber-100 text-amber-900"
														}`}
													>
														{isApproved ? (
															<CheckCircle2 className="h-3 w-3" />
														) : null}
														{getSessionStatusLabel(item.status)}
													</span>
												</div>

												<h3 className="text-base font-bold text-[var(--sea-ink)]">
													{item.subjectName}{" "}
													<span className="font-semibold text-[var(--sea-ink-soft)]">
														&bull; {item.className}
													</span>
												</h3>

												{item.topicTitles.length > 0 ? (
													<p className="text-xs text-[var(--sea-ink-soft)] line-clamp-1">
														Materi: {item.topicTitles.join(", ")}
													</p>
												) : null}
											</div>

											<Link
												to="/guru/sessions/$sessionId"
												params={{ sessionId: String(item.id) }}
												className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[var(--lagoon-deep)] px-3.5 py-2 text-xs font-semibold !text-white no-underline hover:bg-[#246f76]"
											>
												<span className="text-white">Buka Jurnal</span>
												<ArrowRight className="h-3.5 w-3.5 text-white" />
											</Link>
										</div>

										<div className="flex flex-wrap items-center gap-2 text-xs text-[var(--sea-ink-soft)]">
											<span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5">
												<Users className="h-3 w-3 text-emerald-700" />
												Hadir: {item.attendance.present}/
												{item.attendance.totalEnrolled}
												{item.attendance.sick +
													item.attendance.permission +
													item.attendance.absent >
												0
													? ` (S:${item.attendance.sick} I:${item.attendance.permission} A:${item.attendance.absent})`
													: ""}
											</span>
											<span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5">
												<HeartHandshake className="h-3 w-3 text-[var(--lagoon-deep)]" />
												Akhlak: +{item.behaviorPositiveCount} / -
												{item.behaviorNegativeCount}
											</span>
											<span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5">
												<BookText className="h-3 w-3 text-[var(--palm)]" />
												Materi: {item.topicCount}
											</span>
											{item.hasAudio ? (
												<span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800">
													<Mic className="h-3 w-3" />
													Rekaman
													{item.durationSec !== null
														? ` ${formatAudioDuration(item.durationSec)}`
														: ""}
												</span>
											) : null}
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
