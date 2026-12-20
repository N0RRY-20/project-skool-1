import {
	createFileRoute,
	getRouteApi,
	Link,
	useNavigate,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
	AlertCircle,
	ArrowRight,
	BookOpen,
	CalendarDays,
	ClipboardList,
	Clock,
	GraduationCap,
	MapPin,
	PlayCircle,
	Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
	evaluateLiveScheduleDelay,
	formatLateMinutesLabel,
	formatScheduleTimeLabel,
	getCurrentIsoDayOfWeek,
	getScheduleDayLabel,
	getSessionStatusLabel,
	getTodayDateString,
} from "#/constants";
import { getMyTeacherWorkspaceFn } from "#/servers/schedules.functions";
import { createTeachingSessionFn } from "#/servers/teaching-sessions.functions";
import type { TeacherScheduleItem } from "#/types";
import { getErrorMessage } from "#/utils/error";

const guruLayoutApi = getRouteApi("/guru");

export const Route = createFileRoute("/guru/dashboard/")({
	loader: () => getMyTeacherWorkspaceFn(),
	head: () => ({
		meta: [
			{
				title: "Dashboard Guru — Asisten Guru",
			},
		],
	}),
	component: GuruDashboardPage,
});

function GuruDashboardPage() {
	const { session } = guruLayoutApi.useRouteContext();
	const data = Route.useLoaderData();
	const navigate = useNavigate();
	const createSession = useServerFn(createTeachingSessionFn);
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

	const todayDate = getTodayDateString();
	const todayIso = getCurrentIsoDayOfWeek();
	const todayLabel = getScheduleDayLabel(todayIso);

	const activeSchedules = data.activeTerm
		? data.schedules.filter((item) => item.termId === data.activeTerm?.id)
		: data.schedules;
	const todaySchedules = activeSchedules.filter(
		(item) => item.dayOfWeek === todayIso,
	);
	const activeAssignedSubjects = data.activeTerm
		? data.assignedSubjects.filter(
				(item) => item.termId === data.activeTerm?.id,
			)
		: data.assignedSubjects;

	async function handleStartSession(item: TeacherScheduleItem) {
		setErrorMessage(null);
		const existing = data.todaySessionByScheduleId[item.id];
		if (existing) {
			await navigate({
				to: "/guru/sessions/$sessionId",
				params: { sessionId: String(existing.id) },
			});
			return;
		}

		setBusyScheduleId(item.id);
		try {
			const result = await createSession({
				data: {
					classSubjectId: item.classSubjectId,
					scheduleId: item.id,
					sessionDate: todayDate,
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
			});
		} catch (error) {
			setErrorMessage(
				getErrorMessage(error, "Gagal membuka pertemuan mengajar."),
			);
		} finally {
			setBusyScheduleId(null);
		}
	}

	return (
		<div className="space-y-6 rise-in">
			<section className="island-shell rounded-2xl p-6 sm:p-8">
				<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-2">
						<span className="island-kicker inline-flex items-center gap-1.5">
							<GraduationCap className="h-3.5 w-3.5" />
							Dashboard Guru
						</span>
						<h1 className="display-title text-2xl sm:text-3xl font-bold text-[var(--sea-ink)]">
							Assalamu&apos;alaikum, {session.user.name}
						</h1>
						<p className="text-sm sm:text-base text-[var(--sea-ink-soft)]">
							Ringkasan jadwal mengajar hari ini ({todayLabel}) serta daftar
							kelas dan mata pelajaran yang Anda ampu pada{" "}
							{data.activeTerm ? data.activeTerm.name : "semester berjalan"}.
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-2.5 self-start">
						<Link
							to="/guru/sessions"
							className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 py-2.5 text-sm font-semibold !text-white no-underline shadow-sm hover:bg-[#246f76]"
						>
							<ClipboardList className="h-4 w-4 text-white" />
							<span className="text-white">Pertemuan Mengajar</span>
							<ArrowRight className="h-4 w-4 text-white" />
						</Link>
						<Link
							to="/guru/schedules"
							className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
						>
							<CalendarDays className="h-4 w-4 text-[var(--lagoon-deep)]" />
							<span>Jadwal Lengkap</span>
						</Link>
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
				</div>
			) : null}

			<section
				aria-label="Ringkasan Mengajar"
				className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
			>
				<article className="feature-card rounded-2xl border border-[var(--line)] p-5 space-y-2">
					<div className="flex items-center justify-between gap-2">
						<span className="text-xs font-bold uppercase tracking-wider text-[var(--kicker)]">
							Jadwal Hari Ini ({todayLabel})
						</span>
						<span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] text-[var(--palm)]">
							<Clock className="h-4 w-4" />
						</span>
					</div>
					<p className="text-2xl font-bold text-[var(--sea-ink)]">
						{todaySchedules.length} Slot
					</p>
					<p className="text-xs text-[var(--sea-ink-soft)]">
						{todaySchedules.length > 0
							? "Termasuk slot utama maupun jadwal pengganti."
							: "Tidak ada jadwal mengajar tercatat untuk hari ini."}
					</p>
				</article>

				<article className="feature-card rounded-2xl border border-[var(--line)] p-5 space-y-2">
					<div className="flex items-center justify-between gap-2">
						<span className="text-xs font-bold uppercase tracking-wider text-[var(--kicker)]">
							Total Slot / Minggu
						</span>
						<span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] text-[var(--lagoon-deep)]">
							<CalendarDays className="h-4 w-4" />
						</span>
					</div>
					<p className="text-2xl font-bold text-[var(--sea-ink)]">
						{activeSchedules.length} Slot
					</p>
					<p className="text-xs text-[var(--sea-ink-soft)]">
						Pada{" "}
						{data.activeTerm ? data.activeTerm.name : "seluruh semester aktif"}.
					</p>
				</article>

				<article className="feature-card rounded-2xl border border-[var(--line)] p-5 space-y-2">
					<div className="flex items-center justify-between gap-2">
						<span className="text-xs font-bold uppercase tracking-wider text-[var(--kicker)]">
							Kelas &amp; Mapel Diampu
						</span>
						<span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] text-[var(--lagoon-deep)]">
							<BookOpen className="h-4 w-4" />
						</span>
					</div>
					<p className="text-2xl font-bold text-[var(--sea-ink)]">
						{activeAssignedSubjects.length} Mapel Kelas
					</p>
					<p className="text-xs text-[var(--sea-ink-soft)]">
						Sebagai guru pengampu utama.
					</p>
				</article>

				<article className="feature-card rounded-2xl border border-[var(--line)] p-5 space-y-2">
					<div className="flex items-center justify-between gap-2">
						<span className="text-xs font-bold uppercase tracking-wider text-[var(--kicker)]">
							Pertemuan Mengajar
						</span>
						<span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] text-[var(--palm)]">
							<ClipboardList className="h-4 w-4" />
						</span>
					</div>
					<p className="text-2xl font-bold text-[var(--sea-ink)]">
						{data.sessionSummary.activeTermSessions} Sesi
					</p>
					<p className="text-xs text-[var(--sea-ink-soft)]">
						<Link
							to="/guru/sessions"
							className="font-semibold text-[var(--lagoon-deep)] hover:underline"
						>
							{data.sessionSummary.draftSessions > 0
								? `${data.sessionSummary.draftSessions} draf belum disahkan →`
								: "Buka riwayat pertemuan →"}
						</Link>
					</p>
				</article>
			</section>

			<section className="island-shell rounded-2xl p-6 space-y-4">
				<div className="flex items-center justify-between gap-3">
					<div>
						<h2 className="text-lg font-bold text-[var(--sea-ink)]">
							Jadwal Hari Ini &bull; {todayLabel}
						</h2>
						<p className="text-xs text-[var(--sea-ink-soft)]">
							Daftar sesi mengajar terjadwal untuk hari ini.
						</p>
					</div>
					<Link
						to="/guru/schedules"
						className="text-xs font-semibold text-[var(--lagoon-deep)] hover:underline"
					>
						Semua hari &rarr;
					</Link>
				</div>

				{todaySchedules.length === 0 ? (
					<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-6 text-center space-y-1.5">
						<p className="text-sm font-bold text-[var(--sea-ink)]">
							Tidak ada jadwal pada hari {todayLabel}
						</p>
						<p className="text-xs text-[var(--sea-ink-soft)]">
							Lihat jadwal lengkap Senin–Ahad pada menu{" "}
							<Link
								to="/guru/schedules"
								className="font-semibold text-[var(--lagoon-deep)] hover:underline"
							>
								Jadwal Mengajar
							</Link>
							.
						</p>
					</div>
				) : (
					<div className="grid gap-3 md:grid-cols-2">
						{todaySchedules.map((item) => {
							const existing = data.todaySessionByScheduleId[item.id];
							const isBusy = busyScheduleId === item.id;
							const liveDelay =
								!existing && now
									? evaluateLiveScheduleDelay({
											startTime: item.startTime,
											endTime: item.endTime,
											now,
										})
									: null;
							return (
								<article
									key={item.id}
									className="rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4 flex flex-col justify-between gap-3"
								>
									<div className="space-y-2">
										<div className="flex flex-wrap items-center justify-between gap-2">
											<span className="inline-flex items-center gap-1 rounded-lg border border-[var(--chip-line)] bg-white px-2.5 py-0.5 text-xs font-bold text-[var(--lagoon-deep)]">
												<Clock className="h-3.5 w-3.5" />
												{formatScheduleTimeLabel(item)}
											</span>
											{existing ? (
												<span
													className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
														existing.status === "approved"
															? "bg-emerald-100 text-emerald-800"
															: "bg-amber-100 text-amber-900"
													}`}
												>
													{getSessionStatusLabel(existing.status)}
												</span>
											) : item.isTeacherOverride ? (
												<span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
													Pengganti
												</span>
											) : (
												<span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
													Utama
												</span>
											)}
										</div>

										{liveDelay?.status === "ongoing_late" ? (
											<output className="flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900">
												<AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-700" />
												<span>
													Terlambat{" "}
													{formatLateMinutesLabel(liveDelay.lateMinutes)} dari
													jam jadwal ({item.startTime}).
												</span>
											</output>
										) : liveDelay?.status === "ended" ? (
											<output className="flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-red-900">
												<AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-600" />
												<span>
													Jadwal sudah lewat{" "}
													{formatLateMinutesLabel(liveDelay.lateMinutes)} (
													{item.startTime}–{item.endTime}).
												</span>
											</output>
										) : null}

										<div>
											<h3 className="text-base font-bold text-[var(--sea-ink)]">
												{item.subjectName}
											</h3>
											<p className="text-xs font-semibold text-[var(--sea-ink-soft)]">
												{item.className} (Tingkat {item.gradeLevel})
											</p>
										</div>

										<div className="flex flex-wrap items-center gap-2 text-xs text-[var(--sea-ink-soft)]">
											<span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5">
												<Users className="h-3 w-3 text-[var(--lagoon-deep)]" />
												{item.enrollmentCount} santri
											</span>
											{item.room ? (
												<span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5">
													<MapPin className="h-3 w-3 text-[var(--palm)]" />
													{item.room}
												</span>
											) : null}
										</div>
									</div>

									<button
										type="button"
										disabled={isBusy}
										onClick={() => void handleStartSession(item)}
										className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
											existing
												? "border border-[var(--lagoon-deep)] bg-white text-[var(--lagoon-deep)] hover:bg-[var(--link-bg-hover)]"
												: "bg-[var(--lagoon-deep)] text-white hover:bg-[#246f76]"
										}`}
									>
										{existing ? (
											<>
												<span>Buka Jurnal Hari Ini</span>
												<ArrowRight className="h-3.5 w-3.5" />
											</>
										) : (
											<>
												<PlayCircle className="h-4 w-4 text-white" />
												<span>{isBusy ? "Membuka..." : "Mulai Pertemuan"}</span>
											</>
										)}
									</button>
								</article>
							);
						})}
					</div>
				)}
			</section>

			<section className="island-shell rounded-2xl p-6 space-y-4">
				<div>
					<h2 className="text-lg font-bold text-[var(--sea-ink)]">
						Kelas &amp; Mata Pelajaran yang Anda Ampu
					</h2>
					<p className="text-xs text-[var(--sea-ink-soft)]">
						Daftar penugasan pengampu utama yang diatur oleh Admin.
					</p>
				</div>

				{activeAssignedSubjects.length === 0 ? (
					<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-6 text-center space-y-1.5">
						<p className="text-sm font-bold text-[var(--sea-ink)]">
							Belum ada penugasan mapel utama
						</p>
						<p className="text-xs text-[var(--sea-ink-soft)]">
							Hubungi Admin apabila Anda seharusnya terdaftar sebagai pengampu
							mata pelajaran pada semester ini.
						</p>
					</div>
				) : (
					<div className="grid gap-3 md:grid-cols-2">
						{activeAssignedSubjects.map((item) => (
							<article
								key={item.id}
								className="rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4 space-y-2"
							>
								<div className="flex flex-wrap items-center justify-between gap-2">
									<h3 className="text-base font-bold text-[var(--sea-ink)]">
										{item.subjectName}
									</h3>
									<span className="rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5 text-xs font-semibold text-[var(--sea-ink)]">
										{item.className}
									</span>
								</div>
								<div className="flex flex-wrap items-center gap-2 text-xs text-[var(--sea-ink-soft)]">
									<span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5">
										<Users className="h-3 w-3 text-[var(--lagoon-deep)]" />
										{item.enrollmentCount} santri
									</span>
									<span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5">
										<CalendarDays className="h-3 w-3 text-[var(--palm)]" />
										{item.scheduleCount} slot/minggu
									</span>
								</div>
							</article>
						))}
					</div>
				)}
			</section>
		</div>
	);
}
