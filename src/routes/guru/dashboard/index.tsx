import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router";
import {
	ArrowRight,
	BookOpen,
	CalendarDays,
	Clock,
	GraduationCap,
	MapPin,
	Users,
} from "lucide-react";
import {
	formatScheduleTimeLabel,
	getCurrentIsoDayOfWeek,
	getScheduleDayLabel,
} from "#/constants";
import { getMyTeacherWorkspaceFn } from "#/utils/schedules.functions";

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

					<Link
						to="/guru/schedules"
						className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 py-2.5 text-sm font-semibold !text-white no-underline shadow-sm hover:bg-[#246f76] self-start"
					>
						<CalendarDays className="h-4 w-4 text-white" />
						<span className="text-white">Lihat Jadwal Lengkap</span>
						<ArrowRight className="h-4 w-4 text-white" />
					</Link>
				</div>
			</section>

			<section
				aria-label="Ringkasan Mengajar"
				className="grid gap-4 sm:grid-cols-3"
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
						{todaySchedules.map((item) => (
							<article
								key={item.id}
								className="rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4 space-y-2"
							>
								<div className="flex flex-wrap items-center justify-between gap-2">
									<span className="inline-flex items-center gap-1 rounded-lg border border-[var(--chip-line)] bg-white px-2.5 py-0.5 text-xs font-bold text-[var(--lagoon-deep)]">
										<Clock className="h-3.5 w-3.5" />
										{formatScheduleTimeLabel(item)}
									</span>
									{item.isTeacherOverride ? (
										<span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
											Pengganti
										</span>
									) : (
										<span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
											Utama
										</span>
									)}
								</div>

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
							</article>
						))}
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
