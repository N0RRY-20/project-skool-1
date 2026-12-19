import { relations } from "drizzle-orm";
import { academicTerms } from "./academic-terms";
import { aiJobs } from "./ai-jobs";
import { assessmentQuestions } from "./assessment-questions";
import { assessments } from "./assessments";
import { attendanceRecords } from "./attendance-records";
import { auditLogs } from "./audit-logs";
import { account, session, user } from "./auth";
import { behaviorLogs } from "./behavior-logs";
import { classEnrollments } from "./class-enrollments";
import { classSchedules } from "./class-schedules";
import { classSubjects } from "./class-subjects";
import { classes } from "./classes";
import { lessonTopics } from "./lesson-topics";
import { questionBank } from "./question-bank";
import { studentSubmissions } from "./student-submissions";
import { students } from "./students";
import { subjects } from "./subjects";
import { teachingSessions } from "./teaching-sessions";
import { termGrades } from "./term-grades";
import { voiceInteractions } from "./voice-interactions";

export const userRelations = relations(user, ({ many }) => ({
	sessions: many(session),
	accounts: many(account),
	assignedClassSubjects: many(classSubjects),
	overrideSchedules: many(classSchedules),
	teachingSessions: many(teachingSessions),
}));

export const sessionRelations = relations(session, ({ one }) => ({
	user: one(user, {
		fields: [session.userId],
		references: [user.id],
	}),
}));

export const accountRelations = relations(account, ({ one }) => ({
	user: one(user, {
		fields: [account.userId],
		references: [user.id],
	}),
}));

export const academicTermsRelations = relations(academicTerms, ({ many }) => ({
	classes: many(classes),
}));

export const subjectsRelations = relations(subjects, ({ many }) => ({
	classSubjects: many(classSubjects),
	lessonTopics: many(lessonTopics),
	questionBank: many(questionBank),
}));

export const classesRelations = relations(classes, ({ one, many }) => ({
	term: one(academicTerms, {
		fields: [classes.termId],
		references: [academicTerms.id],
	}),
	classSubjects: many(classSubjects),
	enrollments: many(classEnrollments),
	teachingSessions: many(teachingSessions),
	behaviorLogs: many(behaviorLogs),
	lessonTopics: many(lessonTopics),
	voiceInteractions: many(voiceInteractions),
}));

export const classSubjectsRelations = relations(
	classSubjects,
	({ one, many }) => ({
		class: one(classes, {
			fields: [classSubjects.classId],
			references: [classes.id],
		}),
		subject: one(subjects, {
			fields: [classSubjects.subjectId],
			references: [subjects.id],
		}),
		teacher: one(user, {
			fields: [classSubjects.teacherId],
			references: [user.id],
		}),
		schedules: many(classSchedules),
		teachingSessions: many(teachingSessions),
		assessments: many(assessments),
		termGrades: many(termGrades),
	}),
);

export const classSchedulesRelations = relations(
	classSchedules,
	({ one, many }) => ({
		classSubject: one(classSubjects, {
			fields: [classSchedules.classSubjectId],
			references: [classSubjects.id],
		}),
		teacher: one(user, {
			fields: [classSchedules.teacherId],
			references: [user.id],
		}),
		teachingSessions: many(teachingSessions),
	}),
);

export const studentsRelations = relations(students, ({ many }) => ({
	enrollments: many(classEnrollments),
	attendanceRecords: many(attendanceRecords),
	behaviorLogs: many(behaviorLogs),
	submissions: many(studentSubmissions),
	termGrades: many(termGrades),
}));

export const classEnrollmentsRelations = relations(
	classEnrollments,
	({ one }) => ({
		class: one(classes, {
			fields: [classEnrollments.classId],
			references: [classes.id],
		}),
		student: one(students, {
			fields: [classEnrollments.studentId],
			references: [students.id],
		}),
	}),
);

export const teachingSessionsRelations = relations(
	teachingSessions,
	({ one, many }) => ({
		class: one(classes, {
			fields: [teachingSessions.classId],
			references: [classes.id],
		}),
		classSubject: one(classSubjects, {
			fields: [teachingSessions.classSubjectId],
			references: [classSubjects.id],
		}),
		teacher: one(user, {
			fields: [teachingSessions.teacherId],
			references: [user.id],
		}),
		schedule: one(classSchedules, {
			fields: [teachingSessions.scheduleId],
			references: [classSchedules.id],
		}),
		attendanceRecords: many(attendanceRecords),
		behaviorLogs: many(behaviorLogs),
		lessonTopics: many(lessonTopics),
	}),
);

export const attendanceRecordsRelations = relations(
	attendanceRecords,
	({ one }) => ({
		session: one(teachingSessions, {
			fields: [attendanceRecords.sessionId],
			references: [teachingSessions.id],
		}),
		student: one(students, {
			fields: [attendanceRecords.studentId],
			references: [students.id],
		}),
	}),
);

export const behaviorLogsRelations = relations(behaviorLogs, ({ one }) => ({
	session: one(teachingSessions, {
		fields: [behaviorLogs.sessionId],
		references: [teachingSessions.id],
	}),
	class: one(classes, {
		fields: [behaviorLogs.classId],
		references: [classes.id],
	}),
	student: one(students, {
		fields: [behaviorLogs.studentId],
		references: [students.id],
	}),
}));

export const lessonTopicsRelations = relations(
	lessonTopics,
	({ one, many }) => ({
		session: one(teachingSessions, {
			fields: [lessonTopics.sessionId],
			references: [teachingSessions.id],
		}),
		class: one(classes, {
			fields: [lessonTopics.classId],
			references: [classes.id],
		}),
		subject: one(subjects, {
			fields: [lessonTopics.subjectId],
			references: [subjects.id],
		}),
		questions: many(questionBank),
	}),
);

export const aiJobsRelations = relations(aiJobs, ({ many }) => ({
	auditLogs: many(auditLogs),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
	job: one(aiJobs, {
		fields: [auditLogs.jobId],
		references: [aiJobs.id],
	}),
}));

export const voiceInteractionsRelations = relations(
	voiceInteractions,
	({ one }) => ({
		class: one(classes, {
			fields: [voiceInteractions.classId],
			references: [classes.id],
		}),
	}),
);

export const questionBankRelations = relations(
	questionBank,
	({ one, many }) => ({
		subject: one(subjects, {
			fields: [questionBank.subjectId],
			references: [subjects.id],
		}),
		sourceTopic: one(lessonTopics, {
			fields: [questionBank.sourceTopicId],
			references: [lessonTopics.id],
		}),
		assessmentQuestions: many(assessmentQuestions),
	}),
);

export const assessmentsRelations = relations(assessments, ({ one, many }) => ({
	classSubject: one(classSubjects, {
		fields: [assessments.classSubjectId],
		references: [classSubjects.id],
	}),
	parentAssessment: one(assessments, {
		fields: [assessments.parentAssessmentId],
		references: [assessments.id],
		relationName: "assessment_parent",
	}),
	remedialAssessments: many(assessments, {
		relationName: "assessment_parent",
	}),
	questions: many(assessmentQuestions),
	submissions: many(studentSubmissions),
}));

export const assessmentQuestionsRelations = relations(
	assessmentQuestions,
	({ one }) => ({
		assessment: one(assessments, {
			fields: [assessmentQuestions.assessmentId],
			references: [assessments.id],
		}),
		question: one(questionBank, {
			fields: [assessmentQuestions.questionId],
			references: [questionBank.id],
		}),
	}),
);

export const studentSubmissionsRelations = relations(
	studentSubmissions,
	({ one }) => ({
		assessment: one(assessments, {
			fields: [studentSubmissions.assessmentId],
			references: [assessments.id],
		}),
		student: one(students, {
			fields: [studentSubmissions.studentId],
			references: [students.id],
		}),
	}),
);

export const termGradesRelations = relations(termGrades, ({ one }) => ({
	classSubject: one(classSubjects, {
		fields: [termGrades.classSubjectId],
		references: [classSubjects.id],
	}),
	student: one(students, {
		fields: [termGrades.studentId],
		references: [students.id],
	}),
}));
