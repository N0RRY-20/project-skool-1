export const MAX_SESSION_AUDIO_SIZE_MB = 100;
export const MAX_SESSION_AUDIO_SIZE_BYTES =
	MAX_SESSION_AUDIO_SIZE_MB * 1024 * 1024;

export const ALLOWED_SESSION_AUDIO_MIME_TYPES = [
	"audio/webm",
	"audio/ogg",
	"audio/opus",
	"audio/mp4",
	"audio/mpeg",
	"audio/wav",
	"audio/aac",
	"audio/flac",
	"audio/3gpp",
	"audio/3gpp2",
] as const;

const ALLOWED_SESSION_AUDIO_MIME_SET = new Set<string>(
	ALLOWED_SESSION_AUDIO_MIME_TYPES,
);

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

/**
 * Memeriksa apakah MIME type (setelah dinormalisasi) termasuk format audio yang diizinkan.
 */
export function isAllowedSessionAudioMime(mimeType: string): boolean {
	return ALLOWED_SESSION_AUDIO_MIME_SET.has(normalizeBaseAudioMime(mimeType));
}

/**
 * Menebak MIME type audio dari ekstensi nama berkas bila browser tidak mengisinya.
 */
export function inferAudioMimeFromFileName(fileName: string): string | null {
	const base = fileName.split(/[?#]/)[0]?.trim().toLowerCase() ?? "";
	const dotIndex = base.lastIndexOf(".");
	if (dotIndex < 0 || dotIndex === base.length - 1) {
		return null;
	}

	const ext = base.slice(dotIndex);
	switch (ext) {
		case ".webm":
			return "audio/webm";
		case ".ogg":
		case ".opus":
			return "audio/ogg";
		case ".m4a":
		case ".mp4":
			return "audio/mp4";
		case ".mp3":
			return "audio/mpeg";
		case ".wav":
			return "audio/wav";
		case ".aac":
			return "audio/aac";
		case ".flac":
			return "audio/flac";
		case ".3gp":
			return "audio/3gpp";
		case ".3g2":
			return "audio/3gpp2";
		default:
			return null;
	}
}

/**
 * Menentukan MIME type final audio untuk presigning & validasi server/client.
 * Jika MIME kosong atau `application/octet-stream`, mencoba inferensi dari ekstensi nama berkas.
 */
export function resolveUploadAudioMime(
	rawMime: string | null | undefined,
	fileName: string,
): string {
	const normalized = normalizeBaseAudioMime(rawMime ?? "");
	if (ALLOWED_SESSION_AUDIO_MIME_SET.has(normalized)) {
		return normalized;
	}

	if (!normalized || normalized === "application/octet-stream") {
		const inferred = inferAudioMimeFromFileName(fileName);
		if (inferred) {
			return inferred;
		}
	}

	return normalized || "application/octet-stream";
}
