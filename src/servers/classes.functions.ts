import { createServerFn } from "@tanstack/react-start";
import { loggingMiddleware, requireAdminMiddleware } from "#/middlewares";
import { runServerAction, runServerQuery } from "#/servers/response.server";
import {
	countClassesSummaryService,
	createClassService,
	createClassSubjectService,
	deleteClassEnrollmentService,
	deleteClassService,
	deleteClassSubjectService,
	enrollStudentsToClassService,
	getClassDetailService,
	getClassesOverviewService,
	updateClassEnrollmentService,
	updateClassService,
	updateClassSubjectService,
} from "#/services/classes.service.server";
import type {
	ActionResult,
	ClassDetailData,
	ClassEnrollment,
	ClassesOverviewData,
	ClassRoom,
	ClassSubject,
} from "#/types";
import {
	classEnrollmentBatchSchema,
	classEnrollmentIdSchema,
	classEnrollmentUpdateSchema,
	classFormSchema,
	classIdSchema,
	classSubjectFormSchema,
	classSubjectIdSchema,
	classSubjectUpdateSchema,
	classUpdateSchema,
} from "#/validation";

const CLASSES_LOAD_ERROR =
	"Gagal memuat data kelas mengajar. Silakan coba lagi.";
const CLASSES_SAVE_ERROR =
	"Terjadi kesalahan saat menyimpan data kelas. Silakan coba lagi.";
const CLASSES_DELETE_ERROR =
	"Terjadi kesalahan saat menghapus data kelas. Silakan coba lagi.";

export const getClassesOverviewFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(async (): Promise<ClassesOverviewData> => {
		return runServerQuery(
			"classes:getClassesOverviewFn",
			CLASSES_LOAD_ERROR,
			() => getClassesOverviewService(),
		);
	});

export const getClassDetailFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(classIdSchema)
	.handler(async ({ data }): Promise<ClassDetailData | null> => {
		return runServerQuery("classes:getClassDetailFn", CLASSES_LOAD_ERROR, () =>
			getClassDetailService(data.id),
		);
	});

export const countClassesSummaryFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(
		async (): Promise<{
			totalClasses: number;
			activeTermClasses: number;
		}> => {
			return runServerQuery(
				"classes:countClassesSummaryFn",
				CLASSES_LOAD_ERROR,
				() => countClassesSummaryService(),
			);
		},
	);

export const createClassFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(classFormSchema)
	.handler(async ({ data }): Promise<ActionResult<ClassRoom>> => {
		return runServerAction("classes:createClassFn", CLASSES_SAVE_ERROR, () =>
			createClassService(data),
		);
	});

export const updateClassFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(classUpdateSchema)
	.handler(async ({ data }): Promise<ActionResult<ClassRoom>> => {
		return runServerAction("classes:updateClassFn", CLASSES_SAVE_ERROR, () =>
			updateClassService(data),
		);
	});

export const deleteClassFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(classIdSchema)
	.handler(async ({ data }): Promise<ActionResult<{ id: number }>> => {
		return runServerAction("classes:deleteClassFn", CLASSES_DELETE_ERROR, () =>
			deleteClassService(data.id),
		);
	});

export const createClassSubjectFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(classSubjectFormSchema)
	.handler(async ({ data }): Promise<ActionResult<ClassSubject>> => {
		return runServerAction(
			"classes:createClassSubjectFn",
			CLASSES_SAVE_ERROR,
			() => createClassSubjectService(data),
		);
	});

export const updateClassSubjectFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(classSubjectUpdateSchema)
	.handler(async ({ data }): Promise<ActionResult<ClassSubject>> => {
		return runServerAction(
			"classes:updateClassSubjectFn",
			CLASSES_SAVE_ERROR,
			() => updateClassSubjectService(data),
		);
	});

export const deleteClassSubjectFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(classSubjectIdSchema)
	.handler(async ({ data }): Promise<ActionResult<{ id: number }>> => {
		return runServerAction(
			"classes:deleteClassSubjectFn",
			CLASSES_DELETE_ERROR,
			() => deleteClassSubjectService(data.id),
		);
	});

export const enrollStudentsToClassFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(classEnrollmentBatchSchema)
	.handler(async ({ data }): Promise<ActionResult<{ count: number }>> => {
		return runServerAction(
			"classes:enrollStudentsToClassFn",
			CLASSES_SAVE_ERROR,
			() => enrollStudentsToClassService(data),
		);
	});

export const updateClassEnrollmentFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(classEnrollmentUpdateSchema)
	.handler(async ({ data }): Promise<ActionResult<ClassEnrollment>> => {
		return runServerAction(
			"classes:updateClassEnrollmentFn",
			CLASSES_SAVE_ERROR,
			() => updateClassEnrollmentService(data),
		);
	});

export const deleteClassEnrollmentFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(classEnrollmentIdSchema)
	.handler(async ({ data }): Promise<ActionResult<{ id: number }>> => {
		return runServerAction(
			"classes:deleteClassEnrollmentFn",
			CLASSES_DELETE_ERROR,
			() => deleteClassEnrollmentService(data.id),
		);
	});
