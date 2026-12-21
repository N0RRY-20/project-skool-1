import {
	createFileRoute,
	getRouteApi,
	Link,
	useNavigate,
	useRouter,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
	AlertCircle,
	ArrowLeft,
	BookText,
	CalendarDays,
	CheckCircle2,
	ClipboardList,
	Clock,
	Cloud,
	HeartHandshake,
	Mic,
	Pencil,
	RefreshCw,
	RotateCcw,
	Trash2,
	UserRound,
	Users,
	X,
} from "lucide-react";
import { useState } from "react";
import { RouteErrorFallback } from "#/components/route-error-fallback";
import { SessionAttendancePanel } from "#/components/sessions/session-attendance-panel";
import { SessionAudioPlayer } from "#/components/sessions/session-audio-player";
import { SessionBehaviorPanel } from "#/components/sessions/session-behavior-panel";
import { SessionTopicsPanel } from "#/components/sessions/session-topics-panel";
import { SessionVoiceRecorder } from "#/components/sessions/session-voice-recorder";
import {
	evaluateSessionPunctuality,
	formatClockTime,
	formatIndonesianDate,
	formatLateMinutesLabel,
	getSessionStatusLabel,
} from "#/constants";
import { isAdminRole } from "#/lib/auth-role";
import {
	approveTeachingSessionFn,
	deleteTeachingSessionFn,
	getTeachingSessionDetailFn,
	reopenTeachingSessionFn,
	updateTeachingSessionMetaFn,
} from "#/servers/teaching-sessions.functions";
import type { SessionAudioAccess, TeachingSessionDetailData } from "#/types";
import { formatAudioDuration } from "#/utils/audio";
import { getErrorMessage } from "#/utils/error";
import { updateTeachingSessionMetaSchema } from "#/validation";

type SessionDetailTab = "audio" | "attendance" | "behavior" | "topics";

const guruLayoutApi = getRouteApi("/guru");

export const Route = createFileRoute("/guru/sessions/$sessionId")({
	validateSearch: (
		search: Record<string, unknown>,
	): { tab?: SessionDetailTab } => {
		if (
			search.tab === "audio" ||
			search.tab === "attendance" ||
			search.tab === "behavior" ||
			search.tab === "topics"
		) {
			return { tab: search.tab };
		}
		return {};
	},
	loader: async ({ params }) => {
		const parsedId = Number(params.sessionId);
		if (!Number.isInteger(parsedId) || parsedId <= 0) {
			return { success: true as const, data: null };
		}
		return getTeachingSessionDetailFn({ data: { id: parsedId } });
	},
	head: ({ loaderData }) => ({
		meta: [
			{
				title:
					loaderData?.success && loaderData.data
						? `${loaderData.data.session.subjectName} (${loaderData.data.session.className}) — Jurnal Pertemuan`
						: "Jurnal Pertemuan — Asisten Guru",
			},
		],
	}),
	errorComponent: ({ error, reset }) => (
		<RouteErrorFallback
			error={error}
			reset={reset}
			title="Gagal Memuat Jurnal Pertemuan"
			description="Terjadi kendala saat mengambil detail pertemuan mengajar dari database."
		/>
	),
	component: SessionDetailRoutePage,
});

function SessionDetailRoutePage() {
	const result = Route.useLoaderData();
	const { tab } = Route.useSearch();
	const { session: authSession } = guruLayoutApi.useRouteContext();
	const userIsAdmin = isAdminRole(authSession.user.role);

	if (!result.success) {
		return (
			<div className="island-shell rounded-2xl p-8 text-center space-y-4 rise-in">
				<AlertCircle className="h-10 w-10 mx-auto text-red-600" />
				<div className="space-y-1">
					<h1 className="display-title text-2xl font-bold text-[var(--sea-ink)]">
						Akses Ditolak
					</h1>
					<p className="text-sm text-[var(--sea-ink-soft)]">{result.error}</p>
				</div>
				<Link
					to={userIsAdmin ? "/admin/sessions" : "/guru/sessions"}
					className="inline-flex items-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 py-2 text-sm font-semibold !text-white no-underline hover:bg-[#246f76]"
				>
					<ArrowLeft className="h-4 w-4 text-white" />
					<span className="text-white">Kembali ke Daftar Pertemuan</span>
				</Link>
			</div>
		);
	}

	if (!result.data) {
		return (
			<div className="island-shell rounded-2xl p-8 text-center space-y-4 rise-in">
				<ClipboardList className="h-10 w-10 mx-auto text-[var(--lagoon-deep)]" />
				<div className="space-y-1">
					<h1 className="display-title text-2xl font-bold text-[var(--sea-ink)]">
						Pertemuan Tidak Ditemukan
					</h1>
					<p className="text-sm text-[var(--sea-ink-soft)]">
						Jurnal pertemuan yang Anda akses tidak tersedia atau sudah dihapus.
					</p>
				</div>
				<Link
					to={userIsAdmin ? "/admin/sessions" : "/guru/sessions"}
					className="inline-flex items-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 py-2 text-sm font-semibold !text-white no-underline hover:bg-[#246f76]"
				>
					<ArrowLeft className="h-4 w-4 text-white" />
					<span className="text-white">Kembali ke Daftar Pertemuan</span>
				</Link>
			</div>
		);
	}

	return (
		<SessionDetailContent
			key={result.data.session.id}
			detail={result.data}
			initialTab={tab ?? "attendance"}
			userIsAdmin={userIsAdmin}
		/>
	);
}

function SessionDetailContent({
	detail,
	initialTab,
	userIsAdmin,
}: {
	detail: TeachingSessionDetailData;
	initialTab: SessionDetailTab;
	userIsAdmin: boolean;
}) {
	const router = useRouter();
	const navigate = useNavigate();

	const updateMeta = useServerFn(updateTeachingSessionMetaFn);
	const approveSession = useServerFn(approveTeachingSessionFn);
	const reopenSession = useServerFn(reopenTeachingSessionFn);
	const deleteSession = useServerFn(deleteTeachingSessionFn);

	const { session, canEdit, attendanceRows, behaviorLogs, lessonTopics } =
		detail;
	const isApproved = session.status === "approved";
	const punctuality = evaluateSessionPunctuality({
		sessionDate: session.sessionDate,
		scheduleStartTime: session.scheduleStartTime,
		startedAt: session.createdAt,
	});

	const [activeTab, setActiveTab] = useState<SessionDetailTab>(initialTab);
	const [isEditingMeta, setIsEditingMeta] = useState(false);
	const [sessionDate, setSessionDate] = useState(session.sessionDate);
	const [meetingNoInput, setMeetingNoInput] = useState(
		session.meetingNo !== null ? String(session.meetingNo) : "",
	);
	const [sessionNotes, setSessionNotes] = useState(session.sessionNotes ?? "");

	const [isBusy, setIsBusy] = useState(false);
	const [confirmDelete, setConfirmDelete] = useState(false);
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [successMessage, setSuccessMessage] = useState<string | null>(null);

	const audioSourceKey = `${detail.audioAccess?.previewUrl ?? ""}|${detail.audioAccessError ?? ""}`;
	const [audioOverride, setAudioOverride] = useState<{
		sourceKey: string;
		access: SessionAudioAccess | null;
		error: string | null;
	} | null>(null);
	const [isRefreshingAudio, setIsRefreshingAudio] = useState(false);
	const [confirmDeleteAudio, setConfirmDeleteAudio] = useState(false);
	const [isDeletingAudio, setIsDeletingAudio] = useState(false);

	const activeOverride =
		audioOverride?.sourceKey === audioSourceKey ? audioOverride : null;
	const activeAudioAccess = activeOverride
		? activeOverride.access
		: detail.audioAccess;
	const activeAudioError = activeOverride
		? activeOverride.error
		: detail.audioAccessError;

	async function handleRefreshAudioAccess() {
		setIsRefreshingAudio(true);
		handleFeedback("clear");
		try {
			const response = await fetch(`/api/sessions/${session.id}/audio`);
			const payload = (await response.json().catch(() => null)) as
				| SessionAudioAccess
				| { error?: string }
				| null;
			if (!response.ok || !payload || !("previewUrl" in payload)) {
				const errMsg =
					payload && "error" in payload && payload.error
						? payload.error
						: `Gagal memuat ulang tautan audio (HTTP ${response.status}).`;
				setAudioOverride({
					sourceKey: audioSourceKey,
					access: null,
					error: errMsg,
				});
				handleFeedback("error", errMsg);
				return;
			}
			setAudioOverride({
				sourceKey: audioSourceKey,
				access: payload,
				error: null,
			});
			handleFeedback("success", "Tautan pemutaran Cloudflare R2 diperbarui.");
		} catch (error) {
			const errMsg = getErrorMessage(
				error,
				"Gagal memuat ulang tautan audio dari server.",
			);
			setAudioOverride({
				sourceKey: audioSourceKey,
				access: null,
				error: errMsg,
			});
			handleFeedback("error", errMsg);
		} finally {
			setIsRefreshingAudio(false);
		}
	}

	async function handleAudioUploaded() {
		setAudioOverride(null);
		setConfirmDeleteAudio(false);
		await router.invalidate({ sync: true });
	}

	async function handleDeleteAudio() {
		setIsDeletingAudio(true);
		handleFeedback("clear");
		try {
			const response = await fetch(`/api/sessions/${session.id}/audio`, {
				method: "DELETE",
			});
			const payload = (await response.json().catch(() => null)) as {
				sessionId?: number;
				error?: string;
			} | null;
			if (!response.ok) {
				const errMsg =
					payload?.error ??
					`Gagal menghapus rekaman suara (HTTP ${response.status}).`;
				handleFeedback("error", errMsg);
				return;
			}
			setConfirmDeleteAudio(false);
			setAudioOverride(null);
			await router.invalidate({ sync: true });
			handleFeedback(
				"success",
				"Rekaman suara berhasil dihapus. Anda dapat merekam atau mengunggah file baru.",
			);
		} catch (error) {
			handleFeedback(
				"error",
				getErrorMessage(error, "Gagal menghapus rekaman suara dari server."),
			);
		} finally {
			setIsDeletingAudio(false);
		}
	}

	function handleFeedback(
		type: "error" | "success" | "clear",
		message?: string,
	) {
		if (type === "clear") {
			setErrorMessage(null);
			setSuccessMessage(null);
			return;
		}
		if (type === "error") {
			setErrorMessage(message ?? null);
			setSuccessMessage(null);
			return;
		}
		setErrorMessage(null);
		setSuccessMessage(message ?? null);
	}

	async function handleSaveMeta(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		handleFeedback("clear");

		const parsedMeetingNo =
			meetingNoInput.trim() === "" ? null : Number(meetingNoInput.trim());

		const validation = updateTeachingSessionMetaSchema.safeParse({
			id: session.id,
			sessionDate,
			meetingNo: parsedMeetingNo,
			sessionNotes: sessionNotes.trim().length > 0 ? sessionNotes.trim() : null,
		});

		if (!validation.success) {
			handleFeedback(
				"error",
				validation.error.issues[0]?.message ??
					"Periksa kembali informasi pertemuan.",
			);
			return;
		}

		setIsBusy(true);
		try {
			const result = await updateMeta({ data: validation.data });
			if (!result.success) {
				handleFeedback("error", result.error);
				return;
			}
			setIsEditingMeta(false);
			await router.invalidate({ sync: true });
			handleFeedback("success", "Informasi pertemuan berhasil diperbarui.");
		} catch (error) {
			handleFeedback(
				"error",
				getErrorMessage(error, "Gagal memperbarui informasi pertemuan."),
			);
		} finally {
			setIsBusy(false);
		}
	}

	async function handleApprove() {
		handleFeedback("clear");
		setIsBusy(true);
		try {
			const result = await approveSession({ data: { id: session.id } });
			if (!result.success) {
				handleFeedback("error", result.error);
				return;
			}
			setIsEditingMeta(false);
			setConfirmDelete(false);
			await router.invalidate({ sync: true });
			handleFeedback(
				"success",
				"Pertemuan berhasil disahkan dan seluruh absensi, akhlak, serta materi ditandai terverifikasi.",
			);
		} catch (error) {
			handleFeedback(
				"error",
				getErrorMessage(error, "Gagal mengesahkan pertemuan."),
			);
		} finally {
			setIsBusy(false);
		}
	}

	async function handleReopen() {
		handleFeedback("clear");
		setIsBusy(true);
		try {
			const result = await reopenSession({ data: { id: session.id } });
			if (!result.success) {
				handleFeedback("error", result.error);
				return;
			}
			await router.invalidate({ sync: true });
			handleFeedback("success", "Pertemuan dibuka kembali untuk disunting.");
		} catch (error) {
			handleFeedback(
				"error",
				getErrorMessage(error, "Gagal membuka kembali pertemuan."),
			);
		} finally {
			setIsBusy(false);
		}
	}

	async function handleDelete() {
		handleFeedback("clear");
		setIsBusy(true);
		try {
			const result = await deleteSession({ data: { id: session.id } });
			if (!result.success) {
				handleFeedback("error", result.error);
				return;
			}
			await navigate({
				to: userIsAdmin ? "/admin/sessions" : "/guru/sessions",
				replace: true,
			});
		} catch (error) {
			handleFeedback(
				"error",
				getErrorMessage(error, "Gagal menghapus draf pertemuan."),
			);
		} finally {
			setIsBusy(false);
		}
	}

	return (
		<div className="space-y-6 rise-in">
			<section className="island-shell rounded-2xl p-6 sm:p-8 space-y-5">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div className="flex flex-wrap items-center gap-2">
						<Link
							to="/guru/sessions"
							className="inline-flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
						>
							<ArrowLeft className="h-3.5 w-3.5 text-[var(--lagoon-deep)]" />
							<span>Daftar Pertemuan</span>
						</Link>
						{userIsAdmin ? (
							<Link
								to="/admin/sessions"
								className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--chip-line)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--lagoon-deep)] no-underline hover:bg-[var(--link-bg-hover)]"
							>
								<span>Monitoring Admin</span>
							</Link>
						) : null}
					</div>

					<span
						className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
							isApproved
								? "bg-emerald-100 text-emerald-800"
								: "bg-amber-100 text-amber-900"
						}`}
					>
						{isApproved ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
						<span>{getSessionStatusLabel(session.status)}</span>
					</span>
				</div>

				<div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
					<div className="space-y-2">
						<h1 className="display-title text-2xl sm:text-3xl font-bold text-[var(--sea-ink)]">
							{session.subjectName} &bull; {session.className}
						</h1>
						<div className="flex flex-wrap items-center gap-2 text-xs text-[var(--sea-ink-soft)]">
							<span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5 font-semibold text-[var(--sea-ink)]">
								<CalendarDays className="h-3.5 w-3.5 text-[var(--lagoon-deep)]" />
								{formatIndonesianDate(session.sessionDate)}
							</span>
							{session.meetingNo !== null ? (
								<span className="rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5 font-semibold text-[var(--sea-ink)]">
									Pertemuan ke-{session.meetingNo}
								</span>
							) : null}
							{session.scheduleLabel ? (
								<span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5">
									<Clock className="h-3.5 w-3.5 text-[var(--palm)]" />
									{session.scheduleLabel}
								</span>
							) : null}
							<span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5">
								Mulai {formatClockTime(session.createdAt)}
							</span>
							{punctuality?.status === "late" ? (
								<span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
									<AlertCircle className="h-3 w-3 text-amber-700" />
									Terlambat +{formatLateMinutesLabel(punctuality.lateMinutes)}
								</span>
							) : punctuality?.status === "on_time" ? (
								<span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
									<CheckCircle2 className="h-3 w-3" />
									Tepat Waktu
								</span>
							) : null}
							<span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5">
								<UserRound className="h-3.5 w-3.5 text-[var(--lagoon-deep)]" />
								{session.teacherName ?? "Guru"}
							</span>
							<span className="rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5">
								{session.termName}
							</span>
						</div>
						{session.sessionNotes && !isEditingMeta ? (
							<p className="text-sm text-[var(--sea-ink-soft)]">
								Catatan: {session.sessionNotes}
							</p>
						) : null}
						{punctuality?.status === "late" ? (
							<output className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
								<AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
								<span>
									Pertemuan dimulai pukul {punctuality.startedTimeLabel} —
									terlambat {formatLateMinutesLabel(punctuality.lateMinutes)}{" "}
									dari jadwal ({session.scheduleStartTime}).
								</span>
							</output>
						) : null}
					</div>

					{canEdit ? (
						<div className="flex flex-wrap items-center gap-2 shrink-0">
							{!isApproved ? (
								<>
									{activeTab !== "audio" ? (
										<button
											type="button"
											onClick={() => {
												setActiveTab("audio");
												handleFeedback("clear");
											}}
											className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--lagoon-deep)] bg-[var(--chip-bg)] px-3 py-2 text-xs font-semibold text-[var(--lagoon-deep)] hover:bg-[var(--link-bg-hover)] cursor-pointer"
										>
											<Mic className="h-3.5 w-3.5" />
											<span>
												{session.hasAudio
													? "Putar Rekaman"
													: "Rekam / Unggah Suara"}
											</span>
										</button>
									) : null}

									<button
										type="button"
										disabled={isBusy}
										onClick={() => setIsEditingMeta((prev) => !prev)}
										className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-white px-3 py-2 text-xs font-semibold text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)] cursor-pointer"
									>
										<Pencil className="h-3.5 w-3.5 text-[var(--lagoon-deep)]" />
										<span>{isEditingMeta ? "Tutup Edit" : "Edit Info"}</span>
									</button>

									<button
										type="button"
										disabled={isBusy}
										onClick={() => void handleApprove()}
										className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--palm)] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-90 disabled:opacity-60 cursor-pointer"
									>
										<CheckCircle2 className="h-4 w-4 text-white" />
										<span>{isBusy ? "Memproses..." : "Sahkan Pertemuan"}</span>
									</button>

									{session.hasAudio ? (
										<button
											type="button"
											disabled
											title="Hapus rekaman suara di tab Rekaman Suara terlebih dahulu jika ingin menghapus draf pertemuan."
											className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 opacity-50 cursor-not-allowed"
										>
											<Trash2 className="h-3.5 w-3.5" />
											<span>Hapus Draf</span>
										</button>
									) : confirmDelete ? (
										<div className="inline-flex items-center gap-1.5">
											<button
												type="button"
												disabled={isBusy}
												onClick={() => void handleDelete()}
												className="rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
											>
												{isBusy ? "Menghapus..." : "Ya, Hapus Draf"}
											</button>
											<button
												type="button"
												disabled={isBusy}
												onClick={() => setConfirmDelete(false)}
												className="rounded-xl border border-[var(--line)] bg-white px-3 py-2 text-xs font-semibold text-[var(--sea-ink)] cursor-pointer"
											>
												Batal
											</button>
										</div>
									) : (
										<button
											type="button"
											disabled={isBusy}
											onClick={() => setConfirmDelete(true)}
											className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
										>
											<Trash2 className="h-3.5 w-3.5" />
											<span>Hapus Draf</span>
										</button>
									)}
								</>
							) : (
								<button
									type="button"
									disabled={isBusy}
									onClick={() => void handleReopen()}
									className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60 cursor-pointer"
								>
									<RotateCcw className="h-3.5 w-3.5" />
									<span>
										{isBusy ? "Memproses..." : "Buka Kembali untuk Edit"}
									</span>
								</button>
							)}
						</div>
					) : null}
				</div>

				{isEditingMeta && canEdit && !isApproved ? (
					<form
						onSubmit={handleSaveMeta}
						className="rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4 space-y-3"
					>
						<div className="grid gap-3 sm:grid-cols-3">
							<div className="space-y-1">
								<label
									htmlFor="meta-date"
									className="block text-xs font-semibold text-[var(--sea-ink)]"
								>
									Tanggal Pertemuan
								</label>
								<input
									id="meta-date"
									type="date"
									required
									value={sessionDate}
									onChange={(e) => setSessionDate(e.target.value)}
									className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2 text-xs text-[var(--sea-ink)]"
								/>
							</div>
							<div className="space-y-1">
								<label
									htmlFor="meta-meeting-no"
									className="block text-xs font-semibold text-[var(--sea-ink)]"
								>
									Pertemuan ke-
								</label>
								<input
									id="meta-meeting-no"
									type="number"
									min={1}
									max={500}
									step={1}
									value={meetingNoInput}
									onChange={(e) => setMeetingNoInput(e.target.value)}
									className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2 text-xs text-[var(--sea-ink)]"
								/>
							</div>
							<div className="space-y-1">
								<label
									htmlFor="meta-notes"
									className="block text-xs font-semibold text-[var(--sea-ink)]"
								>
									Catatan Umum
								</label>
								<input
									id="meta-notes"
									type="text"
									maxLength={500}
									value={sessionNotes}
									onChange={(e) => setSessionNotes(e.target.value)}
									placeholder="Catatan singkat pertemuan..."
									className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2 text-xs text-[var(--sea-ink)]"
								/>
							</div>
						</div>
						<div className="flex items-center justify-end gap-2">
							<button
								type="button"
								onClick={() => {
									setIsEditingMeta(false);
									setSessionDate(session.sessionDate);
									setMeetingNoInput(
										session.meetingNo !== null ? String(session.meetingNo) : "",
									);
									setSessionNotes(session.sessionNotes ?? "");
								}}
								className="rounded-xl border border-[var(--line)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] cursor-pointer"
							>
								Batal
							</button>
							<button
								type="submit"
								disabled={isBusy}
								className="rounded-xl bg-[var(--lagoon-deep)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#246f76] disabled:opacity-60 cursor-pointer"
							>
								{isBusy ? "Menyimpan..." : "Simpan Info"}
							</button>
						</div>
					</form>
				) : null}

				<div
					role="tablist"
					aria-label="Bagian Jurnal Pertemuan"
					className="flex flex-wrap gap-2 border-t border-[var(--line)] pt-4"
				>
					<button
						type="button"
						role="tab"
						aria-selected={activeTab === "audio"}
						onClick={() => {
							setActiveTab("audio");
							handleFeedback("clear");
						}}
						className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
							activeTab === "audio"
								? "bg-[var(--lagoon-deep)] text-white shadow-sm"
								: "border border-[var(--line)] bg-[var(--chip-bg)] text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)]"
						}`}
					>
						<Mic className="h-4 w-4" />
						<span>
							{session.hasAudio
								? session.durationSec !== null
									? `Rekaman Suara (${formatAudioDuration(session.durationSec)})`
									: "Rekaman Suara (Tersimpan)"
								: "Rekaman Suara"}
						</span>
					</button>

					<button
						type="button"
						role="tab"
						aria-selected={activeTab === "attendance"}
						onClick={() => {
							setActiveTab("attendance");
							handleFeedback("clear");
						}}
						className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
							activeTab === "attendance"
								? "bg-[var(--lagoon-deep)] text-white shadow-sm"
								: "border border-[var(--line)] bg-[var(--chip-bg)] text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)]"
						}`}
					>
						<Users className="h-4 w-4" />
						<span>
							Absensi ({session.attendance.present}/
							{session.attendance.totalEnrolled})
						</span>
					</button>

					<button
						type="button"
						role="tab"
						aria-selected={activeTab === "behavior"}
						onClick={() => {
							setActiveTab("behavior");
							handleFeedback("clear");
						}}
						className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
							activeTab === "behavior"
								? "bg-[var(--lagoon-deep)] text-white shadow-sm"
								: "border border-[var(--line)] bg-[var(--chip-bg)] text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)]"
						}`}
					>
						<HeartHandshake className="h-4 w-4" />
						<span>Catatan Akhlak ({behaviorLogs.length})</span>
					</button>

					<button
						type="button"
						role="tab"
						aria-selected={activeTab === "topics"}
						onClick={() => {
							setActiveTab("topics");
							handleFeedback("clear");
						}}
						className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
							activeTab === "topics"
								? "bg-[var(--lagoon-deep)] text-white shadow-sm"
								: "border border-[var(--line)] bg-[var(--chip-bg)] text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)]"
						}`}
					>
						<BookText className="h-4 w-4" />
						<span>Materi Ajar ({lessonTopics.length})</span>
					</button>
				</div>
			</section>

			{errorMessage ? (
				<div
					role="alert"
					className="flex items-start gap-3 rounded-2xl border border-red-300 bg-red-50/90 px-4 py-3 text-sm text-red-900"
				>
					<AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
					<span className="flex-1">{errorMessage}</span>
					<button
						type="button"
						onClick={() => setErrorMessage(null)}
						aria-label="Tutup pesan error"
						className="text-red-700 hover:text-red-900 cursor-pointer"
					>
						<X className="h-4 w-4" />
					</button>
				</div>
			) : null}

			{successMessage ? (
				<output className="flex items-start gap-3 rounded-2xl border border-emerald-300 bg-emerald-50/90 px-4 py-3 text-sm text-emerald-900">
					<CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" />
					<span className="flex-1">{successMessage}</span>
					<button
						type="button"
						onClick={() => setSuccessMessage(null)}
						aria-label="Tutup notifikasi"
						className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
					>
						<X className="h-4 w-4" />
					</button>
				</output>
			) : null}

			{activeTab === "audio" ? (
				session.hasAudio ? (
					<section
						aria-label="Rekaman Suara Tersimpan di Cloudflare R2"
						className="island-shell rounded-2xl p-6 space-y-4"
					>
						<div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
							<div className="space-y-1">
								<h2 className="text-lg font-bold text-[var(--sea-ink)] flex items-center gap-2">
									<Cloud className="h-5 w-5 text-[var(--lagoon-deep)]" />
									<span>Rekaman Suara Tersimpan</span>
								</h2>
								<p className="text-xs text-[var(--sea-ink-soft)]">
									{canEdit && !isApproved
										? "Rekaman suara tersimpan di cloud dan dapat diputar atau diunduh kembali. Jika rekaman keliru, hapus rekaman di bawah untuk merekam ulang sebelum pertemuan disahkan."
										: "Rekaman suara tersimpan di cloud dan dapat diputar atau diunduh kembali."}
								</p>
							</div>
							<span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800">
								<Cloud className="h-3.5 w-3.5" />
								<span>Tersimpan di Cloud</span>
							</span>
						</div>

						{activeAudioAccess ? (
							<SessionAudioPlayer
								src={activeAudioAccess.previewUrl}
								downloadUrl={activeAudioAccess.downloadUrl}
								title={activeAudioAccess.fileName}
								mimeType={activeAudioAccess.contentType}
								initialDurationSec={
									activeAudioAccess.durationSec ?? session.durationSec
								}
								badgeLabel="Cloudflare R2"
								onRefreshUrl={() => void handleRefreshAudioAccess()}
								isRefreshingUrl={isRefreshingAudio}
							/>
						) : (
							<div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-5 space-y-3 text-sm text-amber-950">
								<div className="flex items-start gap-2.5">
									<AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
									<p className="text-xs leading-relaxed">
										{activeAudioError ??
											"Tautan pemutaran Cloudflare R2 belum tersedia saat ini."}
									</p>
								</div>
								<button
									type="button"
									disabled={isRefreshingAudio}
									onClick={() => void handleRefreshAudioAccess()}
									className="inline-flex items-center gap-2 rounded-xl border border-amber-400 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60 cursor-pointer"
								>
									<RefreshCw
										className={`h-3.5 w-3.5 ${isRefreshingAudio ? "animate-spin" : ""}`}
									/>
									<span>
										{isRefreshingAudio
											? "Memuat ulang..."
											: "Muat Ulang Tautan Audio"}
									</span>
								</button>
							</div>
						)}

						{canEdit && !isApproved ? (
							<div className="flex flex-col gap-3 rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4 sm:flex-row sm:items-center sm:justify-between">
								<p className="text-xs text-[var(--sea-ink-soft)]">
									{confirmDeleteAudio
										? "Rekaman akan dihapus dari penyimpanan cloud agar Anda bisa merekam ulang."
										: "Salah rekam atau file keliru? Anda masih dapat menghapus rekaman selama pertemuan belum disahkan."}
								</p>
								{confirmDeleteAudio ? (
									<div className="flex flex-wrap items-center gap-2 shrink-0">
										<button
											type="button"
											disabled={isDeletingAudio}
											onClick={() => void handleDeleteAudio()}
											className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
										>
											<Trash2 className="h-3.5 w-3.5" />
											<span>
												{isDeletingAudio ? "Menghapus..." : "Ya, Hapus Rekaman"}
											</span>
										</button>
										<button
											type="button"
											disabled={isDeletingAudio}
											onClick={() => setConfirmDeleteAudio(false)}
											className="rounded-xl border border-[var(--line)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)] disabled:opacity-60 cursor-pointer"
										>
											Batal
										</button>
									</div>
								) : (
									<button
										type="button"
										disabled={isDeletingAudio}
										onClick={() => setConfirmDeleteAudio(true)}
										className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60 cursor-pointer"
									>
										<Trash2 className="h-3.5 w-3.5" />
										<span>Hapus Rekaman</span>
									</button>
								)}
							</div>
						) : null}
					</section>
				) : canEdit && !isApproved ? (
					<SessionVoiceRecorder
						sessionId={session.id}
						onFeedback={handleFeedback}
						onUploaded={handleAudioUploaded}
					/>
				) : (
					<section className="island-shell rounded-2xl p-8 text-center space-y-2">
						<Mic className="h-9 w-9 mx-auto text-[var(--sea-ink-soft)]/70" />
						<h2 className="text-lg font-bold text-[var(--sea-ink)]">
							Mode Baca Saja
						</h2>
						<p className="text-sm text-[var(--sea-ink-soft)] max-w-md mx-auto">
							{isApproved
								? "Pertemuan ini sudah disahkan. Buka kembali pertemuan terlebih dahulu apabila ingin merekam atau memilih file rekaman suara."
								: "Hanya guru pembuat pertemuan atau Admin yang dapat merekam atau memilih file rekaman suara pada sesi ini."}
						</p>
					</section>
				)
			) : activeTab === "attendance" ? (
				<SessionAttendancePanel
					sessionId={session.id}
					classId={session.classId}
					isApproved={isApproved}
					canEdit={canEdit}
					canManageClass={userIsAdmin}
					attendanceRows={attendanceRows}
					onFeedback={handleFeedback}
				/>
			) : activeTab === "behavior" ? (
				<SessionBehaviorPanel
					sessionId={session.id}
					isApproved={isApproved}
					canEdit={canEdit}
					students={attendanceRows}
					behaviorLogs={behaviorLogs}
					onFeedback={handleFeedback}
				/>
			) : (
				<SessionTopicsPanel
					sessionId={session.id}
					isApproved={isApproved}
					canEdit={canEdit}
					lessonTopics={lessonTopics}
					onFeedback={handleFeedback}
				/>
			)}
		</div>
	);
}
