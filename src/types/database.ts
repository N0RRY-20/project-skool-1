import type {
	academicTerms,
	account,
	aiJobs,
	assessmentQuestions,
	assessments,
	attendanceRecords,
	auditLogs,
	behaviorLogs,
	classEnrollments,
	classes,
	classSchedules,
	classSubjects,
	lessonTopics,
	questionBank,
	session,
	studentSubmissions,
	students,
	subjects,
	teachingSessions,
	termGrades,
	user,
	voiceInteractions,
} from "../db/schemas";

export type AuthUserRecord = typeof user.$inferSelect;
export type AuthSessionRecord = typeof session.$inferSelect;
export type AuthAccountRecord = typeof account.$inferSelect;

export type AcademicTerm = typeof academicTerms.$inferSelect;
export type NewAcademicTerm = typeof academicTerms.$inferInsert;

export interface AcademicTermWithStats extends AcademicTerm {
	classCount: number;
}

export interface ActiveAcademicTermSummary {
	activeTerm: AcademicTerm | null;
	totalTerms: number;
}

export type Subject = typeof subjects.$inferSelect;
export type NewSubject = typeof subjects.$inferInsert;

export interface SubjectWithStats extends Subject {
	classCount: number;
	lessonTopicCount: number;
	questionCount: number;
}

export type ClassRoom = typeof classes.$inferSelect;
export type NewClassRoom = typeof classes.$inferInsert;

export type ClassSubject = typeof classSubjects.$inferSelect;
export type NewClassSubject = typeof classSubjects.$inferInsert;

export type ClassSchedule = typeof classSchedules.$inferSelect;
export type NewClassSchedule = typeof classSchedules.$inferInsert;

export interface TeacherOption {
	id: string;
	name: string;
	email: string;
	role: string | null;
}

export interface TeacherAccountWithStats {
	id: string;
	name: string;
	email: string;
	role: string | null;
	banned: boolean;
	banReason: string | null;
	createdAt: Date;
	updatedAt: Date;
	assignedSubjectCount: number;
	overrideScheduleCount: number;
	effectiveScheduleCount: number;
}

export interface TeachersSummaryStats {
	totalAccounts: number;
	activeTeachers: number;
	inactiveAccounts: number;
	adminAccounts: number;
}

export interface ClassAssignedSubjectSummary {
	id: number;
	subjectId: number;
	subjectName: string;
	teacherId: string | null;
	teacherName: string | null;
}

export interface ClassRoomWithDetails extends ClassRoom {
	termName: string;
	termKkmDefault: number;
	termIsActive: boolean;
	subjectCount: number;
	assignedSubjects: ClassAssignedSubjectSummary[];
	enrollmentCount: number;
	sessionCount: number;
}

export interface ClassesOverviewData {
	classes: ClassRoomWithDetails[];
	terms: AcademicTerm[];
	activeTerm: AcademicTerm | null;
}

export interface ClassSubjectWithDetails extends ClassSubject {
	subjectName: string;
	teacherId: string | null;
	teacherName: string | null;
	teacherEmail: string | null;
	assessmentCount: number;
	termGradeCount: number;
	sessionCount: number;
	scheduleCount: number;
}

export interface ClassScheduleWithDetails {
	id: number;
	classSubjectId: number;
	classId: number;
	className: string;
	gradeLevel: number;
	termId: number;
	termName: string;
	termIsActive: boolean;
	subjectId: number;
	subjectName: string;
	defaultTeacherId: string | null;
	defaultTeacherName: string | null;
	overrideTeacherId: string | null;
	overrideTeacherName: string | null;
	effectiveTeacherId: string | null;
	effectiveTeacherName: string | null;
	isTeacherOverride: boolean;
	dayOfWeek: number;
	periodNumber: number | null;
	startTime: string | null;
	endTime: string | null;
	room: string | null;
	notes: string | null;
	createdAt: Date;
	updatedAt: Date;
}

export interface ScheduleClassSubjectOption {
	id: number;
	classId: number;
	className: string;
	gradeLevel: number;
	termId: number;
	termName: string;
	termIsActive: boolean;
	subjectId: number;
	subjectName: string;
	teacherId: string | null;
	teacherName: string | null;
}

export interface AdminSchedulesOverviewData {
	schedules: ClassScheduleWithDetails[];
	terms: AcademicTerm[];
	activeTerm: AcademicTerm | null;
	classes: Array<{
		id: number;
		termId: number;
		name: string;
		gradeLevel: number;
		termName: string;
		termIsActive: boolean;
	}>;
	classSubjects: ScheduleClassSubjectOption[];
	teachers: TeacherOption[];
}

export interface TeacherAssignedClassSubject {
	id: number;
	classId: number;
	className: string;
	gradeLevel: number;
	termId: number;
	termName: string;
	termIsActive: boolean;
	subjectId: number;
	subjectName: string;
	enrollmentCount: number;
	scheduleCount: number;
}

export interface TeacherScheduleItem extends ClassScheduleWithDetails {
	enrollmentCount: number;
}

export interface TeacherWorkspaceData {
	activeTerm: AcademicTerm | null;
	terms: AcademicTerm[];
	assignedSubjects: TeacherAssignedClassSubject[];
	schedules: TeacherScheduleItem[];
	todaySessionByScheduleId: Record<
		number,
		{ id: number; status: TeachingSession["status"] }
	>;
	sessionSummary: {
		totalSessions: number;
		activeTermSessions: number;
		draftSessions: number;
	};
}

export interface SessionAttendanceSummary {
	totalEnrolled: number;
	present: number;
	sick: number;
	permission: number;
	absent: number;
	late: number;
	unmentioned: number;
}

export interface TeachingSessionListItem {
	id: number;
	classId: number | null;
	className: string;
	gradeLevel: number;
	termId: number;
	termName: string;
	termIsActive: boolean;
	classSubjectId: number | null;
	subjectId: number;
	subjectName: string;
	teacherId: string | null;
	teacherName: string | null;
	scheduleId: number | null;
	scheduleLabel: string | null;
	scheduleStartTime: string | null;
	scheduleEndTime: string | null;
	sessionDate: string;
	meetingNo: number | null;
	sessionNotes: string | null;
	hasAudio: boolean;
	audioMime: string | null;
	durationSec: number | null;
	status: TeachingSession["status"];
	approvedAt: Date | null;
	createdAt: Date;
	updatedAt: Date;
	attendance: SessionAttendanceSummary;
	behaviorPositiveCount: number;
	behaviorNegativeCount: number;
	behaviorNeutralCount: number;
	topicCount: number;
	topicTitles: string[];
}

export interface TeacherTodayScheduleWithSession extends TeacherScheduleItem {
	todaySessionId: number | null;
	todaySessionStatus: TeachingSession["status"] | null;
}

export interface TeacherSessionsOverviewData {
	activeTerm: AcademicTerm | null;
	terms: AcademicTerm[];
	todayDate: string;
	todayDayOfWeek: number;
	todaySchedules: TeacherTodayScheduleWithSession[];
	availableClassSubjects: ScheduleClassSubjectOption[];
	sessions: TeachingSessionListItem[];
}

export interface SessionAttendanceRow {
	studentId: number;
	studentName: string;
	studentGender: Student["gender"];
	studentIsMaLoncatan: boolean;
	rollNumber: number | null;
	recordId: number | null;
	status: AttendanceRecord["status"];
	source: AttendanceRecord["source"];
	isVerified: boolean;
}

export interface SessionBehaviorItem {
	id: number;
	sessionId: number | null;
	classId: number;
	studentId: number;
	studentName: string;
	rollNumber: number | null;
	sentiment: BehaviorLog["sentiment"];
	category: BehaviorLog["category"];
	scoreDelta: number;
	description: string;
	source: BehaviorLog["source"];
	isVerified: boolean;
	createdAt: Date;
	updatedAt: Date;
}

export interface SessionTopicItem {
	id: number;
	sessionId: number | null;
	classId: number;
	subjectId: number;
	title: string;
	description: string;
	keyConceptsJson: LessonTopic["keyConceptsJson"];
	examplesJson: LessonTopic["examplesJson"];
	homeworkNote: string | null;
	isVerified: boolean;
	questionCount: number;
	createdAt: Date;
	updatedAt: Date;
}

export interface SessionAudioAccess {
	key: string;
	fileName: string;
	contentType: string;
	durationSec: number | null;
	previewUrl: string;
	downloadUrl: string;
	expiresInSec: number;
}

export interface SessionAudioUploadRequestResult {
	sessionId: number;
	key: string;
	fileName: string;
	contentType: string;
	putUrl: string;
	expiresInSec: number;
}

export interface TeachingSessionDetailData {
	session: TeachingSessionListItem;
	canEdit: boolean;
	audioAccess: SessionAudioAccess | null;
	audioAccessError: string | null;
	attendanceRows: SessionAttendanceRow[];
	behaviorLogs: SessionBehaviorItem[];
	lessonTopics: SessionTopicItem[];
}

export interface AdminSessionsOverviewData {
	activeTerm: AcademicTerm | null;
	terms: AcademicTerm[];
	classes: Array<{
		id: number;
		termId: number;
		name: string;
		termName: string;
		termIsActive: boolean;
	}>;
	teachers: TeacherOption[];
	sessions: TeachingSessionListItem[];
}

export interface ClassEnrollmentWithStudent extends ClassEnrollment {
	studentName: string;
	studentGender: Student["gender"];
	studentIsMaLoncatan: boolean;
	activityCount: number;
}

export interface ClassDetailData {
	classRoom: ClassRoomWithDetails;
	assignedSubjects: ClassSubjectWithDetails[];
	availableSubjects: Subject[];
	availableTeachers: TeacherOption[];
	enrolledStudents: ClassEnrollmentWithStudent[];
	availableStudents: Student[];
}

export type Student = typeof students.$inferSelect;
export type NewStudent = typeof students.$inferInsert;

export interface StudentWithStats extends Student {
	enrollmentCount: number;
	recordCount: number;
}

export interface StudentsSummaryStats {
	totalStudents: number;
	maleStudents: number;
	femaleStudents: number;
	maLoncatanStudents: number;
}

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
