import { createServerFn } from "@tanstack/react-start";
import {
	loggingMiddleware,
	requireAdminMiddleware,
	requireTeacherOrAdminMiddleware,
} from "#/middlewares";
import { runServerAction, runServerQuery } from "#/servers/response.server";
import {
	activateAcademicTermService,
	createAcademicTermService,
	deleteAcademicTermService,
	getActiveAcademicTermService,
	listAcademicTermsService,
	updateAcademicTermService,
} from "#/services/academic-terms.service.server";
import type {
	AcademicTerm,
	AcademicTermWithStats,
	ActionResult,
	ActiveAcademicTermSummary,
} from "#/types";
import {
	academicTermFormSchema,
	academicTermIdSchema,
	academicTermUpdateSchema,
} from "#/validation";

const ACADEMIC_TERMS_LOAD_ERROR =
	"Gagal memuat data tahun ajaran dan semester. Silakan coba lagi.";
const ACADEMIC_TERMS_SAVE_ERROR =
	"Terjadi kesalahan saat menyimpan data tahun ajaran. Silakan coba lagi.";
const ACADEMIC_TERMS_DELETE_ERROR =
	"Terjadi kesalahan saat menghapus data tahun ajaran. Silakan coba lagi.";

export const listAcademicTermsFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(async (): Promise<AcademicTermWithStats[]> => {
		return runServerQuery(
			"academicTerms:listAcademicTermsFn",
			ACADEMIC_TERMS_LOAD_ERROR,
			() => listAcademicTermsService(),
		);
	});

export const getActiveAcademicTermFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(async (): Promise<ActiveAcademicTermSummary> => {
		return runServerQuery(
			"academicTerms:getActiveAcademicTermFn",
			ACADEMIC_TERMS_LOAD_ERROR,
			() => getActiveAcademicTermService(),
		);
	});

export const getActiveAcademicTermForStaffFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireTeacherOrAdminMiddleware])
	.handler(async (): Promise<ActiveAcademicTermSummary> => {
		return runServerQuery(
			"academicTerms:getActiveAcademicTermForStaffFn",
			ACADEMIC_TERMS_LOAD_ERROR,
			() => getActiveAcademicTermService(),
		);
	});

export const createAcademicTermFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(academicTermFormSchema)
	.handler(async ({ data }): Promise<ActionResult<AcademicTerm>> => {
		return runServerAction(
			"academicTerms:createAcademicTermFn",
			ACADEMIC_TERMS_SAVE_ERROR,
			() => createAcademicTermService(data),
		);
	});

export const updateAcademicTermFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(academicTermUpdateSchema)
	.handler(async ({ data }): Promise<ActionResult<AcademicTerm>> => {
		return runServerAction(
			"academicTerms:updateAcademicTermFn",
			ACADEMIC_TERMS_SAVE_ERROR,
			() => updateAcademicTermService(data),
		);
	});

export const activateAcademicTermFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(academicTermIdSchema)
	.handler(async ({ data }): Promise<ActionResult<AcademicTerm>> => {
		return runServerAction(
			"academicTerms:activateAcademicTermFn",
			ACADEMIC_TERMS_SAVE_ERROR,
			() => activateAcademicTermService(data.id),
		);
	});

export const deleteAcademicTermFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(academicTermIdSchema)
	.handler(async ({ data }): Promise<ActionResult<{ id: number }>> => {
		return runServerAction(
			"academicTerms:deleteAcademicTermFn",
			ACADEMIC_TERMS_DELETE_ERROR,
			() => deleteAcademicTermService(data.id),
		);
	});
