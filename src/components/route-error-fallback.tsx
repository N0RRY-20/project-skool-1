import { useRouter } from "@tanstack/react-router";
import { AlertCircle, RefreshCw } from "lucide-react";

interface RouteErrorFallbackProps {
	error: unknown;
	reset?: () => void;
	title?: string;
	description?: string;
}

export function RouteErrorFallback({
	error,
	reset,
	title = "Gagal Memuat Halaman",
	description = "Terjadi kendala saat mengambil data dari server. Silakan coba lagi.",
}: RouteErrorFallbackProps) {
	const router = useRouter();
	const errorMessage = error instanceof Error ? error.message : String(error);

	return (
		<div
			role="alert"
			className="island-shell rounded-2xl border border-red-300/60 bg-red-50/70 p-6 space-y-3"
		>
			<div className="flex items-start gap-3">
				<span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700">
					<AlertCircle className="h-5 w-5" />
				</span>
				<div className="space-y-1 min-w-0">
					<h2 className="text-base font-bold text-red-900">{title}</h2>
					<p className="text-sm text-red-800">{description}</p>
				</div>
			</div>

			{import.meta.env.DEV ? (
				<pre className="max-h-48 overflow-auto rounded-xl border border-red-200 bg-white/80 p-3 font-mono text-xs text-red-900 whitespace-pre-wrap break-words">
					{errorMessage}
				</pre>
			) : null}

			<div>
				<button
					type="button"
					onClick={() => {
						reset?.();
						void router.invalidate();
					}}
					className="inline-flex items-center gap-2 rounded-xl border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-900 hover:bg-red-50 cursor-pointer"
				>
					<RefreshCw className="h-3.5 w-3.5" />
					<span>Coba Lagi</span>
				</button>
			</div>
		</div>
	);
}
