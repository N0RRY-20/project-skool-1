import {
	attachSessionAudioRecord,
	clearSessionAudioRecord,
	getSessionAudioRecord,
	resolveSessionConstraintError,
	type SessionActor,
	SessionDomainError,
} from "#/db/repositories/teaching-sessions.repository.server";
import {
	buildObjectKey,
	createPresignedGetUrl,
	createPresignedPutUrl,
	deleteStorageObject,
	extractFileNameFromObjectKey,
	getMissingR2EnvKeys,
	headStorageObject,
	isR2StorageConfigured,
} from "#/lib/storage.server";
import type {
	SessionAudioAccess,
	SessionAudioUploadRequestResult,
} from "#/types";
import {
	getAudioFileExtensionFromMime,
	isAllowedSessionAudioMime,
	MAX_SESSION_AUDIO_SIZE_BYTES,
	MAX_SESSION_AUDIO_SIZE_MB,
	resolveUploadAudioMime,
} from "#/utils/audio";
import { extractErrorCauseChain } from "#/utils/server-error.server";

export type ServiceResult<T> =
	| { ok: true; data: T }
	| { ok: false; status: 400 | 401 | 403 | 404 | 409 | 500; error: string };

export const SESSION_AUDIO_URL_TTL_SEC = 3600;

export function getSessionAudioFolderPrefix(sessionId: number): string {
	return `teaching-sessions/${sessionId}`;
}

export function isValidSessionAudioObjectKey(
	sessionId: number,
	key: string,
): boolean {
	if (!Number.isInteger(sessionId) || sessionId <= 0) {
		return false;
	}
	const prefix = `${getSessionAudioFolderPrefix(sessionId)}/`;
	if (!key.startsWith(prefix)) {
		return false;
	}
	const suffix = key.slice(prefix.length);
	if (suffix.length === 0 || suffix.length > 320) {
		return false;
	}
	if (suffix.includes("/") || suffix.includes("\\") || suffix.includes("..")) {
		return false;
	}
	for (let i = 0; i < suffix.length; i++) {
		const code = suffix.charCodeAt(i);
		if (code <= 0x1f || code === 0x7f) {
			return false;
		}
	}
	return true;
}

function ensureFileNameHasExtension(
	fileName: string,
	mimeType: string,
): string {
	const trimmed = fileName.trim();
	const base = trimmed.split(/[/\\]/).pop()?.trim() ?? "";
	if (!base) {
		return `rekaman.${getAudioFileExtensionFromMime(mimeType)}`;
	}
	if (base.includes(".")) {
		return base;
	}
	return `${base}.${getAudioFileExtensionFromMime(mimeType)}`;
}

function logServiceFailure(scope: string, error: unknown): void {
	const message = error instanceof Error ? error.message : String(error);
	const cause = extractErrorCauseChain(error);
	console.error(`[${scope}] Failed:`, { message, cause, error });
}

async function signSessionAudioAccess(record: {
	id: number;
	audioPath: string;
	audioMime: string;
	durationSec: number | null;
}): Promise<SessionAudioAccess> {
	const fallbackName = `rekaman-pertemuan-${record.id}.${getAudioFileExtensionFromMime(record.audioMime)}`;
	const fileName = extractFileNameFromObjectKey(record.audioPath, fallbackName);

	const [previewUrl, downloadUrl] = await Promise.all([
		createPresignedGetUrl({
			key: record.audioPath,
			expiresIn: SESSION_AUDIO_URL_TTL_SEC,
		}),
		createPresignedGetUrl({
			key: record.audioPath,
			expiresIn: SESSION_AUDIO_URL_TTL_SEC,
			downloadFileName: fileName,
		}),
	]);

	return {
		key: record.audioPath,
		fileName,
		contentType: record.audioMime,
		durationSec: record.durationSec,
		previewUrl,
		downloadUrl,
		expiresInSec: SESSION_AUDIO_URL_TTL_SEC,
	};
}

/**
 * Memvalidasi hak akses & kebijakan berkas lalu menerbitkan presigned PUT URL
 * agar browser dapat mengunggah rekaman suara langsung ke Cloudflare R2.
 */
export async function requestSessionAudioUploadService(
	input: {
		sessionId: number;
		fileName: string;
		contentType?: string;
		sizeBytes: number;
	},
	actor: SessionActor,
): Promise<ServiceResult<SessionAudioUploadRequestResult>> {
	if (!Number.isInteger(input.sessionId) || input.sessionId <= 0) {
		return { ok: false, status: 400, error: "ID pertemuan tidak valid." };
	}

	const fileName = input.fileName.trim();
	if (!fileName) {
		return {
			ok: false,
			status: 400,
			error: "Nama berkas audio wajib diisi.",
		};
	}

	if (
		!Number.isSafeInteger(input.sizeBytes) ||
		input.sizeBytes <= 0 ||
		input.sizeBytes > MAX_SESSION_AUDIO_SIZE_BYTES
	) {
		return {
			ok: false,
			status: 400,
			error:
				input.sizeBytes <= 0
					? "Berkas audio tidak boleh kosong."
					: `Ukuran berkas melebihi batas maksimal ${MAX_SESSION_AUDIO_SIZE_MB} MB.`,
		};
	}

	const resolvedMime = resolveUploadAudioMime(input.contentType, fileName);
	if (!isAllowedSessionAudioMime(resolvedMime)) {
		return {
			ok: false,
			status: 400,
			error: `Tipe berkas audio "${resolvedMime}" tidak didukung. Gunakan WebM, OGG/Opus, M4A, MP3, WAV, AAC, FLAC, atau 3GP.`,
		};
	}

	try {
		const record = await getSessionAudioRecord(input.sessionId, actor, "write");
		if (!record) {
			return {
				ok: false,
				status: 404,
				error: "Pertemuan mengajar tidak ditemukan.",
			};
		}
		if (record.status === "approved") {
			return {
				ok: false,
				status: 409,
				error:
					"Pertemuan sudah disahkan. Buka kembali pertemuan terlebih dahulu sebelum mengunggah rekaman suara.",
			};
		}
		if (record.audioPath !== null) {
			return {
				ok: false,
				status: 409,
				error:
					"Pertemuan ini sudah memiliki rekaman suara. Hapus rekaman yang ada terlebih dahulu jika ingin merekam atau mengunggah ulang.",
			};
		}
	} catch (error) {
		if (error instanceof SessionDomainError) {
			return { ok: false, status: 403, error: error.message };
		}
		logServiceFailure("session-audio:requestUpload:access", error);
		return {
			ok: false,
			status: 500,
			error: "Gagal memeriksa izin pertemuan mengajar.",
		};
	}

	if (!isR2StorageConfigured()) {
		console.error("[session-audio:requestUpload] Missing R2 env keys:", {
			missing: getMissingR2EnvKeys(),
		});
		return {
			ok: false,
			status: 500,
			error:
				"Penyimpanan Cloudflare R2 belum dikonfigurasi di server. Pastikan variabel R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, dan R2_BUCKET_NAME sudah diatur.",
		};
	}

	const key = buildObjectKey(
		getSessionAudioFolderPrefix(input.sessionId),
		ensureFileNameHasExtension(fileName, resolvedMime),
	);

	try {
		const putUrl = await createPresignedPutUrl({
			key,
			contentType: resolvedMime,
			expiresIn: SESSION_AUDIO_URL_TTL_SEC,
		});

		return {
			ok: true,
			data: {
				sessionId: input.sessionId,
				key,
				fileName: extractFileNameFromObjectKey(key, fileName),
				contentType: resolvedMime,
				putUrl,
				expiresInSec: SESSION_AUDIO_URL_TTL_SEC,
			},
		};
	} catch (error) {
		logServiceFailure("session-audio:requestUpload:presign", error);
		return {
			ok: false,
			status: 500,
			error: "Gagal menyiapkan URL unggahan ke Cloudflare R2.",
		};
	}
}

/**
 * Memverifikasi keberadaan objek di Cloudflare R2 via `HeadObjectCommand`,
 * menyimpan metadata audio ke `teaching_sessions` secara atomik,
 * dan mengembalikan URL preview serta download bertanda tangan.
 */
export async function confirmSessionAudioUploadService(
	input: {
		sessionId: number;
		key: string;
		contentType?: string;
		durationSec?: number | null;
	},
	actor: SessionActor,
): Promise<ServiceResult<SessionAudioAccess>> {
	if (!Number.isInteger(input.sessionId) || input.sessionId <= 0) {
		return { ok: false, status: 400, error: "ID pertemuan tidak valid." };
	}

	const key = input.key.trim();
	if (!isValidSessionAudioObjectKey(input.sessionId, key)) {
		return {
			ok: false,
			status: 400,
			error: "Object key rekaman tidak valid untuk pertemuan ini.",
		};
	}

	let normalizedDuration: number | null = null;
	if (input.durationSec !== undefined && input.durationSec !== null) {
		if (
			!Number.isInteger(input.durationSec) ||
			input.durationSec < 0 ||
			input.durationSec > 86400
		) {
			return {
				ok: false,
				status: 400,
				error: "Durasi audio tidak valid (harus 0 sampai 86400 detik).",
			};
		}
		normalizedDuration = input.durationSec;
	}

	try {
		const record = await getSessionAudioRecord(input.sessionId, actor, "write");
		if (!record) {
			return {
				ok: false,
				status: 404,
				error: "Pertemuan mengajar tidak ditemukan.",
			};
		}
		if (record.status === "approved") {
			return {
				ok: false,
				status: 409,
				error:
					"Pertemuan sudah disahkan. Buka kembali pertemuan terlebih dahulu sebelum menyimpan rekaman suara.",
			};
		}
		if (record.audioPath !== null) {
			return {
				ok: false,
				status: 409,
				error:
					"Pertemuan ini sudah memiliki rekaman suara. Hapus rekaman yang ada terlebih dahulu jika ingin merekam atau mengunggah ulang.",
			};
		}
	} catch (error) {
		if (error instanceof SessionDomainError) {
			return { ok: false, status: 403, error: error.message };
		}
		logServiceFailure("session-audio:confirmUpload:access", error);
		return {
			ok: false,
			status: 500,
			error: "Gagal memeriksa izin pertemuan mengajar.",
		};
	}

	if (!isR2StorageConfigured()) {
		console.error("[session-audio:confirmUpload] Missing R2 env keys:", {
			missing: getMissingR2EnvKeys(),
		});
		return {
			ok: false,
			status: 500,
			error:
				"Penyimpanan Cloudflare R2 belum dikonfigurasi di server. Pastikan variabel R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, dan R2_BUCKET_NAME sudah diatur.",
		};
	}

	let headResult: Awaited<ReturnType<typeof headStorageObject>>;
	try {
		headResult = await headStorageObject(key);
	} catch (error) {
		logServiceFailure("session-audio:confirmUpload:head", error);
		return {
			ok: false,
			status: 500,
			error: "Gagal memverifikasi berkas audio di Cloudflare R2.",
		};
	}

	if (!headResult.exists) {
		return {
			ok: false,
			status: 400,
			error:
				"Berkas audio belum ditemukan di Cloudflare R2. Pastikan unggahan selesai lalu coba konfirmasi ulang.",
		};
	}

	if (headResult.contentLength !== null && headResult.contentLength <= 0) {
		return {
			ok: false,
			status: 400,
			error: "Berkas audio yang terunggah ke Cloudflare R2 kosong.",
		};
	}

	if (
		headResult.contentLength !== null &&
		headResult.contentLength > MAX_SESSION_AUDIO_SIZE_BYTES
	) {
		return {
			ok: false,
			status: 400,
			error: `Ukuran berkas di Cloudflare R2 melebihi batas maksimal ${MAX_SESSION_AUDIO_SIZE_MB} MB.`,
		};
	}

	const rawMime =
		(input.contentType?.trim() || "") !== ""
			? input.contentType
			: headResult.contentType;
	const resolvedMime = resolveUploadAudioMime(rawMime, key);
	if (!isAllowedSessionAudioMime(resolvedMime)) {
		return {
			ok: false,
			status: 400,
			error: `Tipe berkas audio "${resolvedMime}" tidak didukung.`,
		};
	}

	let attached: Awaited<ReturnType<typeof attachSessionAudioRecord>>;
	try {
		attached = await attachSessionAudioRecord(
			{
				sessionId: input.sessionId,
				audioPath: key,
				audioMime: resolvedMime,
				durationSec: normalizedDuration,
			},
			actor,
		);
	} catch (error) {
		const domainMsg = resolveSessionConstraintError(error);
		if (domainMsg) {
			return {
				ok: false,
				status: error instanceof SessionDomainError ? 409 : 400,
				error: domainMsg,
			};
		}
		logServiceFailure("session-audio:confirmUpload:attach", error);
		return {
			ok: false,
			status: 500,
			error: "Gagal menyimpan metadata rekaman suara ke database.",
		};
	}

	if (!attached || attached.audioPath === null || attached.audioMime === null) {
		return {
			ok: false,
			status: 404,
			error: "Pertemuan mengajar tidak ditemukan.",
		};
	}

	try {
		const access = await signSessionAudioAccess({
			id: attached.id,
			audioPath: attached.audioPath,
			audioMime: attached.audioMime,
			durationSec: attached.durationSec,
		});
		return { ok: true, data: access };
	} catch (error) {
		logServiceFailure("session-audio:confirmUpload:sign", error);
		return {
			ok: false,
			status: 500,
			error:
				"Rekaman tersimpan, namun tautan pemutaran Cloudflare R2 gagal dibuat. Silakan muat ulang halaman.",
		};
	}
}

/**
 * Mengambil presigned GET URL segar untuk preview (inline) dan download (attachment RFC 5987)
 * rekaman audio pertemuan.
 */
export async function getSessionAudioAccessService(
	sessionId: number,
	actor: SessionActor,
): Promise<ServiceResult<SessionAudioAccess>> {
	if (!Number.isInteger(sessionId) || sessionId <= 0) {
		return { ok: false, status: 400, error: "ID pertemuan tidak valid." };
	}

	let record: Awaited<ReturnType<typeof getSessionAudioRecord>>;
	try {
		record = await getSessionAudioRecord(sessionId, actor, "read");
	} catch (error) {
		if (error instanceof SessionDomainError) {
			return { ok: false, status: 403, error: error.message };
		}
		logServiceFailure("session-audio:getAccess:db", error);
		return {
			ok: false,
			status: 500,
			error: "Gagal mengambil metadata rekaman suara pertemuan.",
		};
	}

	if (!record) {
		return {
			ok: false,
			status: 404,
			error: "Pertemuan mengajar tidak ditemukan.",
		};
	}

	if (record.audioPath === null || record.audioMime === null) {
		return {
			ok: false,
			status: 404,
			error: "Pertemuan ini belum memiliki rekaman suara tersimpan.",
		};
	}

	if (!isR2StorageConfigured()) {
		console.error("[session-audio:getAccess] Missing R2 env keys:", {
			missing: getMissingR2EnvKeys(),
		});
		return {
			ok: false,
			status: 500,
			error:
				"Konfigurasi Cloudflare R2 belum lengkap di server sehingga tautan audio belum dapat dibuat.",
		};
	}

	try {
		const access = await signSessionAudioAccess({
			id: record.id,
			audioPath: record.audioPath,
			audioMime: record.audioMime,
			durationSec: record.durationSec,
		});
		return { ok: true, data: access };
	} catch (error) {
		logServiceFailure("session-audio:getAccess:sign", error);
		return {
			ok: false,
			status: 500,
			error: "Gagal membuat tautan pemutaran Cloudflare R2.",
		};
	}
}

/**
 * Menghapus berkas audio dari Cloudflare R2 lalu mengosongkan metadata audio
 * pada `teaching_sessions` secara atomik (hanya bila sesi belum disahkan dan
 * tidak sedang diproses).
 */
export async function deleteSessionAudioService(
	sessionId: number,
	actor: SessionActor,
): Promise<ServiceResult<{ sessionId: number; deletedKey: string }>> {
	if (!Number.isInteger(sessionId) || sessionId <= 0) {
		return { ok: false, status: 400, error: "ID pertemuan tidak valid." };
	}

	let record: Awaited<ReturnType<typeof getSessionAudioRecord>>;
	try {
		record = await getSessionAudioRecord(sessionId, actor, "write");
	} catch (error) {
		if (error instanceof SessionDomainError) {
			return { ok: false, status: 403, error: error.message };
		}
		logServiceFailure("session-audio:delete:access", error);
		return {
			ok: false,
			status: 500,
			error: "Gagal memeriksa izin pertemuan mengajar.",
		};
	}

	if (!record) {
		return {
			ok: false,
			status: 404,
			error: "Pertemuan mengajar tidak ditemukan.",
		};
	}

	if (record.status === "approved") {
		return {
			ok: false,
			status: 409,
			error:
				"Pertemuan sudah disahkan. Buka kembali pertemuan terlebih dahulu sebelum menghapus rekaman suara.",
		};
	}

	if (record.status === "processing") {
		return {
			ok: false,
			status: 409,
			error: "Rekaman suara sedang diproses dan tidak dapat dihapus saat ini.",
		};
	}

	if (record.audioPath === null) {
		return {
			ok: false,
			status: 404,
			error: "Pertemuan ini tidak memiliki rekaman suara untuk dihapus.",
		};
	}

	if (!isR2StorageConfigured()) {
		console.error("[session-audio:delete] Missing R2 env keys:", {
			missing: getMissingR2EnvKeys(),
		});
		return {
			ok: false,
			status: 500,
			error:
				"Konfigurasi Cloudflare R2 belum lengkap di server sehingga berkas audio tidak dapat dihapus.",
		};
	}

	try {
		await deleteStorageObject(record.audioPath);
	} catch (error) {
		logServiceFailure("session-audio:delete:storage", error);
		return {
			ok: false,
			status: 500,
			error:
				"Gagal menghapus berkas audio dari Cloudflare R2. Silakan coba lagi.",
		};
	}

	try {
		const cleared = await clearSessionAudioRecord(
			{
				sessionId,
				expectedAudioPath: record.audioPath,
			},
			actor,
		);
		if (!cleared) {
			return {
				ok: false,
				status: 404,
				error: "Pertemuan mengajar tidak ditemukan.",
			};
		}
	} catch (error) {
		const domainMsg = resolveSessionConstraintError(error);
		if (domainMsg) {
			return {
				ok: false,
				status: error instanceof SessionDomainError ? 409 : 400,
				error: domainMsg,
			};
		}
		logServiceFailure("session-audio:delete:db", error);
		return {
			ok: false,
			status: 500,
			error: "Gagal menghapus metadata rekaman suara dari database.",
		};
	}

	return {
		ok: true,
		data: {
			sessionId,
			deletedKey: record.audioPath,
		},
	};
}
