import {
	createFileRoute,
	Link,
	Outlet,
	redirect,
	useNavigate,
	useRouter,
} from "@tanstack/react-router";
import {
	ArrowLeft,
	BookOpen,
	CalendarDays,
	CalendarRange,
	CheckCircle2,
	ClipboardList,
	GraduationCap,
	LayoutDashboard,
	LogOut,
	Mic,
	ShieldCheck,
	UserCog,
	Users,
} from "lucide-react";
import { useState } from "react";
import { RouteErrorFallback } from "#/components/route-error-fallback";
import { signOut } from "#/lib/auth-client";
import {
	formatRoleBadgeLabel,
	isAdminRole,
	isTeacherRole,
} from "#/lib/auth-role";
import { getActiveAcademicTermFn } from "#/servers/academic-terms.functions";
import { getSessionFn } from "#/servers/auth.functions";

export const Route = createFileRoute("/admin")({
	beforeLoad: async ({ location }) => {
		const session = await getSessionFn();

		if (!session?.user) {
			throw redirect({
				to: "/login",
				search: {
					redirect: location.pathname,
				},
			});
		}

		if (session.user.banned) {
			throw redirect({
				to: "/login",
				search: {
					reason: "admin-only",
				},
			});
		}

		if (!isAdminRole(session.user.role)) {
			if (isTeacherRole(session.user.role)) {
				throw redirect({
					to: "/guru/dashboard",
				});
			}

			throw redirect({
				to: "/login",
				search: {
					reason: "admin-only",
				},
			});
		}

		return { session };
	},
	loader: () => getActiveAcademicTermFn(),
	head: () => ({
		meta: [
			{
				title: "Area Admin — Asisten Guru",
			},
		],
	}),
	errorComponent: ({ error, reset }) => (
		<div className="page-wrap py-10">
			<RouteErrorFallback error={error} reset={reset} />
		</div>
	),
	component: AdminLayout,
});

const NAV_ITEMS = [
	{
		to: "/admin/dashboard",
		label: "Dashboard",
		icon: LayoutDashboard,
	},
	{
		to: "/admin/terms",
		label: "Tahun Ajaran & KKM",
		icon: CalendarRange,
	},
	{
		to: "/admin/subjects",
		label: "Mata Pelajaran",
		icon: BookOpen,
	},
	{
		to: "/admin/classes",
		label: "Manajemen Kelas",
		icon: GraduationCap,
	},
	{
		to: "/admin/students",
		label: "Data Santri",
		icon: Users,
	},
	{
		to: "/admin/teachers",
		label: "Akun Guru",
		icon: UserCog,
	},
	{
		to: "/admin/schedules",
		label: "Jadwal Mapel",
		icon: CalendarDays,
	},
	{
		to: "/admin/sessions",
		label: "Jurnal Mengajar",
		icon: ClipboardList,
	},
] as const;

function AdminLayout() {
	const { activeTerm } = Route.useLoaderData();
	const { session } = Route.useRouteContext();
	const router = useRouter();
	const navigate = useNavigate();
	const [isSigningOut, setIsSigningOut] = useState(false);

	async function handleSignOut() {
		setIsSigningOut(true);
		try {
			await signOut();
			await router.invalidate();
			await navigate({ to: "/login" });
		} finally {
			setIsSigningOut(false);
		}
	}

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
									Area Admin
								</p>
								<p className="text-[11px] text-[var(--sea-ink-soft)]">
									Fondasi Akademik Sekolah
								</p>
							</div>
						</div>
					</div>

					<div className="flex items-center gap-2.5">
						<Link
							to="/admin/terms"
							className="hidden xl:inline-flex items-center gap-2 rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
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

						<Link
							to="/guru/dashboard"
							className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--lagoon-deep)] no-underline hover:bg-[var(--link-bg-hover)]"
						>
							<CalendarDays className="h-3.5 w-3.5" />
							<span>Area Guru</span>
						</Link>

						<div className="flex items-center gap-2 rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)]">
							<ShieldCheck className="h-3.5 w-3.5 text-[var(--palm)]" />
							<span className="max-w-36 truncate">{session.user.name}</span>
							<span className="rounded-full bg-[var(--palm)]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--palm)]">
								{formatRoleBadgeLabel(session.user.role)}
							</span>
						</div>

						<button
							type="button"
							onClick={handleSignOut}
							disabled={isSigningOut}
							className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)] disabled:opacity-60 cursor-pointer"
						>
							<LogOut className="h-3.5 w-3.5 text-[var(--lagoon-deep)]" />
							<span>{isSigningOut ? "Keluar..." : "Keluar"}</span>
						</button>
					</div>
				</div>
			</header>

			<div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:px-8">
				<aside
					aria-label="Navigasi Area Admin"
					className="w-full shrink-0 lg:w-64"
				>
					<div className="island-shell rounded-2xl p-4 space-y-4">
						<div className="px-2">
							<p className="island-kicker">Navigasi Admin</p>
						</div>

						<nav className="flex flex-row gap-2 overflow-x-auto lg:flex-col">
							{NAV_ITEMS.map((item) => {
								const Icon = item.icon;
								return (
									<Link
										key={item.to}
										to={item.to}
										activeOptions={{ exact: item.to !== "/admin/classes" }}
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

						<div className="rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] p-3 space-y-1.5 text-xs sm:hidden">
							<Link
								to="/guru/dashboard"
								className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-white px-3 py-2 font-semibold text-[var(--lagoon-deep)] no-underline border border-[var(--line)]"
							>
								<CalendarDays className="h-3.5 w-3.5" />
								<span>Buka Area Guru</span>
							</Link>
						</div>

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
									<Link to="/admin/terms" className="font-semibold underline">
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
