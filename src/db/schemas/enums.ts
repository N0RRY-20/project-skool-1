import { pgEnum } from "drizzle-orm/pg-core";

export const studentGenderEnum = pgEnum("student_gender", ["M", "F"]);

export const teachingSessionStatusEnum = pgEnum("teaching_session_status", [
	"uploaded",
	"processing",
	"needs_review",
	"approved",
	"failed",
]);

export const attendanceStatusEnum = pgEnum("attendance_status", [
	"present",
	"sick",
	"permission",
	"absent",
	"late",
	"unmentioned",
]);

export const recordSourceEnum = pgEnum("record_source", [
	"ai_audio",
	"voice_cmd",
	"manual",
]);

export const behaviorSentimentEnum = pgEnum("behavior_sentiment", [
	"positive",
	"negative",
	"neutral",
]);

export const behaviorCategoryEnum = pgEnum("behavior_category", [
	"adab",
	"keaktifan",
	"disiplin",
	"hafalan",
	"lainnya",
]);

export const aiJobTypeEnum = pgEnum("ai_job_type", [
	"analyze_audio",
	"voice_cmd",
	"gen_quiz",
	"grade_exam",
]);

export const aiJobStatusEnum = pgEnum("ai_job_status", [
	"queued",
	"running",
	"completed",
	"failed",
	"cancelled",
]);

export const auditActorEnum = pgEnum("audit_actor", [
	"teacher",
	"agy_mcp",
	"system",
]);

export const auditActionEnum = pgEnum("audit_action", [
	"create",
	"update",
	"delete",
	"approve",
	"revert",
]);

export const questionTypeEnum = pgEnum("question_type", [
	"essay",
	"mcq",
	"short",
	"oral",
]);

export const questionDifficultyEnum = pgEnum("question_difficulty", [
	"easy",
	"medium",
	"hard",
]);

export const questionStatusEnum = pgEnum("question_status", [
	"draft",
	"approved",
	"archived",
]);

export const voiceIntentEnum = pgEnum("voice_intent", [
	"query",
	"update_grade",
	"update_attendance",
	"update_behavior",
	"gen_quiz",
	"note",
]);

export const voiceInteractionStatusEnum = pgEnum("voice_interaction_status", [
	"pending",
	"answered",
	"awaiting_confirm",
	"executed",
	"rejected",
	"failed",
]);

export const assessmentTypeEnum = pgEnum("assessment_type", [
	"uh",
	"task",
	"final_exam",
	"remedial",
]);

export const assessmentStatusEnum = pgEnum("assessment_status", [
	"draft",
	"published",
	"grading",
	"completed",
]);

export const submissionStatusEnum = pgEnum("submission_status", [
	"uploaded",
	"grading",
	"qa_failed",
	"qa_passed",
	"approved",
]);
