export type GradeComponentKey =
	| "uh1"
	| "uh2"
	| "uh3"
	| "task_adab"
	| "exam_score";

export interface GradingConfig {
	activeComponents: GradeComponentKey[];
	weights: {
		dailyAverage: number;
		examScore: number;
	};
	kkm?: number;
	normalizeOver100?: boolean;
}

export interface TranscriptSegment {
	startSec: number;
	endSec: number;
	text: string;
	speaker?: string;
}

export interface LessonKeyConcept {
	term: string;
	arabicTerm?: string;
	explanation: string;
}

export interface LessonExample {
	arabicText: string;
	transliteration?: string;
	note?: string;
	sourceRef?: string;
}

export interface QuestionOption {
	key: string;
	text: string;
	isCorrect?: boolean;
}

export interface RubricCriterion {
	label: string;
	description: string;
	points: number;
}

export interface QuestionRubric {
	maxPoints: number;
	meaningGuidelines?: string;
	criteria: RubricCriterion[];
}

export interface ProposedVoiceAction {
	action: "create" | "update" | "delete";
	entityTable: string;
	entityId?: string | number;
	summary: string;
	before?: Record<string, unknown> | null;
	after?: Record<string, unknown> | null;
}

export interface AssessmentRubric {
	notes?: string;
	maxTotalPoints?: number;
	perQuestion?: Array<{
		questionNumber: number;
		rubric: QuestionRubric;
	}>;
}

export interface PerQuestionScore {
	questionNumber: number;
	score: number;
	maxPoints: number;
	reason: string;
	matchedCriteria?: string[];
}

export interface SubmissionAnomalyFlag {
	code: string;
	severity: "info" | "warning" | "error";
	message: string;
	page?: number;
}
