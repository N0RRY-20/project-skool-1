import {
	DeleteObjectCommand,
	GetObjectCommand,
	HeadObjectCommand,
	PutObjectCommand,
	S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const REQUIRED_R2_ENV_KEYS = [
	"R2_ENDPOINT",
	"R2_ACCESS_KEY_ID",
	"R2_SECRET_ACCESS_KEY",
	"R2_BUCKET_NAME",
] as const;

let cachedClient: S3Client | null = null;
let cachedSignature: string | null = null;

export function getMissingR2EnvKeys(): string[] {
	return REQUIRED_R2_ENV_KEYS.filter((key) => {
		const value = process.env[key]?.trim();
		return !value;
	});
}

export function isR2StorageConfigured(): boolean {
	return getMissingR2EnvKeys().length === 0;
}

function requireEnv(name: (typeof REQUIRED_R2_ENV_KEYS)[number]): string {
	const value = process.env[name]?.trim();
	if (!value) {
		throw new Error(`Environment variable ${name} belum diatur.`);
	}
	return value;
}

export function getR2BucketName(): string {
	return requireEnv("R2_BUCKET_NAME");
}

export function getS3Client(): S3Client {
	const endpoint = requireEnv("R2_ENDPOINT");
	const accessKeyId = requireEnv("R2_ACCESS_KEY_ID");
	const secretAccessKey = requireEnv("R2_SECRET_ACCESS_KEY");
	const signature = `${endpoint}|${accessKeyId}|${secretAccessKey}`;

	if (cachedClient && cachedSignature === signature) {
		return cachedClient;
	}

	cachedClient = new S3Client({
		region: "auto", // Wajib oleh AWS SDK v3, tidak dipakai oleh R2
		endpoint,
		credentials: {
			accessKeyId,
			secretAccessKey,
		},
		// Mencegah AWS SDK v3 menyisipkan x-amz-checksum-crc32 pada presigned PUT URL
		requestChecksumCalculation: "WHEN_REQUIRED",
		responseChecksumValidation: "WHEN_REQUIRED",
	});
	cachedSignature = signature;

	return cachedClient;
}

export function sanitizeFileName(fileName: string): string {
	const baseName = fileName.split(/[/\\]/).pop() ?? "";
	const cleaned = baseName
		.replace(/[^a-zA-Z0-9._-]/g, "-")
		.replace(/-+/g, "-")
		.replace(/^-+|-+$/g, "");
	return cleaned || "file";
}

export function buildObjectKey(folderPrefix: string, fileName: string): string {
	const normalizedPrefix = folderPrefix.replace(/^\/+|\/+$/g, "");
	const safeName = sanitizeFileName(fileName);
	return normalizedPrefix
		? `${normalizedPrefix}/${crypto.randomUUID()}-${safeName}`
		: `${crypto.randomUUID()}-${safeName}`;
}

export function extractFileNameFromObjectKey(
	objectKey: string,
	fallback = "file",
): string {
	const base = objectKey.split(/[/\\]/).pop()?.trim() ?? "";
	const withoutUuid = base.replace(
		/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/i,
		"",
	);
	return withoutUuid || fallback;
}

/**
 * Header Content-Disposition aman (RFC 5987) agar browser mengunduh file
 * menggunakan nama asli (mendukung spasi & karakter non-ASCII).
 */
export function buildContentDisposition(fileName: string): string {
	const safeAscii = fileName
		.replace(/[\r\n"\\]/g, "")
		.replace(/[^\x20-\x7e]/g, "_")
		.trim();
	const fallback = safeAscii || "file";
	const encoded = encodeURIComponent(fileName);
	return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

export async function createPresignedPutUrl({
	key,
	contentType,
	expiresIn = 3600,
}: {
	key: string;
	contentType: string;
	expiresIn?: number;
}): Promise<string> {
	return getSignedUrl(
		getS3Client(),
		new PutObjectCommand({
			Bucket: getR2BucketName(),
			Key: key,
			ContentType: contentType,
		}),
		{ expiresIn },
	);
}

export async function createPresignedGetUrl({
	key,
	expiresIn = 3600,
	downloadFileName,
}: {
	key: string;
	expiresIn?: number;
	downloadFileName?: string;
}): Promise<string> {
	return getSignedUrl(
		getS3Client(),
		new GetObjectCommand({
			Bucket: getR2BucketName(),
			Key: key,
			...(downloadFileName
				? {
						ResponseContentDisposition:
							buildContentDisposition(downloadFileName),
					}
				: {}),
		}),
		{ expiresIn },
	);
}

export async function headStorageObject(key: string): Promise<{
	exists: boolean;
	contentLength: number | null;
	contentType: string | null;
}> {
	try {
		const response = await getS3Client().send(
			new HeadObjectCommand({
				Bucket: getR2BucketName(),
				Key: key,
			}),
		);
		return {
			exists: true,
			contentLength:
				typeof response.ContentLength === "number"
					? response.ContentLength
					: null,
			contentType:
				typeof response.ContentType === "string" ? response.ContentType : null,
		};
	} catch (error) {
		const errObj =
			typeof error === "object" && error !== null
				? (error as {
						name?: unknown;
						$metadata?: { httpStatusCode?: unknown };
					})
				: null;
		const name = typeof errObj?.name === "string" ? errObj.name : "";
		const statusCode =
			typeof errObj?.$metadata?.httpStatusCode === "number"
				? errObj.$metadata.httpStatusCode
				: null;

		if (name === "NotFound" || name === "NoSuchKey" || statusCode === 404) {
			return { exists: false, contentLength: null, contentType: null };
		}

		throw error;
	}
}

export async function deleteStorageObject(key: string): Promise<void> {
	await getS3Client().send(
		new DeleteObjectCommand({
			Bucket: getR2BucketName(),
			Key: key,
		}),
	);
}
