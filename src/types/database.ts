import type {
	academicTerms,
	aiJobs,
	assessmentQuestions,
	assessments,
	attendanceRecords,
	auditLogs,
	behaviorLogs,
	classEnrollments,
	classes,
	lessonTopics,
	questionBank,
	studentSubmissions,
	students,
	subjects,
	teachingSessions,
	termGrades,
	voiceInteractions,
} from "../db/schemas";

export type AcademicTerm = typeof academicTerms.$inferSelect;
export type NewAcademicTerm = typeof academicTerms.$inferInsert;

export type Subject = typeof subjects.$inferSelect;
export type NewSubject = typeof subjects.$inferInsert;

export type ClassRoom = typeof classes.$inferSelect;
export type NewClassRoom = typeof classes.$inferInsert;

export type Student = typeof students.$inferSelect;
export type NewStudent = typeof students.$inferInsert;

export type ClassEnrollment = typeof classEnrollments.$inferSelect;
export type NewClassEnrollment = typeof classEnrollments.$inferInsert;

export type TeachingSession = typeof teachingSessions.$inferSelect;
export type NewTeachingSession = typeof teachingSessions.$inferInsert;

export type AttendanceRecord = typeof attendanceRecords.$inferSelect;
export type NewAttendanceRecord = typeof attendanceRecords.$inferInsert;

export type BehaviorLog = typeof behaviorLogs.$inferSelect;
export type NewBehaviorLog = typeof behaviorLogs.$inferInsert;

export type LessonTopic = typeof lessonTopics.$inferSelect;
export type NewLessonTopic = typeof lessonTopics.$inferInsert;

export type AiJob = typeof aiJobs.$inferSelect;
export type NewAiJob = typeof aiJobs.$inferInsert;

export type AuditLog = typeof auditLogs.$inferSelect;
export type NewAuditLog = typeof auditLogs.$inferInsert;

export type VoiceInteraction = typeof voiceInteractions.$inferSelect;
export type NewVoiceInteraction = typeof voiceInteractions.$inferInsert;

export type QuestionBankItem = typeof questionBank.$inferSelect;
export type NewQuestionBankItem = typeof questionBank.$inferInsert;

export type Assessment = typeof assessments.$inferSelect;
export type NewAssessment = typeof assessments.$inferInsert;

export type AssessmentQuestion = typeof assessmentQuestions.$inferSelect;
export type NewAssessmentQuestion = typeof assessmentQuestions.$inferInsert;

export type StudentSubmission = typeof studentSubmissions.$inferSelect;
export type NewStudentSubmission = typeof studentSubmissions.$inferInsert;

export type TermGrade = typeof termGrades.$inferSelect;
export type NewTermGrade = typeof termGrades.$inferInsert;
