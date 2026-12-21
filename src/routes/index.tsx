import { createFileRoute, Link } from "@tanstack/react-router";
import {
	ArrowRight,
	BookOpenCheck,
	CalendarDays,
	ClipboardCheck,
	LayoutDashboard,
	LogIn,
	Mic,
	ShieldCheck,
} from "lucide-react";
import { isAdminRole, isTeacherRole } from "#/lib/auth-role";
import { getSessionFn } from "#/servers/auth.functions";

export const Route = createFileRoute("/")({
	beforeLoad: async () => {
		const session = await getSessionFn();
		return { session };
	},
	head: () => ({
		meta: [
			{
				title: "Asisten Guru — Selamat Datang",
			},
		],
	}),
	component: HomePage,
});

const HIGHLIGHTS = [
	{
		title: "Rekam Mengajar Berbasis Suara",
		description:
			"Catat suasana kelas, kehadiran santri, dan materi ajar langsung dari rekaman suara tanpa formulir berulang.",
		icon: Mic,
	},
	{
		title: "Tinjauan Absensi & Adab Terbukti",
		description:
			"Setiap catatan kehadiran dan akhlak dilengkapi kutipan serta penanda waktu rekaman untuk verifikasi cepat.",
		icon: ClipboardCheck,
	},
	{
		title: "Materi ke Bank Soal & Nilai",
		description:
			"Hubungkan deskripsi materi pertemuan langsung menjadi draf bank soal, kisi-kisi, hingga rekap rapor.",
		icon: BookOpenCheck,
	},
] as const;

function HomePage() {
	const { session } = Route.useRouteContext();
	const user = session?.user && !session.user.banned ? session.user : null;
	const userIsAdmin = user ? isAdminRole(user.role) : false;
	const userIsTeacherOnly = user
		? !userIsAdmin && isTeacherRole(user.role)
		: false;

	return (
		<div className="min-h-screen flex flex-col">
			<header className="border-b border-[var(--line)] bg-[var(--header-bg)] backdrop-blur-md sticky top-0 z-20">
				<div className="page-wrap h-16 flex items-center justify-between gap-4">
					<Link
						to="/"
						className="flex items-center gap-2.5 no-underline text-[var(--sea-ink)] hover:text-[var(--sea-ink)]"
					>
						<span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--lagoon-deep)] text-white shadow-sm">
							<Mic className="h-4 w-4 text-white" />
						</span>
						<span className="font-bold tracking-tight text-[var(--sea-ink)]">
							Asisten Guru
						</span>
					</Link>

					<nav className="flex items-center gap-2.5 text-sm font-semibold">
						{userIsAdmin ? (
							<>
								<Link
									to="/guru/dashboard"
									className="hidden sm:inline-flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-4 py-2 text-sm font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
								>
									<CalendarDays className="h-4 w-4 text-[var(--lagoon-deep)]" />
									<span>Area Guru</span>
								</Link>
								<Link
									to="/admin/dashboard"
									className="inline-flex items-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 py-2 text-sm font-semibold !text-white no-underline shadow-sm hover:bg-[#246f76]"
								>
									<LayoutDashboard className="h-4 w-4 text-white" />
									<span className="text-white">Area Admin</span>
								</Link>
							</>
						) : userIsTeacherOnly ? (
							<Link
								to="/guru/dashboard"
								className="inline-flex items-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 py-2 text-sm font-semibold !text-white no-underline shadow-sm hover:bg-[#246f76]"
							>
								<CalendarDays className="h-4 w-4 text-white" />
								<span className="text-white">Area Guru</span>
							</Link>
						) : (
							<Link
								to="/login"
								className="inline-flex items-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 py-2 text-sm font-semibold !text-white no-underline shadow-sm hover:bg-[#246f76]"
							>
								<LogIn className="h-4 w-4 text-white" />
								<span className="text-white">Masuk</span>
							</Link>
						)}
					</nav>
				</div>
			</header>

			<main className="page-wrap flex-1 py-12 sm:py-16 space-y-10">
				<section className="island-shell rise-in rounded-3xl p-8 sm:p-12">
					<div className="max-w-2xl space-y-5">
						<span className="island-kicker inline-flex items-center gap-2 rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3.5 py-1.5">
							<ShieldCheck className="h-3.5 w-3.5 text-[var(--palm)]" />
							Voice-First Teacher Assistant
						</span>

						<h1 className="display-title text-3xl sm:text-5xl font-bold tracking-tight text-[var(--sea-ink)] leading-tight">
							Selamat Datang di Ruang Kerja Asisten Guru
						</h1>

						<p className="text-base sm:text-lg leading-relaxed text-[var(--sea-ink-soft)]">
							Fokus mengajar dan membina adab santri di kelas. Kelola fondasi
							akademik, jadwal mengajar anti-bentrok, absensi, hingga persiapan
							evaluasi secara terstruktur dan terpisah rapi antara Area Admin
							dan Area Guru.
						</p>

						<div className="pt-2 flex flex-wrap items-center gap-3">
							{userIsAdmin ? (
								<>
									<Link
										to="/admin/dashboard"
										className="inline-flex items-center gap-2.5 rounded-2xl bg-[var(--lagoon-deep)] px-6 py-3.5 text-sm sm:text-base font-semibold !text-white no-underline shadow-md hover:bg-[#246f76] hover:-translate-y-0.5"
									>
										<span className="text-white">Masuk ke Area Admin</span>
										<ArrowRight className="h-4 w-4 text-white" />
									</Link>
									<Link
										to="/guru/dashboard"
										className="inline-flex items-center gap-2.5 rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] px-6 py-3.5 text-sm sm:text-base font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
									>
										<CalendarDays className="h-4 w-4 text-[var(--lagoon-deep)]" />
										<span>Buka Area Guru</span>
									</Link>
								</>
							) : userIsTeacherOnly ? (
								<Link
									to="/guru/dashboard"
									className="inline-flex items-center gap-2.5 rounded-2xl bg-[var(--lagoon-deep)] px-6 py-3.5 text-sm sm:text-base font-semibold !text-white no-underline shadow-md hover:bg-[#246f76] hover:-translate-y-0.5"
								>
									<span className="text-white">Masuk ke Area Guru</span>
									<ArrowRight className="h-4 w-4 text-white" />
								</Link>
							) : (
								<Link
									to="/login"
									className="inline-flex items-center gap-2.5 rounded-2xl bg-[var(--lagoon-deep)] px-6 py-3.5 text-sm sm:text-base font-semibold !text-white no-underline shadow-md hover:bg-[#246f76] hover:-translate-y-0.5"
								>
									<span className="text-white">Masuk ke Aplikasi</span>
									<ArrowRight className="h-4 w-4 text-white" />
								</Link>
							)}
						</div>
					</div>
				</section>

				<section aria-label="Fitur Utama" className="grid gap-5 md:grid-cols-3">
					{HIGHLIGHTS.map((item) => {
						const Icon = item.icon;
						return (
							<article
								key={item.title}
								className="feature-card rounded-2xl border border-[var(--line)] p-6 space-y-3"
							>
								<div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] text-[var(--lagoon-deep)]">
									<Icon className="h-5 w-5" />
								</div>
								<h2 className="text-base font-bold text-[var(--sea-ink)]">
									{item.title}
								</h2>
								<p className="text-sm leading-relaxed text-[var(--sea-ink-soft)]">
									{item.description}
								</p>
							</article>
						);
					})}
				</section>
			</main>

			<footer className="site-footer py-5">
				<div className="page-wrap flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--sea-ink-soft)]">
					<span>Asisten Guru Berbasis Suara &bull; Pintu Masuk Aplikasi</span>
					{userIsAdmin ? (
						<Link
							to="/admin/dashboard"
							className="font-semibold text-[var(--lagoon-deep)] hover:underline"
						>
							Buka /admin/dashboard
						</Link>
					) : userIsTeacherOnly ? (
						<Link
							to="/guru/dashboard"
							className="font-semibold text-[var(--lagoon-deep)] hover:underline"
						>
							Buka /guru/dashboard
						</Link>
					) : (
						<Link
							to="/login"
							className="font-semibold text-[var(--lagoon-deep)] hover:underline"
						>
							Masuk /login
						</Link>
					)}
				</div>
			</footer>
		</div>
	);
}
