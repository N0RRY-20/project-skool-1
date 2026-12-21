import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router";
import {
	ArrowLeft,
	ArrowRight,
	BookOpen,
	CalendarCheck2,
	CalendarDays,
	CheckCircle2,
	ClipboardList,
	GraduationCap,
	Layers,
	ShieldCheck,
	UserCog,
	Users,
} from "lucide-react";
import { DEFAULT_KKM } from "#/constants";
import { countClassesSummaryFn } from "#/servers/classes.functions";
import { countSchedulesSummaryFn } from "#/servers/schedules.functions";
import { countStudentsSummaryFn } from "#/servers/students.functions";
import { countSubjectsFn } from "#/servers/subjects.functions";
import { countTeachersSummaryFn } from "#/servers/teachers.functions";
import { countTeachingSessionsSummaryFn } from "#/servers/teaching-sessions.functions";

const adminLayoutApi = getRouteApi("/admin");

export const Route = createFileRoute("/admin/dashboard/")({
	loader: async () => {
		const [
			totalSubjects,
			classSummary,
			studentSummary,
			teacherSummary,
			scheduleSummary,
			sessionSummary,
		] = await Promise.all([
			countSubjectsFn(),
			countClassesSummaryFn(),
			countStudentsSummaryFn(),
			countTeachersSummaryFn(),
			countSchedulesSummaryFn(),
			countTeachingSessionsSummaryFn(),
		]);
		return {
			totalSubjects,
			classSummary,
			studentSummary,
			teacherSummary,
			scheduleSummary,
			sessionSummary,
		};
	},
	head: () => ({
		meta: [
			{
				title: "Dashboard Admin — Asisten Guru",
			},
		],
	}),
	component: AdminDashboardPage,
});

function AdminDashboardPage() {
	const { activeTerm, totalTerms } = adminLayoutApi.useLoaderData();
	const {
		totalSubjects,
		classSummary,
		studentSummary,
		teacherSummary,
		scheduleSummary,
		sessionSummary,
	} = Route.useLoaderData();

	return (
		<div className="space-y-6 rise-in">
			<section className="island-shell rounded-2xl p-6 sm:p-8">
				<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-2">
						<span className="island-kicker inline-flex items-center gap-1.5">
							<ClipboardList className="h-3.5 w-3.5" />
							Dashboard Admin
						</span>
						<h1 className="display-title text-2xl sm:text-3xl font-bold text-[var(--sea-ink)]">
							Selamat Datang di Dashboard Admin
						</h1>
						<p className="text-sm sm:text-base text-[var(--sea-ink-soft)]">
							Kelola fondasi akademik sekolah mulai dari tahun ajaran aktif,
							mata pelajaran, kelas, santri, akun guru, hingga jadwal mengajar
							anti-bentrok.
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-2.5 self-start">
						<Link
							to="/admin/schedules"
							className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 py-2.5 text-sm font-semibold !text-white no-underline shadow-sm hover:bg-[#246f76]"
						>
							<CalendarDays className="h-4 w-4 text-white" />
							<span className="text-white">Jadwal Mapel</span>
							<ArrowRight className="h-4 w-4 text-white" />
						</Link>

						<Link
							to="/admin/sessions"
							className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
						>
							<ClipboardList className="h-4 w-4 text-[var(--lagoon-deep)]" />
							<span className="text-[var(--sea-ink)]">Jurnal Mengajar</span>
						</Link>

						<Link
							to="/admin/teachers"
							className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
						>
							<UserCog className="h-4 w-4 text-[var(--lagoon-deep)]" />
							<span className="text-[var(--sea-ink)]">Akun Guru</span>
						</Link>

						<Link
							to="/admin/terms"
							className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
						>
							<CalendarCheck2 className="h-4 w-4 text-[var(--lagoon-deep)]" />
							<span className="text-[var(--sea-ink)]">Semester &amp; KKM</span>
						</Link>

						<Link
							to="/admin/subjects"
							className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
						>
							<BookOpen className="h-4 w-4 text-[var(--lagoon-deep)]" />
							<span className="text-[var(--sea-ink)]">Mata Pelajaran</span>
						</Link>

						<Link
							to="/admin/classes"
							className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
						>
							<GraduationCap className="h-4 w-4 text-[var(--lagoon-deep)]" />
							<span className="text-[var(--sea-ink)]">Kelas</span>
						</Link>

						<Link
							to="/admin/students"
							className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
						>
							<Users className="h-4 w-4 text-[var(--lagoon-deep)]" />
							<span className="text-[var(--sea-ink)]">Data Santri</span>
						</Link>

						<Link
							to="/guru/dashboard"
							className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--lagoon-deep)] no-underline hover:bg-[var(--link-bg-hover)]"
						>
							<span>Buka Area Guru</span>
							<ArrowRight className="h-4 w-4" />
						</Link>

						<Link
							to="/"
							className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
						>
							<ArrowLeft className="h-4 w-4 text-[var(--lagoon-deep)]" />
							<span className="text-[var(--sea-ink)]">Beranda</span>
						</Link>
					</div>
				</div>
			</section>

			<section
				aria-label="Ringkasan Fondasi Sekolah"
				className="grid gap-4 sm:grid-cols-2"
			>
				<article className="feature-card rounded-2xl border border-[var(--line)] p-5 space-y-2.5">
					<div className="flex items-center justify-between gap-3">
						<span className="text-xs font-bold uppercase tracking-wider text-[var(--kicker)]">
							Semester Aktif
						</span>
						<span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] text-[var(--palm)]">
							<CalendarCheck2 className="h-4 w-4" />
						</span>
					</div>
					<p className="text-xl font-bold text-[var(--sea-ink)]">
						{activeTerm ? activeTerm.name : "Belum Diatur"}
					</p>
					<p className="text-sm text-[var(--sea-ink-soft)]">
						{activeTerm
							? "Seluruh kelas baru pada periode ini akan terikat ke semester aktif."
							: "Tambahkan dan aktifkan satu tahun ajaran di menu Tahun Ajaran & KKM."}
					</p>
				</article>

				<article className="feature-card rounded-2xl border border-[var(--line)] p-5 space-y-2.5">
					<div className="flex items-center justify-between gap-3">
						<span className="text-xs font-bold uppercase tracking-wider text-[var(--kicker)]">
							KKM Default
						</span>
						<span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] text-[var(--lagoon-deep)]">
							<ShieldCheck className="h-4 w-4" />
						</span>
					</div>
					<p className="text-xl font-bold text-[var(--sea-ink)]">
						{activeTerm ? activeTerm.kkmDefault : DEFAULT_KKM}
					</p>
					<p className="text-sm text-[var(--sea-ink-soft)]">
						{activeTerm
							? `Batas nilai tuntas untuk semester ${activeTerm.name}.`
							: `Standar default sistem adalah ${DEFAULT_KKM} (dapat disesuaikan per semester).`}
					</p>
				</article>

				<article className="feature-card rounded-2xl border border-[var(--line)] p-5 space-y-2.5">
					<div className="flex items-center justify-between gap-3">
						<span className="text-xs font-bold uppercase tracking-wider text-[var(--kicker)]">
							Total Tahun Ajaran
						</span>
						<span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] text-[var(--lagoon-deep)]">
							<Layers className="h-4 w-4" />
						</span>
					</div>
					<p className="text-xl font-bold text-[var(--sea-ink)]">
						{totalTerms} Semester
					</p>
					<p className="text-sm text-[var(--sea-ink-soft)]">
						Histori semester lama tetap tersimpan aman saat berpindah ke
						semester baru.
					</p>
				</article>

				<article className="feature-card rounded-2xl border border-[var(--line)] p-5 space-y-2.5">
					<div className="flex items-center justify-between gap-3">
						<span className="text-xs font-bold uppercase tracking-wider text-[var(--kicker)]">
							Mata Pelajaran
						</span>
						<span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] text-[var(--lagoon-deep)]">
							<BookOpen className="h-4 w-4" />
						</span>
					</div>
					<p className="text-xl font-bold text-[var(--sea-ink)]">
						{totalSubjects} Mapel
					</p>
					<p className="text-sm text-[var(--sea-ink-soft)]">
						<Link
							to="/admin/subjects"
							className="font-semibold text-[var(--lagoon-deep)] hover:underline"
						>
							{totalSubjects > 0
								? "Kelola daftar mata pelajaran →"
								: "Tambah mata pelajaran pertama →"}
						</Link>
					</p>
				</article>

				<article className="feature-card rounded-2xl border border-[var(--line)] p-5 space-y-2.5">
					<div className="flex items-center justify-between gap-3">
						<span className="text-xs font-bold uppercase tracking-wider text-[var(--kicker)]">
							Kelas Mengajar
						</span>
						<span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] text-[var(--lagoon-deep)]">
							<GraduationCap className="h-4 w-4" />
						</span>
					</div>
					<p className="text-xl font-bold text-[var(--sea-ink)]">
						{classSummary.totalClasses} Kelas
					</p>
					<p className="text-sm text-[var(--sea-ink-soft)]">
						<Link
							to="/admin/classes"
							className="font-semibold text-[var(--lagoon-deep)] hover:underline"
						>
							{classSummary.totalClasses > 0
								? `${classSummary.activeTermClasses} aktif di semester berjalan →`
								: "Buka kelas mengajar pertama →"}
						</Link>
					</p>
				</article>

				<article className="feature-card rounded-2xl border border-[var(--line)] p-5 space-y-2.5">
					<div className="flex items-center justify-between gap-3">
						<span className="text-xs font-bold uppercase tracking-wider text-[var(--kicker)]">
							Data Santri
						</span>
						<span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] text-[var(--lagoon-deep)]">
							<Users className="h-4 w-4" />
						</span>
					</div>
					<p className="text-xl font-bold text-[var(--sea-ink)]">
						{studentSummary.totalStudents} Santri
					</p>
					<p className="text-sm text-[var(--sea-ink-soft)]">
						<Link
							to="/admin/students"
							className="font-semibold text-[var(--lagoon-deep)] hover:underline"
						>
							{studentSummary.totalStudents > 0
								? `${studentSummary.maleStudents} Putra / ${studentSummary.femaleStudents} Putri${studentSummary.maLoncatanStudents > 0 ? ` (${studentSummary.maLoncatanStudents} MA Loncatan)` : ""} →`
								: "Tambahkan data santri pertama →"}
						</Link>
					</p>
				</article>

				<article className="feature-card rounded-2xl border border-[var(--line)] p-5 space-y-2.5">
					<div className="flex items-center justify-between gap-3">
						<span className="text-xs font-bold uppercase tracking-wider text-[var(--kicker)]">
							Akun Guru &amp; Admin
						</span>
						<span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] text-[var(--lagoon-deep)]">
							<UserCog className="h-4 w-4" />
						</span>
					</div>
					<p className="text-xl font-bold text-[var(--sea-ink)]">
						{teacherSummary.activeTeachers} Pengampu Aktif
					</p>
					<p className="text-sm text-[var(--sea-ink-soft)]">
						<Link
							to="/admin/teachers"
							className="font-semibold text-[var(--lagoon-deep)] hover:underline"
						>
							{teacherSummary.totalAccounts} total akun (
							{teacherSummary.adminAccounts} Admin
							{teacherSummary.inactiveAccounts > 0
								? `, ${teacherSummary.inactiveAccounts} nonaktif`
								: ""}
							) →
						</Link>
					</p>
				</article>

				<article className="feature-card rounded-2xl border border-[var(--line)] p-5 space-y-2.5">
					<div className="flex items-center justify-between gap-3">
						<span className="text-xs font-bold uppercase tracking-wider text-[var(--kicker)]">
							Jadwal Mapel
						</span>
						<span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] text-[var(--palm)]">
							<CalendarDays className="h-4 w-4" />
						</span>
					</div>
					<p className="text-xl font-bold text-[var(--sea-ink)]">
						{scheduleSummary.activeTermSchedules} Slot Aktif
					</p>
					<p className="text-sm text-[var(--sea-ink-soft)]">
						<Link
							to="/admin/schedules"
							className="font-semibold text-[var(--lagoon-deep)] hover:underline"
						>
							{scheduleSummary.totalSchedules > 0
								? `${scheduleSummary.totalSchedules} total slot jadwal mingguan →`
								: "Susun jadwal pelajaran pertama →"}
						</Link>
					</p>
				</article>

				<article className="feature-card rounded-2xl border border-[var(--line)] p-5 space-y-2.5">
					<div className="flex items-center justify-between gap-3">
						<span className="text-xs font-bold uppercase tracking-wider text-[var(--kicker)]">
							Pertemuan Mengajar
						</span>
						<span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] text-[var(--lagoon-deep)]">
							<ClipboardList className="h-4 w-4" />
						</span>
					</div>
					<p className="text-xl font-bold text-[var(--sea-ink)]">
						{sessionSummary.activeTermSessions} Sesi Aktif
					</p>
					<p className="text-sm text-[var(--sea-ink-soft)]">
						<Link
							to="/admin/sessions"
							className="font-semibold text-[var(--lagoon-deep)] hover:underline"
						>
							{sessionSummary.totalSessions > 0
								? `${sessionSummary.approvedSessions} disahkan dari ${sessionSummary.totalSessions} total jurnal →`
								: "Pantau jurnal pertemuan guru →"}
						</Link>
					</p>
				</article>

				<article className="feature-card rounded-2xl border border-[var(--line)] p-5 space-y-2.5">
					<div className="flex items-center justify-between gap-3">
						<span className="text-xs font-bold uppercase tracking-wider text-[var(--kicker)]">
							Status Fondasi
						</span>
						<span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] text-[var(--palm)]">
							<CheckCircle2 className="h-4 w-4" />
						</span>
					</div>
					<p className="text-xl font-bold text-[var(--sea-ink)]">
						{!activeTerm
							? "Perlu Setup Semester Aktif"
							: totalSubjects === 0
								? "Perlu Data Mata Pelajaran"
								: classSummary.totalClasses === 0
									? "Perlu Data Kelas"
									: studentSummary.totalStudents === 0
										? "Perlu Data Master Santri"
										: scheduleSummary.activeTermSchedules === 0
											? "Siap Menyusun Jadwal Mapel"
											: "Fondasi Induk & Jadwal Siap Digunakan"}
					</p>
					<p className="text-sm text-[var(--sea-ink-soft)]">
						{!activeTerm ? (
							<Link
								to="/admin/terms"
								className="font-semibold text-[var(--lagoon-deep)] hover:underline"
							>
								Buat dan aktifkan tahun ajaran pertama →
							</Link>
						) : totalSubjects === 0 ? (
							<Link
								to="/admin/subjects"
								className="font-semibold text-[var(--lagoon-deep)] hover:underline"
							>
								Daftarkan mata pelajaran sebelum membuat kelas →
							</Link>
						) : classSummary.totalClasses === 0 ? (
							<Link
								to="/admin/classes"
								className="font-semibold text-[var(--lagoon-deep)] hover:underline"
							>
								Buat kelas pertama untuk semester berjalan →
							</Link>
						) : studentSummary.totalStudents === 0 ? (
							<Link
								to="/admin/students"
								className="font-semibold text-[var(--lagoon-deep)] hover:underline"
							>
								Daftarkan data santri sebelum menyusun anggota kelas →
							</Link>
						) : scheduleSummary.activeTermSchedules === 0 ? (
							<Link
								to="/admin/schedules"
								className="font-semibold text-[var(--lagoon-deep)] hover:underline"
							>
								Tetapkan guru pengampu dan susun jadwal anti-bentrok →
							</Link>
						) : (
							<>
								Semester aktif, {totalSubjects} mapel,{" "}
								{classSummary.totalClasses} kelas,{" "}
								{studentSummary.totalStudents} santri,{" "}
								{teacherSummary.activeTeachers} pengampu aktif, dan{" "}
								{scheduleSummary.activeTermSchedules} slot jadwal siap digunakan
								oleh guru.
							</>
						)}
					</p>
				</article>
			</section>
		</div>
	);
}
