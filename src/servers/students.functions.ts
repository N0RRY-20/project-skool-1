import { createServerFn } from "@tanstack/react-start";
import { loggingMiddleware, requireAdminMiddleware } from "#/middlewares";
import { runServerAction, runServerQuery } from "#/servers/response.server";
import {
	countStudentsSummaryService,
	createStudentService,
	deleteStudentService,
	listStudentsService,
	updateStudentService,
} from "#/services/students.service.server";
import type {
	ActionResult,
	Student,
	StudentsSummaryStats,
	StudentWithStats,
} from "#/types";
import {
	studentFormSchema,
	studentIdSchema,
	studentUpdateSchema,
} from "#/validation";

const STUDENTS_LOAD_ERROR =
	"Gagal memuat data master santri. Silakan coba lagi.";
const STUDENTS_SAVE_ERROR =
	"Terjadi kesalahan saat menyimpan data santri. Silakan coba lagi.";
const STUDENTS_DELETE_ERROR =
	"Terjadi kesalahan saat menghapus data santri. Silakan coba lagi.";

export const listStudentsFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(async (): Promise<StudentWithStats[]> => {
		return runServerQuery("students:listStudentsFn", STUDENTS_LOAD_ERROR, () =>
			listStudentsService(),
		);
	});

export const countStudentsSummaryFn = createServerFn({ method: "GET" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.handler(async (): Promise<StudentsSummaryStats> => {
		return runServerQuery(
			"students:countStudentsSummaryFn",
			STUDENTS_LOAD_ERROR,
			() => countStudentsSummaryService(),
		);
	});

export const createStudentFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(studentFormSchema)
	.handler(async ({ data }): Promise<ActionResult<Student>> => {
		return runServerAction(
			"students:createStudentFn",
			STUDENTS_SAVE_ERROR,
			() => createStudentService(data),
		);
	});

export const updateStudentFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(studentUpdateSchema)
	.handler(async ({ data }): Promise<ActionResult<Student>> => {
		return runServerAction(
			"students:updateStudentFn",
			STUDENTS_SAVE_ERROR,
			() => updateStudentService(data),
		);
	});

export const deleteStudentFn = createServerFn({ method: "POST" })
	.middleware([loggingMiddleware, requireAdminMiddleware])
	.validator(studentIdSchema)
	.handler(async ({ data }): Promise<ActionResult<{ id: number }>> => {
		return runServerAction(
			"students:deleteStudentFn",
			STUDENTS_DELETE_ERROR,
			() => deleteStudentService(data.id),
		);
	});
