import type { GradeComponentKey, GradingConfig } from "#/types/db-json";

export const APP_NAME = "project-skool-1" as const;

export const DEFAULT_KKM = 60;

export const GRADE_COMPONENT_OPTIONS: ReadonlyArray<{
	key: GradeComponentKey;
	label: string;
}> = [
	{ key: "uh1", label: "UH 1" },
	{ key: "uh2", label: "UH 2" },
	{ key: "uh3", label: "UH 3" },
	{ key: "task_adab", label: "Tugas & Adab" },
	{ key: "exam_score", label: "Ujian Semester" },
];

export const DEFAULT_GRADING_CONFIG: GradingConfig = {
	activeComponents: ["uh1", "uh2", "task_adab", "exam_score"],
	weights: {
		dailyAverage: 0.5,
		examScore: 0.5,
	},
	normalizeOver100: true,
};

export const STUDENT_GENDER_OPTIONS = [
	{ value: "M", label: "Putra (L)" },
	{ value: "F", label: "Putri (P)" },
] as const;

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;
