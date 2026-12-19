import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router";
import {
	ArrowLeft,
	ArrowRight,
	BookOpen,
	CalendarCheck2,
	CheckCircle2,
	ClipboardList,
	GraduationCap,
	Layers,
	ShieldCheck,
	Users,
} from "lucide-react";
import { DEFAULT_KKM } from "#/constants";
import { countClassesSummaryFn } from "#/utils/classes.functions";
import { countStudentsSummaryFn } from "#/utils/students.functions";
import { countSubjectsFn } from "#/utils/subjects.functions";

const userLayoutApi = getRouteApi("/_user");

export const Route = createFileRoute("/_user/dashboard/")({
	loader: async () => {
		const [totalSubjects, classSummary, studentSummary] = await Promise.all([
			countSubjectsFn(),
			countClassesSummaryFn(),
			countStudentsSummaryFn(),
		]);
		return { totalSubjects, classSummary, studentSummary };
	},
	head: () => ({
		meta: [
			{
				title: "Dashboard Guru — Asisten Guru",
			},
		],
	}),
	component: UserDashboardPage,
});

function UserDashboardPage() {
	const { activeTerm, totalTerms } = userLayoutApi.useLoaderData();
	const { totalSubjects, classSummary, studentSummary } = Route.useLoaderData();

	return (
		<div className="space-y-6 rise-in">
			<section className="island-shell rounded-2xl p-6 sm:p-8">
				<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-2">
						<span className="island-kicker inline-flex items-center gap-1.5">
							<ClipboardList className="h-3.5 w-3.5" />
							Dashboard Utama
						</span>
						<h1 className="display-title text-2xl sm:text-3xl font-bold text-[var(--sea-ink)]">
							Selamat Datang di Dashboard Guru
						</h1>
						<p className="text-sm sm:text-base text-[var(--sea-ink-soft)]">
							Kelola fondasi akademik sekolah mulai dari tahun ajaran aktif dan
							batas ketuntasan (KKM) sebelum menambahkan mata pelajaran, kelas,
							dan daftar santri.
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-2.5 self-start">
						<Link
							to="/terms"
							className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 py-2.5 text-sm font-semibold !text-white no-underline shadow-sm hover:bg-[#246f76]"
						>
							<span className="text-white">Atur Semester &amp; KKM</span>
							<ArrowRight className="h-4 w-4 text-white" />
						</Link>

						<Link
							to="/subjects"
							className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
						>
							<BookOpen className="h-4 w-4 text-[var(--lagoon-deep)]" />
							<span className="text-[var(--sea-ink)]">Mata Pelajaran</span>
						</Link>

						<Link
							to="/classes"
							className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
						>
							<GraduationCap className="h-4 w-4 text-[var(--lagoon-deep)]" />
							<span className="text-[var(--sea-ink)]">Kelas</span>
						</Link>

						<Link
							to="/students"
							className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
						>
							<Users className="h-4 w-4 text-[var(--lagoon-deep)]" />
							<span className="text-[var(--sea-ink)]">Data Santri</span>
						</Link>

						<Link
							to="/"
							className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
						>
							<ArrowLeft className="h-4 w-4 text-[var(--lagoon-deep)]" />
							<span className="text-[var(--sea-ink)]">Welcome</span>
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
						{totalSubjects > 0 ? (
							<Link
								to="/subjects"
								className="font-semibold text-[var(--lagoon-deep)] hover:underline"
							>
								Kelola daftar mata pelajaran &rarr;
							</Link>
						) : (
							<Link
								to="/subjects"
								className="font-semibold text-[var(--lagoon-deep)] hover:underline"
							>
								Tambah mata pelajaran pertama &rarr;
							</Link>
						)}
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
						{classSummary.totalClasses > 0 ? (
							<Link
								to="/classes"
								className="font-semibold text-[var(--lagoon-deep)] hover:underline"
							>
								{classSummary.activeTermClasses} aktif di semester berjalan
								&rarr;
							</Link>
						) : (
							<Link
								to="/classes"
								className="font-semibold text-[var(--lagoon-deep)] hover:underline"
							>
								Buka kelas mengajar pertama &rarr;
							</Link>
						)}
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
						{studentSummary.totalStudents > 0 ? (
							<Link
								to="/students"
								className="font-semibold text-[var(--lagoon-deep)] hover:underline"
							>
								{studentSummary.maleStudents} Putra /{" "}
								{studentSummary.femaleStudents} Putri
								{studentSummary.maLoncatanStudents > 0
									? ` (${studentSummary.maLoncatanStudents} MA Loncatan)`
									: ""}{" "}
								&rarr;
							</Link>
						) : (
							<Link
								to="/students"
								className="font-semibold text-[var(--lagoon-deep)] hover:underline"
							>
								Tambahkan data santri pertama &rarr;
							</Link>
						)}
					</p>
				</article>

				<article className="feature-card rounded-2xl border border-[var(--line)] p-5 space-y-2.5 sm:col-span-2">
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
										: "Fondasi Induk Sekolah Lengkap"}
					</p>
					<p className="text-sm text-[var(--sea-ink-soft)]">
						{!activeTerm ? (
							<Link
								to="/terms"
								className="font-semibold text-[var(--lagoon-deep)] hover:underline"
							>
								Buat dan aktifkan tahun ajaran pertama &rarr;
							</Link>
						) : totalSubjects === 0 ? (
							<Link
								to="/subjects"
								className="font-semibold text-[var(--lagoon-deep)] hover:underline"
							>
								Daftarkan mata pelajaran sebelum membuat kelas &rarr;
							</Link>
						) : classSummary.totalClasses === 0 ? (
							<Link
								to="/classes"
								className="font-semibold text-[var(--lagoon-deep)] hover:underline"
							>
								Buat kelas pertama untuk semester berjalan &rarr;
							</Link>
						) : studentSummary.totalStudents === 0 ? (
							<Link
								to="/students"
								className="font-semibold text-[var(--lagoon-deep)] hover:underline"
							>
								Daftarkan data santri sebelum menyusun anggota kelas &rarr;
							</Link>
						) : (
							<>
								Semester aktif, {totalSubjects} mapel,{" "}
								{classSummary.totalClasses} kelas, dan{" "}
								{studentSummary.totalStudents} santri siap disambungkan ke
								anggota kelas/rombel.
							</>
						)}
					</p>
				</article>
			</section>
		</div>
	);
}
