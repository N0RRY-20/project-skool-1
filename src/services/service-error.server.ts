/**
 * Error terkontrol pada layer service untuk membedakan kegagalan aturan bisnis/validasi
 * dari error sistem tak terduga.
 */
export class ServiceError extends Error {
	readonly code: string;
	readonly statusCode: number;

	constructor(message: string, code = "DOMAIN_ERROR", statusCode = 400) {
		super(message);
		this.name = "ServiceError";
		this.code = code;
		this.statusCode = statusCode;
	}
}

export function isServiceError(error: unknown): error is ServiceError {
	return error instanceof ServiceError;
}

export function throwIfDomainError(
	domainMessage: string | null,
	statusCode = 400,
	code = "DOMAIN_ERROR",
): void {
	if (domainMessage) {
		throw new ServiceError(domainMessage, code, statusCode);
	}
}
