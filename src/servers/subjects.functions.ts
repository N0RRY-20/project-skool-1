import { createServerFn } from "@tanstack/react-start";
import { loggingMiddleware, requireAdminMiddleware } from "#/middlewares";
import { runServerAction, runServerQuery } from "#/servers/response.server";
import {
	countSubjectsService,
	createSubjectService,
	deleteSubjectService,
	listSubjectsService,
	updateSubjectService,
} from "#/services/subjects.service.server";
import type { ActionResult, Subject, SubjectWithStats } from "#/types";
import {
	subjectFormSchema,
	subjectIdSchema,
	subjectUpdateSchema,
} from "#/validation";

const SUBJECTS_LOAD_ERROR =
	"Gagal memuat daftar mata pelajaran. Silakan coba lagi.";
const SUBJECTS_SAVE_ERROR =
	"Terjadi kesalahan saat menyimpan data mata pelajaran. Silakan coba lagi.";
const SUBJECTS_DELETE_ERROR =
	"Terjadi kesalahan saat menghapus mata pelajaran. Silakan coba lagi.";

export const listSubjectsFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(async (): Promise<SubjectWithStats[]> => {
		return runServerQuery("subjects:listSubjectsFn", SUBJECTS_LOAD_ERROR, () =>
			listSubjectsService(),
		);
	});

export const countSubjectsFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(async (): Promise<number> => {
		return runServerQuery("subjects:countSubjectsFn", SUBJECTS_LOAD_ERROR, () =>
			countSubjectsService(),
		);
	});

export const createSubjectFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(subjectFormSchema)
	.handler(async ({ data }): Promise<ActionResult<Subject>> => {
		return runServerAction(
			"subjects:createSubjectFn",
			SUBJECTS_SAVE_ERROR,
			() => createSubjectService(data),
		);
	});

export const updateSubjectFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(subjectUpdateSchema)
	.handler(async ({ data }): Promise<ActionResult<Subject>> => {
		return runServerAction(
			"subjects:updateSubjectFn",
			SUBJECTS_SAVE_ERROR,
			() => updateSubjectService(data),
		);
	});

export const deleteSubjectFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(subjectIdSchema)
	.handler(async ({ data }): Promise<ActionResult<{ id: number }>> => {
		return runServerAction(
			"subjects:deleteSubjectFn",
			SUBJECTS_DELETE_ERROR,
			() => deleteSubjectService(data.id),
		);
	});
