import { isServiceError } from "#/services/service-error.server";
import type { ActionResult } from "#/types";
import { handleServerError } from "#/utils/server-error.server";

/**
 * Menjalankan query server function dengan pencatatan error ter-scope
 * serta fallback aman untuk client.
 */
export async function runServerQuery<T>(
	scope: string,
	fallbackMessage: string,
	handler: () => Promise<T>,
): Promise<T> {
	try {
		return await handler();
	} catch (error) {
		handleServerError(scope, error, fallbackMessage);
	}
}

/**
 * Menjalankan mutasi/aksi server function dengan kontrak seragam:
 * - sukses: `{ success: true, data }`
 * - error domain terkontrol (`ServiceError`): `{ success: false, error }`
 * - error sistem tak terduga: dicatat lewat `handleServerError(scope, ...)`
 */
export async function runServerAction<T>(
	scope: string,
	fallbackMessage: string,
	handler: () => Promise<T>,
): Promise<ActionResult<T>> {
	try {
		const data = await handler();
		return { success: true, data };
	} catch (error) {
		if (isServiceError(error)) {
			return { success: false, error: error.message };
		}
		handleServerError(scope, error, fallbackMessage);
	}
}
