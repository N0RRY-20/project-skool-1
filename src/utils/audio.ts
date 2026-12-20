/**
 * Memformat durasi detik menjadi `MM:SS` atau `HH:MM:SS` jika >= 1 jam.
 */
export function formatAudioDuration(
	seconds: number | null | undefined,
): string {
	if (
		seconds === null ||
		seconds === undefined ||
		!Number.isFinite(seconds) ||
		seconds < 0
	) {
		return "00:00";
	}

	const totalSeconds = Math.floor(seconds);
	const hours = Math.floor(totalSeconds / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const secs = totalSeconds % 60;

	const mm = String(minutes).padStart(2, "0");
	const ss = String(secs).padStart(2, "0");

	if (hours > 0) {
		return `${String(hours).padStart(2, "0")}:${mm}:${ss}`;
	}

	return `${mm}:${ss}`;
}

/**
 * Memformat ukuran berkas byte ke satuan B / KB / MB yang mudah dibaca.
 */
export function formatFileSize(bytes: number): string {
	if (!Number.isFinite(bytes) || bytes < 0) {
		return "0 B";
	}
	if (bytes < 1024) {
		return `${Math.round(bytes)} B`;
	}
	const kb = bytes / 1024;
	if (kb < 1024) {
		return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
	}
	const mb = kb / 1024;
	return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`;
}

/**
 * Menormalisasi MIME type audio (menghapus parameter `;codecs=...` dan menyeragamkan alias).
 */
export function normalizeBaseAudioMime(mimeType: string): string {
	const base = (mimeType.split(";")[0] ?? "").trim().toLowerCase();

	switch (base) {
		case "video/webm":
			return "audio/webm";
		case "audio/m4a":
		case "audio/x-m4a":
			return "audio/mp4";
		case "audio/mp3":
			return "audio/mpeg";
		case "audio/wave":
		case "audio/x-wav":
			return "audio/wav";
		default:
			return base;
	}
}

/**
 * Memilih format perekaman `MediaRecorder` paling efisien yang didukung browser.
 */
export function pickSupportedRecorderMimeType(): string | null {
	if (
		typeof window === "undefined" ||
		typeof MediaRecorder === "undefined" ||
		typeof MediaRecorder.isTypeSupported !== "function"
	) {
		return null;
	}

	const candidates = [
		"audio/webm;codecs=opus",
		"audio/ogg;codecs=opus",
		"audio/webm",
		"audio/mp4",
		"audio/aac",
	];

	for (const candidate of candidates) {
		if (MediaRecorder.isTypeSupported(candidate)) {
			return candidate;
		}
	}

	return null;
}

/**
 * Mengembalikan ekstensi berkas audio yang aman berdasarkan MIME type.
 */
export function getAudioFileExtensionFromMime(mimeType: string): string {
	const normalized = normalizeBaseAudioMime(mimeType);
	switch (normalized) {
		case "audio/webm":
			return "webm";
		case "audio/ogg":
		case "audio/opus":
			return "ogg";
		case "audio/mp4":
			return "m4a";
		case "audio/mpeg":
			return "mp3";
		case "audio/wav":
			return "wav";
		case "audio/aac":
			return "aac";
		case "audio/flac":
			return "flac";
		case "audio/3gpp":
		case "audio/3gpp2":
			return "3gp";
		default:
			return "webm";
	}
}

/**
 * Mengekstrak durasi (dalam detik bulat) dari Blob/File audio di sisi browser.
 * Mengembalikan `null` jika metadata tidak dapat dibaca atau melewati timeout 5 detik.
 */
export function extractAudioDurationFromBlob(
	blob: Blob,
): Promise<number | null> {
	if (typeof window === "undefined" || typeof document === "undefined") {
		return Promise.resolve(null);
	}

	return new Promise((resolve) => {
		const objectUrl = URL.createObjectURL(blob);
		const audio = document.createElement("audio");
		audio.preload = "metadata";

		let settled = false;
		const cleanup = (result: number | null) => {
			if (settled) return;
			settled = true;
			clearTimeout(timeoutId);
			audio.removeEventListener("loadedmetadata", handleLoaded);
			audio.removeEventListener("error", handleError);
			audio.src = "";
			URL.revokeObjectURL(objectUrl);
			resolve(result);
		};

		const handleLoaded = () => {
			const raw = audio.duration;
			if (Number.isFinite(raw) && raw >= 0) {
				cleanup(Math.round(raw));
			} else {
				cleanup(null);
			}
		};

		const handleError = () => {
			cleanup(null);
		};

		const timeoutId = window.setTimeout(() => {
			cleanup(null);
		}, 5000);

		audio.addEventListener("loadedmetadata", handleLoaded);
		audio.addEventListener("error", handleError);
		audio.src = objectUrl;
	});
}
