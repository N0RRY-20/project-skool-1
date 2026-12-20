import {
	CloudUpload,
	Download,
	Info,
	Mic,
	Pause,
	Play,
	RotateCcw,
	Square,
	UploadCloud,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SessionAudioPlayer } from "#/components/sessions/session-audio-player";
import {
	extractAudioDurationFromBlob,
	formatAudioDuration,
	formatFileSize,
	getAudioFileExtensionFromMime,
	normalizeBaseAudioMime,
	pickSupportedRecorderMimeType,
} from "#/utils/audio";
import { getErrorMessage } from "#/utils/error";

type RecorderMode = "record" | "upload";
type RecorderPhase = "idle" | "recording" | "paused" | "preview";
type BitratePreset = 24000 | 48000;

interface SessionVoiceRecorderProps {
	sessionId: number;
	onFeedback: (type: "error" | "success" | "clear", message?: string) => void;
}

const MAX_LOCAL_FILE_MB = 100;

const LEVEL_BAR_IDS = [
	"bar-01",
	"bar-02",
	"bar-03",
	"bar-04",
	"bar-05",
	"bar-06",
	"bar-07",
	"bar-08",
	"bar-09",
	"bar-10",
	"bar-11",
	"bar-12",
	"bar-13",
	"bar-14",
	"bar-15",
	"bar-16",
] as const;

const INITIAL_LEVELS = LEVEL_BAR_IDS.map(() => 0.12);

export function SessionVoiceRecorder({
	sessionId,
	onFeedback,
}: SessionVoiceRecorderProps) {
	const [mode, setMode] = useState<RecorderMode>("record");
	const [phase, setPhase] = useState<RecorderPhase>("idle");
	const [bitrate, setBitrate] = useState<BitratePreset>(24000);
	const [elapsedSec, setElapsedSec] = useState(0);
	const [recordedBytesEstimate, setRecordedBytesEstimate] = useState(0);
	const [levels, setLevels] = useState<number[]>(INITIAL_LEVELS);
	const [confirmReset, setConfirmReset] = useState(false);

	const [selectedBlob, setSelectedBlob] = useState<Blob | null>(null);
	const [selectedFileName, setSelectedFileName] = useState("");
	const [selectedDurationSec, setSelectedDurationSec] = useState<number | null>(
		null,
	);
	const [previewUrl, setPreviewUrl] = useState<string | null>(null);
	const [isDragOver, setIsDragOver] = useState(false);

	const mediaRecorderRef = useRef<MediaRecorder | null>(null);
	const mediaStreamRef = useRef<MediaStream | null>(null);
	const audioContextRef = useRef<AudioContext | null>(null);
	const analyserRef = useRef<AnalyserNode | null>(null);
	const rafIdRef = useRef<number | null>(null);
	const timerIdRef = useRef<number | null>(null);
	const chunksRef = useRef<Blob[]>([]);
	const activeMimeRef = useRef<string>("audio/webm");
	const accumulatedMsRef = useRef<number>(0);
	const segmentStartMsRef = useRef<number | null>(null);
	const fileInputRef = useRef<HTMLInputElement | null>(null);
	const previewUrlRef = useRef<string | null>(null);

	const isRecordingUnsupported = useMemo(() => {
		if (typeof window === "undefined") return false;
		return (
			!window.isSecureContext ||
			!navigator.mediaDevices?.getUserMedia ||
			typeof MediaRecorder === "undefined"
		);
	}, []);

	const revokePreviewUrl = useCallback(() => {
		if (previewUrlRef.current) {
			URL.revokeObjectURL(previewUrlRef.current);
			previewUrlRef.current = null;
		}
		setPreviewUrl(null);
	}, []);

	const stopMeterAndTimer = useCallback(() => {
		if (rafIdRef.current !== null) {
			cancelAnimationFrame(rafIdRef.current);
			rafIdRef.current = null;
		}
		if (timerIdRef.current !== null) {
			clearInterval(timerIdRef.current);
			timerIdRef.current = null;
		}
	}, []);

	const cleanupMediaResources = useCallback(() => {
		stopMeterAndTimer();
		if (mediaStreamRef.current) {
			for (const track of mediaStreamRef.current.getTracks()) {
				track.stop();
			}
			mediaStreamRef.current = null;
		}
		if (audioContextRef.current) {
			void audioContextRef.current.close().catch(() => undefined);
			audioContextRef.current = null;
		}
		analyserRef.current = null;
		setLevels(INITIAL_LEVELS);
	}, [stopMeterAndTimer]);

	useEffect(() => {
		return () => {
			if (
				mediaRecorderRef.current &&
				mediaRecorderRef.current.state !== "inactive"
			) {
				try {
					mediaRecorderRef.current.stop();
				} catch {
					// abaikan saat unmount
				}
			}
			cleanupMediaResources();
			revokePreviewUrl();
		};
	}, [cleanupMediaResources, revokePreviewUrl]);

	useEffect(() => {
		const shouldWarn =
			phase === "recording" ||
			phase === "paused" ||
			phase === "preview" ||
			selectedBlob !== null;
		if (!shouldWarn) {
			return;
		}

		const handleBeforeUnload = (event: BeforeUnloadEvent) => {
			event.preventDefault();
			event.returnValue =
				"Rekaman suara masih tersimpan sementara di browser. Yakin ingin meninggalkan halaman ini?";
		};

		window.addEventListener("beforeunload", handleBeforeUnload);
		return () => window.removeEventListener("beforeunload", handleBeforeUnload);
	}, [phase, selectedBlob]);

	function startVisualizerLoop() {
		const analyser = analyserRef.current;
		if (!analyser) return;

		const buffer = new Uint8Array(analyser.frequencyBinCount);
		const update = () => {
			if (!analyserRef.current) return;
			analyserRef.current.getByteFrequencyData(buffer);

			const barCount = LEVEL_BAR_IDS.length;
			const bucketSize = Math.max(1, Math.floor(buffer.length / barCount));
			const nextLevels: number[] = [];

			for (let i = 0; i < barCount; i++) {
				let sum = 0;
				const start = i * bucketSize;
				for (let j = start; j < start + bucketSize && j < buffer.length; j++) {
					sum += buffer[j] ?? 0;
				}
				const avg = sum / bucketSize / 255;
				nextLevels.push(Math.max(0.1, Math.min(1, avg * 1.35)));
			}

			setLevels(nextLevels);
			rafIdRef.current = requestAnimationFrame(update);
		};

		rafIdRef.current = requestAnimationFrame(update);
	}

	function startTimerLoop() {
		if (timerIdRef.current !== null) {
			clearInterval(timerIdRef.current);
		}
		timerIdRef.current = window.setInterval(() => {
			const runningMs =
				segmentStartMsRef.current !== null
					? Date.now() - segmentStartMsRef.current
					: 0;
			setElapsedSec(Math.floor((accumulatedMsRef.current + runningMs) / 1000));
		}, 250);
	}

	async function handleStartRecording() {
		onFeedback("clear");
		if (isRecordingUnsupported) {
			onFeedback(
				"error",
				"Browser atau koneksi Anda tidak mendukung perekaman mikrofon langsung (pastikan membuka lewat HTTPS atau localhost). Gunakan tab Pilih File Rekaman sebagai alternatif.",
			);
			return;
		}

		revokePreviewUrl();
		setSelectedBlob(null);
		setSelectedFileName("");
		setSelectedDurationSec(null);
		setConfirmReset(false);
		chunksRef.current = [];
		accumulatedMsRef.current = 0;
		setElapsedSec(0);
		setRecordedBytesEstimate(0);

		try {
			const stream = await navigator.mediaDevices.getUserMedia({
				audio: {
					echoCancellation: true,
					noiseSuppression: true,
					autoGainControl: true,
				},
			});
			mediaStreamRef.current = stream;

			const audioCtx = new AudioContext();
			const source = audioCtx.createMediaStreamSource(stream);
			const analyser = audioCtx.createAnalyser();
			analyser.fftSize = 128;
			analyser.smoothingTimeConstant = 0.75;
			source.connect(analyser);
			audioContextRef.current = audioCtx;
			analyserRef.current = analyser;

			const preferredMime = pickSupportedRecorderMimeType();
			const options: MediaRecorderOptions = {
				audioBitsPerSecond: bitrate,
				...(preferredMime ? { mimeType: preferredMime } : {}),
			};

			const recorder = new MediaRecorder(stream, options);
			activeMimeRef.current =
				recorder.mimeType || preferredMime || "audio/webm";
			mediaRecorderRef.current = recorder;

			recorder.ondataavailable = (event) => {
				if (event.data && event.data.size > 0) {
					chunksRef.current.push(event.data);
					setRecordedBytesEstimate((prev) => prev + event.data.size);
				}
			};

			recorder.onstop = () => {
				const finalizedMs =
					accumulatedMsRef.current +
					(segmentStartMsRef.current !== null
						? Date.now() - segmentStartMsRef.current
						: 0);
				segmentStartMsRef.current = null;
				const durationSec = Math.max(0, Math.round(finalizedMs / 1000));

				const normalizedMime = normalizeBaseAudioMime(activeMimeRef.current);
				const blob = new Blob(chunksRef.current, { type: normalizedMime });
				const ext = getAudioFileExtensionFromMime(normalizedMime);
				const fileName = `rekaman-sesi-${sessionId}-${Date.now()}.${ext}`;

				cleanupMediaResources();

				if (blob.size <= 0) {
					setPhase("idle");
					onFeedback(
						"error",
						"Rekaman suara kosong. Pastikan mikrofon tidak sedang dibisukan.",
					);
					return;
				}

				const nextUrl = URL.createObjectURL(blob);
				previewUrlRef.current = nextUrl;
				setPreviewUrl(nextUrl);
				setSelectedBlob(blob);
				setSelectedFileName(fileName);
				setSelectedDurationSec(durationSec);
				setElapsedSec(durationSec);
				setPhase("preview");
				onFeedback(
					"success",
					"Rekaman selesai dan siap diputar sebagai pratinjau lokal. Anda dapat mengunduh cadangan lokal ke perangkat.",
				);
			};

			recorder.onerror = () => {
				cleanupMediaResources();
				setPhase("idle");
				onFeedback(
					"error",
					"Terjadi kendala saat merekam suara dari mikrofon. Silakan coba lagi.",
				);
			};

			recorder.start(1000);
			segmentStartMsRef.current = Date.now();
			setPhase("recording");
			startTimerLoop();
			startVisualizerLoop();
		} catch (error) {
			cleanupMediaResources();
			setPhase("idle");
			const errName = error instanceof DOMException ? error.name : "";
			if (
				errName === "NotAllowedError" ||
				errName === "PermissionDeniedError"
			) {
				onFeedback(
					"error",
					"Izin mikrofon ditolak browser. Aktifkan izin mikrofon di pengaturan browser lalu coba kembali.",
				);
				return;
			}
			onFeedback(
				"error",
				getErrorMessage(error, "Gagal mengakses mikrofon perangkat."),
			);
		}
	}

	function handlePauseResume() {
		const recorder = mediaRecorderRef.current;
		if (!recorder) return;

		if (recorder.state === "recording") {
			recorder.pause();
			if (segmentStartMsRef.current !== null) {
				accumulatedMsRef.current += Date.now() - segmentStartMsRef.current;
				segmentStartMsRef.current = null;
			}
			stopMeterAndTimer();
			setLevels(INITIAL_LEVELS);
			setPhase("paused");
		} else if (recorder.state === "paused") {
			recorder.resume();
			segmentStartMsRef.current = Date.now();
			setPhase("recording");
			startTimerLoop();
			startVisualizerLoop();
		}
	}

	function handleStopRecording() {
		const recorder = mediaRecorderRef.current;
		if (!recorder || recorder.state === "inactive") return;
		recorder.stop();
	}

	function clearSelection() {
		revokePreviewUrl();
		setSelectedBlob(null);
		setSelectedFileName("");
		setSelectedDurationSec(null);
		setElapsedSec(0);
		setRecordedBytesEstimate(0);
		setConfirmReset(false);
		setPhase("idle");
		if (fileInputRef.current) {
			fileInputRef.current.value = "";
		}
	}

	function handleDownloadBackup() {
		if (!selectedBlob) return;
		const url = previewUrl ?? URL.createObjectURL(selectedBlob);
		const link = document.createElement("a");
		link.href = url;
		link.download = selectedFileName || `rekaman-sesi-${sessionId}.webm`;
		document.body.appendChild(link);
		link.click();
		link.remove();
		if (!previewUrl) {
			URL.revokeObjectURL(url);
		}
	}

	async function handleSelectExternalFile(file: File | null) {
		if (!file) return;
		onFeedback("clear");

		const maxBytes = MAX_LOCAL_FILE_MB * 1024 * 1024;
		if (file.size <= 0) {
			onFeedback("error", "Berkas audio yang dipilih kosong.");
			return;
		}
		if (file.size > maxBytes) {
			onFeedback(
				"error",
				`Ukuran berkas melebihi batas maksimal ${MAX_LOCAL_FILE_MB} MB.`,
			);
			return;
		}

		revokePreviewUrl();
		const objectUrl = URL.createObjectURL(file);
		previewUrlRef.current = objectUrl;
		setPreviewUrl(objectUrl);
		setSelectedBlob(file);
		setSelectedFileName(file.name);
		setConfirmReset(false);
		setPhase("preview");

		const detectedDuration = await extractAudioDurationFromBlob(file);
		setSelectedDurationSec(detectedDuration);
		if (detectedDuration !== null) {
			setElapsedSec(detectedDuration);
		}
		onFeedback(
			"success",
			`File "${file.name}" siap diputar pada pratinjau lokal.`,
		);
	}

	const isLive = phase === "recording" || phase === "paused";
	const needsResetConfirm =
		phase === "preview" && (selectedDurationSec ?? 0) > 10 && !confirmReset;
	const selectedMime = selectedBlob?.type
		? normalizeBaseAudioMime(selectedBlob.type)
		: null;

	return (
		<section
			aria-label="Perekam dan Pratinjau Audio Mengajar"
			className="island-shell rounded-2xl p-6 space-y-5"
		>
			<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
				<div className="space-y-1">
					<h2 className="text-lg font-bold text-[var(--sea-ink)]">
						Rekaman Suara Mengajar
					</h2>
					<p className="text-xs text-[var(--sea-ink-soft)] max-w-2xl">
						Rekam langsung selama 30–60 menit dari perangkat atau pilih file
						rekaman HP / voice note untuk diputar dan diunduh secara lokal.
					</p>
				</div>

				<span className="inline-flex shrink-0 items-center self-start rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1 text-[11px] font-bold text-[var(--lagoon-deep)]">
					Mode Pratinjau Lokal
				</span>
			</div>

			<div className="flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50/90 px-4 py-3 text-xs text-sky-950">
				<Info className="h-4 w-4 shrink-0 mt-0.5 text-sky-700" />
				<p className="leading-relaxed">
					Saat ini rekaman disimpan sementara di browser Anda untuk uji coba UI
					rekam, putar, dan unduh lokal. Penyimpanan permanen ke{" "}
					<strong>Cloudflare R2</strong> akan disambungkan pada tahap
					berikutnya.
				</p>
			</div>

			<div
				role="tablist"
				aria-label="Pilih metode suara"
				className="inline-flex rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] p-1 gap-1"
			>
				<button
					type="button"
					role="tab"
					disabled={isLive}
					aria-selected={mode === "record"}
					onClick={() => {
						if (mode !== "record") {
							clearSelection();
							setMode("record");
						}
					}}
					className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
						mode === "record"
							? "bg-[var(--lagoon-deep)] text-white shadow-sm"
							: "text-[var(--sea-ink)] hover:bg-white/70"
					}`}
				>
					<Mic className="h-3.5 w-3.5" />
					<span>Rekam Langsung</span>
				</button>

				<button
					type="button"
					role="tab"
					disabled={isLive}
					aria-selected={mode === "upload"}
					onClick={() => {
						if (mode !== "upload") {
							clearSelection();
							setMode("upload");
						}
					}}
					className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
						mode === "upload"
							? "bg-[var(--lagoon-deep)] text-white shadow-sm"
							: "text-[var(--sea-ink)] hover:bg-white/70"
					}`}
				>
					<UploadCloud className="h-3.5 w-3.5" />
					<span>Pilih File Rekaman</span>
				</button>
			</div>

			{mode === "record" ? (
				<div className="rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-5 space-y-5">
					{isRecordingUnsupported ? (
						<div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 space-y-1">
							<p className="font-bold">Perekaman browser tidak tersedia</p>
							<p>
								Akses mikrofon memerlukan koneksi HTTPS (atau{" "}
								<code className="font-mono">localhost</code>) dan dukungan{" "}
								<code className="font-mono">MediaRecorder</code>. Silakan pilih
								tab <strong>Pilih File Rekaman</strong>.
							</p>
						</div>
					) : null}

					{phase === "idle" ? (
						<div className="space-y-4">
							<div className="space-y-2">
								<span className="block text-xs font-bold uppercase tracking-wider text-[var(--kicker)]">
									Kualitas &amp; Ukuran Rekaman
								</span>
								<div className="grid gap-2.5 sm:grid-cols-2">
									<label
										className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs cursor-pointer transition-colors ${
											bitrate === 24000
												? "border-[var(--lagoon-deep)] bg-white ring-1 ring-[var(--lagoon)]"
												: "border-[var(--line)] bg-white/70 hover:bg-white"
										}`}
									>
										<input
											type="radio"
											name="recorder-bitrate"
											checked={bitrate === 24000}
											onChange={() => setBitrate(24000)}
											className="mt-0.5 accent-[var(--lagoon-deep)]"
										/>
										<span className="space-y-0.5">
											<span className="block font-bold text-[var(--sea-ink)]">
												Hemat 30–60 Menit (24 kbps)
											</span>
											<span className="block text-[var(--sea-ink-soft)]">
												Rekomendasi. Sekitar ~10 MB per jam, tetap jelas untuk
												suara mengajar.
											</span>
										</span>
									</label>

									<label
										className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs cursor-pointer transition-colors ${
											bitrate === 48000
												? "border-[var(--lagoon-deep)] bg-white ring-1 ring-[var(--lagoon)]"
												: "border-[var(--line)] bg-white/70 hover:bg-white"
										}`}
									>
										<input
											type="radio"
											name="recorder-bitrate"
											checked={bitrate === 48000}
											onChange={() => setBitrate(48000)}
											className="mt-0.5 accent-[var(--lagoon-deep)]"
										/>
										<span className="space-y-0.5">
											<span className="block font-bold text-[var(--sea-ink)]">
												Jernih (48 kbps)
											</span>
											<span className="block text-[var(--sea-ink-soft)]">
												Sekitar ~21 MB per jam. Cocok untuk ruang kelas agak
												luas atau suara pelan.
											</span>
										</span>
									</label>
								</div>
							</div>

							<button
								type="button"
								disabled={isRecordingUnsupported}
								onClick={() => void handleStartRecording()}
								className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#246f76] disabled:opacity-50 cursor-pointer"
							>
								<Mic className="h-4 w-4 text-white" />
								<span>Mulai Rekam Mengajar</span>
							</button>
						</div>
					) : null}

					{isLive ? (
						<div className="space-y-5">
							<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
								<div className="flex items-center gap-3">
									<span
										className={`inline-flex h-3 w-3 rounded-full ${
											phase === "recording"
												? "bg-red-500 animate-pulse"
												: "bg-amber-500"
										}`}
									/>
									<div>
										<p className="font-mono text-3xl font-bold tracking-tight text-[var(--sea-ink)]">
											{formatAudioDuration(elapsedSec)}
										</p>
										<p className="text-xs text-[var(--sea-ink-soft)]">
											{phase === "recording" ? "Sedang merekam..." : "Dijeda"}
											{" • "}Estimasi ukuran:{" "}
											<strong className="text-[var(--sea-ink)]">
												{formatFileSize(recordedBytesEstimate)}
											</strong>
										</p>
									</div>
								</div>

								<div
									aria-hidden="true"
									className="flex h-12 items-end gap-1 rounded-xl border border-[var(--line)] bg-white/90 px-3 py-2"
								>
									{LEVEL_BAR_IDS.map((barId, index) => {
										const level = levels[index] ?? 0.12;
										return (
											<span
												key={barId}
												style={{ height: `${Math.round(level * 100)}%` }}
												className={`w-1.5 rounded-full transition-all duration-75 ${
													phase === "recording"
														? "bg-[var(--lagoon-deep)]"
														: "bg-slate-300"
												}`}
											/>
										);
									})}
								</div>
							</div>

							<div className="flex flex-wrap items-center gap-2.5">
								<button
									type="button"
									onClick={handlePauseResume}
									className="inline-flex items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)] cursor-pointer"
								>
									{phase === "recording" ? (
										<>
											<Pause className="h-4 w-4 text-amber-600" />
											<span>Jeda</span>
										</>
									) : (
										<>
											<Play className="h-4 w-4 text-emerald-600" />
											<span>Lanjutkan</span>
										</>
									)}
								</button>

								<button
									type="button"
									onClick={handleStopRecording}
									className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-700 cursor-pointer"
								>
									<Square className="h-4 w-4 fill-white text-white" />
									<span>Selesai Rekam</span>
								</button>
							</div>
						</div>
					) : null}

					{phase === "preview" ? (
						<p className="text-xs text-[var(--sea-ink-soft)]">
							Rekaman selesai. Dengarkan hasilnya pada pemutar di bawah, unduh
							cadangan lokal jika diperlukan, atau klik{" "}
							<strong>Rekam Ulang</strong> untuk membuat rekaman baru.
						</p>
					) : null}
				</div>
			) : (
				<div className="space-y-4">
					<button
						type="button"
						onDragOver={(e) => {
							e.preventDefault();
							setIsDragOver(true);
						}}
						onDragLeave={() => setIsDragOver(false)}
						onDrop={(e) => {
							e.preventDefault();
							setIsDragOver(false);
							const file = e.dataTransfer.files?.[0] ?? null;
							void handleSelectExternalFile(file);
						}}
						onClick={() => fileInputRef.current?.click()}
						className={`flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer ${
							isDragOver
								? "border-[var(--lagoon-deep)] bg-[var(--lagoon)]/10"
								: "border-[var(--line)] bg-[var(--chip-bg)] hover:bg-white/90"
						}`}
					>
						<UploadCloud className="h-9 w-9 text-[var(--lagoon-deep)]" />
						<p className="text-sm font-bold text-[var(--sea-ink)]">
							Seret berkas rekaman ke sini atau klik untuk memilih
						</p>
						<p className="text-xs text-[var(--sea-ink-soft)]">
							Mendukung WebM, OGG/Opus, M4A, MP3, WAV, AAC, FLAC (maks.{" "}
							{MAX_LOCAL_FILE_MB} MB)
						</p>
					</button>
					<input
						ref={fileInputRef}
						type="file"
						accept="audio/*,.webm,.ogg,.opus,.m4a,.mp3,.wav,.aac,.mp4,.flac,.3gp"
						onChange={(e) => {
							const file = e.target.files?.[0] ?? null;
							void handleSelectExternalFile(file);
						}}
						className="sr-only"
					/>
				</div>
			)}

			{phase === "preview" && selectedBlob && previewUrl ? (
				<div className="space-y-4">
					<SessionAudioPlayer
						src={previewUrl}
						title={selectedFileName || `Rekaman Pertemuan #${sessionId}`}
						mimeType={selectedMime}
						fileSizeBytes={selectedBlob.size}
						initialDurationSec={selectedDurationSec}
						badgeLabel="Pratinjau Lokal"
					/>

					<div className="flex flex-wrap items-center gap-2.5">
						<button
							type="button"
							disabled
							title="Penyimpanan Cloudflare R2 akan diintegrasikan pada tahap berikutnya."
							className="inline-flex items-center gap-2 rounded-xl bg-[var(--palm)] px-5 py-2.5 text-sm font-semibold text-white opacity-55 cursor-not-allowed"
						>
							<CloudUpload className="h-4 w-4 text-white" />
							<span>Simpan ke Cloud (Tahap Berikutnya — Cloudflare R2)</span>
						</button>

						<button
							type="button"
							onClick={handleDownloadBackup}
							className="inline-flex items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-4 py-2.5 text-xs font-semibold text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)] cursor-pointer"
						>
							<Download className="h-3.5 w-3.5 text-[var(--lagoon-deep)]" />
							<span>Unduh Cadangan Lokal</span>
						</button>

						{needsResetConfirm ? (
							<button
								type="button"
								onClick={() => setConfirmReset(true)}
								className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
							>
								<RotateCcw className="h-3.5 w-3.5" />
								<span>{mode === "record" ? "Rekam Ulang" : "Ganti File"}</span>
							</button>
						) : confirmReset ? (
							<div className="inline-flex items-center gap-1.5">
								<button
									type="button"
									onClick={clearSelection}
									className="rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
								>
									Ya, Buang Pratinjau
								</button>
								<button
									type="button"
									onClick={() => setConfirmReset(false)}
									className="rounded-xl border border-[var(--line)] bg-white px-3 py-2 text-xs font-semibold text-[var(--sea-ink)] cursor-pointer"
								>
									Batal
								</button>
							</div>
						) : (
							<button
								type="button"
								onClick={clearSelection}
								className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-white px-4 py-2.5 text-xs font-semibold text-[var(--sea-ink-soft)] hover:bg-[var(--link-bg-hover)] cursor-pointer"
							>
								<RotateCcw className="h-3.5 w-3.5" />
								<span>{mode === "record" ? "Rekam Ulang" : "Ganti File"}</span>
							</button>
						)}
					</div>
				</div>
			) : null}
		</section>
	);
}
