import { createFileRoute } from "@tanstack/react-router";
import { auth } from "#/lib/auth.server";
import { canAccessTeacherArea } from "#/lib/auth-role";
import {
	confirmSessionAudioUploadService,
	deleteSessionAudioService,
	getSessionAudioAccessService,
	requestSessionAudioUploadService,
} from "#/services/session-audio.service.server";
import {
	confirmSessionAudioUploadSchema,
	requestSessionAudioUploadSchema,
} from "#/validation";

function parsePositiveSessionId(raw: string): number | null {
	const parsed = Number(raw);
	if (!Number.isInteger(parsed) || parsed <= 0) {
		return null;
	}
	return parsed;
}

async function resolveAuthorizedActor(
	request: Request,
): Promise<
	{ actor: { id: string; role?: string | null } } | { response: Response }
> {
	const session = await auth.api.getSession({ headers: request.headers });
	if (!session?.user) {
		return {
			response: Response.json(
				{ error: "Sesi login tidak ditemukan. Silakan masuk kembali." },
				{ status: 401 },
			),
		};
	}

	if (session.user.banned) {
		return {
			response: Response.json(
				{ error: "Akun Anda sedang dinonaktifkan." },
				{ status: 403 },
			),
		};
	}

	if (!canAccessTeacherArea(session.user.role)) {
		return {
			response: Response.json(
				{ error: "Anda tidak memiliki izin mengakses rekaman pertemuan." },
				{ status: 403 },
			),
		};
	}

	return {
		actor: {
			id: session.user.id,
			role: session.user.role,
		},
	};
}

export const Route = createFileRoute("/api/sessions/$sessionId/audio")({
	server: {
		handlers: {
			GET: async ({ request, params }) => {
				const authResult = await resolveAuthorizedActor(request);
				if ("response" in authResult) {
					return authResult.response;
				}

				const sessionId = parsePositiveSessionId(params.sessionId);
				if (!sessionId) {
					return Response.json(
						{ error: "ID pertemuan tidak valid." },
						{ status: 400 },
					);
				}

				const result = await getSessionAudioAccessService(
					sessionId,
					authResult.actor,
				);
				if (!result.ok) {
					return Response.json(
						{ error: result.error },
						{ status: result.status },
					);
				}

				return Response.json(result.data);
			},
			POST: async ({ request, params }) => {
				const authResult = await resolveAuthorizedActor(request);
				if ("response" in authResult) {
					return authResult.response;
				}

				const sessionId = parsePositiveSessionId(params.sessionId);
				if (!sessionId) {
					return Response.json(
						{ error: "ID pertemuan tidak valid." },
						{ status: 400 },
					);
				}

				let body: unknown;
				try {
					body = await request.json();
				} catch {
					return Response.json(
						{ error: "Body JSON tidak valid." },
						{ status: 400 },
					);
				}

				const parsed = requestSessionAudioUploadSchema.safeParse(body);
				if (!parsed.success) {
					return Response.json(
						{
							error:
								parsed.error.issues[0]?.message ??
								"Data permintaan unggah audio tidak valid.",
						},
						{ status: 400 },
					);
				}

				const result = await requestSessionAudioUploadService(
					{
						sessionId,
						...parsed.data,
					},
					authResult.actor,
				);
				if (!result.ok) {
					return Response.json(
						{ error: result.error },
						{ status: result.status },
					);
				}

				return Response.json(result.data);
			},
			PATCH: async ({ request, params }) => {
				const authResult = await resolveAuthorizedActor(request);
				if ("response" in authResult) {
					return authResult.response;
				}

				const sessionId = parsePositiveSessionId(params.sessionId);
				if (!sessionId) {
					return Response.json(
						{ error: "ID pertemuan tidak valid." },
						{ status: 400 },
					);
				}

				let body: unknown;
				try {
					body = await request.json();
				} catch {
					return Response.json(
						{ error: "Body JSON tidak valid." },
						{ status: 400 },
					);
				}

				const parsed = confirmSessionAudioUploadSchema.safeParse(body);
				if (!parsed.success) {
					return Response.json(
						{
							error:
								parsed.error.issues[0]?.message ??
								"Data konfirmasi unggah audio tidak valid.",
						},
						{ status: 400 },
					);
				}

				const result = await confirmSessionAudioUploadService(
					{
						sessionId,
						...parsed.data,
					},
					authResult.actor,
				);
				if (!result.ok) {
					return Response.json(
						{ error: result.error },
						{ status: result.status },
					);
				}

				return Response.json(result.data);
			},
			DELETE: async ({ request, params }) => {
				const authResult = await resolveAuthorizedActor(request);
				if ("response" in authResult) {
					return authResult.response;
				}

				const sessionId = parsePositiveSessionId(params.sessionId);
				if (!sessionId) {
					return Response.json(
						{ error: "ID pertemuan tidak valid." },
						{ status: 400 },
					);
				}

				const result = await deleteSessionAudioService(
					sessionId,
					authResult.actor,
				);
				if (!result.ok) {
					return Response.json(
						{ error: result.error },
						{ status: result.status },
					);
				}

				return Response.json(result.data);
			},
		},
	},
});
