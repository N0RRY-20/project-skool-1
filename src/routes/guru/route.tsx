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
	CalendarDays,
	CalendarRange,
	CheckCircle2,
	Clock,
	LayoutDashboard,
	LogOut,
	Mic,
	ShieldCheck,
	UserRound,
} from "lucide-react";
import { useState } from "react";
import { RouteErrorFallback } from "#/components/route-error-fallback";
import { signOut } from "#/lib/auth-client";
import {
	canAccessTeacherArea,
	formatRoleBadgeLabel,
	isAdminRole,
} from "#/lib/auth-role";
import { getActiveAcademicTermForStaffFn } from "#/utils/academic-terms.functions";
import { getSessionFn } from "#/utils/auth.functions";

export const Route = createFileRoute("/guru")({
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

		if (session.user.banned || !canAccessTeacherArea(session.user.role)) {
			throw redirect({
				to: "/login",
				search: {
					reason: "staff-only",
				},
			});
		}

		return { session };
	},
	loader: () => getActiveAcademicTermForStaffFn(),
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
	component: GuruLayout,
});

const GURU_NAV_ITEMS = [
	{
		to: "/guru/dashboard",
		label: "Dashboard Guru",
		icon: LayoutDashboard,
	},
	{
		to: "/guru/schedules",
		label: "Jadwal Mengajar",
		icon: CalendarDays,
	},
] as const;

function GuruLayout() {
	const { activeTerm } = Route.useLoaderData();
	const { session } = Route.useRouteContext();
	const router = useRouter();
	const navigate = useNavigate();
	const [isSigningOut, setIsSigningOut] = useState(false);

	const userIsAdmin = isAdminRole(session.user.role);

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
							<span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--palm)] text-white">
								<Mic className="h-4 w-4 text-white" />
							</span>
							<div className="leading-tight">
								<p className="text-sm font-bold text-[var(--sea-ink)]">
									Area Guru
								</p>
								<p className="text-[11px] text-[var(--sea-ink-soft)]">
									Jadwal &amp; Kelas Mengajar
								</p>
							</div>
						</div>
					</div>

					<div className="flex items-center gap-2.5">
						{activeTerm ? (
							<div className="hidden lg:inline-flex items-center gap-2 rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sea-ink)]">
								<CheckCircle2 className="h-3.5 w-3.5 text-[var(--palm)]" />
								<span>
									{activeTerm.name} &bull; KKM {activeTerm.kkmDefault}
								</span>
							</div>
						) : (
							<div className="hidden lg:inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-amber-800">
								<CalendarRange className="h-3.5 w-3.5" />
								<span>Belum ada semester aktif</span>
							</div>
						)}

						{userIsAdmin ? (
							<Link
								to="/admin/dashboard"
								className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--lagoon-deep)] no-underline hover:bg-[var(--link-bg-hover)]"
							>
								<ShieldCheck className="h-3.5 w-3.5" />
								<span>Area Admin</span>
							</Link>
						) : null}

						<div className="flex items-center gap-2 rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)]">
							<UserRound className="h-3.5 w-3.5 text-[var(--palm)]" />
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
					aria-label="Navigasi Area Guru"
					className="w-full shrink-0 lg:w-64"
				>
					<div className="island-shell rounded-2xl p-4 space-y-4">
						<div className="px-2">
							<p className="island-kicker">Navigasi Guru</p>
						</div>

						<nav className="flex flex-row gap-2 overflow-x-auto lg:flex-col">
							{GURU_NAV_ITEMS.map((item) => {
								const Icon = item.icon;
								return (
									<Link
										key={item.to}
										to={item.to}
										activeOptions={{ exact: true }}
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

							<div className="hidden lg:flex items-center gap-2.5 rounded-xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)]/70 px-3.5 py-2.5 text-xs font-medium text-[var(--sea-ink-soft)]">
								<Clock className="h-4 w-4 shrink-0 text-[var(--sea-ink-soft)]" />
								<span>Pertemuan Mengajar (Tahap Berikutnya)</span>
							</div>
						</nav>

						{userIsAdmin ? (
							<div className="rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] p-3 text-xs sm:hidden">
								<Link
									to="/admin/dashboard"
									className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-white px-3 py-2 font-semibold text-[var(--lagoon-deep)] no-underline border border-[var(--line)]"
								>
									<ShieldCheck className="h-3.5 w-3.5" />
									<span>Buka Area Admin</span>
								</Link>
							</div>
						) : null}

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
									Menunggu Admin mengaktifkan semester berjalan.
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
