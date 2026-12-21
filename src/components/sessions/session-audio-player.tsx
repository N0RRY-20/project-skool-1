import {
	AlertCircle,
	Clock,
	Download,
	FileAudio,
	Pause,
	Play,
	RefreshCw,
	RotateCcw,
	RotateCw,
	Volume2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatAudioDuration, formatFileSize } from "#/utils/audio";

export interface AudioSeekRequest {
	seconds: number;
	nonce: number;
	label?: string;
}

interface SessionAudioPlayerProps {
	src: string;
	title?: string;
	mimeType?: string | null;
	fileSizeBytes?: number | null;
	initialDurationSec?: number | null;
	badgeLabel?: string;
	downloadUrl?: string | null;
	onRefreshUrl?: () => void;
	isRefreshingUrl?: boolean;
	seekRequest?: AudioSeekRequest | null;
}

const SPEED_OPTIONS = [1, 1.25, 1.5, 2] as const;

function getFiniteMediaDuration(el: HTMLAudioElement): number | null {
	return Number.isFinite(el.duration) && el.duration > 0 ? el.duration : null;
}

export function SessionAudioPlayer({
	src,
	title,
	mimeType,
	fileSizeBytes,
	initialDurationSec,
	badgeLabel = "Pratinjau Lokal",
	downloadUrl,
	onRefreshUrl,
	isRefreshingUrl = false,
	seekRequest,
}: SessionAudioPlayerProps) {
	const audioRef = useRef<HTMLAudioElement | null>(null);
	const pendingSeekRef = useRef<number | null>(null);
	const playbackRateRef = useRef<number>(1);

	const [isPlaying, setIsPlaying] = useState(false);
	const [currentTime, setCurrentTime] = useState(0);
	const [duration, setDuration] = useState(initialDurationSec ?? 0);
	const [playbackRate, setPlaybackRate] = useState<number>(1);
	const [playerError, setPlayerError] = useState<string | null>(null);
	const [activeEvidenceLabel, setActiveEvidenceLabel] = useState<string | null>(
		null,
	);

	// Reset state pemutaran setiap kali sumber audio berubah.
	useEffect(() => {
		const el = audioRef.current;
		pendingSeekRef.current = null;
		setIsPlaying(false);
		setCurrentTime(0);
		setDuration(initialDurationSec ?? 0);
		setPlayerError(null);
		setActiveEvidenceLabel(null);
		if (el && src) {
			el.playbackRate = playbackRateRef.current;
			el.load();
		}
	}, [src, initialDurationSec]);

	// Sinkronkan kecepatan putar tanpa memuat ulang audio.
	useEffect(() => {
		playbackRateRef.current = playbackRate;
		if (audioRef.current) {
			audioRef.current.playbackRate = playbackRate;
		}
	}, [playbackRate]);

	// Perbarui posisi slider lebih halus saat audio diputar (termasuk rekaman pendek WebM).
	useEffect(() => {
		if (!isPlaying) return;
		let rafId = 0;
		let lastUpdatedMs = 0;

		const tick = (nowMs: number) => {
			const el = audioRef.current;
			if (!el) return;
			if (nowMs - lastUpdatedMs >= 50) {
				lastUpdatedMs = nowMs;
				const nextTime = el.currentTime;
				setCurrentTime(nextTime);
				const finiteDur = getFiniteMediaDuration(el);
				if (finiteDur !== null) {
					setDuration(finiteDur);
				} else if (nextTime > 0) {
					setDuration((prev) => (nextTime > prev ? nextTime : prev));
				}
			}
			rafId = requestAnimationFrame(tick);
		};

		rafId = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(rafId);
	}, [isPlaying]);

	// Mendukung permintaan lompat detik (mis. bukti absensi/akhlak di tahap berikutnya).
	useEffect(() => {
		if (!seekRequest) return;
		const el = audioRef.current;
		if (!el) return;

		const targetSec = Math.max(0, seekRequest.seconds);
		setActiveEvidenceLabel(
			`Memutar detik ${formatAudioDuration(targetSec)}${seekRequest.label ? ` — ${seekRequest.label}` : ""}`,
		);
		setPlayerError(null);

		if (el.readyState >= 1) {
			el.currentTime = targetSec;
			setCurrentTime(targetSec);
			void el.play().catch(() => {
				setPlayerError(
					"Browser memblokir putar otomatis. Tekan tombol Putar untuk mendengarkan.",
				);
			});
		} else {
			pendingSeekRef.current = targetSec;
			el.load();
		}
	}, [seekRequest]);

	function handleLoadedMetadata() {
		const el = audioRef.current;
		if (!el) return;
		if (Number.isFinite(el.duration) && el.duration > 0) {
			setDuration(el.duration);
		}
		if (pendingSeekRef.current !== null) {
			const target = pendingSeekRef.current;
			pendingSeekRef.current = null;
			el.currentTime = target;
			setCurrentTime(target);
			void el.play().catch(() => {
				setPlayerError(
					"Browser memblokir putar otomatis. Tekan tombol Putar untuk mendengarkan.",
				);
			});
		}
	}

	function togglePlay() {
		const el = audioRef.current;
		if (!el) return;
		setPlayerError(null);
		if (el.paused) {
			if (el.ended) {
				el.currentTime = 0;
				setCurrentTime(0);
			}
			void el.play().catch(() => {
				setPlayerError(
					"Audio tidak dapat diputar. Pastikan format berkas didukung oleh browser Anda.",
				);
			});
		} else {
			el.pause();
		}
	}

	function seekBy(deltaSec: number) {
		const el = audioRef.current;
		if (!el) return;
		const maxDur =
			Number.isFinite(el.duration) && el.duration > 0 ? el.duration : duration;
		const next = Math.max(
			0,
			maxDur > 0
				? Math.min(maxDur, el.currentTime + deltaSec)
				: el.currentTime + deltaSec,
		);
		el.currentTime = next;
		setCurrentTime(next);
	}

	function handleSliderChange(nextSec: number) {
		const el = audioRef.current;
		if (!el) return;
		el.currentTime = nextSec;
		setCurrentTime(nextSec);
	}

	function handleRateChange(rate: number) {
		setPlaybackRate(rate);
		if (audioRef.current) {
			audioRef.current.playbackRate = rate;
		}
	}

	const effectiveDuration = duration > 0 ? duration : (initialDurationSec ?? 0);

	return (
		<div className="rounded-2xl border border-[var(--line)] bg-white/95 p-4 sm:p-5 space-y-4">
			<audio
				ref={audioRef}
				src={src}
				preload="metadata"
				onLoadedMetadata={handleLoadedMetadata}
				onDurationChange={() => {
					const el = audioRef.current;
					if (!el) return;
					const finiteDur = getFiniteMediaDuration(el);
					if (finiteDur !== null) {
						setDuration(finiteDur);
					}
				}}
				onTimeUpdate={() => {
					const el = audioRef.current;
					if (!el) return;
					const nextTime = el.currentTime;
					setCurrentTime(nextTime);
					const finiteDur = getFiniteMediaDuration(el);
					if (finiteDur !== null) {
						setDuration(finiteDur);
					} else if (nextTime > 0) {
						setDuration((prev) => (nextTime > prev ? nextTime : prev));
					}
				}}
				onPlay={() => setIsPlaying(true)}
				onPause={() => setIsPlaying(false)}
				onEnded={() => {
					const el = audioRef.current;
					const finiteDur = el ? getFiniteMediaDuration(el) : null;
					const finalTime =
						el && Number.isFinite(el.currentTime) && el.currentTime > 0
							? el.currentTime
							: 0;
					const endDuration =
						finiteDur ?? (finalTime > 0 ? finalTime : effectiveDuration);
					if (endDuration > 0) {
						setDuration(endDuration);
						setCurrentTime(endDuration);
					}
					setIsPlaying(false);
				}}
				onError={() =>
					setPlayerError(
						"Gagal memuat audio. Pastikan berkas tidak rusak dan formatnya didukung browser.",
					)
				}
			>
				<track kind="captions" label="Rekaman audio pertemuan" />
			</audio>

			<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<div className="flex items-center gap-2.5 min-w-0">
					<span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--palm)]/15 text-[var(--palm)]">
						<FileAudio className="h-4 w-4" />
					</span>
					<div className="min-w-0">
						<p className="truncate text-sm font-bold text-[var(--sea-ink)]">
							{title || "Rekaman Suara Pertemuan"}
						</p>
						<div className="flex flex-wrap items-center gap-2 text-xs text-[var(--sea-ink-soft)]">
							<span className="inline-flex items-center gap-1 font-mono font-semibold text-[var(--sea-ink)]">
								<Clock className="h-3 w-3 text-[var(--palm)]" />
								{formatAudioDuration(effectiveDuration)}
							</span>
							{fileSizeBytes !== null && fileSizeBytes !== undefined ? (
								<span>&bull; {formatFileSize(fileSizeBytes)}</span>
							) : null}
							{mimeType ? <span>&bull; {mimeType}</span> : null}
						</div>
					</div>
				</div>

				<div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
					{downloadUrl ? (
						<a
							href={downloadUrl}
							rel="noopener noreferrer"
							className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-white px-3 py-1.5 text-[11px] font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
						>
							<Download className="h-3.5 w-3.5 text-[var(--lagoon-deep)]" />
							<span>Unduh Audio Asli</span>
						</a>
					) : null}

					{onRefreshUrl ? (
						<button
							type="button"
							disabled={isRefreshingUrl}
							onClick={onRefreshUrl}
							aria-label="Perbarui tautan audio"
							title="Perbarui tautan presigned audio"
							className="inline-flex items-center justify-center rounded-xl border border-[var(--line)] bg-white p-1.5 text-[var(--lagoon-deep)] hover:bg-[var(--link-bg-hover)] disabled:opacity-50 cursor-pointer"
						>
							<RefreshCw
								className={`h-3.5 w-3.5 ${isRefreshingUrl ? "animate-spin" : ""}`}
							/>
						</button>
					) : null}

					<span className="inline-flex shrink-0 items-center rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1 text-[11px] font-bold text-[var(--lagoon-deep)]">
						{badgeLabel}
					</span>
				</div>
			</div>

			{activeEvidenceLabel ? (
				<div className="flex items-center gap-2 rounded-xl border border-[var(--lagoon)]/40 bg-[var(--lagoon)]/10 px-3.5 py-2 text-xs font-semibold text-[var(--sea-ink)]">
					<Volume2 className="h-3.5 w-3.5 shrink-0 text-[var(--lagoon-deep)]" />
					<span className="flex-1">{activeEvidenceLabel}</span>
				</div>
			) : null}

			{playerError ? (
				<div
					role="alert"
					className="flex flex-wrap items-start gap-2 rounded-xl border border-red-200 bg-red-50/90 px-3.5 py-2 text-xs text-red-900"
				>
					<AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-red-600" />
					<span className="flex-1 min-w-[180px]">{playerError}</span>
					{onRefreshUrl ? (
						<button
							type="button"
							disabled={isRefreshingUrl}
							onClick={onRefreshUrl}
							className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-red-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-800 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
						>
							<RefreshCw
								className={`h-3 w-3 ${isRefreshingUrl ? "animate-spin" : ""}`}
							/>
							<span>{isRefreshingUrl ? "Memuat..." : "Muat Ulang Tautan"}</span>
						</button>
					) : null}
				</div>
			) : null}

			<div className="flex flex-col gap-3 rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-3.5 sm:flex-row sm:items-center">
				<div className="flex items-center gap-2 shrink-0">
					<button
						type="button"
						onClick={togglePlay}
						aria-label={isPlaying ? "Jeda audio" : "Putar audio"}
						className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--lagoon-deep)] text-white shadow-sm hover:bg-[#246f76] cursor-pointer"
					>
						{isPlaying ? (
							<Pause className="h-4 w-4 text-white" />
						) : (
							<Play className="h-4 w-4 text-white ml-0.5" />
						)}
					</button>

					<button
						type="button"
						onClick={() => seekBy(-10)}
						aria-label="Mundur 10 detik"
						className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)] cursor-pointer"
					>
						<RotateCcw className="h-3.5 w-3.5 text-[var(--lagoon-deep)]" />
						<span>-10</span>
					</button>

					<button
						type="button"
						onClick={() => seekBy(10)}
						aria-label="Maju 10 detik"
						className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)] cursor-pointer"
					>
						<span>+10</span>
						<RotateCw className="h-3.5 w-3.5 text-[var(--lagoon-deep)]" />
					</button>
				</div>

				<div className="flex flex-1 items-center gap-3 min-w-0">
					<span className="font-mono text-xs font-semibold text-[var(--sea-ink)] w-12 text-right shrink-0">
						{formatAudioDuration(currentTime)}
					</span>
					<input
						type="range"
						min={0}
						max={effectiveDuration > 0 ? effectiveDuration : 1}
						step="any"
						value={
							effectiveDuration > 0
								? Math.min(currentTime, effectiveDuration)
								: 0
						}
						onChange={(e) => handleSliderChange(Number(e.target.value))}
						aria-label="Posisi pemutaran audio"
						className="flex-1 accent-[var(--lagoon-deep)] cursor-pointer"
					/>
					<span className="font-mono text-xs text-[var(--sea-ink-soft)] w-12 shrink-0">
						{formatAudioDuration(effectiveDuration)}
					</span>
				</div>

				<div className="flex items-center gap-1 shrink-0">
					{SPEED_OPTIONS.map((rate) => (
						<button
							key={rate}
							type="button"
							onClick={() => handleRateChange(rate)}
							className={`rounded-lg border px-2 py-1 text-[11px] font-bold cursor-pointer ${
								playbackRate === rate
									? "border-[var(--lagoon-deep)] bg-[var(--lagoon-deep)] text-white"
									: "border-[var(--line)] bg-white text-[var(--sea-ink-soft)] hover:bg-[var(--link-bg-hover)]"
							}`}
						>
							{rate}x
						</button>
					))}
				</div>
			</div>
		</div>
	);
}
