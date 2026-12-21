import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { ArrowLeft, Mic, ShieldCheck } from "lucide-react";
import { RouteErrorFallback } from "#/components/route-error-fallback";
import { getSessionFn } from "#/servers/auth.functions";

export const Route = createFileRoute("/_auth")({
	beforeLoad: async () => {
		const session = await getSessionFn();
		return { session };
	},
	head: () => ({
		meta: [
			{
				title: "Autentikasi — Asisten Guru",
			},
		],
	}),
	errorComponent: ({ error, reset }) => (
		<div className="page-wrap py-10">
			<RouteErrorFallback error={error} reset={reset} />
		</div>
	),
	component: AuthLayout,
});

function AuthLayout() {
	return (
		<div className="min-h-screen flex flex-col">
			<header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--header-bg)] backdrop-blur-md">
				<div className="page-wrap flex h-16 items-center justify-between gap-4">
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

					<Link
						to="/"
						className="inline-flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
					>
						<ArrowLeft className="h-3.5 w-3.5 text-[var(--lagoon-deep)]" />
						<span className="text-[var(--sea-ink)]">Kembali ke Beranda</span>
					</Link>
				</div>
			</header>

			<main className="page-wrap flex flex-1 items-center justify-center py-10 sm:py-14">
				<div className="w-full max-w-md space-y-4">
					<Outlet />
					<p className="flex items-center justify-center gap-1.5 text-center text-xs text-[var(--sea-ink-soft)]">
						<ShieldCheck className="h-3.5 w-3.5 text-[var(--palm)]" />
						<span>Sesi terenkripsi &amp; dilindungi Better Auth</span>
					</p>
				</div>
			</main>
		</div>
	);
}
