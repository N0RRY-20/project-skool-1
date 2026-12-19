import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import {
	ArrowLeft,
	BookOpen,
	CalendarRange,
	CheckCircle2,
	GraduationCap,
	LayoutDashboard,
	Mic,
	UserRound,
	Users,
} from "lucide-react";
import { RouteErrorFallback } from "#/components/route-error-fallback";
import { getActiveAcademicTermFn } from "#/utils/academic-terms.functions";

export const Route = createFileRoute("/_user")({
	loader: () => getActiveAcademicTermFn(),
	head: () => ({
		meta: [
			{
				title: "Area Guru — Asisten Guru",
			},
		],
	}),
	errorComponent: ({ error, reset }) => (
		<div className="page-wrap py-10">
			<RouteErrorFallback error={error} reset={reset} />
		</div>
	),
	component: UserLayout,
});

const NAV_ITEMS = [
	{
		to: "/dashboard",
		label: "Dashboard",
		icon: LayoutDashboard,
	},
	{
		to: "/terms",
		label: "Tahun Ajaran & KKM",
		icon: CalendarRange,
	},
	{
		to: "/subjects",
		label: "Mata Pelajaran",
		icon: BookOpen,
	},
	{
		to: "/classes",
		label: "Manajemen Kelas",
		icon: GraduationCap,
	},
	{
		to: "/students",
		label: "Data Santri",
		icon: Users,
	},
] as const;

function UserLayout() {
	const { activeTerm } = Route.useLoaderData();

	return (
		<div className="min-h-screen flex flex-col">
			<header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--header-bg)] backdrop-blur-md">
				<div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
					<div className="flex items-center gap-3">
						<Link
							to="/"
							className="inline-flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
						>
							<ArrowLeft className="h-3.5 w-3.5 text-[var(--lagoon-deep)]" />
							<span className="text-[var(--sea-ink)]">Beranda</span>
						</Link>

						<div className="flex items-center gap-2">
							<span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--lagoon-deep)] text-white">
								<Mic className="h-4 w-4 text-white" />
							</span>
							<div className="leading-tight">
								<p className="text-sm font-bold text-[var(--sea-ink)]">
									Area Kerja Guru
								</p>
								<p className="text-[11px] text-[var(--sea-ink-soft)]">
									Fondasi Akademik Sekolah
								</p>
							</div>
						</div>
					</div>

					<div className="flex items-center gap-2.5">
						<Link
							to="/terms"
							className="hidden sm:inline-flex items-center gap-2 rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
						>
							{activeTerm ? (
								<>
									<CheckCircle2 className="h-3.5 w-3.5 text-[var(--palm)]" />
									<span className="text-[var(--sea-ink)]">
										{activeTerm.name} &bull; KKM {activeTerm.kkmDefault}
									</span>
								</>
							) : (
								<>
									<CalendarRange className="h-3.5 w-3.5 text-amber-600" />
									<span className="text-amber-800">
										Belum ada semester aktif
									</span>
								</>
							)}
						</Link>

						<div className="flex items-center gap-2 rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)]">
							<UserRound className="h-3.5 w-3.5 text-[var(--palm)]" />
							<span>Akun Guru</span>
						</div>
					</div>
				</div>
			</header>

			<div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:px-8">
				<aside
					aria-label="Navigasi Area Guru"
					className="w-full shrink-0 lg:w-64"
				>
					<div className="island-shell rounded-2xl p-4 space-y-4">
						<div className="px-2">
							<p className="island-kicker">Navigasi</p>
						</div>

						<nav className="flex flex-row gap-2 overflow-x-auto lg:flex-col">
							{NAV_ITEMS.map((item) => {
								const Icon = item.icon;
								return (
									<Link
										key={item.to}
										to={item.to}
										activeOptions={{ exact: item.to !== "/classes" }}
										activeProps={{
											className:
												"bg-[var(--lagoon-deep)] !text-white shadow-sm",
										}}
										inactiveProps={{
											className:
												"text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)]",
										}}
										className="inline-flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold no-underline transition-colors"
									>
										{({ isActive }) => (
											<>
												<Icon
													className={`h-4 w-4 ${isActive ? "text-white" : "text-[var(--lagoon-deep)]"}`}
												/>
												<span
													className={
														isActive ? "text-white" : "text-[var(--sea-ink)]"
													}
												>
													{item.label}
												</span>
											</>
										)}
									</Link>
								);
							})}
						</nav>

						<div className="rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] p-3 space-y-1.5 text-xs">
							<p className="font-bold text-[var(--sea-ink)]">
								Semester Berjalan
							</p>
							{activeTerm ? (
								<div className="space-y-0.5 text-[var(--sea-ink-soft)]">
									<p className="font-semibold text-[var(--palm)]">
										{activeTerm.name}
									</p>
									<p>KKM Default: {activeTerm.kkmDefault}</p>
								</div>
							) : (
								<p className="text-[var(--sea-ink-soft)]">
									Atur tahun ajaran dan semester aktif di menu{" "}
									<Link to="/terms" className="font-semibold underline">
										Tahun Ajaran &amp; KKM
									</Link>
									.
								</p>
							)}
						</div>
					</div>
				</aside>

				<main className="min-w-0 flex-1">
					<Outlet />
				</main>
			</div>
		</div>
	);
}
