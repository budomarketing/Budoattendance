import { eq, and, asc, desc, lte, gte, isNotNull, inArray } from "drizzle-orm";
import { db, pool } from "./db";
import { users } from "@shared/models/auth";
import {
  students,
  classes,
  locations,
  attendanceSessions,
  attendanceRecords,
  classEnrollments,
  staffMembers,
  staffLocations,
  schoolProfile,
  externalLinks,
  beltRanks,
  beltRequirements,
  beltHistory,
  workshopRecords,
  awardTypes,
  studentAwards,
  awardSettings,
  qrAttendanceSessions,
  integrationSettings,
  programmes,
  classProgrammes,
  studentProgrammes,
  paymentLinks,
  parents,
  parentStudents,
  announcements,
  styles,
  beltSystems,
  promotionHistory,
  roleLabels,
  leaveRequests,
  staffSchedules,
  leadershipLevels,
  leadershipMembers,
  trainingItems,
  trainingAssignments,
  leadershipDocuments,
  schoolFeatures,
  DEFAULT_SCHOOL_FEATURES,
  type Student,
  type InsertStudent,
  type ClassSession,
  type InsertClass,
  type Location,
  type InsertLocation,
  type AttendanceSession,
  type InsertAttendanceSession,
  type AttendanceRecord,
  type InsertAttendance,
  type StaffMember,
  type InsertStaffMember,
  type SchoolProfile,
  type InsertSchoolProfile,
  type ExternalLink,
  type InsertExternalLink,
  type BeltRank,
  type InsertBeltRank,
  type BeltRequirement,
  type InsertBeltRequirement,
  type BeltHistory,
  type InsertBeltHistory,
  type WorkshopRecord,
  type InsertWorkshopRecord,
  type AwardType,
  type InsertAwardType,
  type StudentAward,
  type InsertStudentAward,
  type AwardSettings,
  type InsertAwardSettings,
  type QrAttendanceSession,
  type InsertQrAttendanceSession,
  type IntegrationSetting,
  type InsertIntegrationSetting,
  type Programme,
  type InsertProgramme,
  type ClassProgramme,
  type InsertClassProgramme,
  type StudentProgramme,
  type InsertStudentProgramme,
  type PaymentLink,
  type InsertPaymentLink,
  starLevels,
  type StarLevel,
  type InsertStarLevel,
  starRewards,
  type StarReward,
  type InsertStarReward,
  studentRewards,
  type StudentReward,
  type InsertStudentReward,
  type Parent,
  type InsertParent,
  type ParentStudent,
  type InsertParentStudent,
  type Announcement,
  type InsertAnnouncement,
  parentExternalLinks,
  type ParentExternalLink,
  type InsertParentExternalLink,
  tenantSettings,
  type TenantSettings,
  type InsertTenantSettings,
  oosInsights,
  type OosInsight,
  type InsertOosInsight,
  oosPlaybooks,
  type OosPlaybook,
  type InsertOosPlaybook,
  oosTasks,
  type OosTask,
  type InsertOosTask,
  oosWeeklyScorecards,
  type OosWeeklyScorecard,
  type InsertOosWeeklyScorecard,
  appSettings,
  type AppSettings,
  type Style,
  type InsertStyle,
  type BeltSystem,
  type InsertBeltSystem,
  type PromotionHistory,
  type InsertPromotionHistory,
  type RoleLabel,
  type InsertRoleLabel,
  type LeaveRequest,
  type InsertLeaveRequest,
  type StaffSchedule,
  type InsertStaffSchedule,
  type LeadershipLevel,
  type InsertLeadershipLevel,
  type LeadershipMember,
  type InsertLeadershipMember,
  type TrainingItem,
  type InsertTrainingItem,
  type TrainingAssignment,
  type InsertTrainingAssignment,
  type LeadershipDocument,
  type InsertLeadershipDocument,
  studentUploads,
  type StudentUpload,
  type InsertStudentUpload,
  type SchoolFeature,
  type InsertSchoolFeature,
  studentStyles,
  type StudentStyle,
  type InsertStudentStyle,
  type StudentInstructor,
  type InsertStudentInstructor,
  studentInstructors,
  featuresCatalog,
  subscriptionPlans,
  planFeatures,
  type FeatureCatalogItem,
  type InsertFeaturesCatalog,
  type SubscriptionPlan,
  type InsertSubscriptionPlan,
  type PlanFeature,
  type InsertPlanFeature,
  assessmentTemplates,
  assessmentCategories,
  assessmentQuestions,
  assessmentInstances,
  assessmentResponses,
  type AssessmentTemplate,
  type InsertAssessmentTemplate,
  type AssessmentCategory,
  type InsertAssessmentCategory,
  type AssessmentQuestion,
  type InsertAssessmentQuestion,
  type AssessmentInstance,
  type InsertAssessmentInstance,
  type AssessmentResponse,
  type InsertAssessmentResponse,
  badges,
  studentBadges,
  type Badge,
  type InsertBadge,
  type StudentBadge,
  type InsertStudentBadge,
  instructors,
  classPlans,
  instructorMessages,
  type Instructor,
  type InsertInstructor,
  type ClassPlan,
  type InsertClassPlan,
  type InstructorMessage,
  type InsertInstructorMessage,
  taskStripeTypes,
  studentTaskStripes,
  type TaskStripeType,
  type InsertTaskStripeType,
  type StudentTaskStripe,
  type InsertStudentTaskStripe,
  gradingTemplates,
  gradingTemplateCriteria,
  gradingSessions,
  gradingSessionStudents,
  gradingScores,
  type GradingTemplate,
  type InsertGradingTemplate,
  type GradingTemplateCriteria,
  type InsertGradingTemplateCriteria,
  type GradingSession,
  type InsertGradingSession,
  type GradingSessionStudent,
  type InsertGradingSessionStudent,
  type GradingScore,
  type InsertGradingScore,
  vaultCategories,
  vaultDocuments,
  vaultDocumentVersions,
  vaultDocumentLocations,
  vaultAcknowledgements,
  type VaultCategory,
  type InsertVaultCategory,
  type VaultDocument,
  type InsertVaultDocument,
  type VaultDocumentVersion,
  type InsertVaultDocumentVersion,
  type VaultDocumentLocation,
  type InsertVaultDocumentLocation,
  type VaultAcknowledgement,
  type InsertVaultAcknowledgement,
  pipelineStages,
  type PipelineStage,
  type InsertPipelineStage,
  trialTypes,
  type TrialType,
  type InsertTrialType,
  prospects,
  type Prospect,
  type InsertProspect,
  trialBookings,
  type TrialBooking,
  type InsertTrialBooking,
  prospectOutcomes,
  type ProspectOutcome,
  type InsertProspectOutcome,
  classBookingSettings,
  type ClassBookingSettings,
  type InsertClassBookingSettings,
  classSessionInstances,
  type ClassSessionInstance,
  type InsertClassSessionInstance,
  classBookings,
  type ClassBooking,
  type InsertClassBooking,
  classWaitlist,
  type ClassWaitlistEntry,
  type InsertClassWaitlist,
  bookingForms,
  type BookingForm,
  type InsertBookingForm,
  bookingFormVersions,
  type BookingFormVersion,
  type InsertBookingFormVersion,
  bookingFormResponses,
  type BookingFormResponse,
  type InsertBookingFormResponse,
  financeCategories,
  type FinanceCategory,
  type InsertFinanceCategory,
  financeTransactions,
  type FinanceTransaction,
  type InsertFinanceTransaction,
  financeRecurringRules,
  type FinanceRecurringRule,
  type InsertFinanceRecurringRule,
  calendarEvents,
  type CalendarEvent,
  type InsertCalendarEvent,
  classLogTemplates,
  type ClassLogTemplate,
  type InsertClassLogTemplate,
  classLogTemplateFields,
  type ClassLogTemplateField,
  type InsertClassLogTemplateField,
  classLogEntries,
  type ClassLogEntry,
  type InsertClassLogEntry,
  timesheets,
  type Timesheet,
  type InsertTimesheet,
  timesheetEntries,
  type TimesheetEntry,
  type InsertTimesheetEntry,
  franchiseGroups,
  franchiseMembers,
  type FranchiseGroup,
  type InsertFranchiseGroup,
  type FranchiseMember,
  type InsertFranchiseMember,
  schoolForms,
  schoolFormFields,
  schoolFormSubmissions,
  type SchoolForm,
  type InsertSchoolForm,
  type SchoolFormField,
  type InsertSchoolFormField,
  type SchoolFormSubmission,
  type InsertSchoolFormSubmission,
  programmeSections,
  type ProgrammeSection,
  type InsertProgrammeSection,
  cashPayments,
  type CashPayment,
  type InsertCashPayment,
} from "@shared/schema";

// Helper to strip userId from data to prevent tampering
function sanitizeData<T extends { userId?: string }>(data: T): Omit<T, 'userId'> {
  const { userId, ...rest } = data;
  return rest as Omit<T, 'userId'>;
}

export interface IStorage {
  // Students
  getStudents(userId: string): Promise<Student[]>;
  getStudent(userId: string, id: string): Promise<Student | undefined>;
  createStudent(userId: string, data: Omit<InsertStudent, 'userId'>): Promise<Student>;
  updateStudent(userId: string, id: string, data: Partial<Omit<InsertStudent, 'userId'>>): Promise<Student>;
  deleteStudent(userId: string, id: string): Promise<void>;

  // Classes
  getClasses(userId: string): Promise<(ClassSession & { studentIds: string[] })[]>;
  getClass(userId: string, id: string): Promise<(ClassSession & { studentIds: string[] }) | undefined>;
  getClassByPermanentQrToken(token: string): Promise<ClassSession | null>;
  createClass(userId: string, data: Omit<InsertClass, 'userId'>): Promise<ClassSession>;
  updateClass(userId: string, id: string, data: Partial<Omit<InsertClass, 'userId'>>): Promise<ClassSession>;
  deleteClass(userId: string, id: string): Promise<void>;
  enrollStudent(userId: string, classId: string, studentId: string): Promise<void>;
  unenrollStudent(userId: string, classId: string, studentId: string): Promise<void>;

  // Locations
  getLocations(userId: string): Promise<Location[]>;
  getLocation(userId: string, id: string): Promise<Location | undefined>;
  createLocation(userId: string, data: Omit<InsertLocation, 'userId'>): Promise<Location>;
  updateLocation(userId: string, id: string, data: Partial<Omit<InsertLocation, 'userId'>>): Promise<Location>;
  deleteLocation(userId: string, id: string): Promise<void>;

  // Attendance Sessions
  getAttendanceSession(userId: string, id: string): Promise<AttendanceSession | undefined>;
  getAttendanceSessionByClassAndDate(userId: string, classId: string, date: string): Promise<AttendanceSession | undefined>;
  getAttendanceSessionsForClass(userId: string, classId: string): Promise<AttendanceSession[]>;
  createAttendanceSession(userId: string, data: Omit<InsertAttendanceSession, 'userId'>): Promise<AttendanceSession>;
  deleteAttendanceSession(userId: string, id: string): Promise<void>;

  // Attendance
  getAttendanceRecords(userId: string): Promise<AttendanceRecord[]>;
  getAttendanceByStudent(userId: string, studentId: string): Promise<AttendanceRecord[]>;
  getWeeklyAttendanceCount(userId: string, studentId: string): Promise<number>;
  getAttendanceByClass(userId: string, classId: string, date: string): Promise<AttendanceRecord[]>;
  getAttendanceBySession(userId: string, sessionId: string): Promise<AttendanceRecord[]>;
  createAttendance(userId: string, data: Omit<InsertAttendance, 'userId'>): Promise<AttendanceRecord>;
  createAttendanceBatch(userId: string, records: Omit<InsertAttendance, 'userId'>[]): Promise<AttendanceRecord[]>;
  deleteAttendanceBySession(userId: string, sessionId: string): Promise<void>;
  deleteAttendanceByClassAndDate(userId: string, classId: string, date: string): Promise<void>;

  // Staff Members
  getStaffMembers(userId: string, locationId?: string): Promise<(StaffMember & { locations: string[] })[]>;
  getStaffMember(userId: string, id: string): Promise<(StaffMember & { locations: string[] }) | undefined>;
  createStaffMember(userId: string, data: Omit<InsertStaffMember, 'userId'>, locationIds: string[]): Promise<StaffMember & { locations: string[] }>;
  updateStaffMember(userId: string, id: string, data: Partial<Omit<InsertStaffMember, 'userId'>>, locationIds?: string[]): Promise<StaffMember & { locations: string[] }>;
  deleteStaffMember(userId: string, id: string): Promise<void>;

  // School Profile
  getSchoolProfile(userId: string): Promise<SchoolProfile | null>;
  updateSchoolProfile(userId: string, data: Omit<InsertSchoolProfile, 'userId'>): Promise<SchoolProfile>;

  // External Links
  getExternalLinks(userId: string): Promise<ExternalLink[]>;
  createExternalLink(userId: string, data: Omit<InsertExternalLink, 'userId'>): Promise<ExternalLink>;
  updateExternalLink(userId: string, id: string, data: Partial<Omit<InsertExternalLink, 'userId'>>): Promise<ExternalLink>;
  deleteExternalLink(userId: string, id: string): Promise<void>;

  // Belt Ranks
  getBeltRanks(userId: string): Promise<BeltRank[]>;
  createBeltRank(userId: string, data: Omit<InsertBeltRank, 'userId'>): Promise<BeltRank>;
  updateBeltRank(userId: string, id: string, data: Partial<Omit<InsertBeltRank, 'userId'>>): Promise<BeltRank>;
  deleteBeltRank(userId: string, id: string): Promise<void>;

  // Belt Requirements
  getBeltRequirements(userId: string): Promise<BeltRequirement[]>;
  getBeltRequirement(userId: string, beltRankId: string): Promise<BeltRequirement | undefined>;
  createBeltRequirement(userId: string, data: Omit<InsertBeltRequirement, 'userId'>): Promise<BeltRequirement>;
  updateBeltRequirement(userId: string, id: string, data: Partial<Omit<InsertBeltRequirement, 'userId'>>): Promise<BeltRequirement>;
  deleteBeltRequirement(userId: string, id: string): Promise<void>;

  // Belt History
  getBeltHistory(userId: string, studentId: string): Promise<BeltHistory[]>;
  createBeltHistory(userId: string, data: Omit<InsertBeltHistory, 'userId'>): Promise<BeltHistory>;
  updateBeltHistory(userId: string, id: string, data: Partial<Omit<InsertBeltHistory, 'userId'>>): Promise<BeltHistory>;
  deleteBeltHistory(userId: string, id: string): Promise<void>;

  // Workshop Records
  getWorkshopRecords(userId: string): Promise<WorkshopRecord[]>;
  getWorkshopRecordsByStudent(userId: string, studentId: string): Promise<WorkshopRecord[]>;
  createWorkshopRecord(userId: string, data: Omit<InsertWorkshopRecord, 'userId'>): Promise<WorkshopRecord>;
  updateWorkshopRecord(userId: string, id: string, data: Partial<Omit<InsertWorkshopRecord, 'userId'>>): Promise<WorkshopRecord>;
  deleteWorkshopRecord(userId: string, id: string): Promise<void>;

  // Award Types
  getAwardTypes(userId: string): Promise<AwardType[]>;
  getAwardType(userId: string, id: string): Promise<AwardType | undefined>;
  createAwardType(userId: string, data: Omit<InsertAwardType, 'userId'>): Promise<AwardType>;
  updateAwardType(userId: string, id: string, data: Partial<Omit<InsertAwardType, 'userId'>>): Promise<AwardType>;
  deleteAwardType(userId: string, id: string): Promise<void>;

  // Student Awards
  getStudentAwards(userId: string, studentId: string): Promise<StudentAward[]>;
  getAllStudentAwards(userId: string): Promise<StudentAward[]>;
  getStudentAwardsSince(userId: string, studentId: string, since: string): Promise<StudentAward[]>;
  createStudentAward(userId: string, data: Omit<InsertStudentAward, 'userId'>): Promise<StudentAward>;
  deleteStudentAward(userId: string, id: string): Promise<void>;
  getStudentPointsSummary(userId: string, studentId: string, since: string): Promise<number>;

  // Award Settings
  getAwardSettings(userId: string): Promise<AwardSettings | null>;
  updateAwardSettings(userId: string, data: Omit<InsertAwardSettings, 'userId'>): Promise<AwardSettings>;

  // Star Levels
  getStarLevels(userId: string): Promise<StarLevel[]>;
  updateStarLevels(userId: string, levels: Omit<InsertStarLevel, 'userId' | 'id'>[]): Promise<StarLevel[]>;
  initializeDefaultStarLevels(userId: string): Promise<StarLevel[]>;

  // Integration Settings
  getIntegrations(userId: string): Promise<IntegrationSetting[]>;
  getIntegration(userId: string, provider: string): Promise<IntegrationSetting | undefined>;
  getAllGoCardlessIntegrations(): Promise<(IntegrationSetting & { userId: string })[]>;
  saveIntegration(userId: string, data: Omit<InsertIntegrationSetting, 'userId'>): Promise<IntegrationSetting>;
  updateIntegration(userId: string, provider: string, data: Partial<Omit<InsertIntegrationSetting, 'userId'>>): Promise<IntegrationSetting>;
  deleteIntegration(userId: string, provider: string): Promise<void>;

  // Programme Sections
  getProgrammeSections(userId: string): Promise<ProgrammeSection[]>;
  createProgrammeSection(userId: string, data: Omit<InsertProgrammeSection, 'userId'>): Promise<ProgrammeSection>;
  updateProgrammeSection(userId: string, id: string, data: Partial<Omit<InsertProgrammeSection, 'userId'>>): Promise<ProgrammeSection>;
  deleteProgrammeSection(userId: string, id: string): Promise<void>;
  reorderProgrammeSections(userId: string, orderedIds: string[]): Promise<void>;
  reorderProgrammes(userId: string, updates: { id: string; sectionId: string | null; sortOrder: number }[]): Promise<void>;

  // Programmes
  getProgrammes(userId: string): Promise<Programme[]>;
  getProgramme(userId: string, id: string): Promise<Programme | undefined>;
  createProgramme(userId: string, data: Omit<InsertProgramme, 'userId'>): Promise<Programme>;
  updateProgramme(userId: string, id: string, data: Partial<Omit<InsertProgramme, 'userId'>>): Promise<Programme>;
  deleteProgramme(userId: string, id: string): Promise<void>;

  // Student Programmes
  getStudentProgrammes(userId: string, studentId: string): Promise<(StudentProgramme & { programme: Programme })[]>;
  createStudentProgramme(userId: string, data: Omit<InsertStudentProgramme, 'userId'>): Promise<StudentProgramme>;
  updateStudentProgramme(userId: string, id: string, data: Partial<Omit<InsertStudentProgramme, 'userId'>>): Promise<StudentProgramme>;
  deleteStudentProgramme(userId: string, id: string): Promise<void>;

  // Payment Links
  getPaymentLinks(userId: string): Promise<PaymentLink[]>;
  getPaymentLink(userId: string, id: string): Promise<PaymentLink | undefined>;
  createPaymentLink(userId: string, data: Omit<InsertPaymentLink, 'userId'>): Promise<PaymentLink>;
  updatePaymentLink(userId: string, id: string, data: Partial<Omit<InsertPaymentLink, 'userId'>>): Promise<PaymentLink>;
  deletePaymentLink(userId: string, id: string): Promise<void>;

  // Star Rewards (physical rewards at star levels)
  getStarRewards(userId: string): Promise<StarReward[]>;
  getStarRewardsByLevel(userId: string, starLevelId: string): Promise<StarReward[]>;
  createStarReward(userId: string, data: Omit<InsertStarReward, 'userId'>): Promise<StarReward>;
  updateStarReward(userId: string, id: string, data: Partial<Omit<InsertStarReward, 'userId'>>): Promise<StarReward>;
  deleteStarReward(userId: string, id: string): Promise<void>;

  // Student Rewards (tracking issued physical rewards)
  getStudentRewards(userId: string, studentId: string): Promise<StudentRewardWithDetails[]>;
  getPendingRewards(userId: string): Promise<PendingReward[]>;
  issueStudentReward(userId: string, data: Omit<InsertStudentReward, 'userId'>): Promise<StudentReward>;
  deleteStudentReward(userId: string, id: string): Promise<void>;

  // Master Dashboard (Superadmin only)
  getAllTenants(): Promise<TenantInfo[]>;
  getTenantById(id: string): Promise<TenantInfo | undefined>;
  updateTenantStatus(id: string, status: 'active' | 'suspended'): Promise<void>;
  deleteTenant(id: string): Promise<void>;
  setUserSuperadmin(id: string, isSuperadmin: boolean): Promise<void>;
  transferUserToSchool(userId: string, newOwnerId: string): Promise<void>;

  // Role Labels
  getRoleLabels(userId: string): Promise<RoleLabel[]>;
  upsertRoleLabel(userId: string, roleKey: string, displayName: string, updatedByUserId?: string): Promise<RoleLabel>;
  seedRoleLabels(userId: string): Promise<void>;

  // Leave Requests
  getLeaveRequests(userId: string, status?: string): Promise<(LeaveRequest & { staffName: string })[]>;
  getLeaveRequest(userId: string, id: string): Promise<(LeaveRequest & { staffName: string }) | undefined>;
  getActiveLeaveToday(userId: string): Promise<(LeaveRequest & { staffName: string })[]>;
  getUpcomingLeave(userId: string, days: number): Promise<(LeaveRequest & { staffName: string })[]>;
  createLeaveRequest(userId: string, data: Omit<InsertLeaveRequest, 'userId'>): Promise<LeaveRequest>;
  updateLeaveRequest(userId: string, id: string, data: Partial<Omit<InsertLeaveRequest, 'userId'>>): Promise<LeaveRequest>;
  approveLeaveRequest(userId: string, id: string, approvedBy: string): Promise<LeaveRequest>;
  rejectLeaveRequest(userId: string, id: string, notes?: string): Promise<LeaveRequest>;
  deleteLeaveRequest(userId: string, id: string): Promise<void>;

  // Staff Schedules
  getStaffSchedules(userId: string, staffMemberId?: string): Promise<StaffSchedule[]>;
  getStaffSchedule(userId: string, id: string): Promise<StaffSchedule | undefined>;
  createStaffSchedule(userId: string, data: Omit<InsertStaffSchedule, 'userId'>): Promise<StaffSchedule>;
  updateStaffSchedule(userId: string, id: string, data: Partial<Omit<InsertStaffSchedule, 'userId'>>): Promise<StaffSchedule>;
  deleteStaffSchedule(userId: string, id: string): Promise<void>;
  bulkUpdateStaffSchedules(userId: string, staffMemberId: string, schedules: Omit<InsertStaffSchedule, 'userId' | 'staffMemberId'>[]): Promise<StaffSchedule[]>;

  // Parents
  getParents(userId: string): Promise<Parent[]>;
  getParent(userId: string, id: string): Promise<Parent | undefined>;
  getParentByEmail(userId: string, email: string): Promise<Parent | undefined>;
  createParent(userId: string, data: Omit<InsertParent, 'userId'>): Promise<Parent>;
  updateParent(userId: string, id: string, data: Partial<Omit<InsertParent, 'userId'>>): Promise<Parent>;
  deleteParent(userId: string, id: string): Promise<void>;
  updateParentLastLogin(userId: string, id: string): Promise<void>;

  // Parent-Student links
  getParentStudents(userId: string, parentId: string): Promise<ParentStudent[]>;
  getStudentParents(userId: string, studentId: string): Promise<ParentStudent[]>;
  linkParentStudent(userId: string, data: Omit<InsertParentStudent, 'userId'>): Promise<ParentStudent>;
  unlinkParentStudent(userId: string, parentId: string, studentId: string): Promise<void>;

  // Announcements
  getAnnouncements(userId: string): Promise<Announcement[]>;
  getPublishedAnnouncements(userId: string): Promise<Announcement[]>;
  getAnnouncement(userId: string, id: string): Promise<Announcement | undefined>;
  createAnnouncement(userId: string, data: Omit<InsertAnnouncement, 'userId'>): Promise<Announcement>;
  updateAnnouncement(userId: string, id: string, data: Partial<Omit<InsertAnnouncement, 'userId'>>): Promise<Announcement>;
  deleteAnnouncement(userId: string, id: string): Promise<void>;
  publishScheduledAnnouncements(): Promise<number>; // Returns count of published announcements

  // Parent External Links
  getParentExternalLinks(userId: string): Promise<ParentExternalLink[]>;
  getActiveParentExternalLinks(userId: string): Promise<ParentExternalLink[]>;
  createParentExternalLink(userId: string, data: Omit<InsertParentExternalLink, 'userId'>): Promise<ParentExternalLink>;
  updateParentExternalLink(userId: string, id: string, data: Partial<Omit<InsertParentExternalLink, 'userId'>>): Promise<ParentExternalLink>;
  deleteParentExternalLink(userId: string, id: string): Promise<void>;

  // OOS - Tenant Settings (feature flags)
  getTenantSettings(userId: string): Promise<TenantSettings | undefined>;
  createOrUpdateTenantSettings(userId: string, data: Partial<Omit<InsertTenantSettings, 'userId'>>): Promise<TenantSettings>;
  getAllTenantSettings(): Promise<TenantSettings[]>;
  updateTenantOosSettings(userId: string, data: Partial<Pick<TenantSettings, 'oosEnabled' | 'oosLevel' | 'oosThresholdProfile' | 'oosDailyDigestEnabled' | 'oosEnabledAt' | 'oosEnabledBy'>>): Promise<TenantSettings>;
  
  // Tenant Access Control (for superadmin)
  updateTenantAccess(userId: string, data: { accessStartAt?: string | null; accessExpiresAt?: string | null; accessMode?: string; accessStatus?: string }): Promise<TenantSettings>;

  // OOS - Insights
  getOosInsights(userId: string, status?: string): Promise<OosInsight[]>;
  getOosInsight(userId: string, id: string): Promise<OosInsight | undefined>;
  createOosInsight(userId: string, data: Omit<InsertOosInsight, 'userId'>): Promise<OosInsight>;
  updateOosInsight(userId: string, id: string, data: Partial<Omit<InsertOosInsight, 'userId'>>): Promise<OosInsight>;
  deleteOosInsight(userId: string, id: string): Promise<void>;
  snoozeOosInsight(userId: string, id: string, snoozedUntil: string): Promise<OosInsight>;
  resolveOosInsight(userId: string, id: string, notes?: string): Promise<OosInsight>;
  clearOosInsights(userId: string): Promise<void>;

  // OOS - Playbooks
  getOosPlaybooks(userId: string): Promise<OosPlaybook[]>;
  getSystemPlaybooks(): Promise<OosPlaybook[]>;
  getOosPlaybook(id: string): Promise<OosPlaybook | undefined>;
  createOosPlaybook(userId: string | null, data: Omit<InsertOosPlaybook, 'userId'>): Promise<OosPlaybook>;
  updateOosPlaybook(id: string, data: Partial<Omit<InsertOosPlaybook, 'userId'>>): Promise<OosPlaybook>;
  deleteOosPlaybook(id: string): Promise<void>;

  // OOS - Tasks
  getOosTasks(userId: string, status?: string): Promise<OosTask[]>;
  getOosTask(userId: string, id: string): Promise<OosTask | undefined>;
  createOosTask(userId: string, data: Omit<InsertOosTask, 'userId'>): Promise<OosTask>;
  updateOosTask(userId: string, id: string, data: Partial<Omit<InsertOosTask, 'userId'>>): Promise<OosTask>;
  deleteOosTask(userId: string, id: string): Promise<void>;
  completeOosTask(userId: string, id: string, notes?: string): Promise<OosTask>;

  // OOS - Weekly Scorecards
  getOosWeeklyScorecards(userId: string, limit?: number): Promise<OosWeeklyScorecard[]>;
  getLatestOosWeeklyScorecard(userId: string): Promise<OosWeeklyScorecard | undefined>;
  createOosWeeklyScorecard(userId: string, data: Omit<InsertOosWeeklyScorecard, 'userId'>): Promise<OosWeeklyScorecard>;

  // App Settings (global plan control)
  getAppSettings(): Promise<AppSettings | null>;
  updateAppSettings(updatedBy: string, data: Partial<Pick<AppSettings, 'starterPlanEnabled' | 'proPlanEnabled' | 'elitePlanEnabled'>>): Promise<AppSettings>;

  // Styles (martial arts styles)
  getStyles(userId: string): Promise<Style[]>;
  getStyle(userId: string, id: string): Promise<Style | undefined>;
  createStyle(userId: string, data: Omit<InsertStyle, 'userId'>): Promise<Style>;
  updateStyle(userId: string, id: string, data: Partial<Omit<InsertStyle, 'userId'>>): Promise<Style>;
  deleteStyle(userId: string, id: string): Promise<void>;
  setDefaultStyle(userId: string, id: string): Promise<Style>;

  // Belt Systems
  getBeltSystems(userId: string, styleId?: string): Promise<BeltSystem[]>;
  getBeltSystem(userId: string, id: string): Promise<BeltSystem | undefined>;
  getOrCreateDefaultBeltSystem(userId: string, styleId: string): Promise<BeltSystem>;
  createBeltSystem(userId: string, data: Omit<InsertBeltSystem, 'userId'>): Promise<BeltSystem>;
  updateBeltSystem(userId: string, id: string, data: Partial<Omit<InsertBeltSystem, 'userId'>>): Promise<BeltSystem>;
  deleteBeltSystem(userId: string, id: string): Promise<void>;
  setDefaultBeltSystem(userId: string, styleId: string, beltSystemId: string): Promise<BeltSystem>;

  // Belt Ranks by Belt System
  getBeltRanksBySystem(userId: string, beltSystemId: string): Promise<BeltRank[]>;
  getNextBeltRank(userId: string, beltSystemId: string, currentBeltId: string): Promise<BeltRank | undefined>;

  // Student Styles (cross-training support)
  getAllStudentStyles(userId: string): Promise<StudentStyle[]>;
  getStudentStyles(userId: string, studentId: string): Promise<StudentStyle[]>;
  getStudentStyle(userId: string, id: string): Promise<StudentStyle | undefined>;
  createStudentStyle(userId: string, data: Omit<InsertStudentStyle, 'userId'>): Promise<StudentStyle>;
  updateStudentStyle(userId: string, id: string, data: Partial<Omit<InsertStudentStyle, 'userId'>>): Promise<StudentStyle>;
  deleteStudentStyle(userId: string, id: string): Promise<void>;
  setPrimaryStudentStyle(userId: string, studentId: string, styleId: string): Promise<StudentStyle>;

  promoteStudentBelt(userId: string, studentId: string, beltRankId: string, opts?: { beltSystemId?: string; styleId?: string }): Promise<Student>;

  // Student Instructors (cross-training instructor assignments)
  getStudentInstructors(userId: string, studentId: string): Promise<StudentInstructor[]>;
  getStudentInstructor(userId: string, id: string): Promise<StudentInstructor | undefined>;
  createStudentInstructor(userId: string, data: Omit<InsertStudentInstructor, 'userId'>): Promise<StudentInstructor>;
  updateStudentInstructor(userId: string, id: string, data: Partial<Omit<InsertStudentInstructor, 'userId'>>): Promise<StudentInstructor>;
  deleteStudentInstructor(userId: string, id: string): Promise<void>;
  setPrimaryStudentInstructor(userId: string, studentId: string, instructorRecordId: string): Promise<StudentInstructor>;

  // Promotion History
  getPromotionHistory(userId: string, studentId?: string, eventId?: string): Promise<PromotionHistory[]>;
  getPromotionEvent(userId: string, eventId: string): Promise<PromotionHistory[]>;
  createPromotionRecord(userId: string, data: Omit<InsertPromotionHistory, 'userId'>): Promise<PromotionHistory>;
  createBulkPromotions(userId: string, records: Omit<InsertPromotionHistory, 'userId'>[]): Promise<PromotionHistory[]>;
  rollbackPromotion(userId: string, historyId: string, rollbackByUserId: string, rollbackByName: string): Promise<PromotionHistory>;
  rollbackPromotionBatch(userId: string, eventId: string, rollbackByUserId: string, rollbackByName: string): Promise<PromotionHistory[]>;

  // Leadership Levels
  getLeadershipLevels(userId: string): Promise<LeadershipLevel[]>;
  getLeadershipLevel(userId: string, id: string): Promise<LeadershipLevel | undefined>;
  createLeadershipLevel(userId: string, data: Omit<InsertLeadershipLevel, 'userId'>): Promise<LeadershipLevel>;
  updateLeadershipLevel(userId: string, id: string, data: Partial<Omit<InsertLeadershipLevel, 'userId'>>): Promise<LeadershipLevel>;
  archiveLeadershipLevel(userId: string, id: string): Promise<LeadershipLevel>;
  reorderLeadershipLevels(userId: string, orderedIds: string[]): Promise<LeadershipLevel[]>;

  // Leadership Members
  getLeadershipMembers(userId: string): Promise<LeadershipMember[]>;
  getLeadershipMember(userId: string, id: string): Promise<LeadershipMember | undefined>;
  getStudentLeadership(userId: string, studentId: string): Promise<LeadershipMember | undefined>;
  createLeadershipMember(userId: string, data: Omit<InsertLeadershipMember, 'userId'>): Promise<LeadershipMember>;
  updateLeadershipMember(userId: string, id: string, data: Partial<Omit<InsertLeadershipMember, 'userId'>>): Promise<LeadershipMember>;
  archiveStudentLeadership(userId: string, studentId: string): Promise<LeadershipMember | undefined>;

  // Training Items (Content Library)
  getTrainingItems(userId: string, activeOnly?: boolean): Promise<TrainingItem[]>;
  getTrainingItem(userId: string, id: string): Promise<TrainingItem | undefined>;
  createTrainingItem(userId: string, data: Omit<InsertTrainingItem, 'userId'>): Promise<TrainingItem>;
  updateTrainingItem(userId: string, id: string, data: Partial<Omit<InsertTrainingItem, 'userId'>>): Promise<TrainingItem>;
  archiveTrainingItem(userId: string, id: string): Promise<TrainingItem>;

  // Training Assignments
  getTrainingAssignments(userId: string, studentId?: string): Promise<TrainingAssignment[]>;
  getTrainingAssignment(userId: string, id: string): Promise<TrainingAssignment | undefined>;
  getStudentTrainingAssignments(userId: string, studentId: string): Promise<TrainingAssignment[]>;
  createTrainingAssignment(userId: string, data: Omit<InsertTrainingAssignment, 'userId'>): Promise<TrainingAssignment>;
  updateTrainingAssignment(userId: string, id: string, data: Partial<Omit<InsertTrainingAssignment, 'userId'>>): Promise<TrainingAssignment>;
  markTrainingViewed(userId: string, id: string): Promise<TrainingAssignment>;
  markTrainingCompleted(userId: string, id: string): Promise<TrainingAssignment>;

  // Leadership Documents
  getLeadershipDocuments(userId: string, levelId?: string): Promise<LeadershipDocument[]>;
  getLeadershipDocument(userId: string, id: string): Promise<LeadershipDocument | undefined>;
  createLeadershipDocument(userId: string, data: Omit<InsertLeadershipDocument, 'userId'>): Promise<LeadershipDocument>;
  updateLeadershipDocument(userId: string, id: string, data: Partial<Omit<InsertLeadershipDocument, 'userId'>>): Promise<LeadershipDocument>;
  deleteLeadershipDocument(userId: string, id: string): Promise<void>;

  // Student Uploads
  getStudentUploads(userId: string, studentId: string): Promise<StudentUpload[]>;
  getStudentUpload(userId: string, id: string): Promise<StudentUpload | undefined>;
  createStudentUpload(userId: string, data: Omit<InsertStudentUpload, 'userId'>): Promise<StudentUpload>;
  deleteStudentUpload(userId: string, id: string): Promise<void>;

  // School Features
  getSchoolFeatures(userId: string): Promise<SchoolFeature[]>;
  getSchoolFeature(userId: string, featureKey: string): Promise<SchoolFeature | undefined>;
  updateSchoolFeature(userId: string, featureKey: string, enabled: boolean, updatedByUserId?: string): Promise<SchoolFeature>;
  seedSchoolFeatures(userId: string): Promise<void>;

  // Features Catalog (Superadmin)
  getFeaturesCatalog(): Promise<FeatureCatalogItem[]>;
  getFeatureCatalogItem(id: string): Promise<FeatureCatalogItem | undefined>;
  createFeatureCatalogItem(data: InsertFeaturesCatalog): Promise<FeatureCatalogItem>;
  updateFeatureCatalogItem(id: string, data: Partial<InsertFeaturesCatalog>): Promise<FeatureCatalogItem>;
  deleteFeatureCatalogItem(id: string): Promise<void>;

  // Subscription Plans (Superadmin)
  getSubscriptionPlans(): Promise<(SubscriptionPlan & { features: string[] })[]>;
  getSubscriptionPlan(id: string): Promise<(SubscriptionPlan & { features: string[] }) | undefined>;
  getSubscriptionPlanBySlug(slug: string): Promise<(SubscriptionPlan & { features: string[] }) | undefined>;
  createSubscriptionPlan(data: InsertSubscriptionPlan): Promise<SubscriptionPlan>;
  updateSubscriptionPlan(id: string, data: Partial<InsertSubscriptionPlan>): Promise<SubscriptionPlan>;
  deleteSubscriptionPlan(id: string): Promise<void>;
  getDefaultSubscriptionPlan(): Promise<(SubscriptionPlan & { features: string[] }) | undefined>;

  // Plan Features (Superadmin)
  getPlanFeatures(planId: string): Promise<PlanFeature[]>;
  setPlanFeature(planId: string, featureKey: string, isEnabled: boolean): Promise<PlanFeature>;
  setPlanFeatures(planId: string, featureKeys: string[]): Promise<void>;

  // Seed plans and features from hardcoded data
  seedPlansAndFeatures(): Promise<void>;
  
  // Sync features catalog (updates existing features list)
  syncFeaturesCatalog(): Promise<void>;

  // Staff Assessment Templates
  getAssessmentTemplates(userId: string): Promise<AssessmentTemplate[]>;
  getAssessmentTemplate(userId: string, id: string): Promise<AssessmentTemplate | undefined>;
  createAssessmentTemplate(userId: string, data: Omit<InsertAssessmentTemplate, 'userId'>): Promise<AssessmentTemplate>;
  updateAssessmentTemplate(userId: string, id: string, data: Partial<Omit<InsertAssessmentTemplate, 'userId'>>): Promise<AssessmentTemplate>;
  deleteAssessmentTemplate(userId: string, id: string): Promise<void>;

  // Assessment Categories
  getAssessmentCategories(userId: string, templateId: string): Promise<AssessmentCategory[]>;
  createAssessmentCategory(userId: string, data: Omit<InsertAssessmentCategory, 'userId'>): Promise<AssessmentCategory>;
  updateAssessmentCategory(userId: string, id: string, data: Partial<Omit<InsertAssessmentCategory, 'userId'>>): Promise<AssessmentCategory>;
  deleteAssessmentCategory(userId: string, id: string): Promise<void>;

  // Assessment Questions
  getAssessmentQuestions(userId: string, categoryId: string): Promise<AssessmentQuestion[]>;
  getAssessmentQuestionsByTemplate(userId: string, templateId: string): Promise<AssessmentQuestion[]>;
  createAssessmentQuestion(userId: string, data: Omit<InsertAssessmentQuestion, 'userId'>): Promise<AssessmentQuestion>;
  updateAssessmentQuestion(userId: string, id: string, data: Partial<Omit<InsertAssessmentQuestion, 'userId'>>): Promise<AssessmentQuestion>;
  deleteAssessmentQuestion(userId: string, id: string): Promise<void>;

  // Assessment Instances
  getAssessmentInstances(userId: string, staffMemberId?: string, status?: string): Promise<AssessmentInstance[]>;
  getAssessmentInstance(userId: string, id: string): Promise<AssessmentInstance | undefined>;
  createAssessmentInstance(userId: string, data: Omit<InsertAssessmentInstance, 'userId'>): Promise<AssessmentInstance>;
  updateAssessmentInstance(userId: string, id: string, data: Partial<Omit<InsertAssessmentInstance, 'userId'>>): Promise<AssessmentInstance>;
  completeAssessment(userId: string, id: string, overallScore: number, notes?: string): Promise<AssessmentInstance>;
  acknowledgeAssessment(userId: string, id: string): Promise<AssessmentInstance>;
  deleteAssessmentInstance(userId: string, id: string): Promise<void>;

  // Assessment Responses
  getAssessmentResponses(userId: string, instanceId: string): Promise<AssessmentResponse[]>;
  createAssessmentResponse(userId: string, data: Omit<InsertAssessmentResponse, 'userId'>): Promise<AssessmentResponse>;
  createAssessmentResponsesBatch(userId: string, responses: Omit<InsertAssessmentResponse, 'userId'>[]): Promise<AssessmentResponse[]>;
  updateAssessmentResponse(userId: string, id: string, data: Partial<Omit<InsertAssessmentResponse, 'userId'>>): Promise<AssessmentResponse>;

  // Gamification Badges
  getBadges(userId: string): Promise<Badge[]>;
  getBadge(userId: string, id: string): Promise<Badge | undefined>;
  createBadge(userId: string, data: Omit<InsertBadge, 'userId'>): Promise<Badge>;
  updateBadge(userId: string, id: string, data: Partial<Omit<InsertBadge, 'userId'>>): Promise<Badge>;
  deleteBadge(userId: string, id: string): Promise<void>;

  // Student Badges
  getStudentBadges(userId: string, studentId: string): Promise<StudentBadge[]>;
  getAllStudentBadges(userId: string): Promise<StudentBadge[]>;
  awardBadge(userId: string, data: Omit<InsertStudentBadge, 'userId'>): Promise<StudentBadge>;
  deleteStudentBadge(userId: string, id: string): Promise<void>;

  // Leaderboard
  getLeaderboard(userId: string, limit?: number): Promise<{ studentId: string; studentName: string; photoUrl: string | null; totalPoints: number; badgeCount: number }[]>;

  // Instructors
  getInstructors(userId: string): Promise<Instructor[]>;
  getInstructor(userId: string, id: string): Promise<Instructor | undefined>;
  getInstructorByEmail(userId: string, email: string): Promise<Instructor | undefined>;
  createInstructor(userId: string, data: Omit<InsertInstructor, 'userId'>): Promise<Instructor>;
  updateInstructor(userId: string, id: string, data: Partial<Omit<InsertInstructor, 'userId'>>): Promise<Instructor>;
  deleteInstructor(userId: string, id: string): Promise<void>;

  // Class Plans
  getClassPlans(userId: string): Promise<ClassPlan[]>;
  getClassPlan(userId: string, id: string): Promise<ClassPlan | undefined>;
  getClassPlansForInstructor(userId: string, instructorId: string): Promise<ClassPlan[]>;
  createClassPlan(userId: string, data: Omit<InsertClassPlan, 'userId'>): Promise<ClassPlan>;
  updateClassPlan(userId: string, id: string, data: Partial<Omit<InsertClassPlan, 'userId'>>): Promise<ClassPlan>;
  deleteClassPlan(userId: string, id: string): Promise<void>;

  // Instructor Messages
  getInstructorMessages(userId: string): Promise<InstructorMessage[]>;
  getInstructorMessagesForInstructor(userId: string, instructorId: string): Promise<InstructorMessage[]>;
  createInstructorMessage(userId: string, data: Omit<InsertInstructorMessage, 'userId'>): Promise<InstructorMessage>;
  updateInstructorMessage(userId: string, id: string, data: Partial<Omit<InsertInstructorMessage, 'userId'>>): Promise<InstructorMessage>;
  deleteInstructorMessage(userId: string, id: string): Promise<void>;

  // Task Stripe Types
  getTaskStripeTypes(userId: string): Promise<TaskStripeType[]>;
  getTaskStripeType(userId: string, id: string): Promise<TaskStripeType | undefined>;
  createTaskStripeType(userId: string, data: Omit<InsertTaskStripeType, 'userId'>): Promise<TaskStripeType>;
  updateTaskStripeType(userId: string, id: string, data: Partial<Omit<InsertTaskStripeType, 'userId'>>): Promise<TaskStripeType>;
  deleteTaskStripeType(userId: string, id: string): Promise<void>;

  // Student Task Stripes
  getStudentTaskStripes(userId: string, studentId: string): Promise<StudentTaskStripe[]>;
  getAllStudentTaskStripes(userId: string): Promise<StudentTaskStripe[]>;
  awardTaskStripe(userId: string, data: Omit<InsertStudentTaskStripe, 'userId'>): Promise<StudentTaskStripe>;
  deleteStudentTaskStripe(userId: string, id: string): Promise<void>;

  // Grading Templates
  getGradingTemplates(userId: string): Promise<GradingTemplate[]>;
  getGradingTemplate(userId: string, id: string): Promise<GradingTemplate | undefined>;
  createGradingTemplate(userId: string, data: Omit<InsertGradingTemplate, 'userId'>): Promise<GradingTemplate>;
  updateGradingTemplate(userId: string, id: string, data: Partial<Omit<InsertGradingTemplate, 'userId'>>): Promise<GradingTemplate>;
  deleteGradingTemplate(userId: string, id: string): Promise<void>;

  // Grading Template Criteria
  getGradingTemplateCriteria(userId: string, templateId: string): Promise<GradingTemplateCriteria[]>;
  createGradingTemplateCriteria(userId: string, data: Omit<InsertGradingTemplateCriteria, 'userId'>): Promise<GradingTemplateCriteria>;
  updateGradingTemplateCriteria(userId: string, id: string, data: Partial<Omit<InsertGradingTemplateCriteria, 'userId'>>): Promise<GradingTemplateCriteria>;
  deleteGradingTemplateCriteria(userId: string, id: string): Promise<void>;

  // Grading Sessions
  getGradingSessions(userId: string): Promise<GradingSession[]>;
  getGradingSession(userId: string, id: string): Promise<GradingSession | undefined>;
  createGradingSession(userId: string, data: Omit<InsertGradingSession, 'userId'>): Promise<GradingSession>;
  updateGradingSession(userId: string, id: string, data: Partial<Omit<InsertGradingSession, 'userId'>>): Promise<GradingSession>;
  deleteGradingSession(userId: string, id: string): Promise<void>;

  // Grading Session Students
  getGradingSessionStudents(userId: string, sessionId: string): Promise<GradingSessionStudent[]>;
  getGradingSessionStudentsByStudent(userId: string, studentId: string): Promise<GradingSessionStudent[]>;
  addGradingSessionStudent(userId: string, data: Omit<InsertGradingSessionStudent, 'userId'>): Promise<GradingSessionStudent>;
  updateGradingSessionStudent(userId: string, id: string, data: Partial<Omit<InsertGradingSessionStudent, 'userId'>>): Promise<GradingSessionStudent>;
  removeGradingSessionStudent(userId: string, id: string): Promise<void>;

  // Grading Scores
  getGradingScores(userId: string, sessionId: string): Promise<GradingScore[]>;
  getGradingScoresBySessionStudent(userId: string, sessionStudentId: string): Promise<GradingScore[]>;
  upsertGradingScore(userId: string, data: Omit<InsertGradingScore, 'userId'>): Promise<GradingScore>;
  deleteGradingScoresBySession(userId: string, sessionId: string): Promise<void>;

  // Vault Categories
  getVaultCategories(userId: string): Promise<VaultCategory[]>;
  createVaultCategory(userId: string, data: Omit<InsertVaultCategory, 'userId'>): Promise<VaultCategory>;
  updateVaultCategory(userId: string, id: string, data: Partial<Omit<InsertVaultCategory, 'userId'>>): Promise<VaultCategory>;
  deleteVaultCategory(userId: string, id: string): Promise<void>;

  // Vault Documents
  getVaultDocuments(userId: string): Promise<VaultDocument[]>;
  getVaultDocument(userId: string, id: string): Promise<VaultDocument | undefined>;
  createVaultDocument(userId: string, data: Omit<InsertVaultDocument, 'userId'>): Promise<VaultDocument>;
  updateVaultDocument(userId: string, id: string, data: Partial<Omit<InsertVaultDocument, 'userId'>>): Promise<VaultDocument>;
  archiveVaultDocument(userId: string, id: string): Promise<void>;

  // Vault Document Versions
  getVaultDocumentVersions(userId: string, documentId: string): Promise<VaultDocumentVersion[]>;
  getCurrentVaultVersion(userId: string, documentId: string): Promise<VaultDocumentVersion | undefined>;
  createVaultDocumentVersion(userId: string, data: Omit<InsertVaultDocumentVersion, 'userId'>): Promise<VaultDocumentVersion>;

  // Vault Document Locations
  getVaultDocumentLocations(userId: string, documentId: string): Promise<VaultDocumentLocation[]>;
  setVaultDocumentLocations(userId: string, documentId: string, locationIds: string[]): Promise<void>;

  // Vault Acknowledgements
  getVaultAcknowledgements(userId: string): Promise<VaultAcknowledgement[]>;
  getVaultAcknowledgementsByStaff(userId: string, staffId: string): Promise<VaultAcknowledgement[]>;
  createVaultAcknowledgement(userId: string, data: Omit<InsertVaultAcknowledgement, 'userId'>): Promise<VaultAcknowledgement>;

  // Pipeline Stages
  getPipelineStages(userId: string): Promise<PipelineStage[]>;
  createPipelineStage(userId: string, data: Omit<InsertPipelineStage, 'userId'>): Promise<PipelineStage>;
  updatePipelineStage(userId: string, id: string, data: Partial<Omit<InsertPipelineStage, 'userId'>>): Promise<PipelineStage>;
  deletePipelineStage(userId: string, id: string): Promise<void>;
  seedDefaultPipelineStages(userId: string): Promise<PipelineStage[]>;

  // Trial Types
  getTrialTypes(userId: string): Promise<TrialType[]>;
  createTrialType(userId: string, data: Omit<InsertTrialType, 'userId'>): Promise<TrialType>;
  updateTrialType(userId: string, id: string, data: Partial<Omit<InsertTrialType, 'userId'>>): Promise<TrialType>;
  deleteTrialType(userId: string, id: string): Promise<void>;
  seedDefaultTrialTypes(userId: string): Promise<TrialType[]>;

  // Prospects
  getProspects(userId: string): Promise<Prospect[]>;
  getProspect(userId: string, id: string): Promise<Prospect | undefined>;
  createProspect(userId: string, data: Omit<InsertProspect, 'userId'>): Promise<Prospect>;
  updateProspect(userId: string, id: string, data: Partial<Omit<InsertProspect, 'userId'>>): Promise<Prospect>;
  deleteProspect(userId: string, id: string): Promise<void>;

  // Trial Bookings
  getTrialBookings(userId: string): Promise<TrialBooking[]>;
  getTrialBookingsByProspect(userId: string, prospectId: string): Promise<TrialBooking[]>;
  createTrialBooking(userId: string, data: Omit<InsertTrialBooking, 'userId'>): Promise<TrialBooking>;
  updateTrialBooking(userId: string, id: string, data: Partial<Omit<InsertTrialBooking, 'userId'>>): Promise<TrialBooking>;
  deleteTrialBooking(userId: string, id: string): Promise<void>;

  // Prospect Outcomes
  getProspectOutcomes(userId: string, prospectId: string): Promise<ProspectOutcome[]>;
  createProspectOutcome(userId: string, data: Omit<InsertProspectOutcome, 'userId'>): Promise<ProspectOutcome>;

  // Prospect Conversion
  convertProspectToStudent(userId: string, prospectId: string, studentData: Omit<InsertStudent, 'userId'>): Promise<Student>;
  convertStudentToProspect(userId: string, studentId: string, prospectData: Omit<InsertProspect, 'userId'>): Promise<Prospect>;

  // Finance Categories
  getFinanceCategories(userId: string): Promise<FinanceCategory[]>;
  getFinanceCategory(userId: string, id: string): Promise<FinanceCategory | undefined>;
  createFinanceCategory(userId: string, data: Omit<InsertFinanceCategory, 'userId'>): Promise<FinanceCategory>;
  updateFinanceCategory(userId: string, id: string, data: Partial<Omit<InsertFinanceCategory, 'userId'>>): Promise<FinanceCategory>;
  deleteFinanceCategory(userId: string, id: string): Promise<void>;
  seedDefaultFinanceCategories(userId: string): Promise<FinanceCategory[]>;

  // Finance Transactions
  getFinanceTransactions(userId: string, filters?: { type?: string; categoryId?: string; locationId?: string; startDate?: string; endDate?: string }): Promise<FinanceTransaction[]>;
  getFinanceTransaction(userId: string, id: string): Promise<FinanceTransaction | undefined>;
  createFinanceTransaction(userId: string, data: Omit<InsertFinanceTransaction, 'userId'>): Promise<FinanceTransaction>;
  updateFinanceTransaction(userId: string, id: string, data: Partial<Omit<InsertFinanceTransaction, 'userId'>>): Promise<FinanceTransaction>;
  deleteFinanceTransaction(userId: string, id: string): Promise<void>;

  // Finance Recurring Rules
  getFinanceRecurringRules(userId: string): Promise<FinanceRecurringRule[]>;
  getFinanceRecurringRule(userId: string, id: string): Promise<FinanceRecurringRule | undefined>;
  createFinanceRecurringRule(userId: string, data: Omit<InsertFinanceRecurringRule, 'userId'>): Promise<FinanceRecurringRule>;
  updateFinanceRecurringRule(userId: string, id: string, data: Partial<Omit<InsertFinanceRecurringRule, 'userId'>>): Promise<FinanceRecurringRule>;
  deleteFinanceRecurringRule(userId: string, id: string): Promise<void>;
  getDueRecurringRules(date: string): Promise<FinanceRecurringRule[]>;

  // Calendar Events
  getCalendarEvents(userId: string): Promise<CalendarEvent[]>;
  getCalendarEvent(userId: string, id: string): Promise<CalendarEvent | undefined>;
  createCalendarEvent(userId: string, data: Omit<InsertCalendarEvent, 'userId'>): Promise<CalendarEvent>;
  updateCalendarEvent(userId: string, id: string, data: Partial<Omit<InsertCalendarEvent, 'userId'>>): Promise<CalendarEvent>;
  deleteCalendarEvent(userId: string, id: string): Promise<void>;

  // Class Log Templates
  getClassLogTemplates(userId: string): Promise<ClassLogTemplate[]>;
  createClassLogTemplate(userId: string, data: Omit<InsertClassLogTemplate, 'userId'>): Promise<ClassLogTemplate>;
  updateClassLogTemplate(userId: string, id: string, data: Partial<InsertClassLogTemplate>): Promise<ClassLogTemplate>;
  deleteClassLogTemplate(userId: string, id: string): Promise<void>;

  // Class Log Template Fields
  getClassLogTemplateFields(templateId: string): Promise<ClassLogTemplateField[]>;
  createClassLogTemplateField(data: InsertClassLogTemplateField): Promise<ClassLogTemplateField>;
  updateClassLogTemplateField(id: string, data: Partial<InsertClassLogTemplateField>): Promise<ClassLogTemplateField>;
  deleteClassLogTemplateField(id: string): Promise<void>;

  // Class Log Entries
  getClassLogEntries(userId: string, classId?: string, sessionDate?: string): Promise<ClassLogEntry[]>;
  createClassLogEntry(data: InsertClassLogEntry): Promise<ClassLogEntry>;
  getClassLogEntry(id: string): Promise<ClassLogEntry | undefined>;

  // Timesheets
  getTimesheets(userId: string): Promise<Timesheet[]>;
  getTimesheet(userId: string, id: string): Promise<Timesheet | undefined>;
  createTimesheet(userId: string, data: Omit<InsertTimesheet, 'userId'>): Promise<Timesheet>;
  updateTimesheet(userId: string, id: string, data: Partial<Omit<InsertTimesheet, 'userId'>>): Promise<Timesheet>;
  deleteTimesheet(userId: string, id: string): Promise<void>;
  getTimesheetEntries(userId: string, timesheetId: string): Promise<TimesheetEntry[]>;
  getTimesheetEntry(userId: string, id: string): Promise<TimesheetEntry | undefined>;
  createTimesheetEntry(userId: string, data: Omit<InsertTimesheetEntry, 'userId'>): Promise<TimesheetEntry>;
  updateTimesheetEntry(userId: string, id: string, data: Partial<Omit<InsertTimesheetEntry, 'userId'>>): Promise<TimesheetEntry>;
  deleteTimesheetEntry(userId: string, id: string): Promise<void>;
  deleteTimesheetEntriesByTimesheet(userId: string, timesheetId: string): Promise<void>;
  getTimesheetsByInstructor(userId: string, instructorId: string): Promise<Timesheet[]>;
  getTimesheetEntriesByInstructor(userId: string, timesheetId: string, instructorId: string): Promise<TimesheetEntry[]>;

  // Franchise Groups
  getFranchiseGroups(): Promise<(FranchiseGroup & { memberCount: number; ownerEmail: string; ownerName: string; members: FranchiseMember[] })[]>;
  getFranchiseGroup(id: string): Promise<FranchiseGroup | undefined>;
  getFranchiseGroupByOwner(ownerId: string): Promise<FranchiseGroup | undefined>;
  createFranchiseGroup(data: InsertFranchiseGroup): Promise<FranchiseGroup>;
  updateFranchiseGroup(id: string, data: Partial<InsertFranchiseGroup>): Promise<FranchiseGroup>;
  deleteFranchiseGroup(id: string): Promise<void>;

  // Franchise Members
  getFranchiseMembers(franchiseGroupId: string): Promise<(FranchiseMember & { studentCount?: number })[]>;
  getFranchiseMember(id: string): Promise<FranchiseMember | undefined>;
  getFranchiseMemberByInviteCode(inviteCode: string): Promise<FranchiseMember | undefined>;
  createFranchiseMember(data: InsertFranchiseMember): Promise<FranchiseMember>;
  updateFranchiseMember(id: string, data: Partial<InsertFranchiseMember>): Promise<FranchiseMember>;
  deleteFranchiseMember(id: string): Promise<void>;

  // Franchise tenant setting
  setFranchiseEnabled(userId: string, enabled: boolean): Promise<void>;
  isFranchiseEnabled(userId: string): Promise<boolean>;

  // School Forms
  getSchoolForms(userId: string): Promise<SchoolForm[]>;
  getSchoolForm(userId: string, id: string): Promise<SchoolForm | undefined>;
  createSchoolForm(userId: string, data: Omit<InsertSchoolForm, 'userId'>): Promise<SchoolForm>;
  updateSchoolForm(userId: string, id: string, data: Partial<Omit<InsertSchoolForm, 'userId'>>): Promise<SchoolForm>;
  deleteSchoolForm(userId: string, id: string): Promise<void>;
  getSchoolFormFields(userId: string, formId: string): Promise<SchoolFormField[]>;
  createSchoolFormField(userId: string, data: Omit<InsertSchoolFormField, 'userId'>): Promise<SchoolFormField>;
  updateSchoolFormField(userId: string, id: string, data: Partial<InsertSchoolFormField>): Promise<SchoolFormField>;
  deleteSchoolFormField(userId: string, id: string): Promise<void>;
  getSchoolFormSubmissions(userId: string, formId: string): Promise<SchoolFormSubmission[]>;
  createSchoolFormSubmission(data: InsertSchoolFormSubmission): Promise<SchoolFormSubmission>;
  updateSchoolFormSubmissionStatus(userId: string, id: string, status: string): Promise<SchoolFormSubmission>;
}

// Tenant info for master dashboard
export interface TenantInfo {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  status: string | null;
  createdAt: Date | null;
  lastLoginAt: Date | null;
  studentCount: number;
  staffCount: number;
  locationCount: number;
  schoolName: string | null;
}

// Student reward with additional details
export interface StudentRewardWithDetails extends StudentReward {
  starLevelLabel?: string;
  starLevelColor?: string;
}

// Pending reward info (student eligible but not yet issued)
export interface PendingReward {
  studentId: string;
  studentName: string;
  studentPhotoUrl: string | null;
  starLevelId: string;
  starLevelLabel: string | null;
  starLevelColor: string;
  starLevelMinPoints: number;
  studentPoints: number;
  reward: StarReward;
}

export class DatabaseStorage implements IStorage {
  // Students
  async getStudents(userId: string): Promise<Student[]> {
    return db.select().from(students).where(eq(students.userId, userId));
  }

  async getStudent(userId: string, id: string): Promise<Student | undefined> {
    const [student] = await db.select().from(students).where(
      and(eq(students.id, id), eq(students.userId, userId))
    );
    return student;
  }

  async createStudent(userId: string, data: Omit<InsertStudent, 'userId'>): Promise<Student> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(students).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateStudent(userId: string, id: string, data: Partial<Omit<InsertStudent, 'userId'>>): Promise<Student> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(students).set(sanitized).where(
      and(eq(students.id, id), eq(students.userId, userId))
    ).returning();
    return updated;
  }

  async deleteStudent(userId: string, id: string): Promise<void> {
    await db.delete(attendanceRecords).where(
      and(eq(attendanceRecords.studentId, id), eq(attendanceRecords.userId, userId))
    );
    await db.delete(classEnrollments).where(
      and(eq(classEnrollments.studentId, id), eq(classEnrollments.userId, userId))
    );
    await db.delete(students).where(
      and(eq(students.id, id), eq(students.userId, userId))
    );
  }

  // Classes
  async getClasses(userId: string): Promise<(ClassSession & { studentIds: string[] })[]> {
    const allClasses = await db.select().from(classes).where(eq(classes.userId, userId));
    const classIds = allClasses.map(c => c.id);
    const allEnrollments = classIds.length > 0
      ? await db.select().from(classEnrollments).where(and(inArray(classEnrollments.classId, classIds), eq(classEnrollments.userId, userId)))
      : [];
    
    return allClasses.map(cls => {
      const ids = allEnrollments.filter(e => e.classId === cls.id).map(e => e.studentId);
      return { ...cls, enrolled: ids.length, studentIds: ids };
    });
  }

  async getClass(userId: string, id: string): Promise<(ClassSession & { studentIds: string[] }) | undefined> {
    const [cls] = await db.select().from(classes).where(
      and(eq(classes.id, id), eq(classes.userId, userId))
    );
    if (!cls) return undefined;
    
    const enrollments = await db.select().from(classEnrollments).where(
      and(eq(classEnrollments.classId, id), eq(classEnrollments.userId, userId))
    );
    
    const ids = enrollments.map(e => e.studentId);
    return { ...cls, enrolled: ids.length, studentIds: ids };
  }

  async getClassByPermanentQrToken(token: string): Promise<ClassSession | null> {
    const [cls] = await db.select().from(classes).where(eq(classes.permanentQrToken, token));
    return cls || null;
  }

  async createClass(userId: string, data: Omit<InsertClass, 'userId'>): Promise<ClassSession> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(classes).values({
      ...sanitized,
      userId,
      enrolled: 0,
    }).returning();
    return created;
  }

  async updateClass(userId: string, id: string, data: Partial<Omit<InsertClass, 'userId'>>): Promise<ClassSession> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(classes).set(sanitized).where(
      and(eq(classes.id, id), eq(classes.userId, userId))
    ).returning();
    return updated;
  }

  async deleteClass(userId: string, id: string): Promise<void> {
    await db.delete(attendanceRecords).where(
      and(eq(attendanceRecords.classId, id), eq(attendanceRecords.userId, userId))
    );
    await db.delete(classEnrollments).where(
      eq(classEnrollments.classId, id)
    );
    await db.delete(classes).where(
      and(eq(classes.id, id), eq(classes.userId, userId))
    );
  }

  async enrollStudent(userId: string, classId: string, studentId: string): Promise<void> {
    const [cls] = await db.select().from(classes).where(
      and(eq(classes.id, classId), eq(classes.userId, userId))
    );
    if (!cls) throw new Error("Class not found");

    const [existing] = await db.select().from(classEnrollments).where(
      and(
        eq(classEnrollments.classId, classId),
        eq(classEnrollments.studentId, studentId)
      )
    );

    if (!existing) {
      // Capacity check is based on the ACTUAL number of enrollment rows,
      // not the stored `enrolled` counter (which can drift above capacity
      // and falsely report a class as full).
      const currentEnrollments = await db.select().from(classEnrollments).where(
        eq(classEnrollments.classId, classId)
      );
      const actualEnrolled = currentEnrollments.length;
      if (actualEnrolled >= cls.capacity) {
        throw new Error("Class is full — capacity of " + cls.capacity + " has been reached");
      }

      await db.insert(classEnrollments).values({ classId, studentId, userId: cls.userId });

      // Keep the stored counter in sync with the real count.
      await db.update(classes).set({
        enrolled: actualEnrolled + 1,
      }).where(and(eq(classes.id, classId), eq(classes.userId, userId)));
    }
  }

  async unenrollStudent(userId: string, classId: string, studentId: string): Promise<void> {
    const [cls] = await db.select().from(classes).where(
      and(eq(classes.id, classId), eq(classes.userId, userId))
    );
    if (!cls) throw new Error("Class not found");

    const [existing] = await db.select().from(classEnrollments).where(
      and(
        eq(classEnrollments.classId, classId),
        eq(classEnrollments.studentId, studentId)
      )
    );

    if (existing) {
      await db.delete(classEnrollments).where(
        and(
          eq(classEnrollments.classId, classId),
          eq(classEnrollments.studentId, studentId)
        )
      );

      // Resync stored counter to the actual remaining count.
      const remaining = await db.select().from(classEnrollments).where(
        eq(classEnrollments.classId, classId)
      );
      await db.update(classes).set({
        enrolled: remaining.length,
      }).where(and(eq(classes.id, classId), eq(classes.userId, userId)));
    }
  }

  // Locations
  async getLocations(userId: string): Promise<Location[]> {
    return db.select().from(locations).where(eq(locations.userId, userId));
  }

  async getLocation(userId: string, id: string): Promise<Location | undefined> {
    const [location] = await db.select().from(locations).where(
      and(eq(locations.id, id), eq(locations.userId, userId))
    );
    return location;
  }

  async createLocation(userId: string, data: Omit<InsertLocation, 'userId'>): Promise<Location> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(locations).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateLocation(userId: string, id: string, data: Partial<Omit<InsertLocation, 'userId'>>): Promise<Location> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(locations).set(sanitized).where(
      and(eq(locations.id, id), eq(locations.userId, userId))
    ).returning();
    return updated;
  }

  async deleteLocation(userId: string, id: string): Promise<void> {
    await db.delete(locations).where(
      and(eq(locations.id, id), eq(locations.userId, userId))
    );
  }

  // Attendance Sessions
  async getAttendanceSession(userId: string, id: string): Promise<AttendanceSession | undefined> {
    const [session] = await db.select().from(attendanceSessions).where(
      and(eq(attendanceSessions.id, id), eq(attendanceSessions.userId, userId))
    );
    return session;
  }

  async getAttendanceSessionByClassAndDate(userId: string, classId: string, date: string): Promise<AttendanceSession | undefined> {
    const [session] = await db.select().from(attendanceSessions).where(
      and(
        eq(attendanceSessions.classId, classId),
        eq(attendanceSessions.date, date),
        eq(attendanceSessions.userId, userId)
      )
    );
    return session;
  }

  async getAttendanceSessionsForClass(userId: string, classId: string): Promise<AttendanceSession[]> {
    return db.select().from(attendanceSessions).where(
      and(eq(attendanceSessions.classId, classId), eq(attendanceSessions.userId, userId))
    ).orderBy(desc(attendanceSessions.date));
  }

  async createAttendanceSession(userId: string, data: Omit<InsertAttendanceSession, 'userId'>): Promise<AttendanceSession> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(attendanceSessions).values({ ...sanitized, userId }).returning();
    return created;
  }

  async deleteAttendanceSession(userId: string, id: string): Promise<void> {
    await db.delete(attendanceRecords).where(
      and(eq(attendanceRecords.sessionId, id), eq(attendanceRecords.userId, userId))
    );
    await db.delete(attendanceSessions).where(
      and(eq(attendanceSessions.id, id), eq(attendanceSessions.userId, userId))
    );
  }

  // Attendance
  async getAttendanceRecords(userId: string): Promise<AttendanceRecord[]> {
    return db.select().from(attendanceRecords).where(eq(attendanceRecords.userId, userId));
  }

  async getAttendanceByStudent(userId: string, studentId: string): Promise<AttendanceRecord[]> {
    return db.select().from(attendanceRecords).where(
      and(eq(attendanceRecords.studentId, studentId), eq(attendanceRecords.userId, userId))
    );
  }

  async getWeeklyAttendanceCount(userId: string, studentId: string): Promise<number> {
    // Calculate current week start (Monday) and end (Sunday)
    const now = new Date();
    const dayOfWeek = now.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() + mondayOffset);
    weekStart.setHours(0, 0, 0, 0);
    
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);
    
    const startStr = weekStart.toISOString().split('T')[0];
    const endStr = weekEnd.toISOString().split('T')[0];
    
    const records = await db.select().from(attendanceRecords).where(
      and(
        eq(attendanceRecords.studentId, studentId),
        eq(attendanceRecords.userId, userId),
        eq(attendanceRecords.status, 'present'),
        gte(attendanceRecords.date, startStr),
        lte(attendanceRecords.date, endStr)
      )
    );
    return records.length;
  }

  async getAttendanceByClass(userId: string, classId: string, date: string): Promise<AttendanceRecord[]> {
    return db.select().from(attendanceRecords).where(
      and(
        eq(attendanceRecords.classId, classId),
        eq(attendanceRecords.date, date),
        eq(attendanceRecords.userId, userId)
      )
    );
  }

  async getAttendanceBySession(userId: string, sessionId: string): Promise<AttendanceRecord[]> {
    return db.select().from(attendanceRecords).where(
      and(
        eq(attendanceRecords.sessionId, sessionId),
        eq(attendanceRecords.userId, userId)
      )
    );
  }

  async deleteAttendanceBySession(userId: string, sessionId: string): Promise<void> {
    await db.delete(attendanceRecords).where(
      and(eq(attendanceRecords.sessionId, sessionId), eq(attendanceRecords.userId, userId))
    );
  }

  async deleteAttendanceByClassAndDate(userId: string, classId: string, date: string): Promise<void> {
    await db.delete(attendanceRecords).where(
      and(
        eq(attendanceRecords.classId, classId),
        eq(attendanceRecords.date, date),
        eq(attendanceRecords.userId, userId)
      )
    );
  }

  private async recalcStudentAttendanceRate(userId: string, studentId: string): Promise<void> {
    const allRecords = await db.select().from(attendanceRecords).where(
      and(eq(attendanceRecords.studentId, studentId), eq(attendanceRecords.userId, userId))
    );
    const total = allRecords.length;
    const present = allRecords.filter(r => r.status?.toLowerCase() === 'present').length;
    const rate = total > 0 ? Math.round((present / total) * 100) : 0;
    await db.update(students).set({ attendanceRate: rate }).where(
      and(eq(students.id, studentId), eq(students.userId, userId))
    );
  }

  async createAttendance(userId: string, data: Omit<InsertAttendance, 'userId'>): Promise<AttendanceRecord> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(attendanceRecords).values({ ...sanitized, userId }).returning();
    
    await db.update(students).set({
      lastAttendance: sanitized.date,
    }).where(and(eq(students.id, sanitized.studentId), eq(students.userId, userId)));

    await this.recalcStudentAttendanceRate(userId, sanitized.studentId);

    return created;
  }

  async createAttendanceBatch(userId: string, records: Omit<InsertAttendance, 'userId'>[]): Promise<AttendanceRecord[]> {
    if (records.length === 0) return [];

    const sanitizedRecords = records.map(r => {
      const sanitized = sanitizeData(r as any);
      return { ...sanitized, userId };
    });

    // The delete (cleanup of existing records for this class+date) and the
    // re-insert are wrapped in a single transaction so a mid-way failure
    // (e.g. a dropped DB connection) can never leave the class with its
    // attendance deleted but not re-saved.
    const cleanupClassId = sanitizedRecords[0].classId;
    const cleanupDate = sanitizedRecords[0].date;

    const studentIds = Array.from(new Set(sanitizedRecords.map(r => r.studentId)));

    return await db.transaction(async (tx) => {
      if (cleanupClassId && cleanupDate) {
        await tx.delete(attendanceRecords).where(
          and(
            eq(attendanceRecords.classId, cleanupClassId),
            eq(attendanceRecords.date, cleanupDate),
            eq(attendanceRecords.userId, userId),
          )
        );
      }

      const created = await tx.insert(attendanceRecords).values(sanitizedRecords).returning();

      // Update lastAttendance in one query per distinct date (usually just one),
      // instead of one query per record.
      const idsByDate = new Map<string, Set<string>>();
      for (const record of sanitizedRecords) {
        if (!idsByDate.has(record.date)) idsByDate.set(record.date, new Set());
        idsByDate.get(record.date)!.add(record.studentId);
      }
      for (const [date, ids] of Array.from(idsByDate.entries())) {
        await tx.update(students).set({ lastAttendance: date }).where(
          and(inArray(students.id, Array.from(ids)), eq(students.userId, userId))
        );
      }

      // Recalculate attendance rates with a single SELECT for all affected
      // students, instead of one SELECT-of-all-records per student.
      const allRecords = await tx.select().from(attendanceRecords).where(
        and(inArray(attendanceRecords.studentId, studentIds), eq(attendanceRecords.userId, userId))
      );
      const counts = new Map<string, { total: number; present: number }>();
      for (const sid of studentIds) counts.set(sid, { total: 0, present: 0 });
      for (const rec of allRecords) {
        const c = counts.get(rec.studentId);
        if (!c) continue;
        c.total++;
        if (rec.status?.toLowerCase() === 'present') c.present++;
      }
      for (const sid of studentIds) {
        const c = counts.get(sid)!;
        const rate = c.total > 0 ? Math.round((c.present / c.total) * 100) : 0;
        await tx.update(students).set({ attendanceRate: rate }).where(
          and(eq(students.id, sid), eq(students.userId, userId))
        );
      }

      return created;
    });
  }

  // Staff Members
  async getStaffMembers(userId: string, locationId?: string): Promise<(StaffMember & { locations: string[] })[]> {
    const allStaff = await db.select().from(staffMembers).where(eq(staffMembers.userId, userId));
    const allStaffLocations = await db.select().from(staffLocations).where(eq(staffLocations.userId, userId));
    
    let result = allStaff.map(staff => ({
      ...staff,
      locations: allStaffLocations
        .filter(sl => sl.staffMemberId === staff.id)
        .map(sl => sl.locationId),
    }));

    if (locationId) {
      result = result.filter(staff => staff.locations.includes(locationId));
    }

    return result;
  }

  async getStaffMember(userId: string, id: string): Promise<(StaffMember & { locations: string[] }) | undefined> {
    const [staff] = await db.select().from(staffMembers).where(
      and(eq(staffMembers.id, id), eq(staffMembers.userId, userId))
    );
    if (!staff) return undefined;
    
    const locs = await db.select().from(staffLocations).where(
      and(eq(staffLocations.staffMemberId, id), eq(staffLocations.userId, userId))
    );
    
    return {
      ...staff,
      locations: locs.map(l => l.locationId),
    };
  }

  async createStaffMember(userId: string, data: Omit<InsertStaffMember, 'userId'>, locationIds: string[]): Promise<StaffMember & { locations: string[] }> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(staffMembers).values({ ...sanitized, userId }).returning();
    
    let validLocationIds: string[] = [];
    if (locationIds.length > 0) {
      // Verify all locations belong to this tenant
      const ownedLocations = await db.select().from(locations).where(eq(locations.userId, userId));
      const ownedLocationIds = new Set(ownedLocations.map(l => l.id));
      validLocationIds = locationIds.filter(id => ownedLocationIds.has(id));
      
      if (validLocationIds.length > 0) {
        await db.insert(staffLocations).values(
          validLocationIds.map(locationId => ({ staffMemberId: created.id, locationId, userId }))
        );
      }
    }
    
    return {
      ...created,
      locations: validLocationIds,
    };
  }

  async updateStaffMember(userId: string, id: string, data: Partial<Omit<InsertStaffMember, 'userId'>>, locationIds?: string[]): Promise<StaffMember & { locations: string[] }> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(staffMembers).set(sanitized).where(
      and(eq(staffMembers.id, id), eq(staffMembers.userId, userId))
    ).returning();
    
    // If role was updated, sync it to the user's login account
    if (data.role && updated.email) {
      await db.update(users).set({ role: data.role }).where(eq(users.email, updated.email));
    }
    
    if (locationIds !== undefined) {
      await db.delete(staffLocations).where(
        and(eq(staffLocations.staffMemberId, id), eq(staffLocations.userId, userId))
      );
      if (locationIds.length > 0) {
        // Verify all locations belong to this tenant
        const ownedLocations = await db.select().from(locations).where(eq(locations.userId, userId));
        const ownedLocationIds = new Set(ownedLocations.map(l => l.id));
        const validLocationIds = locationIds.filter(lid => ownedLocationIds.has(lid));
        
        if (validLocationIds.length > 0) {
          await db.insert(staffLocations).values(
            validLocationIds.map(locationId => ({ staffMemberId: id, locationId, userId }))
          );
        }
      }
    }
    
    const locs = await db.select().from(staffLocations).where(
      and(eq(staffLocations.staffMemberId, id), eq(staffLocations.userId, userId))
    );
    
    return {
      ...updated,
      locations: locs.map(l => l.locationId),
    };
  }

  async deleteStaffMember(userId: string, id: string): Promise<void> {
    await db.delete(staffLocations).where(
      and(eq(staffLocations.staffMemberId, id), eq(staffLocations.userId, userId))
    );
    await db.delete(staffMembers).where(
      and(eq(staffMembers.id, id), eq(staffMembers.userId, userId))
    );
  }

  // School Profile
  async getSchoolProfile(userId: string): Promise<SchoolProfile | null> {
    const [profile] = await db.select().from(schoolProfile).where(eq(schoolProfile.userId, userId));
    return profile || null;
  }

  async updateSchoolProfile(userId: string, data: Omit<InsertSchoolProfile, 'userId'>): Promise<SchoolProfile> {
    const sanitized = sanitizeData(data as any);
    const existing = await this.getSchoolProfile(userId);
    
    if (existing) {
      const [updated] = await db.update(schoolProfile).set(sanitized).where(
        eq(schoolProfile.userId, userId)
      ).returning();
      return updated;
    } else {
      const [created] = await db.insert(schoolProfile).values({ ...sanitized, userId }).returning();
      return created;
    }
  }

  // External Links
  async getExternalLinks(userId: string): Promise<ExternalLink[]> {
    return db.select().from(externalLinks).where(eq(externalLinks.userId, userId)).orderBy(asc(externalLinks.sortOrder));
  }

  async createExternalLink(userId: string, data: Omit<InsertExternalLink, 'userId'>): Promise<ExternalLink> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(externalLinks).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateExternalLink(userId: string, id: string, data: Partial<Omit<InsertExternalLink, 'userId'>>): Promise<ExternalLink> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(externalLinks).set(sanitized).where(
      and(eq(externalLinks.id, id), eq(externalLinks.userId, userId))
    ).returning();
    return updated;
  }

  async deleteExternalLink(userId: string, id: string): Promise<void> {
    await db.delete(externalLinks).where(
      and(eq(externalLinks.id, id), eq(externalLinks.userId, userId))
    );
  }

  // Belt Ranks
  async getBeltRanks(userId: string): Promise<BeltRank[]> {
    return db.select().from(beltRanks).where(eq(beltRanks.userId, userId)).orderBy(asc(beltRanks.sortOrder));
  }

  async createBeltRank(userId: string, data: Omit<InsertBeltRank, 'userId'>): Promise<BeltRank> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(beltRanks).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateBeltRank(userId: string, id: string, data: Partial<Omit<InsertBeltRank, 'userId'>>): Promise<BeltRank> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(beltRanks).set(sanitized).where(
      and(eq(beltRanks.id, id), eq(beltRanks.userId, userId))
    ).returning();
    return updated;
  }

  async updateBeltRankById(id: string, data: Partial<Omit<InsertBeltRank, 'userId'>>): Promise<BeltRank> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(beltRanks).set(sanitized).where(eq(beltRanks.id, id)).returning();
    return updated;
  }

  async deleteBeltRank(userId: string, id: string): Promise<void> {
    await db.delete(beltRanks).where(
      and(eq(beltRanks.id, id), eq(beltRanks.userId, userId))
    );
  }

  // Belt Requirements
  async getBeltRequirements(userId: string): Promise<BeltRequirement[]> {
    return db.select().from(beltRequirements).where(eq(beltRequirements.userId, userId));
  }

  async getBeltRequirement(userId: string, beltRankId: string): Promise<BeltRequirement | undefined> {
    const [requirement] = await db.select().from(beltRequirements).where(
      and(eq(beltRequirements.userId, userId), eq(beltRequirements.beltRankId, beltRankId))
    );
    return requirement;
  }

  async createBeltRequirement(userId: string, data: Omit<InsertBeltRequirement, 'userId'>): Promise<BeltRequirement> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(beltRequirements).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateBeltRequirement(userId: string, id: string, data: Partial<Omit<InsertBeltRequirement, 'userId'>>): Promise<BeltRequirement> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(beltRequirements).set(sanitized).where(
      and(eq(beltRequirements.id, id), eq(beltRequirements.userId, userId))
    ).returning();
    return updated;
  }

  async deleteBeltRequirement(userId: string, id: string): Promise<void> {
    await db.delete(beltRequirements).where(
      and(eq(beltRequirements.id, id), eq(beltRequirements.userId, userId))
    );
  }

  // Belt History
  async getBeltHistory(userId: string, studentId: string): Promise<BeltHistory[]> {
    return db.select().from(beltHistory).where(
      and(eq(beltHistory.userId, userId), eq(beltHistory.studentId, studentId))
    );
  }

  async createBeltHistory(userId: string, data: Omit<InsertBeltHistory, 'userId'>): Promise<BeltHistory> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(beltHistory).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateBeltHistory(userId: string, id: string, data: Partial<Omit<InsertBeltHistory, 'userId'>>): Promise<BeltHistory> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(beltHistory).set(sanitized).where(
      and(eq(beltHistory.id, id), eq(beltHistory.userId, userId))
    ).returning();
    return updated;
  }

  async deleteBeltHistory(userId: string, id: string): Promise<void> {
    await db.delete(beltHistory).where(
      and(eq(beltHistory.id, id), eq(beltHistory.userId, userId))
    );
  }

  // Workshop Records
  async getWorkshopRecords(userId: string): Promise<WorkshopRecord[]> {
    return db.select().from(workshopRecords).where(eq(workshopRecords.userId, userId));
  }

  async getWorkshopRecordsByStudent(userId: string, studentId: string): Promise<WorkshopRecord[]> {
    return db.select().from(workshopRecords).where(
      and(eq(workshopRecords.userId, userId), eq(workshopRecords.studentId, studentId))
    );
  }

  async createWorkshopRecord(userId: string, data: Omit<InsertWorkshopRecord, 'userId'>): Promise<WorkshopRecord> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(workshopRecords).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateWorkshopRecord(userId: string, id: string, data: Partial<Omit<InsertWorkshopRecord, 'userId'>>): Promise<WorkshopRecord> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(workshopRecords).set(sanitized).where(
      and(eq(workshopRecords.id, id), eq(workshopRecords.userId, userId))
    ).returning();
    return updated;
  }

  async deleteWorkshopRecord(userId: string, id: string): Promise<void> {
    await db.delete(workshopRecords).where(
      and(eq(workshopRecords.id, id), eq(workshopRecords.userId, userId))
    );
  }

  // Award Types
  async getAwardTypes(userId: string): Promise<AwardType[]> {
    return db.select().from(awardTypes).where(eq(awardTypes.userId, userId)).orderBy(asc(awardTypes.sortOrder));
  }

  async getAwardType(userId: string, id: string): Promise<AwardType | undefined> {
    const [awardType] = await db.select().from(awardTypes).where(
      and(eq(awardTypes.id, id), eq(awardTypes.userId, userId))
    );
    return awardType;
  }

  async createAwardType(userId: string, data: Omit<InsertAwardType, 'userId'>): Promise<AwardType> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(awardTypes).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateAwardType(userId: string, id: string, data: Partial<Omit<InsertAwardType, 'userId'>>): Promise<AwardType> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(awardTypes).set(sanitized).where(
      and(eq(awardTypes.id, id), eq(awardTypes.userId, userId))
    ).returning();
    return updated;
  }

  async deleteAwardType(userId: string, id: string): Promise<void> {
    await db.delete(awardTypes).where(
      and(eq(awardTypes.id, id), eq(awardTypes.userId, userId))
    );
  }

  // Student Awards
  async getStudentAwards(userId: string, studentId: string): Promise<StudentAward[]> {
    return db.select().from(studentAwards).where(
      and(eq(studentAwards.userId, userId), eq(studentAwards.studentId, studentId))
    );
  }

  async getAllStudentAwards(userId: string): Promise<StudentAward[]> {
    return db.select().from(studentAwards).where(eq(studentAwards.userId, userId));
  }

  async getStudentAwardsSince(userId: string, studentId: string, since: string): Promise<StudentAward[]> {
    const allAwards = await this.getStudentAwards(userId, studentId);
    return allAwards.filter(award => award.awardedAt >= since);
  }

  async createStudentAward(userId: string, data: Omit<InsertStudentAward, 'userId'>): Promise<StudentAward> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(studentAwards).values({ ...sanitized, userId }).returning();
    return created;
  }

  async deleteStudentAward(userId: string, id: string): Promise<void> {
    await db.delete(studentAwards).where(
      and(eq(studentAwards.id, id), eq(studentAwards.userId, userId))
    );
  }

  async getStudentPointsSummary(userId: string, studentId: string, since: string): Promise<number> {
    const awards = await this.getStudentAwardsSince(userId, studentId, since);
    return awards.reduce((total, award) => total + award.pointsAwarded, 0);
  }

  // Award Settings
  async getAwardSettings(userId: string): Promise<AwardSettings | null> {
    const [settings] = await db.select().from(awardSettings).where(eq(awardSettings.userId, userId));
    return settings || null;
  }

  async updateAwardSettings(userId: string, data: Omit<InsertAwardSettings, 'userId'>): Promise<AwardSettings> {
    const existing = await this.getAwardSettings(userId);
    const sanitized = sanitizeData(data as any);
    if (existing) {
      const [updated] = await db.update(awardSettings).set(sanitized).where(eq(awardSettings.userId, userId)).returning();
      return updated;
    } else {
      const [created] = await db.insert(awardSettings).values({ ...sanitized, userId }).returning();
      return created;
    }
  }

  // Star Levels
  async getStarLevels(userId: string): Promise<StarLevel[]> {
    return db.select().from(starLevels).where(eq(starLevels.userId, userId)).orderBy(asc(starLevels.level));
  }

  async updateStarLevels(userId: string, levels: Omit<InsertStarLevel, 'userId' | 'id'>[]): Promise<StarLevel[]> {
    await db.delete(starLevels).where(eq(starLevels.userId, userId));
    if (levels.length === 0) return [];
    const toInsert = levels.map(level => ({ ...level, userId }));
    return db.insert(starLevels).values(toInsert).returning();
  }

  async initializeDefaultStarLevels(userId: string): Promise<StarLevel[]> {
    const existing = await this.getStarLevels(userId);
    if (existing.length > 0) return existing;
    
    const defaults: Omit<InsertStarLevel, 'userId' | 'id'>[] = [
      { level: 1, minPoints: 10, color: "#CD7F32", label: "Bronze Star" },
      { level: 2, minPoints: 25, color: "#CD7F32", label: "Bronze Star II" },
      { level: 3, minPoints: 50, color: "#C0C0C0", label: "Silver Star" },
      { level: 4, minPoints: 100, color: "#C0C0C0", label: "Silver Star II" },
      { level: 5, minPoints: 200, color: "#FFD700", label: "Gold Star" },
      { level: 6, minPoints: 350, color: "#FFD700", label: "Gold Star II" },
      { level: 7, minPoints: 500, color: "#E5E4E2", label: "Platinum Star" },
      { level: 8, minPoints: 750, color: "#E5E4E2", label: "Platinum Star II" },
      { level: 9, minPoints: 1000, color: "#B9F2FF", label: "Diamond Star" },
      { level: 10, minPoints: 1500, color: "#B9F2FF", label: "Diamond Star II" },
    ];
    return this.updateStarLevels(userId, defaults);
  }

  // QR Attendance Sessions
  async createQrSession(userId: string, data: Omit<InsertQrAttendanceSession, 'userId'>): Promise<QrAttendanceSession> {
    await db.update(qrAttendanceSessions)
      .set({ status: 'expired' })
      .where(and(
        eq(qrAttendanceSessions.userId, userId),
        eq(qrAttendanceSessions.classId, data.classId),
        eq(qrAttendanceSessions.date, data.date),
        eq(qrAttendanceSessions.status, 'active')
      ));
    
    const [created] = await db.insert(qrAttendanceSessions).values({ ...data, userId }).returning();
    return created;
  }

  async getQrSessionByToken(token: string): Promise<QrAttendanceSession | null> {
    const [session] = await db.select().from(qrAttendanceSessions).where(eq(qrAttendanceSessions.token, token));
    return session || null;
  }

  async getStudentByEnrollmentNumber(userId: string, enrollmentNumber: string): Promise<Student | null> {
    const [student] = await db.select().from(students).where(
      and(eq(students.userId, userId), eq(students.enrollmentNumber, enrollmentNumber))
    );
    return student || null;
  }

  async getStudentsByName(userId: string, name: string): Promise<Student[]> {
    const normalised = name.toLowerCase().replace(/\s+/g, ' ').trim();
    const allStudents = await db.select().from(students).where(eq(students.userId, userId));
    return allStudents.filter(s => {
      const full = `${s.firstName} ${s.lastName}`.toLowerCase().replace(/\s+/g, ' ').trim();
      const reversed = `${s.lastName} ${s.firstName}`.toLowerCase().replace(/\s+/g, ' ').trim();
      return full === normalised || reversed === normalised;
    });
  }

  async isStudentEnrolledInClass(userId: string, classId: string, studentId: string): Promise<boolean> {
    const [enrollment] = await db.select().from(classEnrollments).where(
      and(
        eq(classEnrollments.userId, userId),
        eq(classEnrollments.classId, classId),
        eq(classEnrollments.studentId, studentId)
      )
    );
    return !!enrollment;
  }

  async hasAttendanceRecord(userId: string, classId: string, studentId: string, date: string): Promise<boolean> {
    const [record] = await db.select().from(attendanceRecords).where(
      and(
        eq(attendanceRecords.userId, userId),
        eq(attendanceRecords.classId, classId),
        eq(attendanceRecords.studentId, studentId),
        eq(attendanceRecords.date, date)
      )
    );
    return !!record;
  }

  // Integration Settings
  async getIntegrations(userId: string): Promise<IntegrationSetting[]> {
    return db.select().from(integrationSettings).where(eq(integrationSettings.userId, userId));
  }

  async getIntegration(userId: string, provider: string): Promise<IntegrationSetting | undefined> {
    const [setting] = await db.select().from(integrationSettings).where(
      and(eq(integrationSettings.userId, userId), eq(integrationSettings.provider, provider))
    );
    return setting;
  }

  async getAllGoCardlessIntegrations(): Promise<(IntegrationSetting & { userId: string })[]> {
    return db.select().from(integrationSettings).where(
      and(
        eq(integrationSettings.provider, "gocardless"),
        eq(integrationSettings.isEnabled, 1),
        eq(integrationSettings.isConfigured, 1)
      )
    );
  }

  async saveIntegration(userId: string, data: Omit<InsertIntegrationSetting, 'userId'>): Promise<IntegrationSetting> {
    const existing = await this.getIntegration(userId, data.provider);
    const sanitized = sanitizeData(data as any);
    if (existing) {
      const [updated] = await db.update(integrationSettings)
        .set({ ...sanitized, isConfigured: 1 })
        .where(and(eq(integrationSettings.userId, userId), eq(integrationSettings.provider, data.provider)))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(integrationSettings)
        .values({ ...sanitized, userId, isConfigured: 1 })
        .returning();
      return created;
    }
  }

  async updateIntegration(userId: string, provider: string, data: Partial<Omit<InsertIntegrationSetting, 'userId'>>): Promise<IntegrationSetting> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(integrationSettings)
      .set(sanitized)
      .where(and(eq(integrationSettings.userId, userId), eq(integrationSettings.provider, provider)))
      .returning();
    return updated;
  }

  async deleteIntegration(userId: string, provider: string): Promise<void> {
    await db.delete(integrationSettings).where(
      and(eq(integrationSettings.userId, userId), eq(integrationSettings.provider, provider))
    );
  }

  // Programme Sections
  async getProgrammeSections(userId: string): Promise<ProgrammeSection[]> {
    return db.select().from(programmeSections).where(eq(programmeSections.userId, userId)).orderBy(programmeSections.sortOrder);
  }

  async createProgrammeSection(userId: string, data: Omit<InsertProgrammeSection, 'userId'>): Promise<ProgrammeSection> {
    const [created] = await db.insert(programmeSections).values({ ...data, userId }).returning();
    return created;
  }

  async updateProgrammeSection(userId: string, id: string, data: Partial<Omit<InsertProgrammeSection, 'userId'>>): Promise<ProgrammeSection> {
    const [updated] = await db.update(programmeSections).set(data).where(
      and(eq(programmeSections.id, id), eq(programmeSections.userId, userId))
    ).returning();
    return updated;
  }

  async deleteProgrammeSection(userId: string, id: string): Promise<void> {
    await db.update(programmes).set({ sectionId: null }).where(
      and(eq(programmes.sectionId, id), eq(programmes.userId, userId))
    );
    await db.delete(programmeSections).where(
      and(eq(programmeSections.id, id), eq(programmeSections.userId, userId))
    );
  }

  async reorderProgrammeSections(userId: string, orderedIds: string[]): Promise<void> {
    for (let i = 0; i < orderedIds.length; i++) {
      await db.update(programmeSections).set({ sortOrder: i }).where(
        and(eq(programmeSections.id, orderedIds[i]), eq(programmeSections.userId, userId))
      );
    }
  }

  async reorderProgrammes(userId: string, updates: { id: string; sectionId: string | null; sortOrder: number }[]): Promise<void> {
    for (const u of updates) {
      await db.update(programmes).set({ sectionId: u.sectionId, sortOrder: u.sortOrder }).where(
        and(eq(programmes.id, u.id), eq(programmes.userId, userId))
      );
    }
  }

  // Programmes
  async getProgrammes(userId: string): Promise<Programme[]> {
    return db.select().from(programmes).where(eq(programmes.userId, userId)).orderBy(programmes.sortOrder);
  }

  async getProgramme(userId: string, id: string): Promise<Programme | undefined> {
    const [programme] = await db.select().from(programmes).where(
      and(eq(programmes.id, id), eq(programmes.userId, userId))
    );
    return programme;
  }

  async createProgramme(userId: string, data: Omit<InsertProgramme, 'userId'>): Promise<Programme> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(programmes).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateProgramme(userId: string, id: string, data: Partial<Omit<InsertProgramme, 'userId'>>): Promise<Programme> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(programmes).set(sanitized).where(
      and(eq(programmes.id, id), eq(programmes.userId, userId))
    ).returning();
    return updated;
  }

  async deleteProgramme(userId: string, id: string): Promise<void> {
    await db.delete(studentProgrammes).where(
      and(eq(studentProgrammes.programmeId, id), eq(studentProgrammes.userId, userId))
    );
    await db.delete(classProgrammes).where(
      and(eq(classProgrammes.programmeId, id), eq(classProgrammes.userId, userId))
    );
    await db.delete(programmes).where(
      and(eq(programmes.id, id), eq(programmes.userId, userId))
    );
  }

  // Student Programmes
  async getStudentProgrammes(userId: string, studentId: string): Promise<(StudentProgramme & { programme: Programme })[]> {
    const enrollments = await db.select().from(studentProgrammes).where(
      and(eq(studentProgrammes.userId, userId), eq(studentProgrammes.studentId, studentId))
    );
    const allProgrammes = await this.getProgrammes(userId);
    
    return enrollments.map(e => ({
      ...e,
      programme: allProgrammes.find(p => p.id === e.programmeId)!,
    })).filter(e => e.programme);
  }

  async createStudentProgramme(userId: string, data: Omit<InsertStudentProgramme, 'userId'>): Promise<StudentProgramme> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(studentProgrammes).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateStudentProgramme(userId: string, id: string, data: Partial<Omit<InsertStudentProgramme, 'userId'>>): Promise<StudentProgramme> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(studentProgrammes).set(sanitized).where(
      and(eq(studentProgrammes.id, id), eq(studentProgrammes.userId, userId))
    ).returning();
    return updated;
  }

  async deleteStudentProgramme(userId: string, id: string): Promise<void> {
    await db.delete(studentProgrammes).where(
      and(eq(studentProgrammes.id, id), eq(studentProgrammes.userId, userId))
    );
  }

  // Payment Links
  async getPaymentLinks(userId: string): Promise<PaymentLink[]> {
    return db.select().from(paymentLinks).where(eq(paymentLinks.userId, userId));
  }

  async getPaymentLink(userId: string, id: string): Promise<PaymentLink | undefined> {
    const [link] = await db.select().from(paymentLinks).where(
      and(eq(paymentLinks.id, id), eq(paymentLinks.userId, userId))
    );
    return link;
  }

  async createPaymentLink(userId: string, data: Omit<InsertPaymentLink, 'userId'>): Promise<PaymentLink> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(paymentLinks).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updatePaymentLink(userId: string, id: string, data: Partial<Omit<InsertPaymentLink, 'userId'>>): Promise<PaymentLink> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(paymentLinks).set(sanitized).where(
      and(eq(paymentLinks.id, id), eq(paymentLinks.userId, userId))
    ).returning();
    return updated;
  }

  async deletePaymentLink(userId: string, id: string): Promise<void> {
    await db.delete(paymentLinks).where(
      and(eq(paymentLinks.id, id), eq(paymentLinks.userId, userId))
    );
  }

  // Star Rewards (physical rewards at star levels)
  async getStarRewards(userId: string): Promise<StarReward[]> {
    return db.select().from(starRewards).where(eq(starRewards.userId, userId));
  }

  async getStarRewardsByLevel(userId: string, starLevelId: string): Promise<StarReward[]> {
    return db.select().from(starRewards).where(
      and(eq(starRewards.userId, userId), eq(starRewards.starLevelId, starLevelId))
    );
  }

  async createStarReward(userId: string, data: Omit<InsertStarReward, 'userId'>): Promise<StarReward> {
    const [created] = await db.insert(starRewards).values({ ...data, userId }).returning();
    return created;
  }

  async updateStarReward(userId: string, id: string, data: Partial<Omit<InsertStarReward, 'userId'>>): Promise<StarReward> {
    const [updated] = await db.update(starRewards).set(data).where(
      and(eq(starRewards.id, id), eq(starRewards.userId, userId))
    ).returning();
    return updated;
  }

  async deleteStarReward(userId: string, id: string): Promise<void> {
    await db.delete(starRewards).where(
      and(eq(starRewards.id, id), eq(starRewards.userId, userId))
    );
  }

  // Student Rewards (tracking issued physical rewards)
  async getStudentRewards(userId: string, studentId: string): Promise<StudentRewardWithDetails[]> {
    const rewards = await db.select().from(studentRewards).where(
      and(eq(studentRewards.userId, userId), eq(studentRewards.studentId, studentId))
    );
    
    const levels = await db.select().from(starLevels).where(eq(starLevels.userId, userId));
    
    return rewards.map(r => {
      const level = levels.find(l => l.id === r.starLevelId);
      return {
        ...r,
        starLevelLabel: level?.label || undefined,
        starLevelColor: level?.color || undefined,
      };
    });
  }

  async getPendingRewards(userId: string): Promise<PendingReward[]> {
    const allStudents = await db.select().from(students).where(eq(students.userId, userId));
    const allLevels = await db.select().from(starLevels).where(eq(starLevels.userId, userId));
    const allRewards = await db.select().from(starRewards).where(eq(starRewards.userId, userId));
    const allIssuedRewards = await db.select().from(studentRewards).where(eq(studentRewards.userId, userId));
    const allAwards = await db.select().from(studentAwards).where(eq(studentAwards.userId, userId));
    
    const pending: PendingReward[] = [];
    
    for (const student of allStudents) {
      const studentPoints = allAwards
        .filter(a => a.studentId === student.id)
        .reduce((sum, a) => sum + a.pointsAwarded, 0);
      
      for (const level of allLevels) {
        if (studentPoints >= level.minPoints) {
          const rewardsForLevel = allRewards.filter(r => r.starLevelId === level.id);
          
          for (const reward of rewardsForLevel) {
            const alreadyIssued = allIssuedRewards.some(
              ir => ir.studentId === student.id && ir.starRewardId === reward.id
            );
            
            if (!alreadyIssued) {
              pending.push({
                studentId: student.id,
                studentName: `${student.firstName} ${student.lastName}`,
                studentPhotoUrl: student.photoUrl,
                starLevelId: level.id,
                starLevelLabel: level.label,
                starLevelColor: level.color,
                starLevelMinPoints: level.minPoints,
                studentPoints,
                reward,
              });
            }
          }
        }
      }
    }
    
    return pending.sort((a, b) => b.studentPoints - a.studentPoints);
  }

  async issueStudentReward(userId: string, data: Omit<InsertStudentReward, 'userId'>): Promise<StudentReward> {
    const [created] = await db.insert(studentRewards).values({ ...data, userId }).returning();
    return created;
  }

  async deleteStudentReward(userId: string, id: string): Promise<void> {
    await db.delete(studentRewards).where(
      and(eq(studentRewards.id, id), eq(studentRewards.userId, userId))
    );
  }

  // Master Dashboard (Superadmin only)
  async getAllTenants(): Promise<TenantInfo[]> {
    // Get all owner users (tenants)
    const owners = await db.select().from(users).where(eq(users.role, 'owner'));
    
    // Get counts for each tenant
    const tenantInfos: TenantInfo[] = await Promise.all(
      owners.map(async (owner) => {
        const studentList = await db.select().from(students).where(eq(students.userId, owner.id));
        const staffList = await db.select().from(staffMembers).where(eq(staffMembers.userId, owner.id));
        const locationList = await db.select().from(locations).where(eq(locations.userId, owner.id));
        const profile = await db.select().from(schoolProfile).where(eq(schoolProfile.userId, owner.id));
        
        return {
          id: owner.id,
          email: owner.email,
          firstName: owner.firstName,
          lastName: owner.lastName,
          status: owner.status,
          createdAt: owner.createdAt,
          lastLoginAt: owner.lastLoginAt,
          studentCount: studentList.length,
          staffCount: staffList.length,
          locationCount: locationList.length,
          schoolName: profile[0]?.schoolName || null,
        };
      })
    );
    
    return tenantInfos;
  }

  async getTenantById(id: string): Promise<TenantInfo | undefined> {
    const [owner] = await db.select().from(users).where(
      and(eq(users.id, id), eq(users.role, 'owner'))
    );
    
    if (!owner) return undefined;
    
    const studentList = await db.select().from(students).where(eq(students.userId, owner.id));
    const staffList = await db.select().from(staffMembers).where(eq(staffMembers.userId, owner.id));
    const locationList = await db.select().from(locations).where(eq(locations.userId, owner.id));
    const profile = await db.select().from(schoolProfile).where(eq(schoolProfile.userId, owner.id));
    
    return {
      id: owner.id,
      email: owner.email,
      firstName: owner.firstName,
      lastName: owner.lastName,
      status: owner.status,
      createdAt: owner.createdAt,
      lastLoginAt: owner.lastLoginAt,
      studentCount: studentList.length,
      staffCount: staffList.length,
      locationCount: locationList.length,
      schoolName: profile[0]?.schoolName || null,
    };
  }

  async updateTenantStatus(id: string, status: 'active' | 'suspended'): Promise<void> {
    await db.update(users).set({ status }).where(eq(users.id, id));
  }

  async deleteTenant(id: string): Promise<void> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const tableResult = await client.query(`
        SELECT table_name FROM information_schema.columns
        WHERE column_name = 'user_id' AND table_schema = 'public'
        AND table_name != 'users' AND table_name != 'session'
        ORDER BY table_name
      `);
      const tablesWithUserId = tableResult.rows.map(r => r.table_name);

      let remaining = [...tablesWithUserId];
      let maxPasses = remaining.length + 1;
      while (remaining.length > 0 && maxPasses > 0) {
        maxPasses--;
        const failed: string[] = [];
        for (const table of remaining) {
          await client.query(`SAVEPOINT sp_${table.replace(/[^a-z0-9_]/g, '_')}`);
          try {
            await client.query(`DELETE FROM "${table}" WHERE user_id = $1`, [id]);
            await client.query(`RELEASE SAVEPOINT sp_${table.replace(/[^a-z0-9_]/g, '_')}`);
          } catch (err: any) {
            await client.query(`ROLLBACK TO SAVEPOINT sp_${table.replace(/[^a-z0-9_]/g, '_')}`);
            if (err.code === '23503') {
              failed.push(table);
            } else {
              throw err;
            }
          }
        }
        if (failed.length === remaining.length) break;
        remaining = failed;
      }

      if (remaining.length > 0) {
        for (const table of remaining) {
          await client.query(`DELETE FROM "${table}" WHERE user_id = $1`, [id]);
        }
      }

      await client.query(`DELETE FROM users WHERE owner_id = $1`, [id]);
      await client.query(`DELETE FROM users WHERE id = $1`, [id]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async setUserSuperadmin(id: string, isSuperadmin: boolean): Promise<void> {
    await db.update(users).set({ isSuperadmin }).where(eq(users.id, id));
  }

  async transferUserToSchool(userId: string, newOwnerId: string): Promise<void> {
    await db.update(users).set({ ownerId: newOwnerId, updatedAt: new Date() }).where(eq(users.id, userId));
  }

  // Role Labels
  async getRoleLabels(userId: string): Promise<RoleLabel[]> {
    return db.select().from(roleLabels).where(eq(roleLabels.userId, userId));
  }

  async upsertRoleLabel(userId: string, roleKey: string, displayName: string, updatedByUserId?: string): Promise<RoleLabel> {
    const existing = await db.select().from(roleLabels).where(
      and(eq(roleLabels.userId, userId), eq(roleLabels.roleKey, roleKey))
    );
    
    if (existing.length > 0) {
      const [updated] = await db.update(roleLabels)
        .set({ displayName, updatedAt: new Date(), updatedByUserId })
        .where(and(eq(roleLabels.userId, userId), eq(roleLabels.roleKey, roleKey)))
        .returning();
      return updated;
    }
    
    const [created] = await db.insert(roleLabels)
      .values({ userId, roleKey, displayName, updatedByUserId })
      .returning();
    return created;
  }

  async seedRoleLabels(userId: string): Promise<void> {
    const existing = await this.getRoleLabels(userId);
    if (existing.length > 0) return;

    const defaultLabels: { roleKey: string; displayName: string }[] = [
      { roleKey: 'owner', displayName: 'Owner' },
      { roleKey: 'manager', displayName: 'Manager' },
      { roleKey: 'admin', displayName: 'Admin' },
      { roleKey: 'instructor', displayName: 'Instructor' },
      { roleKey: 'front_desk', displayName: 'Front Desk' },
      { roleKey: 'assistant', displayName: 'Assistant' },
      { roleKey: 'staff', displayName: 'Staff' },
    ];

    for (const label of defaultLabels) {
      await db.insert(roleLabels)
        .values({ userId, roleKey: label.roleKey, displayName: label.displayName })
        .onConflictDoNothing();
    }
  }

  // Leave Requests
  async getLeaveRequests(userId: string, status?: string): Promise<(LeaveRequest & { staffName: string })[]> {
    const allStaff = await db.select().from(staffMembers).where(eq(staffMembers.userId, userId));
    const staffMap = new Map(allStaff.map(s => [s.id, `${s.firstName} ${s.lastName}`]));
    
    let query = db.select().from(leaveRequests).where(eq(leaveRequests.userId, userId));
    const results = await query;
    
    const filtered = status ? results.filter(r => r.status === status) : results;
    return filtered.map(r => ({
      ...r,
      staffName: staffMap.get(r.staffMemberId) || 'Unknown'
    }));
  }

  async getActiveLeaveToday(userId: string): Promise<(LeaveRequest & { staffName: string })[]> {
    const allStaff = await db.select().from(staffMembers).where(eq(staffMembers.userId, userId));
    const staffMap = new Map(allStaff.map(s => [s.id, `${s.firstName} ${s.lastName}`]));
    
    const results = await db.select().from(leaveRequests).where(eq(leaveRequests.userId, userId));
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    
    const activeToday = results.filter(r => {
      const isApproved = r.status?.toLowerCase() === 'approved';
      if (!isApproved) return false;
      return r.startDate <= todayStr && r.endDate >= todayStr;
    });
    
    return activeToday.map(r => ({
      ...r,
      staffName: staffMap.get(r.staffMemberId) || 'Unknown'
    }));
  }

  async getUpcomingLeave(userId: string, days: number): Promise<(LeaveRequest & { staffName: string })[]> {
    const allStaff = await db.select().from(staffMembers).where(eq(staffMembers.userId, userId));
    const staffMap = new Map(allStaff.map(s => [s.id, `${s.firstName} ${s.lastName}`]));
    
    const results = await db.select().from(leaveRequests).where(eq(leaveRequests.userId, userId));
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const futureDate = new Date(today);
    futureDate.setDate(futureDate.getDate() + days);
    const futureStr = futureDate.toISOString().split('T')[0];
    
    const upcoming = results.filter(r => {
      if (r.status?.toLowerCase() !== 'approved') return false;
      return r.startDate <= futureStr && r.endDate >= todayStr;
    });
    
    upcoming.sort((a, b) => a.startDate.localeCompare(b.startDate));
    
    return upcoming.map(r => ({
      ...r,
      staffName: staffMap.get(r.staffMemberId) || 'Unknown'
    }));
  }

  async getLeaveRequest(userId: string, id: string): Promise<(LeaveRequest & { staffName: string }) | undefined> {
    const [request] = await db.select().from(leaveRequests).where(
      and(eq(leaveRequests.id, id), eq(leaveRequests.userId, userId))
    );
    if (!request) return undefined;
    
    const [staff] = await db.select().from(staffMembers).where(eq(staffMembers.id, request.staffMemberId));
    return {
      ...request,
      staffName: staff ? `${staff.firstName} ${staff.lastName}` : 'Unknown'
    };
  }

  async createLeaveRequest(userId: string, data: Omit<InsertLeaveRequest, 'userId'>): Promise<LeaveRequest> {
    if (data.startDate > data.endDate) {
      throw new Error("End date must be on or after start date");
    }
    const [created] = await db.insert(leaveRequests)
      .values({ ...sanitizeData(data), userId })
      .returning();
    return created;
  }

  async updateLeaveRequest(userId: string, id: string, data: Partial<Omit<InsertLeaveRequest, 'userId'>>): Promise<LeaveRequest> {
    const [updated] = await db.update(leaveRequests)
      .set(sanitizeData(data))
      .where(and(eq(leaveRequests.id, id), eq(leaveRequests.userId, userId)))
      .returning();
    return updated;
  }

  async approveLeaveRequest(userId: string, id: string, approvedBy: string): Promise<LeaveRequest> {
    const [updated] = await db.update(leaveRequests)
      .set({ status: 'approved', approvedBy, approvedAt: new Date().toISOString() })
      .where(and(eq(leaveRequests.id, id), eq(leaveRequests.userId, userId)))
      .returning();
    return updated;
  }

  async rejectLeaveRequest(userId: string, id: string, notes?: string): Promise<LeaveRequest> {
    const [updated] = await db.update(leaveRequests)
      .set({ status: 'rejected', notes })
      .where(and(eq(leaveRequests.id, id), eq(leaveRequests.userId, userId)))
      .returning();
    return updated;
  }

  async deleteLeaveRequest(userId: string, id: string): Promise<void> {
    await db.delete(leaveRequests).where(
      and(eq(leaveRequests.id, id), eq(leaveRequests.userId, userId))
    );
  }

  // Staff Schedules
  async getStaffSchedules(userId: string, staffMemberId?: string): Promise<StaffSchedule[]> {
    if (staffMemberId) {
      return db.select().from(staffSchedules).where(
        and(eq(staffSchedules.userId, userId), eq(staffSchedules.staffMemberId, staffMemberId))
      );
    }
    return db.select().from(staffSchedules).where(eq(staffSchedules.userId, userId));
  }

  async getStaffSchedule(userId: string, id: string): Promise<StaffSchedule | undefined> {
    const [schedule] = await db.select().from(staffSchedules).where(
      and(eq(staffSchedules.id, id), eq(staffSchedules.userId, userId))
    );
    return schedule;
  }

  async createStaffSchedule(userId: string, data: Omit<InsertStaffSchedule, 'userId'>): Promise<StaffSchedule> {
    const [created] = await db.insert(staffSchedules)
      .values({ ...sanitizeData(data), userId })
      .returning();
    return created;
  }

  async updateStaffSchedule(userId: string, id: string, data: Partial<Omit<InsertStaffSchedule, 'userId'>>): Promise<StaffSchedule> {
    const [updated] = await db.update(staffSchedules)
      .set(sanitizeData(data))
      .where(and(eq(staffSchedules.id, id), eq(staffSchedules.userId, userId)))
      .returning();
    return updated;
  }

  async deleteStaffSchedule(userId: string, id: string): Promise<void> {
    await db.delete(staffSchedules).where(
      and(eq(staffSchedules.id, id), eq(staffSchedules.userId, userId))
    );
  }

  async bulkUpdateStaffSchedules(userId: string, staffMemberId: string, schedules: Omit<InsertStaffSchedule, 'userId' | 'staffMemberId'>[]): Promise<StaffSchedule[]> {
    // Delete existing schedules for this staff member
    await db.delete(staffSchedules).where(
      and(eq(staffSchedules.userId, userId), eq(staffSchedules.staffMemberId, staffMemberId))
    );
    
    // Insert new schedules
    if (schedules.length === 0) return [];
    
    const toInsert = schedules.map(s => ({
      ...s,
      userId,
      staffMemberId
    }));
    
    const created = await db.insert(staffSchedules).values(toInsert).returning();
    return created;
  }

  // Parents
  async getParents(userId: string): Promise<Parent[]> {
    return db.select().from(parents).where(eq(parents.userId, userId));
  }

  async getParent(userId: string, id: string): Promise<Parent | undefined> {
    const [parent] = await db.select().from(parents).where(
      and(eq(parents.id, id), eq(parents.userId, userId))
    );
    return parent;
  }

  async getParentByEmail(userId: string, email: string): Promise<Parent | undefined> {
    const [parent] = await db.select().from(parents).where(
      and(eq(parents.email, email), eq(parents.userId, userId))
    );
    return parent;
  }

  async createParent(userId: string, data: Omit<InsertParent, 'userId'>): Promise<Parent> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(parents).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateParent(userId: string, id: string, data: Partial<Omit<InsertParent, 'userId'>>): Promise<Parent> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(parents).set(sanitized).where(
      and(eq(parents.id, id), eq(parents.userId, userId))
    ).returning();
    return updated;
  }

  async deleteParent(userId: string, id: string): Promise<void> {
    await db.delete(parentStudents).where(
      and(eq(parentStudents.parentId, id), eq(parentStudents.userId, userId))
    );
    await db.delete(parents).where(
      and(eq(parents.id, id), eq(parents.userId, userId))
    );
  }

  async updateParentLastLogin(userId: string, id: string): Promise<void> {
    await db.update(parents).set({ lastLogin: new Date().toISOString() }).where(
      and(eq(parents.id, id), eq(parents.userId, userId))
    );
  }

  // Parent-Student links
  async getParentStudents(userId: string, parentId: string): Promise<ParentStudent[]> {
    return db.select().from(parentStudents).where(
      and(eq(parentStudents.parentId, parentId), eq(parentStudents.userId, userId))
    );
  }

  async getStudentParents(userId: string, studentId: string): Promise<ParentStudent[]> {
    return db.select().from(parentStudents).where(
      and(eq(parentStudents.studentId, studentId), eq(parentStudents.userId, userId))
    );
  }

  async linkParentStudent(userId: string, data: Omit<InsertParentStudent, 'userId'>): Promise<ParentStudent> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(parentStudents).values({ ...sanitized, userId }).returning();
    return created;
  }

  async unlinkParentStudent(userId: string, parentId: string, studentId: string): Promise<void> {
    await db.delete(parentStudents).where(
      and(
        eq(parentStudents.parentId, parentId),
        eq(parentStudents.studentId, studentId),
        eq(parentStudents.userId, userId)
      )
    );
  }

  // Announcements
  async getAnnouncements(userId: string): Promise<Announcement[]> {
    return db.select().from(announcements).where(eq(announcements.userId, userId));
  }

  async getPublishedAnnouncements(userId: string): Promise<Announcement[]> {
    return db.select().from(announcements).where(
      and(eq(announcements.userId, userId), eq(announcements.isPublished, 1))
    );
  }

  async getAnnouncement(userId: string, id: string): Promise<Announcement | undefined> {
    const [announcement] = await db.select().from(announcements).where(
      and(eq(announcements.id, id), eq(announcements.userId, userId))
    );
    return announcement;
  }

  async createAnnouncement(userId: string, data: Omit<InsertAnnouncement, 'userId'>): Promise<Announcement> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(announcements).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateAnnouncement(userId: string, id: string, data: Partial<Omit<InsertAnnouncement, 'userId'>>): Promise<Announcement> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(announcements).set({ ...sanitized, updatedAt: new Date().toISOString() }).where(
      and(eq(announcements.id, id), eq(announcements.userId, userId))
    ).returning();
    return updated;
  }

  async deleteAnnouncement(userId: string, id: string): Promise<void> {
    await db.delete(announcements).where(
      and(eq(announcements.id, id), eq(announcements.userId, userId))
    );
  }

  async publishScheduledAnnouncements(): Promise<number> {
    const now = new Date();
    const nowIso = now.toISOString();
    
    console.log(`[scheduler] Checking announcements at ${now.toISOString()} (${now.toLocaleString()})`);
    
    // Get all unpublished announcements that have a scheduled date
    const scheduledAnnouncements = await db.select().from(announcements).where(
      and(
        eq(announcements.isPublished, 0),
        isNotNull(announcements.publishedAt)
      )
    );
    
    console.log(`[scheduler] Found ${scheduledAnnouncements.length} unpublished announcements with scheduled dates`);
    
    if (scheduledAnnouncements.length === 0) {
      return 0;
    }
    
    let publishedCount = 0;
    
    // Check each one and compare dates properly
    for (const announcement of scheduledAnnouncements) {
      if (!announcement.publishedAt) continue;
      
      // Parse the publishedAt date - handles both datetime-local format and ISO format
      const scheduledDate = new Date(announcement.publishedAt);
      
      console.log(`[scheduler] Announcement "${announcement.title}": stored="${announcement.publishedAt}", parsed=${scheduledDate.toISOString()}, now=${now.toISOString()}, shouldPublish=${scheduledDate <= now}`);
      
      // Check if the scheduled time has passed
      if (scheduledDate <= now) {
        await db.update(announcements)
          .set({ isPublished: 1, updatedAt: nowIso })
          .where(eq(announcements.id, announcement.id));
        publishedCount++;
        console.log(`[scheduler] Published: "${announcement.title}"`);
      }
    }
    
    return publishedCount;
  }

  // Parent External Links
  async getParentExternalLinks(userId: string): Promise<ParentExternalLink[]> {
    return db.select().from(parentExternalLinks).where(eq(parentExternalLinks.userId, userId)).orderBy(asc(parentExternalLinks.sortOrder));
  }

  async getActiveParentExternalLinks(userId: string): Promise<ParentExternalLink[]> {
    return db.select().from(parentExternalLinks).where(
      and(eq(parentExternalLinks.userId, userId), eq(parentExternalLinks.isActive, 1))
    ).orderBy(asc(parentExternalLinks.sortOrder));
  }

  async createParentExternalLink(userId: string, data: Omit<InsertParentExternalLink, 'userId'>): Promise<ParentExternalLink> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(parentExternalLinks).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateParentExternalLink(userId: string, id: string, data: Partial<Omit<InsertParentExternalLink, 'userId'>>): Promise<ParentExternalLink> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(parentExternalLinks).set(sanitized).where(
      and(eq(parentExternalLinks.id, id), eq(parentExternalLinks.userId, userId))
    ).returning();
    return updated;
  }

  async deleteParentExternalLink(userId: string, id: string): Promise<void> {
    await db.delete(parentExternalLinks).where(
      and(eq(parentExternalLinks.id, id), eq(parentExternalLinks.userId, userId))
    );
  }

  // OOS - Tenant Settings
  async getTenantSettings(userId: string): Promise<TenantSettings | undefined> {
    const [settings] = await db.select().from(tenantSettings).where(eq(tenantSettings.userId, userId));
    return settings;
  }

  async createOrUpdateTenantSettings(userId: string, data: Partial<Omit<InsertTenantSettings, 'userId'>>): Promise<TenantSettings> {
    const existing = await this.getTenantSettings(userId);
    if (existing) {
      const [updated] = await db.update(tenantSettings).set(data).where(eq(tenantSettings.userId, userId)).returning();
      return updated;
    }
    // Ensure new tenants start with starter plan by default
    const [created] = await db.insert(tenantSettings).values({ plan: 'starter', ...data, userId }).returning();
    return created;
  }

  async getAllTenantSettings(): Promise<TenantSettings[]> {
    return db.select().from(tenantSettings);
  }

  async updateTenantOosSettings(userId: string, data: Partial<Pick<TenantSettings, 'oosEnabled' | 'oosLevel' | 'oosThresholdProfile' | 'oosDailyDigestEnabled' | 'oosEnabledAt' | 'oosEnabledBy'>>): Promise<TenantSettings> {
    return this.createOrUpdateTenantSettings(userId, data);
  }

  async updateTenantAccess(userId: string, data: { accessStartAt?: string | null; accessExpiresAt?: string | null; accessMode?: string; accessStatus?: string }): Promise<TenantSettings> {
    return this.createOrUpdateTenantSettings(userId, data);
  }

  // OOS - Insights
  async getOosInsights(userId: string, status?: string): Promise<OosInsight[]> {
    if (status) {
      return db.select().from(oosInsights).where(
        and(eq(oosInsights.userId, userId), eq(oosInsights.status, status))
      );
    }
    return db.select().from(oosInsights).where(eq(oosInsights.userId, userId));
  }

  async getOosInsight(userId: string, id: string): Promise<OosInsight | undefined> {
    const [insight] = await db.select().from(oosInsights).where(
      and(eq(oosInsights.id, id), eq(oosInsights.userId, userId))
    );
    return insight;
  }

  async createOosInsight(userId: string, data: Omit<InsertOosInsight, 'userId'>): Promise<OosInsight> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(oosInsights).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateOosInsight(userId: string, id: string, data: Partial<Omit<InsertOosInsight, 'userId'>>): Promise<OosInsight> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(oosInsights).set({ ...sanitized, updatedAt: new Date().toISOString() }).where(
      and(eq(oosInsights.id, id), eq(oosInsights.userId, userId))
    ).returning();
    return updated;
  }

  async deleteOosInsight(userId: string, id: string): Promise<void> {
    await db.delete(oosInsights).where(
      and(eq(oosInsights.id, id), eq(oosInsights.userId, userId))
    );
  }

  async snoozeOosInsight(userId: string, id: string, snoozedUntil: string): Promise<OosInsight> {
    return this.updateOosInsight(userId, id, { status: 'snoozed', snoozedUntil });
  }

  async resolveOosInsight(userId: string, id: string, notes?: string): Promise<OosInsight> {
    return this.updateOosInsight(userId, id, { 
      status: 'resolved', 
      resolvedAt: new Date().toISOString(),
      resolutionNotes: notes 
    });
  }

  async clearOosInsights(userId: string): Promise<void> {
    await db.delete(oosInsights).where(eq(oosInsights.userId, userId));
  }

  // OOS - Playbooks
  async getOosPlaybooks(userId: string): Promise<OosPlaybook[]> {
    const systemPlaybooks = await db.select().from(oosPlaybooks).where(eq(oosPlaybooks.isSystemPlaybook, 1));
    const userPlaybooks = await db.select().from(oosPlaybooks).where(eq(oosPlaybooks.userId, userId));
    return [...systemPlaybooks, ...userPlaybooks];
  }

  async getSystemPlaybooks(): Promise<OosPlaybook[]> {
    return db.select().from(oosPlaybooks).where(eq(oosPlaybooks.isSystemPlaybook, 1));
  }

  async getOosPlaybook(id: string): Promise<OosPlaybook | undefined> {
    const [playbook] = await db.select().from(oosPlaybooks).where(eq(oosPlaybooks.id, id));
    return playbook;
  }

  async createOosPlaybook(userId: string | null, data: Omit<InsertOosPlaybook, 'userId'>): Promise<OosPlaybook> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(oosPlaybooks).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateOosPlaybook(id: string, data: Partial<Omit<InsertOosPlaybook, 'userId'>>): Promise<OosPlaybook> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(oosPlaybooks).set(sanitized).where(eq(oosPlaybooks.id, id)).returning();
    return updated;
  }

  async deleteOosPlaybook(id: string): Promise<void> {
    await db.delete(oosPlaybooks).where(eq(oosPlaybooks.id, id));
  }

  // OOS - Tasks
  async getOosTasks(userId: string, status?: string): Promise<OosTask[]> {
    if (status) {
      return db.select().from(oosTasks).where(
        and(eq(oosTasks.userId, userId), eq(oosTasks.status, status))
      );
    }
    return db.select().from(oosTasks).where(eq(oosTasks.userId, userId));
  }

  async getOosTask(userId: string, id: string): Promise<OosTask | undefined> {
    const [task] = await db.select().from(oosTasks).where(
      and(eq(oosTasks.id, id), eq(oosTasks.userId, userId))
    );
    return task;
  }

  async createOosTask(userId: string, data: Omit<InsertOosTask, 'userId'>): Promise<OosTask> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(oosTasks).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateOosTask(userId: string, id: string, data: Partial<Omit<InsertOosTask, 'userId'>>): Promise<OosTask> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(oosTasks).set({ ...sanitized, updatedAt: new Date().toISOString() }).where(
      and(eq(oosTasks.id, id), eq(oosTasks.userId, userId))
    ).returning();
    return updated;
  }

  async deleteOosTask(userId: string, id: string): Promise<void> {
    await db.delete(oosTasks).where(
      and(eq(oosTasks.id, id), eq(oosTasks.userId, userId))
    );
  }

  async completeOosTask(userId: string, id: string, notes?: string): Promise<OosTask> {
    return this.updateOosTask(userId, id, { 
      status: 'completed', 
      completedAt: new Date().toISOString(),
      completedNotes: notes 
    });
  }

  // OOS - Weekly Scorecards
  async getOosWeeklyScorecards(userId: string, limit?: number): Promise<OosWeeklyScorecard[]> {
    const query = db.select().from(oosWeeklyScorecards).where(eq(oosWeeklyScorecards.userId, userId));
    if (limit) {
      return query.limit(limit);
    }
    return query;
  }

  async getLatestOosWeeklyScorecard(userId: string): Promise<OosWeeklyScorecard | undefined> {
    const [scorecard] = await db.select().from(oosWeeklyScorecards)
      .where(eq(oosWeeklyScorecards.userId, userId))
      .orderBy(asc(oosWeeklyScorecards.weekStartDate))
      .limit(1);
    return scorecard;
  }

  async createOosWeeklyScorecard(userId: string, data: Omit<InsertOosWeeklyScorecard, 'userId'>): Promise<OosWeeklyScorecard> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(oosWeeklyScorecards).values({ ...sanitized, userId }).returning();
    return created;
  }

  // App Settings (global plan control)
  async getAppSettings(): Promise<AppSettings | null> {
    const [settings] = await db.select().from(appSettings).limit(1);
    return settings || null;
  }

  async updateAppSettings(updatedBy: string, data: Partial<Pick<AppSettings, 'starterPlanEnabled' | 'proPlanEnabled' | 'elitePlanEnabled'>>): Promise<AppSettings> {
    const existingSettings = await this.getAppSettings();
    
    if (!existingSettings) {
      const [created] = await db.insert(appSettings).values({
        ...data,
        updatedAt: new Date().toISOString(),
        updatedBy,
      }).returning();
      return created;
    }

    const [updated] = await db.update(appSettings).set({
      ...data,
      updatedAt: new Date().toISOString(),
      updatedBy,
    }).where(eq(appSettings.id, existingSettings.id)).returning();
    return updated;
  }

  // Styles (martial arts styles)
  async getStyles(userId: string): Promise<Style[]> {
    return db.select().from(styles).where(eq(styles.userId, userId)).orderBy(asc(styles.sortOrder));
  }

  async getStyle(userId: string, id: string): Promise<Style | undefined> {
    const [style] = await db.select().from(styles).where(
      and(eq(styles.id, id), eq(styles.userId, userId))
    );
    return style;
  }

  async createStyle(userId: string, data: Omit<InsertStyle, 'userId'>): Promise<Style> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(styles).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateStyle(userId: string, id: string, data: Partial<Omit<InsertStyle, 'userId'>>): Promise<Style> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(styles).set({ ...sanitized, updatedAt: new Date().toISOString() })
      .where(and(eq(styles.id, id), eq(styles.userId, userId)))
      .returning();
    return updated;
  }

  async deleteStyle(userId: string, id: string): Promise<void> {
    await db.delete(styles).where(
      and(eq(styles.id, id), eq(styles.userId, userId))
    );
  }

  async setDefaultStyle(userId: string, id: string): Promise<Style> {
    await db.update(styles).set({ isDefault: 0 }).where(eq(styles.userId, userId));
    const [updated] = await db.update(styles).set({ isDefault: 1, updatedAt: new Date().toISOString() })
      .where(and(eq(styles.id, id), eq(styles.userId, userId)))
      .returning();
    return updated;
  }

  // Belt Systems
  async getBeltSystems(userId: string, styleId?: string): Promise<BeltSystem[]> {
    if (styleId) {
      return db.select().from(beltSystems)
        .where(and(eq(beltSystems.userId, userId), eq(beltSystems.styleId, styleId)))
        .orderBy(asc(beltSystems.name));
    }
    return db.select().from(beltSystems).where(eq(beltSystems.userId, userId)).orderBy(asc(beltSystems.name));
  }

  async getBeltSystem(userId: string, id: string): Promise<BeltSystem | undefined> {
    const [system] = await db.select().from(beltSystems).where(
      and(eq(beltSystems.id, id), eq(beltSystems.userId, userId))
    );
    return system;
  }

  async getOrCreateDefaultBeltSystem(userId: string, styleId: string): Promise<BeltSystem> {
    const existingSystems = await db.select().from(beltSystems)
      .where(and(eq(beltSystems.userId, userId), eq(beltSystems.styleId, styleId)))
      .orderBy(asc(beltSystems.isDefaultForStyle));
    
    if (existingSystems.length > 0) {
      const defaultSystem = existingSystems.find(s => s.isDefaultForStyle === 1);
      return defaultSystem || existingSystems[0];
    }
    
    const [created] = await db.insert(beltSystems).values({
      userId,
      styleId,
      name: "Default",
      isDefaultForStyle: 1,
    }).returning();
    return created;
  }

  async createBeltSystem(userId: string, data: Omit<InsertBeltSystem, 'userId'>): Promise<BeltSystem> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(beltSystems).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateBeltSystem(userId: string, id: string, data: Partial<Omit<InsertBeltSystem, 'userId'>>): Promise<BeltSystem> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(beltSystems).set({ ...sanitized, updatedAt: new Date().toISOString() })
      .where(and(eq(beltSystems.id, id), eq(beltSystems.userId, userId)))
      .returning();
    return updated;
  }

  async deleteBeltSystem(userId: string, id: string): Promise<void> {
    await db.delete(beltSystems).where(
      and(eq(beltSystems.id, id), eq(beltSystems.userId, userId))
    );
  }

  async setDefaultBeltSystem(userId: string, styleId: string, beltSystemId: string): Promise<BeltSystem> {
    await db.update(beltSystems).set({ isDefaultForStyle: 0 })
      .where(and(eq(beltSystems.userId, userId), eq(beltSystems.styleId, styleId)));
    const [updated] = await db.update(beltSystems).set({ isDefaultForStyle: 1, updatedAt: new Date().toISOString() })
      .where(and(eq(beltSystems.id, beltSystemId), eq(beltSystems.userId, userId)))
      .returning();
    return updated;
  }

  // Belt Ranks by Belt System
  async getBeltRanksBySystem(userId: string, beltSystemId: string): Promise<BeltRank[]> {
    return db.select().from(beltRanks)
      .where(and(eq(beltRanks.userId, userId), eq(beltRanks.beltSystemId, beltSystemId)))
      .orderBy(asc(beltRanks.sortOrder));
  }

  async getNextBeltRank(userId: string, beltSystemId: string, currentBeltId: string): Promise<BeltRank | undefined> {
    const currentBelt = await db.select().from(beltRanks)
      .where(and(eq(beltRanks.id, currentBeltId), eq(beltRanks.userId, userId)));
    if (!currentBelt[0]) return undefined;

    const [nextBelt] = await db.select().from(beltRanks)
      .where(and(
        eq(beltRanks.userId, userId),
        eq(beltRanks.beltSystemId, beltSystemId),
        eq(beltRanks.isActive, 1)
      ))
      .orderBy(asc(beltRanks.sortOrder));

    const beltsInSystem = await db.select().from(beltRanks)
      .where(and(
        eq(beltRanks.userId, userId),
        eq(beltRanks.beltSystemId, beltSystemId),
        eq(beltRanks.isActive, 1)
      ))
      .orderBy(asc(beltRanks.sortOrder));

    const currentIndex = beltsInSystem.findIndex(b => b.id === currentBeltId);
    if (currentIndex === -1 || currentIndex >= beltsInSystem.length - 1) {
      return undefined;
    }
    return beltsInSystem[currentIndex + 1];
  }

  // Student Styles (cross-training support)
  async getAllStudentStyles(userId: string): Promise<StudentStyle[]> {
    return db.select().from(studentStyles)
      .where(eq(studentStyles.userId, userId));
  }

  async getStudentStyles(userId: string, studentId: string): Promise<StudentStyle[]> {
    return db.select().from(studentStyles)
      .where(and(eq(studentStyles.userId, userId), eq(studentStyles.studentId, studentId)));
  }

  async getStudentStyle(userId: string, id: string): Promise<StudentStyle | undefined> {
    const [style] = await db.select().from(studentStyles)
      .where(and(eq(studentStyles.id, id), eq(studentStyles.userId, userId)));
    return style;
  }

  async createStudentStyle(userId: string, data: Omit<InsertStudentStyle, 'userId'>): Promise<StudentStyle> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(studentStyles).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateStudentStyle(userId: string, id: string, data: Partial<Omit<InsertStudentStyle, 'userId'>>): Promise<StudentStyle> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(studentStyles).set(sanitized)
      .where(and(eq(studentStyles.id, id), eq(studentStyles.userId, userId)))
      .returning();
    return updated;
  }

  async deleteStudentStyle(userId: string, id: string): Promise<void> {
    await db.delete(studentStyles).where(and(eq(studentStyles.id, id), eq(studentStyles.userId, userId)));
  }

  async setPrimaryStudentStyle(userId: string, studentId: string, styleId: string): Promise<StudentStyle> {
    await db.update(studentStyles).set({ isPrimary: 0 })
      .where(and(eq(studentStyles.userId, userId), eq(studentStyles.studentId, studentId)));
    const [updated] = await db.update(studentStyles).set({ isPrimary: 1 })
      .where(and(eq(studentStyles.userId, userId), eq(studentStyles.studentId, studentId), eq(studentStyles.styleId, styleId)))
      .returning();
    return updated;
  }

  async promoteStudentBelt(userId: string, studentId: string, beltRankId: string, opts?: { beltSystemId?: string; styleId?: string }): Promise<Student> {
    const [belt] = await db.select().from(beltRanks).where(eq(beltRanks.id, beltRankId));
    if (!belt) throw new Error("Belt rank not found");

    const now = new Date().toISOString();

    return await db.transaction(async (tx) => {
      const [updated] = await tx.update(students).set({
        currentBeltId: beltRankId,
        rank: belt.name,
        beltColor: belt.color,
        lastPromotedAt: now,
        eligibilityOverride: 0,
        overrideReason: null,
        overrideBy: null,
        overrideDate: null,
      }).where(and(eq(students.id, studentId), eq(students.userId, userId))).returning();

      const resolvedBeltSystemId = opts?.beltSystemId || belt.beltSystemId;
      if (resolvedBeltSystemId) {
        const existingBySystem = await tx.select().from(studentStyles).where(
          and(eq(studentStyles.userId, userId), eq(studentStyles.studentId, studentId), eq(studentStyles.beltSystemId, resolvedBeltSystemId))
        );
        if (existingBySystem.length > 0) {
          await tx.update(studentStyles).set({
            beltRankId,
            beltColor: belt.color,
            beltName: belt.name,
            lastPromotedAt: now,
          }).where(eq(studentStyles.id, existingBySystem[0].id));
        } else if (opts?.styleId) {
          const matchByStyle = await tx.select().from(studentStyles).where(
            and(eq(studentStyles.userId, userId), eq(studentStyles.studentId, studentId), eq(studentStyles.styleId, opts.styleId))
          );
          if (matchByStyle.length > 0) {
            await tx.update(studentStyles).set({
              beltRankId,
              beltSystemId: resolvedBeltSystemId,
              beltColor: belt.color,
              beltName: belt.name,
              lastPromotedAt: now,
            }).where(eq(studentStyles.id, matchByStyle[0].id));
          } else {
            await tx.insert(studentStyles).values({
              userId,
              studentId,
              styleId: opts.styleId,
              beltSystemId: resolvedBeltSystemId,
              beltRankId,
              beltColor: belt.color,
              beltName: belt.name,
              isPrimary: 0,
              lastPromotedAt: now,
            });
          }
        } else {
          const [beltSystem] = await tx.select().from(beltSystems).where(eq(beltSystems.id, resolvedBeltSystemId));
          if (beltSystem) {
            const matchByStyle = await tx.select().from(studentStyles).where(
              and(eq(studentStyles.userId, userId), eq(studentStyles.studentId, studentId), eq(studentStyles.styleId, beltSystem.styleId))
            );
            if (matchByStyle.length > 0) {
              await tx.update(studentStyles).set({
                beltRankId,
                beltSystemId: resolvedBeltSystemId,
                beltColor: belt.color,
                beltName: belt.name,
                lastPromotedAt: now,
              }).where(eq(studentStyles.id, matchByStyle[0].id));
            } else {
              const existingCount = await tx.select().from(studentStyles).where(
                and(eq(studentStyles.userId, userId), eq(studentStyles.studentId, studentId))
              );
              await tx.insert(studentStyles).values({
                userId,
                studentId,
                styleId: beltSystem.styleId,
                beltSystemId: resolvedBeltSystemId,
                beltRankId,
                beltColor: belt.color,
                beltName: belt.name,
                isPrimary: existingCount.length === 0 ? 1 : 0,
                lastPromotedAt: now,
              });
            }
          }
        }
      }

      return updated;
    });
  }

  // Student Instructors
  async getStudentInstructors(userId: string, studentId: string): Promise<StudentInstructor[]> {
    return db.select().from(studentInstructors)
      .where(and(eq(studentInstructors.userId, userId), eq(studentInstructors.studentId, studentId)));
  }

  async getStudentInstructor(userId: string, id: string): Promise<StudentInstructor | undefined> {
    const [instructor] = await db.select().from(studentInstructors)
      .where(and(eq(studentInstructors.id, id), eq(studentInstructors.userId, userId)));
    return instructor;
  }

  async createStudentInstructor(userId: string, data: Omit<InsertStudentInstructor, 'userId'>): Promise<StudentInstructor> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(studentInstructors).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateStudentInstructor(userId: string, id: string, data: Partial<Omit<InsertStudentInstructor, 'userId'>>): Promise<StudentInstructor> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(studentInstructors).set(sanitized)
      .where(and(eq(studentInstructors.id, id), eq(studentInstructors.userId, userId)))
      .returning();
    return updated;
  }

  async deleteStudentInstructor(userId: string, id: string): Promise<void> {
    await db.delete(studentInstructors).where(and(eq(studentInstructors.id, id), eq(studentInstructors.userId, userId)));
  }

  async setPrimaryStudentInstructor(userId: string, studentId: string, instructorRecordId: string): Promise<StudentInstructor> {
    await db.update(studentInstructors).set({ isPrimary: 0 })
      .where(and(eq(studentInstructors.userId, userId), eq(studentInstructors.studentId, studentId)));
    const [updated] = await db.update(studentInstructors).set({ isPrimary: 1 })
      .where(and(eq(studentInstructors.id, instructorRecordId), eq(studentInstructors.userId, userId)))
      .returning();
    return updated;
  }

  // Promotion History
  async getPromotionHistory(userId: string, studentId?: string, eventId?: string): Promise<PromotionHistory[]> {
    if (studentId) {
      return db.select().from(promotionHistory)
        .where(and(eq(promotionHistory.userId, userId), eq(promotionHistory.studentId, studentId)))
        .orderBy(asc(promotionHistory.promotedAt));
    }
    if (eventId) {
      return db.select().from(promotionHistory)
        .where(and(eq(promotionHistory.userId, userId), eq(promotionHistory.promotionEventId, eventId)))
        .orderBy(asc(promotionHistory.promotedAt));
    }
    return db.select().from(promotionHistory).where(eq(promotionHistory.userId, userId));
  }

  async getPromotionEvent(userId: string, eventId: string): Promise<PromotionHistory[]> {
    return db.select().from(promotionHistory)
      .where(and(eq(promotionHistory.userId, userId), eq(promotionHistory.promotionEventId, eventId)));
  }

  async createPromotionRecord(userId: string, data: Omit<InsertPromotionHistory, 'userId'>): Promise<PromotionHistory> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(promotionHistory).values({ ...sanitized, userId }).returning();
    return created;
  }

  async createBulkPromotions(userId: string, records: Omit<InsertPromotionHistory, 'userId'>[]): Promise<PromotionHistory[]> {
    const recordsWithUserId = records.map(r => {
      const sanitized = sanitizeData(r as any);
      return { ...sanitized, userId };
    });
    return db.insert(promotionHistory).values(recordsWithUserId).returning();
  }

  async rollbackPromotion(userId: string, historyId: string, rollbackByUserId: string, rollbackByName: string): Promise<PromotionHistory> {
    const [original] = await db.select().from(promotionHistory)
      .where(and(eq(promotionHistory.id, historyId), eq(promotionHistory.userId, userId)));

    if (!original) throw new Error('Promotion record not found');
    if (original.isRolledBack === 1) throw new Error('This promotion has already been rolled back');

    await db.update(promotionHistory).set({ isRolledBack: 1 })
      .where(eq(promotionHistory.id, historyId));

    if (original.studentId && original.fromBeltId) {
      // Look up the belt color from the from belt
      const [fromBelt] = await db.select().from(beltRanks)
        .where(and(eq(beltRanks.id, original.fromBeltId), eq(beltRanks.userId, userId)));
      
      await db.update(students).set({ 
        currentBeltId: original.fromBeltId,
        rank: original.fromBeltName || fromBelt?.name || 'Unknown',
        beltColor: fromBelt?.color || original.fromBeltName || 'Unknown',
        lastPromotedAt: null
      }).where(eq(students.id, original.studentId));
    }

    const [rollbackRecord] = await db.insert(promotionHistory).values({
      userId,
      studentId: original.studentId,
      styleId: original.styleId,
      beltSystemId: original.beltSystemId,
      fromBeltId: original.toBeltId,
      toBeltId: original.fromBeltId || '',
      fromBeltName: original.toBeltName,
      toBeltName: original.fromBeltName || 'None',
      promotedAt: new Date().toISOString(),
      promotedByUserId: rollbackByUserId,
      promotedByName: rollbackByName,
      notes: `Rollback of promotion ${historyId}`,
      rollbackOfHistoryId: historyId,
    }).returning();

    return rollbackRecord;
  }

  async rollbackPromotionBatch(userId: string, eventId: string, rollbackByUserId: string, rollbackByName: string): Promise<PromotionHistory[]> {
    const promotions = await this.getPromotionEvent(userId, eventId);
    const rollbacks: PromotionHistory[] = [];

    for (const promo of promotions) {
      if (promo.isRolledBack !== 1) {
        const rollback = await this.rollbackPromotion(userId, promo.id, rollbackByUserId, rollbackByName);
        rollbacks.push(rollback);
      }
    }

    return rollbacks;
  }

  // Leadership Levels
  async getLeadershipLevels(userId: string): Promise<LeadershipLevel[]> {
    return db.select().from(leadershipLevels)
      .where(eq(leadershipLevels.userId, userId))
      .orderBy(asc(leadershipLevels.sortOrder));
  }

  async getLeadershipLevel(userId: string, id: string): Promise<LeadershipLevel | undefined> {
    const [level] = await db.select().from(leadershipLevels)
      .where(and(eq(leadershipLevels.id, id), eq(leadershipLevels.userId, userId)));
    return level;
  }

  async createLeadershipLevel(userId: string, data: Omit<InsertLeadershipLevel, 'userId'>): Promise<LeadershipLevel> {
    const sanitized = sanitizeData(data as any);
    const existing = await this.getLeadershipLevels(userId);
    const maxOrder = existing.reduce((max, l) => Math.max(max, l.sortOrder), -1);
    const [created] = await db.insert(leadershipLevels).values({ ...sanitized, userId, sortOrder: maxOrder + 1 }).returning();
    return created;
  }

  async updateLeadershipLevel(userId: string, id: string, data: Partial<Omit<InsertLeadershipLevel, 'userId'>>): Promise<LeadershipLevel> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(leadershipLevels)
      .set({ ...sanitized, updatedAt: new Date().toISOString() })
      .where(and(eq(leadershipLevels.id, id), eq(leadershipLevels.userId, userId)))
      .returning();
    return updated;
  }

  async archiveLeadershipLevel(userId: string, id: string): Promise<LeadershipLevel> {
    const [archived] = await db.update(leadershipLevels)
      .set({ isActive: 0, updatedAt: new Date().toISOString() })
      .where(and(eq(leadershipLevels.id, id), eq(leadershipLevels.userId, userId)))
      .returning();
    return archived;
  }

  async reorderLeadershipLevels(userId: string, orderedIds: string[]): Promise<LeadershipLevel[]> {
    const results: LeadershipLevel[] = [];
    for (let i = 0; i < orderedIds.length; i++) {
      const [updated] = await db.update(leadershipLevels)
        .set({ sortOrder: i, updatedAt: new Date().toISOString() })
        .where(and(eq(leadershipLevels.id, orderedIds[i]), eq(leadershipLevels.userId, userId)))
        .returning();
      if (updated) results.push(updated);
    }
    return results;
  }

  // Leadership Members
  async getLeadershipMembers(userId: string): Promise<LeadershipMember[]> {
    return db.select().from(leadershipMembers)
      .where(eq(leadershipMembers.userId, userId))
      .orderBy(asc(leadershipMembers.sortOrder));
  }

  async getLeadershipMember(userId: string, id: string): Promise<LeadershipMember | undefined> {
    const [member] = await db.select().from(leadershipMembers)
      .where(and(eq(leadershipMembers.id, id), eq(leadershipMembers.userId, userId)));
    return member;
  }

  async getStudentLeadership(userId: string, studentId: string): Promise<LeadershipMember | undefined> {
    const [member] = await db.select().from(leadershipMembers)
      .where(and(
        eq(leadershipMembers.userId, userId),
        eq(leadershipMembers.studentId, studentId),
        eq(leadershipMembers.memberType, 'student')
      ));
    return member;
  }

  async createLeadershipMember(userId: string, data: Omit<InsertLeadershipMember, 'userId'>): Promise<LeadershipMember> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(leadershipMembers).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateLeadershipMember(userId: string, id: string, data: Partial<Omit<InsertLeadershipMember, 'userId'>>): Promise<LeadershipMember> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(leadershipMembers)
      .set({ ...sanitized, updatedAt: new Date().toISOString() })
      .where(and(eq(leadershipMembers.id, id), eq(leadershipMembers.userId, userId)))
      .returning();
    return updated;
  }

  async archiveStudentLeadership(userId: string, studentId: string): Promise<LeadershipMember | undefined> {
    const existing = await this.getStudentLeadership(userId, studentId);
    if (!existing) return undefined;
    
    const [archived] = await db.update(leadershipMembers)
      .set({ status: 'archived', updatedAt: new Date().toISOString() })
      .where(and(
        eq(leadershipMembers.userId, userId),
        eq(leadershipMembers.studentId, studentId),
        eq(leadershipMembers.memberType, 'student')
      ))
      .returning();
    return archived;
  }

  // Training Items (Content Library)
  async getTrainingItems(userId: string, activeOnly: boolean = true): Promise<TrainingItem[]> {
    if (activeOnly) {
      return db.select().from(trainingItems)
        .where(and(eq(trainingItems.userId, userId), eq(trainingItems.isActive, 1)));
    }
    return db.select().from(trainingItems).where(eq(trainingItems.userId, userId));
  }

  async getTrainingItem(userId: string, id: string): Promise<TrainingItem | undefined> {
    const [item] = await db.select().from(trainingItems)
      .where(and(eq(trainingItems.id, id), eq(trainingItems.userId, userId)));
    return item;
  }

  async createTrainingItem(userId: string, data: Omit<InsertTrainingItem, 'userId'>): Promise<TrainingItem> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(trainingItems).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateTrainingItem(userId: string, id: string, data: Partial<Omit<InsertTrainingItem, 'userId'>>): Promise<TrainingItem> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(trainingItems)
      .set({ ...sanitized, updatedAt: new Date().toISOString() })
      .where(and(eq(trainingItems.id, id), eq(trainingItems.userId, userId)))
      .returning();
    return updated;
  }

  async archiveTrainingItem(userId: string, id: string): Promise<TrainingItem> {
    const [archived] = await db.update(trainingItems)
      .set({ isActive: 0, updatedAt: new Date().toISOString() })
      .where(and(eq(trainingItems.id, id), eq(trainingItems.userId, userId)))
      .returning();
    return archived;
  }

  // Training Assignments
  async getTrainingAssignments(userId: string, studentId?: string): Promise<TrainingAssignment[]> {
    if (studentId) {
      return db.select().from(trainingAssignments)
        .where(and(eq(trainingAssignments.userId, userId), eq(trainingAssignments.studentId, studentId)));
    }
    return db.select().from(trainingAssignments).where(eq(trainingAssignments.userId, userId));
  }

  async getTrainingAssignment(userId: string, id: string): Promise<TrainingAssignment | undefined> {
    const [assignment] = await db.select().from(trainingAssignments)
      .where(and(eq(trainingAssignments.id, id), eq(trainingAssignments.userId, userId)));
    return assignment;
  }

  async getStudentTrainingAssignments(userId: string, studentId: string): Promise<TrainingAssignment[]> {
    return db.select().from(trainingAssignments)
      .where(and(eq(trainingAssignments.userId, userId), eq(trainingAssignments.studentId, studentId)));
  }

  async createTrainingAssignment(userId: string, data: Omit<InsertTrainingAssignment, 'userId'>): Promise<TrainingAssignment> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(trainingAssignments).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateTrainingAssignment(userId: string, id: string, data: Partial<Omit<InsertTrainingAssignment, 'userId'>>): Promise<TrainingAssignment> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(trainingAssignments)
      .set(sanitized)
      .where(and(eq(trainingAssignments.id, id), eq(trainingAssignments.userId, userId)))
      .returning();
    return updated;
  }

  async markTrainingViewed(userId: string, id: string): Promise<TrainingAssignment> {
    const [updated] = await db.update(trainingAssignments)
      .set({ status: 'viewed', viewedAt: new Date().toISOString() })
      .where(and(eq(trainingAssignments.id, id), eq(trainingAssignments.userId, userId)))
      .returning();
    return updated;
  }

  async markTrainingCompleted(userId: string, id: string): Promise<TrainingAssignment> {
    const [updated] = await db.update(trainingAssignments)
      .set({ status: 'completed', completedAt: new Date().toISOString() })
      .where(and(eq(trainingAssignments.id, id), eq(trainingAssignments.userId, userId)))
      .returning();
    return updated;
  }

  // Leadership Documents
  async getLeadershipDocuments(userId: string, levelId?: string): Promise<LeadershipDocument[]> {
    if (levelId) {
      return db.select().from(leadershipDocuments)
        .where(and(eq(leadershipDocuments.userId, userId), eq(leadershipDocuments.levelId, levelId), eq(leadershipDocuments.isActive, 1)));
    }
    return db.select().from(leadershipDocuments)
      .where(and(eq(leadershipDocuments.userId, userId), eq(leadershipDocuments.isActive, 1)));
  }

  async getLeadershipDocument(userId: string, id: string): Promise<LeadershipDocument | undefined> {
    const [doc] = await db.select().from(leadershipDocuments)
      .where(and(eq(leadershipDocuments.id, id), eq(leadershipDocuments.userId, userId), eq(leadershipDocuments.isActive, 1)));
    return doc;
  }

  async createLeadershipDocument(userId: string, data: Omit<InsertLeadershipDocument, 'userId'>): Promise<LeadershipDocument> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(leadershipDocuments).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateLeadershipDocument(userId: string, id: string, data: Partial<Omit<InsertLeadershipDocument, 'userId'>>): Promise<LeadershipDocument> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(leadershipDocuments)
      .set({ ...sanitized, updatedAt: new Date().toISOString() })
      .where(and(eq(leadershipDocuments.id, id), eq(leadershipDocuments.userId, userId)))
      .returning();
    return updated;
  }

  async deleteLeadershipDocument(userId: string, id: string): Promise<void> {
    await db.update(leadershipDocuments)
      .set({ isActive: 0 })
      .where(and(eq(leadershipDocuments.id, id), eq(leadershipDocuments.userId, userId)));
  }

  // Student Uploads
  async getStudentUploads(userId: string, studentId: string): Promise<StudentUpload[]> {
    return db.select().from(studentUploads)
      .where(and(eq(studentUploads.userId, userId), eq(studentUploads.studentId, studentId)))
      .orderBy(desc(studentUploads.createdAt));
  }

  async getStudentUpload(userId: string, id: string): Promise<StudentUpload | undefined> {
    const [upload] = await db.select().from(studentUploads)
      .where(and(eq(studentUploads.id, id), eq(studentUploads.userId, userId)));
    return upload;
  }

  async createStudentUpload(userId: string, data: Omit<InsertStudentUpload, 'userId'>): Promise<StudentUpload> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(studentUploads).values({ ...sanitized, userId }).returning();
    return created;
  }

  async deleteStudentUpload(userId: string, id: string): Promise<void> {
    await db.delete(studentUploads)
      .where(and(eq(studentUploads.id, id), eq(studentUploads.userId, userId)));
  }

  // School Features
  async getSchoolFeatures(userId: string): Promise<SchoolFeature[]> {
    return db.select().from(schoolFeatures).where(eq(schoolFeatures.userId, userId));
  }

  async getSchoolFeature(userId: string, featureKey: string): Promise<SchoolFeature | undefined> {
    const [feature] = await db.select().from(schoolFeatures)
      .where(and(eq(schoolFeatures.userId, userId), eq(schoolFeatures.featureKey, featureKey)));
    return feature;
  }

  async updateSchoolFeature(userId: string, featureKey: string, enabled: boolean, updatedByUserId?: string): Promise<SchoolFeature> {
    const existing = await this.getSchoolFeature(userId, featureKey);
    if (existing) {
      const [updated] = await db.update(schoolFeatures)
        .set({ enabled: enabled ? 1 : 0, updatedAt: new Date().toISOString(), updatedByUserId })
        .where(and(eq(schoolFeatures.userId, userId), eq(schoolFeatures.featureKey, featureKey)))
        .returning();
      return updated;
    }
    const [created] = await db.insert(schoolFeatures)
      .values({ userId, featureKey, enabled: enabled ? 1 : 0, updatedByUserId })
      .returning();
    return created;
  }

  async seedSchoolFeatures(userId: string): Promise<void> {
    for (const featureKey of DEFAULT_SCHOOL_FEATURES) {
      const existing = await this.getSchoolFeature(userId, featureKey);
      if (!existing) {
        await db.insert(schoolFeatures).values({ userId, featureKey, enabled: 1 });
      }
    }
  }

  // Features Catalog
  async getFeaturesCatalog(): Promise<FeatureCatalogItem[]> {
    return db.select().from(featuresCatalog).orderBy(asc(featuresCatalog.sortOrder));
  }

  async getFeatureCatalogItem(id: string): Promise<FeatureCatalogItem | undefined> {
    const [item] = await db.select().from(featuresCatalog).where(eq(featuresCatalog.id, id));
    return item;
  }

  async createFeatureCatalogItem(data: InsertFeaturesCatalog): Promise<FeatureCatalogItem> {
    const [created] = await db.insert(featuresCatalog).values(data).returning();
    return created;
  }

  async updateFeatureCatalogItem(id: string, data: Partial<InsertFeaturesCatalog>): Promise<FeatureCatalogItem> {
    const [updated] = await db.update(featuresCatalog).set(data).where(eq(featuresCatalog.id, id)).returning();
    return updated;
  }

  async deleteFeatureCatalogItem(id: string): Promise<void> {
    await db.delete(featuresCatalog).where(eq(featuresCatalog.id, id));
  }

  // Subscription Plans
  async getSubscriptionPlans(): Promise<(SubscriptionPlan & { features: string[] })[]> {
    const plans = await db.select().from(subscriptionPlans).orderBy(asc(subscriptionPlans.sortOrder));
    const result: (SubscriptionPlan & { features: string[] })[] = [];
    for (const plan of plans) {
      const features = await db.select().from(planFeatures)
        .where(and(eq(planFeatures.planId, plan.id), eq(planFeatures.isEnabled, 1)));
      result.push({ ...plan, features: features.map(f => f.featureKey) });
    }
    return result;
  }

  async getSubscriptionPlan(id: string): Promise<(SubscriptionPlan & { features: string[] }) | undefined> {
    const [plan] = await db.select().from(subscriptionPlans).where(eq(subscriptionPlans.id, id));
    if (!plan) return undefined;
    const features = await db.select().from(planFeatures)
      .where(and(eq(planFeatures.planId, id), eq(planFeatures.isEnabled, 1)));
    return { ...plan, features: features.map(f => f.featureKey) };
  }

  async getSubscriptionPlanBySlug(slug: string): Promise<(SubscriptionPlan & { features: string[] }) | undefined> {
    const [plan] = await db.select().from(subscriptionPlans).where(eq(subscriptionPlans.slug, slug));
    if (!plan) return undefined;
    const features = await db.select().from(planFeatures)
      .where(and(eq(planFeatures.planId, plan.id), eq(planFeatures.isEnabled, 1)));
    return { ...plan, features: features.map(f => f.featureKey) };
  }

  async createSubscriptionPlan(data: InsertSubscriptionPlan): Promise<SubscriptionPlan> {
    const [created] = await db.insert(subscriptionPlans).values(data).returning();
    return created;
  }

  async updateSubscriptionPlan(id: string, data: Partial<InsertSubscriptionPlan>): Promise<SubscriptionPlan> {
    const [updated] = await db.update(subscriptionPlans)
      .set({ ...data, updatedAt: new Date().toISOString() })
      .where(eq(subscriptionPlans.id, id))
      .returning();
    return updated;
  }

  async deleteSubscriptionPlan(id: string): Promise<void> {
    await db.delete(subscriptionPlans).where(eq(subscriptionPlans.id, id));
  }

  async getDefaultSubscriptionPlan(): Promise<(SubscriptionPlan & { features: string[] }) | undefined> {
    const [plan] = await db.select().from(subscriptionPlans).where(eq(subscriptionPlans.isDefault, 1));
    if (!plan) return undefined;
    const features = await db.select().from(planFeatures)
      .where(and(eq(planFeatures.planId, plan.id), eq(planFeatures.isEnabled, 1)));
    return { ...plan, features: features.map(f => f.featureKey) };
  }

  // Plan Features
  async getPlanFeatures(planId: string): Promise<PlanFeature[]> {
    return db.select().from(planFeatures).where(eq(planFeatures.planId, planId));
  }

  async setPlanFeature(planId: string, featureKey: string, isEnabled: boolean): Promise<PlanFeature> {
    const existing = await db.select().from(planFeatures)
      .where(and(eq(planFeatures.planId, planId), eq(planFeatures.featureKey, featureKey)));
    if (existing.length > 0) {
      const [updated] = await db.update(planFeatures)
        .set({ isEnabled: isEnabled ? 1 : 0 })
        .where(and(eq(planFeatures.planId, planId), eq(planFeatures.featureKey, featureKey)))
        .returning();
      return updated;
    }
    const [created] = await db.insert(planFeatures)
      .values({ planId, featureKey, isEnabled: isEnabled ? 1 : 0 })
      .returning();
    return created;
  }

  async setPlanFeatures(planId: string, featureKeys: string[]): Promise<void> {
    await db.delete(planFeatures).where(eq(planFeatures.planId, planId));
    if (featureKeys.length > 0) {
      await db.insert(planFeatures).values(
        featureKeys.map(featureKey => ({ planId, featureKey, isEnabled: 1 }))
      );
    }
  }

  // Complete feature catalogue with ALL app features
  private getCompleteFeatureLabels(): Record<string, { label: string; category: string; sortOrder: number }> {
    return {
      // Core features - available in all plans
      "attendance.log": { label: "Attendance Logging", category: "core", sortOrder: 1 },
      "belt_history.view": { label: "View Belt History", category: "core", sortOrder: 2 },
      "belt_history.edit": { label: "Edit Belt History", category: "core", sortOrder: 3 },
      "dashboard.basic": { label: "Basic Dashboard", category: "core", sortOrder: 4 },
      
      // Student management
      "students.manage": { label: "Student Management", category: "students", sortOrder: 10 },
      "students.add": { label: "Add Students", category: "students", sortOrder: 11 },
      "students.bulk_import": { label: "Bulk Import Students", category: "students", sortOrder: 12 },
      "students.photos": { label: "Student Photos", category: "students", sortOrder: 13 },
      "students.cross_training": { label: "Cross-Training Support", category: "students", sortOrder: 14 },
      
      // Class & Scheduling
      "classes.manage": { label: "Class Management", category: "classes", sortOrder: 20 },
      "classes.schedule": { label: "Class Scheduling", category: "classes", sortOrder: 21 },
      "classes.walk_ins": { label: "Walk-in Registration", category: "classes", sortOrder: 22 },
      "classes.qr_checkin": { label: "QR Code Check-in", category: "classes", sortOrder: 23 },
      
      // Progression & Grading
      "belt_requirements": { label: "Belt Requirements", category: "progression", sortOrder: 30 },
      "workshops.tracking": { label: "Workshops Tracking", category: "progression", sortOrder: 31 },
      "grading_ready.flag": { label: "Grading Ready Flag", category: "progression", sortOrder: 32 },
      "instructor_override": { label: "Instructor Override", category: "progression", sortOrder: 33 },
      "eligibility_report": { label: "Eligibility Report", category: "progression", sortOrder: 34 },
      "progress_bars": { label: "Progress Bars", category: "progression", sortOrder: 35 },
      "bulk_promotions": { label: "Bulk Promotions", category: "progression", sortOrder: 36 },
      
      // Insights & Alerts
      "missed_class_alerts": { label: "Missed Class Alerts", category: "insights", sortOrder: 40 },
      "attendance_trend_warnings": { label: "Attendance Trend Warnings", category: "insights", sortOrder: 41 },
      "monthly_readiness_report": { label: "Monthly Readiness Report", category: "insights", sortOrder: 42 },
      "coaching_flags": { label: "Coaching Flags", category: "insights", sortOrder: 43 },
      "multi_programme_tracking": { label: "Multi-Programme Tracking", category: "insights", sortOrder: 44 },
      
      // Gamification
      "star_rankings": { label: "Star Rankings", category: "gamification", sortOrder: 50 },
      "leaderboard": { label: "Leaderboard", category: "gamification", sortOrder: 51 },
      "badges": { label: "Badges System", category: "gamification", sortOrder: 52 },
      "pending_rewards": { label: "Pending Rewards", category: "gamification", sortOrder: 53 },
      "award_types": { label: "Award Types", category: "gamification", sortOrder: 54 },
      
      // Leadership Programme
      "leadership.programme": { label: "Leadership Programme", category: "leadership", sortOrder: 60 },
      "leadership.levels": { label: "Leadership Levels", category: "leadership", sortOrder: 61 },
      "leadership.tasks": { label: "Leadership Tasks", category: "leadership", sortOrder: 62 },
      
      // Staff & HR
      "staff.manage": { label: "Staff Management", category: "staff", sortOrder: 70 },
      "staff.assessments": { label: "Staff Assessments", category: "staff", sortOrder: 71 },
      "staff.leave": { label: "Staff Leave Management", category: "staff", sortOrder: 72 },
      
      // Training Library
      "training_library": { label: "Training Library", category: "training", sortOrder: 80 },
      "training_assignments": { label: "Training Assignments", category: "training", sortOrder: 81 },
      
      // Portals
      "student_portal": { label: "Student Portal", category: "portals", sortOrder: 90 },
      "parent_portal": { label: "Parent Portal", category: "portals", sortOrder: 91 },
      "instructor_portal": { label: "Instructor Portal", category: "portals", sortOrder: 92 },
      
      // Admin & System
      "exports.advanced": { label: "Advanced Exports", category: "admin", sortOrder: 100 },
      "oos.full": { label: "Owner Operating System", category: "admin", sortOrder: 101 },
      "multi_location": { label: "Multi-Location Support", category: "admin", sortOrder: 102 },
      "settings.styles": { label: "Styles Management", category: "admin", sortOrder: 103 },
      "settings.belt_systems": { label: "Belt Systems", category: "admin", sortOrder: 104 },
      "settings.programmes": { label: "Programmes Management", category: "admin", sortOrder: 105 },
      "integrations": { label: "Integrations", category: "admin", sortOrder: 106 },
      "backups": { label: "Automatic Backups", category: "admin", sortOrder: 107 },
      "document_sharing": { label: "Document Sharing", category: "admin", sortOrder: 108 },
      "announcements": { label: "Announcements", category: "admin", sortOrder: 109 },
      "elite_bi": { label: "Elite Business Intelligence", category: "insights", sortOrder: 45 },

      // Network / Franchise
      "network_dashboard": { label: "Network Dashboard", category: "network", sortOrder: 110 },
      "franchise_management": { label: "Franchise Management", category: "network", sortOrder: 111 },
      "network_compliance": { label: "Network Compliance", category: "network", sortOrder: 112 },
      "network_alerts": { label: "Network Alerts", category: "network", sortOrder: 113 },
    };
  }

  // Sync features catalog - ensures all features are in the database
  async syncFeaturesCatalog(): Promise<void> {
    const FEATURE_LABELS = this.getCompleteFeatureLabels();
    for (const [key, { label, category, sortOrder }] of Object.entries(FEATURE_LABELS)) {
      await db.insert(featuresCatalog).values({ featureKey: key, label, category, sortOrder }).onConflictDoNothing();
    }
    console.log(`Features catalog synced: ${Object.keys(FEATURE_LABELS).length} features`);
  }

  // Seed plans and features
  async seedPlansAndFeatures(): Promise<void> {
    // Always sync features catalog first
    await this.syncFeaturesCatalog();
    
    const existingPlans = await db.select().from(subscriptionPlans);
    if (existingPlans.length > 0) return;

    const STARTER_FEATURES = [
      "attendance.log", "belt_history.view", "belt_history.edit", "dashboard.basic",
      "students.manage", "students.add", "classes.manage", "classes.schedule"
    ];
    
    const PRO_FEATURES = [
      ...STARTER_FEATURES,
      "students.bulk_import", "students.photos", "classes.walk_ins", "classes.qr_checkin",
      "belt_requirements", "workshops.tracking", "grading_ready.flag", "instructor_override",
      "eligibility_report", "progress_bars", "bulk_promotions",
      "star_rankings", "leaderboard", "badges", "pending_rewards", "award_types",
      "staff.manage", "multi_location", "settings.styles", "settings.belt_systems"
    ];
    
    const ELITE_FEATURES = [
      ...PRO_FEATURES,
      "students.cross_training",
      "missed_class_alerts", "attendance_trend_warnings", "monthly_readiness_report",
      "coaching_flags", "multi_programme_tracking",
      "leadership.programme", "leadership.levels", "leadership.tasks",
      "staff.assessments", "staff.leave",
      "training_library", "training_assignments",
      "student_portal", "parent_portal", "instructor_portal",
      "exports.advanced", "oos.full",
      "settings.programmes", "integrations", "backups", "document_sharing", "announcements",
      "elite_bi"
    ];

    const NETWORK_OWNER_FEATURES = [
      ...ELITE_FEATURES,
      "network_dashboard", "franchise_management", "network_compliance", "network_alerts",
    ];

    const PLAN_CONFIGS = [
      { name: "Starter", slug: "starter", description: "Attendance Only", badgeLabel: "Attendance Only", badgeColor: "bg-gray-500", isDefault: 1, sortOrder: 1, monthlyPrice: "29.99", annualPrice: "299.00", billingPeriod: "both", features: STARTER_FEATURES },
      { name: "Pro", slug: "pro", description: "Progress & Grading", badgeLabel: "Progress & Grading", badgeColor: "bg-blue-500", isDefault: 0, sortOrder: 2, monthlyPrice: "59.99", annualPrice: "599.00", billingPeriod: "both", features: PRO_FEATURES },
      { name: "Elite", slug: "elite", description: "Full Business Intelligence", badgeLabel: "Full Business Intelligence", badgeColor: "bg-purple-500", isDefault: 0, sortOrder: 3, monthlyPrice: "99.99", annualPrice: "999.00", billingPeriod: "both", features: ELITE_FEATURES },
      { name: "Network Owner", slug: "network_owner", description: "Multi-School Network Management", badgeLabel: "Network Owner", badgeColor: "bg-amber-600", isDefault: 0, sortOrder: 4, monthlyPrice: "299.00", annualPrice: "2990.00", billingPeriod: "both", features: NETWORK_OWNER_FEATURES },
    ];

    for (const config of PLAN_CONFIGS) {
      const { features, ...planData } = config;
      const [plan] = await db.insert(subscriptionPlans).values(planData).returning();
      for (const featureKey of features) {
        await db.insert(planFeatures).values({ planId: plan.id, featureKey, isEnabled: 1 });
      }
    }
  }

  async ensureNetworkOwnerPlan(): Promise<void> {
    const [existing] = await db.select().from(subscriptionPlans).where(eq(subscriptionPlans.slug, "network_owner"));
    if (existing) return;

    const ELITE_FEATURES = [
      "attendance.log", "belt_history.view", "belt_history.edit", "dashboard.basic",
      "students.manage", "students.add", "classes.manage", "classes.schedule",
      "students.bulk_import", "students.photos", "classes.walk_ins", "classes.qr_checkin",
      "belt_requirements", "workshops.tracking", "grading_ready.flag", "instructor_override",
      "eligibility_report", "progress_bars", "bulk_promotions",
      "star_rankings", "leaderboard", "badges", "pending_rewards", "award_types",
      "staff.manage", "multi_location", "settings.styles", "settings.belt_systems",
      "students.cross_training",
      "missed_class_alerts", "attendance_trend_warnings", "monthly_readiness_report",
      "coaching_flags", "multi_programme_tracking",
      "leadership.programme", "leadership.levels", "leadership.tasks",
      "staff.assessments", "staff.leave",
      "training_library", "training_assignments",
      "student_portal", "parent_portal", "instructor_portal",
      "exports.advanced", "oos.full",
      "settings.programmes", "integrations", "backups", "document_sharing", "announcements",
      "elite_bi",
      "network_dashboard", "franchise_management", "network_compliance", "network_alerts",
    ];

    const [plan] = await db.insert(subscriptionPlans).values({
      name: "Network Owner",
      slug: "network_owner",
      description: "Multi-School Network Management",
      badgeLabel: "Network Owner",
      badgeColor: "bg-amber-600",
      isDefault: 0,
      sortOrder: 4,
      monthlyPrice: "299.00",
      annualPrice: "2990.00",
      billingPeriod: "both",
    }).returning();

    for (const featureKey of ELITE_FEATURES) {
      await db.insert(planFeatures).values({ planId: plan.id, featureKey, isEnabled: 1 }).onConflictDoNothing();
    }
    console.log("Network Owner plan created with all features");
  }

  // Ensure a feature is added to the elite plan (for migrations)
  async ensureEliteFeature(featureKey: string): Promise<void> {
    // Find elite plan
    const [elitePlan] = await db.select().from(subscriptionPlans).where(eq(subscriptionPlans.slug, "elite"));
    if (!elitePlan) return;

    // Check if feature already exists for this plan
    const existing = await db.select().from(planFeatures)
      .where(and(eq(planFeatures.planId, elitePlan.id), eq(planFeatures.featureKey, featureKey)));
    if (existing.length > 0) return;

    // Add the feature
    await db.insert(planFeatures).values({ planId: elitePlan.id, featureKey, isEnabled: 1 });
    console.log(`Added ${featureKey} feature to Elite plan`);
    
    // Also ensure it's in the features catalog
    await db.insert(featuresCatalog).values({ 
      featureKey, 
      label: featureKey.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '), 
      category: "admin" 
    }).onConflictDoNothing();
  }

  // Staff Assessment Templates
  async getAssessmentTemplates(userId: string): Promise<AssessmentTemplate[]> {
    return db.select().from(assessmentTemplates).where(eq(assessmentTemplates.userId, userId));
  }

  async getAssessmentTemplate(userId: string, id: string): Promise<AssessmentTemplate | undefined> {
    const [template] = await db.select().from(assessmentTemplates).where(
      and(eq(assessmentTemplates.id, id), eq(assessmentTemplates.userId, userId))
    );
    return template;
  }

  async createAssessmentTemplate(userId: string, data: Omit<InsertAssessmentTemplate, 'userId'>): Promise<AssessmentTemplate> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(assessmentTemplates).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateAssessmentTemplate(userId: string, id: string, data: Partial<Omit<InsertAssessmentTemplate, 'userId'>>): Promise<AssessmentTemplate> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(assessmentTemplates)
      .set({ ...sanitized, updatedAt: new Date().toISOString() })
      .where(and(eq(assessmentTemplates.id, id), eq(assessmentTemplates.userId, userId)))
      .returning();
    return updated;
  }

  async deleteAssessmentTemplate(userId: string, id: string): Promise<void> {
    await db.delete(assessmentTemplates).where(
      and(eq(assessmentTemplates.id, id), eq(assessmentTemplates.userId, userId))
    );
  }

  // Assessment Categories
  async getAssessmentCategories(userId: string, templateId: string): Promise<AssessmentCategory[]> {
    return db.select().from(assessmentCategories)
      .where(and(eq(assessmentCategories.userId, userId), eq(assessmentCategories.templateId, templateId)))
      .orderBy(asc(assessmentCategories.sortOrder));
  }

  async createAssessmentCategory(userId: string, data: Omit<InsertAssessmentCategory, 'userId'>): Promise<AssessmentCategory> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(assessmentCategories).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateAssessmentCategory(userId: string, id: string, data: Partial<Omit<InsertAssessmentCategory, 'userId'>>): Promise<AssessmentCategory> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(assessmentCategories)
      .set(sanitized)
      .where(and(eq(assessmentCategories.id, id), eq(assessmentCategories.userId, userId)))
      .returning();
    return updated;
  }

  async deleteAssessmentCategory(userId: string, id: string): Promise<void> {
    await db.delete(assessmentCategories).where(
      and(eq(assessmentCategories.id, id), eq(assessmentCategories.userId, userId))
    );
  }

  // Assessment Questions
  async getAssessmentQuestions(userId: string, categoryId: string): Promise<AssessmentQuestion[]> {
    return db.select().from(assessmentQuestions)
      .where(and(eq(assessmentQuestions.userId, userId), eq(assessmentQuestions.categoryId, categoryId)))
      .orderBy(asc(assessmentQuestions.sortOrder));
  }

  async getAssessmentQuestionsByTemplate(userId: string, templateId: string): Promise<AssessmentQuestion[]> {
    const categories = await this.getAssessmentCategories(userId, templateId);
    const categoryIds = categories.map(c => c.id);
    if (categoryIds.length === 0) return [];
    const allQuestions: AssessmentQuestion[] = [];
    for (const catId of categoryIds) {
      const questions = await this.getAssessmentQuestions(userId, catId);
      allQuestions.push(...questions);
    }
    return allQuestions;
  }

  async createAssessmentQuestion(userId: string, data: Omit<InsertAssessmentQuestion, 'userId'>): Promise<AssessmentQuestion> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(assessmentQuestions).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateAssessmentQuestion(userId: string, id: string, data: Partial<Omit<InsertAssessmentQuestion, 'userId'>>): Promise<AssessmentQuestion> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(assessmentQuestions)
      .set(sanitized)
      .where(and(eq(assessmentQuestions.id, id), eq(assessmentQuestions.userId, userId)))
      .returning();
    return updated;
  }

  async deleteAssessmentQuestion(userId: string, id: string): Promise<void> {
    await db.delete(assessmentQuestions).where(
      and(eq(assessmentQuestions.id, id), eq(assessmentQuestions.userId, userId))
    );
  }

  // Assessment Instances
  async getAssessmentInstances(userId: string, staffMemberId?: string, status?: string): Promise<AssessmentInstance[]> {
    let query = db.select().from(assessmentInstances).where(eq(assessmentInstances.userId, userId));
    const results = await query;
    return results.filter(instance => {
      if (staffMemberId && instance.staffMemberId !== staffMemberId) return false;
      if (status && instance.status !== status) return false;
      return true;
    });
  }

  async getAssessmentInstance(userId: string, id: string): Promise<AssessmentInstance | undefined> {
    const [instance] = await db.select().from(assessmentInstances).where(
      and(eq(assessmentInstances.id, id), eq(assessmentInstances.userId, userId))
    );
    return instance;
  }

  async createAssessmentInstance(userId: string, data: Omit<InsertAssessmentInstance, 'userId'>): Promise<AssessmentInstance> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(assessmentInstances).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateAssessmentInstance(userId: string, id: string, data: Partial<Omit<InsertAssessmentInstance, 'userId'>>): Promise<AssessmentInstance> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(assessmentInstances)
      .set({ ...sanitized, updatedAt: new Date().toISOString() })
      .where(and(eq(assessmentInstances.id, id), eq(assessmentInstances.userId, userId)))
      .returning();
    return updated;
  }

  async completeAssessment(userId: string, id: string, overallScore: number, notes?: string): Promise<AssessmentInstance> {
    const [updated] = await db.update(assessmentInstances)
      .set({ status: "completed", overallScore, notes, completedAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
      .where(and(eq(assessmentInstances.id, id), eq(assessmentInstances.userId, userId)))
      .returning();
    return updated;
  }

  async acknowledgeAssessment(userId: string, id: string): Promise<AssessmentInstance> {
    const [updated] = await db.update(assessmentInstances)
      .set({ status: "acknowledged", acknowledgedAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
      .where(and(eq(assessmentInstances.id, id), eq(assessmentInstances.userId, userId)))
      .returning();
    return updated;
  }

  async deleteAssessmentInstance(userId: string, id: string): Promise<void> {
    await db.delete(assessmentInstances).where(
      and(eq(assessmentInstances.id, id), eq(assessmentInstances.userId, userId))
    );
  }

  // Assessment Responses
  async getAssessmentResponses(userId: string, instanceId: string): Promise<AssessmentResponse[]> {
    return db.select().from(assessmentResponses)
      .where(and(eq(assessmentResponses.userId, userId), eq(assessmentResponses.instanceId, instanceId)));
  }

  async createAssessmentResponse(userId: string, data: Omit<InsertAssessmentResponse, 'userId'>): Promise<AssessmentResponse> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(assessmentResponses).values({ ...sanitized, userId }).returning();
    return created;
  }

  async createAssessmentResponsesBatch(userId: string, responses: Omit<InsertAssessmentResponse, 'userId'>[]): Promise<AssessmentResponse[]> {
    if (responses.length === 0) return [];
    const sanitizedResponses = responses.map(r => ({ ...sanitizeData(r as any), userId }));
    const created = await db.insert(assessmentResponses).values(sanitizedResponses).returning();
    return created;
  }

  async updateAssessmentResponse(userId: string, id: string, data: Partial<Omit<InsertAssessmentResponse, 'userId'>>): Promise<AssessmentResponse> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(assessmentResponses)
      .set(sanitized)
      .where(and(eq(assessmentResponses.id, id), eq(assessmentResponses.userId, userId)))
      .returning();
    return updated;
  }

  // Gamification Badges
  async getBadges(userId: string): Promise<Badge[]> {
    return db.select().from(badges).where(eq(badges.userId, userId)).orderBy(asc(badges.sortOrder));
  }

  async getBadge(userId: string, id: string): Promise<Badge | undefined> {
    const [badge] = await db.select().from(badges)
      .where(and(eq(badges.id, id), eq(badges.userId, userId)));
    return badge;
  }

  async createBadge(userId: string, data: Omit<InsertBadge, 'userId'>): Promise<Badge> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(badges).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateBadge(userId: string, id: string, data: Partial<Omit<InsertBadge, 'userId'>>): Promise<Badge> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(badges)
      .set(sanitized)
      .where(and(eq(badges.id, id), eq(badges.userId, userId)))
      .returning();
    return updated;
  }

  async deleteBadge(userId: string, id: string): Promise<void> {
    await db.delete(badges).where(and(eq(badges.id, id), eq(badges.userId, userId)));
  }

  // Student Badges
  async getStudentBadges(userId: string, studentId: string): Promise<StudentBadge[]> {
    return db.select().from(studentBadges)
      .where(and(eq(studentBadges.userId, userId), eq(studentBadges.studentId, studentId)));
  }

  async getAllStudentBadges(userId: string): Promise<StudentBadge[]> {
    return db.select().from(studentBadges).where(eq(studentBadges.userId, userId));
  }

  async awardBadge(userId: string, data: Omit<InsertStudentBadge, 'userId'>): Promise<StudentBadge> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(studentBadges).values({ ...sanitized, userId }).returning();
    return created;
  }

  async deleteStudentBadge(userId: string, id: string): Promise<void> {
    await db.delete(studentBadges).where(and(eq(studentBadges.id, id), eq(studentBadges.userId, userId)));
  }

  // Leaderboard
  async getLeaderboard(userId: string, limit: number = 10): Promise<{ studentId: string; studentName: string; photoUrl: string | null; totalPoints: number; badgeCount: number }[]> {
    const allStudents = await db.select().from(students).where(eq(students.userId, userId));
    const allAwards = await db.select().from(studentAwards).where(eq(studentAwards.userId, userId));
    const allBadges = await db.select().from(studentBadges).where(eq(studentBadges.userId, userId));
    
    const studentStats = allStudents.map(student => {
      const studentAwardsFiltered = allAwards.filter(a => a.studentId === student.id);
      const totalPoints = studentAwardsFiltered.reduce((sum, a) => sum + (a.pointsAwarded || 0), 0);
      const badgeCount = allBadges.filter(b => b.studentId === student.id).length;
      
      return {
        studentId: student.id,
        studentName: `${student.firstName} ${student.lastName}`,
        photoUrl: student.photoUrl,
        totalPoints,
        badgeCount
      };
    });
    
    return studentStats
      .sort((a, b) => b.totalPoints - a.totalPoints)
      .slice(0, limit);
  }

  // Instructors
  async getInstructors(userId: string): Promise<Instructor[]> {
    return db.select().from(instructors).where(eq(instructors.userId, userId));
  }

  async getInstructor(userId: string, id: string): Promise<Instructor | undefined> {
    const [instructor] = await db.select().from(instructors)
      .where(and(eq(instructors.id, id), eq(instructors.userId, userId)));
    return instructor;
  }

  async getInstructorByEmail(userId: string, email: string): Promise<Instructor | undefined> {
    const [instructor] = await db.select().from(instructors)
      .where(and(eq(instructors.email, email), eq(instructors.userId, userId)));
    return instructor;
  }

  async createInstructor(userId: string, data: Omit<InsertInstructor, 'userId'>): Promise<Instructor> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(instructors).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateInstructor(userId: string, id: string, data: Partial<Omit<InsertInstructor, 'userId'>>): Promise<Instructor> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(instructors)
      .set(sanitized)
      .where(and(eq(instructors.id, id), eq(instructors.userId, userId)))
      .returning();
    return updated;
  }

  async deleteInstructor(userId: string, id: string): Promise<void> {
    await db.delete(instructors).where(and(eq(instructors.id, id), eq(instructors.userId, userId)));
  }

  // Class Plans
  async getClassPlans(userId: string): Promise<ClassPlan[]> {
    return db.select().from(classPlans).where(eq(classPlans.userId, userId));
  }

  async getClassPlan(userId: string, id: string): Promise<ClassPlan | undefined> {
    const [plan] = await db.select().from(classPlans)
      .where(and(eq(classPlans.id, id), eq(classPlans.userId, userId)));
    return plan;
  }

  async getClassPlansForInstructor(userId: string, instructorId: string): Promise<ClassPlan[]> {
    const allPlans = await db.select().from(classPlans)
      .where(and(eq(classPlans.userId, userId), eq(classPlans.isPublished, 1)));
    
    // Filter plans that target this instructor or have no target (all instructors)
    return allPlans.filter(plan => {
      if (!plan.targetInstructors || plan.targetInstructors.length === 0) {
        return true; // Plan is for all instructors
      }
      return plan.targetInstructors.includes(instructorId);
    });
  }

  async createClassPlan(userId: string, data: Omit<InsertClassPlan, 'userId'>): Promise<ClassPlan> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(classPlans).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateClassPlan(userId: string, id: string, data: Partial<Omit<InsertClassPlan, 'userId'>>): Promise<ClassPlan> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(classPlans)
      .set({ ...sanitized, updatedAt: new Date().toISOString() })
      .where(and(eq(classPlans.id, id), eq(classPlans.userId, userId)))
      .returning();
    return updated;
  }

  async deleteClassPlan(userId: string, id: string): Promise<void> {
    await db.delete(classPlans).where(and(eq(classPlans.id, id), eq(classPlans.userId, userId)));
  }

  // Instructor Messages
  async getInstructorMessages(userId: string): Promise<InstructorMessage[]> {
    return db.select().from(instructorMessages).where(eq(instructorMessages.userId, userId));
  }

  async getInstructorMessagesForInstructor(userId: string, instructorId: string): Promise<InstructorMessage[]> {
    const allMessages = await db.select().from(instructorMessages)
      .where(eq(instructorMessages.userId, userId));
    
    // Filter messages that target this instructor or have no target (all instructors)
    return allMessages.filter(msg => {
      if (!msg.targetInstructors || msg.targetInstructors.length === 0) {
        return true; // Message is for all instructors
      }
      return msg.targetInstructors.includes(instructorId);
    });
  }

  async createInstructorMessage(userId: string, data: Omit<InsertInstructorMessage, 'userId'>): Promise<InstructorMessage> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(instructorMessages).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateInstructorMessage(userId: string, id: string, data: Partial<Omit<InsertInstructorMessage, 'userId'>>): Promise<InstructorMessage> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(instructorMessages)
      .set(sanitized)
      .where(and(eq(instructorMessages.id, id), eq(instructorMessages.userId, userId)))
      .returning();
    return updated;
  }

  async deleteInstructorMessage(userId: string, id: string): Promise<void> {
    await db.delete(instructorMessages).where(and(eq(instructorMessages.id, id), eq(instructorMessages.userId, userId)));
  }

  // Task Stripe Types
  async getTaskStripeTypes(userId: string): Promise<TaskStripeType[]> {
    return db.select().from(taskStripeTypes)
      .where(eq(taskStripeTypes.userId, userId))
      .orderBy(asc(taskStripeTypes.displayOrder));
  }

  async getTaskStripeType(userId: string, id: string): Promise<TaskStripeType | undefined> {
    const [result] = await db.select().from(taskStripeTypes)
      .where(and(eq(taskStripeTypes.id, id), eq(taskStripeTypes.userId, userId)));
    return result;
  }

  async createTaskStripeType(userId: string, data: Omit<InsertTaskStripeType, 'userId'>): Promise<TaskStripeType> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(taskStripeTypes).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateTaskStripeType(userId: string, id: string, data: Partial<Omit<InsertTaskStripeType, 'userId'>>): Promise<TaskStripeType> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(taskStripeTypes)
      .set(sanitized)
      .where(and(eq(taskStripeTypes.id, id), eq(taskStripeTypes.userId, userId)))
      .returning();
    return updated;
  }

  async deleteTaskStripeType(userId: string, id: string): Promise<void> {
    await db.delete(taskStripeTypes).where(and(eq(taskStripeTypes.id, id), eq(taskStripeTypes.userId, userId)));
  }

  // Student Task Stripes
  async getStudentTaskStripes(userId: string, studentId: string): Promise<StudentTaskStripe[]> {
    return db.select().from(studentTaskStripes)
      .where(and(eq(studentTaskStripes.userId, userId), eq(studentTaskStripes.studentId, studentId)));
  }

  async getAllStudentTaskStripes(userId: string): Promise<StudentTaskStripe[]> {
    return db.select().from(studentTaskStripes).where(eq(studentTaskStripes.userId, userId));
  }

  async awardTaskStripe(userId: string, data: Omit<InsertStudentTaskStripe, 'userId'>): Promise<StudentTaskStripe> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(studentTaskStripes).values({ ...sanitized, userId }).returning();
    return created;
  }

  async deleteStudentTaskStripe(userId: string, id: string): Promise<void> {
    await db.delete(studentTaskStripes).where(and(eq(studentTaskStripes.id, id), eq(studentTaskStripes.userId, userId)));
  }

  // Grading Templates
  async getGradingTemplates(userId: string): Promise<GradingTemplate[]> {
    return db.select().from(gradingTemplates).where(eq(gradingTemplates.userId, userId)).orderBy(desc(gradingTemplates.createdAt));
  }

  async getGradingTemplate(userId: string, id: string): Promise<GradingTemplate | undefined> {
    const [result] = await db.select().from(gradingTemplates)
      .where(and(eq(gradingTemplates.id, id), eq(gradingTemplates.userId, userId)));
    return result;
  }

  async createGradingTemplate(userId: string, data: Omit<InsertGradingTemplate, 'userId'>): Promise<GradingTemplate> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(gradingTemplates).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateGradingTemplate(userId: string, id: string, data: Partial<Omit<InsertGradingTemplate, 'userId'>>): Promise<GradingTemplate> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(gradingTemplates)
      .set({ ...sanitized, updatedAt: new Date().toISOString() })
      .where(and(eq(gradingTemplates.id, id), eq(gradingTemplates.userId, userId)))
      .returning();
    return updated;
  }

  async deleteGradingTemplate(userId: string, id: string): Promise<void> {
    await db.delete(gradingTemplateCriteria).where(and(eq(gradingTemplateCriteria.templateId, id), eq(gradingTemplateCriteria.userId, userId)));
    await db.delete(gradingTemplates).where(and(eq(gradingTemplates.id, id), eq(gradingTemplates.userId, userId)));
  }

  // Grading Template Criteria
  async getGradingTemplateCriteria(userId: string, templateId: string): Promise<GradingTemplateCriteria[]> {
    return db.select().from(gradingTemplateCriteria)
      .where(and(eq(gradingTemplateCriteria.userId, userId), eq(gradingTemplateCriteria.templateId, templateId)))
      .orderBy(asc(gradingTemplateCriteria.sortOrder));
  }

  async createGradingTemplateCriteria(userId: string, data: Omit<InsertGradingTemplateCriteria, 'userId'>): Promise<GradingTemplateCriteria> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(gradingTemplateCriteria).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateGradingTemplateCriteria(userId: string, id: string, data: Partial<Omit<InsertGradingTemplateCriteria, 'userId'>>): Promise<GradingTemplateCriteria> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(gradingTemplateCriteria)
      .set(sanitized)
      .where(and(eq(gradingTemplateCriteria.id, id), eq(gradingTemplateCriteria.userId, userId)))
      .returning();
    return updated;
  }

  async deleteGradingTemplateCriteria(userId: string, id: string): Promise<void> {
    await db.delete(gradingTemplateCriteria).where(and(eq(gradingTemplateCriteria.id, id), eq(gradingTemplateCriteria.userId, userId)));
  }

  // Grading Sessions
  async getGradingSessions(userId: string): Promise<GradingSession[]> {
    return db.select().from(gradingSessions).where(eq(gradingSessions.userId, userId)).orderBy(desc(gradingSessions.date));
  }

  async getGradingSession(userId: string, id: string): Promise<GradingSession | undefined> {
    const [result] = await db.select().from(gradingSessions)
      .where(and(eq(gradingSessions.id, id), eq(gradingSessions.userId, userId)));
    return result;
  }

  async createGradingSession(userId: string, data: Omit<InsertGradingSession, 'userId'>): Promise<GradingSession> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(gradingSessions).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateGradingSession(userId: string, id: string, data: Partial<Omit<InsertGradingSession, 'userId'>>): Promise<GradingSession> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(gradingSessions)
      .set({ ...sanitized, updatedAt: new Date().toISOString() })
      .where(and(eq(gradingSessions.id, id), eq(gradingSessions.userId, userId)))
      .returning();
    return updated;
  }

  async deleteGradingSession(userId: string, id: string): Promise<void> {
    await db.delete(gradingScores).where(and(eq(gradingScores.sessionId, id), eq(gradingScores.userId, userId)));
    await db.delete(gradingSessionStudents).where(and(eq(gradingSessionStudents.sessionId, id), eq(gradingSessionStudents.userId, userId)));
    await db.delete(gradingSessions).where(and(eq(gradingSessions.id, id), eq(gradingSessions.userId, userId)));
  }

  // Grading Session Students
  async getGradingSessionStudents(userId: string, sessionId: string): Promise<GradingSessionStudent[]> {
    return db.select().from(gradingSessionStudents)
      .where(and(eq(gradingSessionStudents.userId, userId), eq(gradingSessionStudents.sessionId, sessionId)));
  }

  async getGradingSessionStudentsByStudent(userId: string, studentId: string): Promise<GradingSessionStudent[]> {
    return db.select().from(gradingSessionStudents)
      .where(and(eq(gradingSessionStudents.userId, userId), eq(gradingSessionStudents.studentId, studentId)));
  }

  async addGradingSessionStudent(userId: string, data: Omit<InsertGradingSessionStudent, 'userId'>): Promise<GradingSessionStudent> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(gradingSessionStudents).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateGradingSessionStudent(userId: string, id: string, data: Partial<Omit<InsertGradingSessionStudent, 'userId'>>): Promise<GradingSessionStudent> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(gradingSessionStudents)
      .set(sanitized)
      .where(and(eq(gradingSessionStudents.id, id), eq(gradingSessionStudents.userId, userId)))
      .returning();
    return updated;
  }

  async removeGradingSessionStudent(userId: string, id: string): Promise<void> {
    const [student] = await db.select().from(gradingSessionStudents)
      .where(and(eq(gradingSessionStudents.id, id), eq(gradingSessionStudents.userId, userId)));
    if (student) {
      await db.delete(gradingScores).where(and(eq(gradingScores.sessionStudentId, id), eq(gradingScores.userId, userId)));
    }
    await db.delete(gradingSessionStudents).where(and(eq(gradingSessionStudents.id, id), eq(gradingSessionStudents.userId, userId)));
  }

  // Grading Scores
  async getGradingScores(userId: string, sessionId: string): Promise<GradingScore[]> {
    return db.select().from(gradingScores)
      .where(and(eq(gradingScores.userId, userId), eq(gradingScores.sessionId, sessionId)));
  }

  async getGradingScoresBySessionStudent(userId: string, sessionStudentId: string): Promise<GradingScore[]> {
    return db.select().from(gradingScores)
      .where(and(eq(gradingScores.userId, userId), eq(gradingScores.sessionStudentId, sessionStudentId)));
  }

  async upsertGradingScore(userId: string, data: Omit<InsertGradingScore, 'userId'>): Promise<GradingScore> {
    const sanitized = sanitizeData(data as any);
    const existing = await db.select().from(gradingScores)
      .where(and(
        eq(gradingScores.userId, userId),
        eq(gradingScores.sessionStudentId, sanitized.sessionStudentId as string),
        eq(gradingScores.criteriaId, sanitized.criteriaId as string),
      ));
    if (existing.length > 0) {
      const [updated] = await db.update(gradingScores)
        .set({ score: sanitized.score as string, numericScore: sanitized.numericScore as number, notes: sanitized.notes as string })
        .where(eq(gradingScores.id, existing[0].id))
        .returning();
      return updated;
    }
    const [created] = await db.insert(gradingScores).values({ ...sanitized, userId }).returning();
    return created;
  }

  async deleteGradingScoresBySession(userId: string, sessionId: string): Promise<void> {
    await db.delete(gradingScores).where(and(eq(gradingScores.sessionId, sessionId), eq(gradingScores.userId, userId)));
  }

  // ========== Vault Categories ==========
  async getVaultCategories(userId: string): Promise<VaultCategory[]> {
    return db.select().from(vaultCategories)
      .where(eq(vaultCategories.userId, userId))
      .orderBy(asc(vaultCategories.sortOrder));
  }

  async createVaultCategory(userId: string, data: Omit<InsertVaultCategory, 'userId'>): Promise<VaultCategory> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(vaultCategories).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateVaultCategory(userId: string, id: string, data: Partial<Omit<InsertVaultCategory, 'userId'>>): Promise<VaultCategory> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(vaultCategories)
      .set(sanitized)
      .where(and(eq(vaultCategories.id, id), eq(vaultCategories.userId, userId)))
      .returning();
    return updated;
  }

  async deleteVaultCategory(userId: string, id: string): Promise<void> {
    await db.delete(vaultCategories).where(and(eq(vaultCategories.id, id), eq(vaultCategories.userId, userId)));
  }

  // ========== Vault Documents ==========
  async getVaultDocuments(userId: string): Promise<VaultDocument[]> {
    return db.select().from(vaultDocuments)
      .where(and(eq(vaultDocuments.userId, userId), eq(vaultDocuments.isArchived, 0)))
      .orderBy(desc(vaultDocuments.updatedAt));
  }

  async getVaultDocument(userId: string, id: string): Promise<VaultDocument | undefined> {
    const [doc] = await db.select().from(vaultDocuments)
      .where(and(eq(vaultDocuments.id, id), eq(vaultDocuments.userId, userId)));
    return doc;
  }

  async createVaultDocument(userId: string, data: Omit<InsertVaultDocument, 'userId'>): Promise<VaultDocument> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(vaultDocuments).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateVaultDocument(userId: string, id: string, data: Partial<Omit<InsertVaultDocument, 'userId'>>): Promise<VaultDocument> {
    const sanitized = sanitizeData(data as any);
    const now = new Date().toISOString();
    const [updated] = await db.update(vaultDocuments)
      .set({ ...sanitized, updatedAt: now })
      .where(and(eq(vaultDocuments.id, id), eq(vaultDocuments.userId, userId)))
      .returning();
    return updated;
  }

  async archiveVaultDocument(userId: string, id: string): Promise<void> {
    await db.update(vaultDocuments)
      .set({ isArchived: 1, updatedAt: new Date().toISOString() })
      .where(and(eq(vaultDocuments.id, id), eq(vaultDocuments.userId, userId)));
  }

  // ========== Vault Document Versions ==========
  async getVaultDocumentVersions(userId: string, documentId: string): Promise<VaultDocumentVersion[]> {
    return db.select().from(vaultDocumentVersions)
      .where(and(eq(vaultDocumentVersions.userId, userId), eq(vaultDocumentVersions.documentId, documentId)))
      .orderBy(desc(vaultDocumentVersions.uploadedAt));
  }

  async getCurrentVaultVersion(userId: string, documentId: string): Promise<VaultDocumentVersion | undefined> {
    const [version] = await db.select().from(vaultDocumentVersions)
      .where(and(
        eq(vaultDocumentVersions.userId, userId),
        eq(vaultDocumentVersions.documentId, documentId),
        eq(vaultDocumentVersions.isCurrent, 1)
      ));
    return version;
  }

  async createVaultDocumentVersion(userId: string, data: Omit<InsertVaultDocumentVersion, 'userId'>): Promise<VaultDocumentVersion> {
    const sanitized = sanitizeData(data as any);
    await db.update(vaultDocumentVersions)
      .set({ isCurrent: 0 })
      .where(and(
        eq(vaultDocumentVersions.userId, userId),
        eq(vaultDocumentVersions.documentId, sanitized.documentId as string)
      ));
    const [created] = await db.insert(vaultDocumentVersions).values({ ...sanitized, userId, isCurrent: 1 }).returning();
    await db.update(vaultDocuments)
      .set({ updatedAt: new Date().toISOString() })
      .where(and(eq(vaultDocuments.id, sanitized.documentId as string), eq(vaultDocuments.userId, userId)));
    return created;
  }

  // ========== Vault Document Locations ==========
  async getVaultDocumentLocations(userId: string, documentId: string): Promise<VaultDocumentLocation[]> {
    return db.select().from(vaultDocumentLocations)
      .where(and(eq(vaultDocumentLocations.userId, userId), eq(vaultDocumentLocations.documentId, documentId)));
  }

  async setVaultDocumentLocations(userId: string, documentId: string, locationIds: string[]): Promise<void> {
    await db.delete(vaultDocumentLocations)
      .where(and(eq(vaultDocumentLocations.userId, userId), eq(vaultDocumentLocations.documentId, documentId)));
    if (locationIds.length > 0) {
      await db.insert(vaultDocumentLocations).values(
        locationIds.map(locationId => ({ userId, documentId, locationId }))
      );
    }
  }

  // ========== Vault Acknowledgements ==========
  async getVaultAcknowledgements(userId: string): Promise<VaultAcknowledgement[]> {
    return db.select().from(vaultAcknowledgements)
      .where(eq(vaultAcknowledgements.userId, userId));
  }

  async getVaultAcknowledgementsByStaff(userId: string, staffId: string): Promise<VaultAcknowledgement[]> {
    return db.select().from(vaultAcknowledgements)
      .where(and(eq(vaultAcknowledgements.userId, userId), eq(vaultAcknowledgements.staffId, staffId)));
  }

  async createVaultAcknowledgement(userId: string, data: Omit<InsertVaultAcknowledgement, 'userId'>): Promise<VaultAcknowledgement> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(vaultAcknowledgements).values({ ...sanitized, userId }).returning();
    return created;
  }

  // ========== Pipeline Stages ==========
  async getPipelineStages(userId: string): Promise<PipelineStage[]> {
    return db.select().from(pipelineStages)
      .where(eq(pipelineStages.userId, userId))
      .orderBy(asc(pipelineStages.sortOrder));
  }

  async createPipelineStage(userId: string, data: Omit<InsertPipelineStage, 'userId'>): Promise<PipelineStage> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(pipelineStages).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updatePipelineStage(userId: string, id: string, data: Partial<Omit<InsertPipelineStage, 'userId'>>): Promise<PipelineStage> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(pipelineStages)
      .set(sanitized)
      .where(and(eq(pipelineStages.id, id), eq(pipelineStages.userId, userId)))
      .returning();
    return updated;
  }

  async deletePipelineStage(userId: string, id: string): Promise<void> {
    await db.delete(pipelineStages)
      .where(and(eq(pipelineStages.id, id), eq(pipelineStages.userId, userId)));
  }

  async seedDefaultPipelineStages(userId: string): Promise<PipelineStage[]> {
    const existing = await this.getPipelineStages(userId);
    if (existing.length > 0) return existing;
    const defaults = [
      { key: "NEW_LEAD", label: "New Lead", sortOrder: 0, isActive: 1 },
      { key: "CONTACTED", label: "Contacted", sortOrder: 1, isActive: 1 },
      { key: "TRIAL_BOOKED", label: "Trial Booked", sortOrder: 2, isActive: 1 },
      { key: "TRIAL_ATTENDED", label: "Trial Attended", sortOrder: 3, isActive: 1 },
      { key: "FOLLOW_UP", label: "Follow-Up", sortOrder: 4, isActive: 1 },
      { key: "ENROLLED", label: "Enrolled", sortOrder: 5, isActive: 1 },
      { key: "LOST", label: "Lost", sortOrder: 6, isActive: 1 },
    ];
    const created: PipelineStage[] = [];
    for (const s of defaults) {
      const [stage] = await db.insert(pipelineStages).values({ ...s, userId }).returning();
      created.push(stage);
    }
    return created;
  }

  // ========== Trial Types ==========
  async getTrialTypes(userId: string): Promise<TrialType[]> {
    return db.select().from(trialTypes)
      .where(eq(trialTypes.userId, userId))
      .orderBy(asc(trialTypes.sortOrder));
  }

  async createTrialType(userId: string, data: Omit<InsertTrialType, 'userId'>): Promise<TrialType> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(trialTypes).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateTrialType(userId: string, id: string, data: Partial<Omit<InsertTrialType, 'userId'>>): Promise<TrialType> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(trialTypes)
      .set(sanitized)
      .where(and(eq(trialTypes.id, id), eq(trialTypes.userId, userId)))
      .returning();
    return updated;
  }

  async deleteTrialType(userId: string, id: string): Promise<void> {
    await db.update(trialTypes)
      .set({ isActive: 0 })
      .where(and(eq(trialTypes.id, id), eq(trialTypes.userId, userId)));
  }

  async seedDefaultTrialTypes(userId: string): Promise<TrialType[]> {
    const existing = await this.getTrialTypes(userId);
    if (existing.length > 0) return existing;
    const defaults = [
      { name: "Free Trial Class", trialKind: "FREE", durationMode: "ONE_CLASS", sortOrder: 0, isActive: 1 },
      { name: "Paid Trial (1 Week)", trialKind: "PAID", price: "10.00", durationMode: "DAYS", durationValue: 7, sortOrder: 1, isActive: 1 },
    ];
    const created: TrialType[] = [];
    for (const t of defaults) {
      const [tt] = await db.insert(trialTypes).values({ ...t, userId }).returning();
      created.push(tt);
    }
    return created;
  }

  // ========== Prospects ==========
  async getProspects(userId: string): Promise<Prospect[]> {
    return db.select().from(prospects)
      .where(eq(prospects.userId, userId))
      .orderBy(desc(prospects.createdAt));
  }

  async getProspect(userId: string, id: string): Promise<Prospect | undefined> {
    const [prospect] = await db.select().from(prospects)
      .where(and(eq(prospects.id, id), eq(prospects.userId, userId)));
    return prospect;
  }

  async createProspect(userId: string, data: Omit<InsertProspect, 'userId'>): Promise<Prospect> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(prospects).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateProspect(userId: string, id: string, data: Partial<Omit<InsertProspect, 'userId'>>): Promise<Prospect> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(prospects)
      .set({ ...sanitized, updatedAt: new Date().toISOString() })
      .where(and(eq(prospects.id, id), eq(prospects.userId, userId)))
      .returning();
    return updated;
  }

  async deleteProspect(userId: string, id: string): Promise<void> {
    await db.update(prospects)
      .set({ status: "ARCHIVED" })
      .where(and(eq(prospects.id, id), eq(prospects.userId, userId)));
  }

  // ========== Trial Bookings ==========
  async getTrialBookings(userId: string): Promise<TrialBooking[]> {
    return db.select().from(trialBookings)
      .where(eq(trialBookings.userId, userId))
      .orderBy(desc(trialBookings.startAt));
  }

  async getTrialBookingsByProspect(userId: string, prospectId: string): Promise<TrialBooking[]> {
    return db.select().from(trialBookings)
      .where(and(eq(trialBookings.userId, userId), eq(trialBookings.prospectId, prospectId)))
      .orderBy(desc(trialBookings.startAt));
  }

  async createTrialBooking(userId: string, data: Omit<InsertTrialBooking, 'userId'>): Promise<TrialBooking> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(trialBookings).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateTrialBooking(userId: string, id: string, data: Partial<Omit<InsertTrialBooking, 'userId'>>): Promise<TrialBooking> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(trialBookings)
      .set({ ...sanitized, updatedAt: new Date().toISOString() })
      .where(and(eq(trialBookings.id, id), eq(trialBookings.userId, userId)))
      .returning();
    return updated;
  }

  async deleteTrialBooking(userId: string, id: string): Promise<void> {
    await db.delete(trialBookings)
      .where(and(eq(trialBookings.id, id), eq(trialBookings.userId, userId)));
  }

  // ========== Prospect Outcomes ==========
  async getProspectOutcomes(userId: string, prospectId: string): Promise<ProspectOutcome[]> {
    return db.select().from(prospectOutcomes)
      .where(and(eq(prospectOutcomes.userId, userId), eq(prospectOutcomes.prospectId, prospectId)))
      .orderBy(desc(prospectOutcomes.createdAt));
  }

  async createProspectOutcome(userId: string, data: Omit<InsertProspectOutcome, 'userId'>): Promise<ProspectOutcome> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(prospectOutcomes).values({ ...sanitized, userId }).returning();
    return created;
  }

  // ========== Prospect Conversion ==========
  async convertProspectToStudent(userId: string, prospectId: string, studentData: Omit<InsertStudent, 'userId'>): Promise<Student> {
    const sanitized = sanitizeData(studentData as any);
    const [student] = await db.insert(students).values({
      ...sanitized,
      userId,
      convertedFromProspectId: prospectId,
    }).returning();
    await db.update(prospects)
      .set({ stage: "ENROLLED", status: "CONVERTED", updatedAt: new Date().toISOString() })
      .where(and(eq(prospects.id, prospectId), eq(prospects.userId, userId)));
    return student;
  }

  async convertStudentToProspect(userId: string, studentId: string, prospectData: Omit<InsertProspect, 'userId'>): Promise<Prospect> {
    const [student] = await db.select().from(students).where(and(eq(students.id, studentId), eq(students.userId, userId)));
    if (!student) throw new Error("Student not found");

    return await db.transaction(async (tx) => {
      const [prospect] = await tx.insert(prospects).values({
        firstName: student.firstName,
        lastName: student.lastName,
        email: student.email || "",
        phone: student.phone || "",
        ageGroup: prospectData.ageGroup || "ADULTS",
        leadSource: "CONVERTED_FROM_STUDENT",
        notes: `Converted from student. Previous rank: ${student.rank || "N/A"}. Enrolment: ${student.enrollmentNumber || "N/A"}.`,
        userId,
        stage: "NEW_LEAD",
        status: "ACTIVE",
      }).returning();
      await tx.delete(students).where(and(eq(students.id, studentId), eq(students.userId, userId)));
      return prospect;
    });
  }

  // ========== Class Booking System ==========
  
  async getClassBookingSettings(userId: string, classId: string): Promise<ClassBookingSettings | undefined> {
    const [settings] = await db.select().from(classBookingSettings).where(
      and(eq(classBookingSettings.userId, userId), eq(classBookingSettings.classId, classId))
    );
    return settings;
  }

  async getAllClassBookingSettings(userId: string): Promise<ClassBookingSettings[]> {
    return db.select().from(classBookingSettings).where(eq(classBookingSettings.userId, userId));
  }

  async upsertClassBookingSettings(userId: string, classId: string, data: Partial<Omit<InsertClassBookingSettings, 'userId' | 'classId'>>): Promise<ClassBookingSettings> {
    const existing = await this.getClassBookingSettings(userId, classId);
    if (existing) {
      const [updated] = await db.update(classBookingSettings).set(data).where(
        and(eq(classBookingSettings.userId, userId), eq(classBookingSettings.classId, classId))
      ).returning();
      return updated;
    }
    const [created] = await db.insert(classBookingSettings).values({ ...data, userId, classId }).returning();
    return created;
  }

  async getOrCreateSessionInstance(userId: string, classId: string, sessionDate: string, startTime: string, endTime: string): Promise<ClassSessionInstance> {
    const [existing] = await db.select().from(classSessionInstances).where(
      and(
        eq(classSessionInstances.userId, userId),
        eq(classSessionInstances.classId, classId),
        eq(classSessionInstances.sessionDate, sessionDate)
      )
    );
    if (existing) return existing;
    const [created] = await db.insert(classSessionInstances).values({
      userId, classId, sessionDate, startTime, endTime
    }).returning();
    return created;
  }

  async getSessionInstances(userId: string, classId: string, fromDate?: string, toDate?: string): Promise<ClassSessionInstance[]> {
    let query = db.select().from(classSessionInstances).where(
      and(
        eq(classSessionInstances.userId, userId),
        eq(classSessionInstances.classId, classId),
        ...(fromDate ? [gte(classSessionInstances.sessionDate, fromDate)] : []),
        ...(toDate ? [lte(classSessionInstances.sessionDate, toDate)] : [])
      )
    );
    return query;
  }

  async getSessionInstance(userId: string, sessionInstanceId: string): Promise<ClassSessionInstance | undefined> {
    const [instance] = await db.select().from(classSessionInstances).where(
      and(eq(classSessionInstances.id, sessionInstanceId), eq(classSessionInstances.userId, userId))
    );
    return instance;
  }

  async updateSessionInstance(userId: string, id: string, data: Partial<Omit<InsertClassSessionInstance, 'userId'>>): Promise<ClassSessionInstance> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(classSessionInstances).set(sanitized).where(
      and(eq(classSessionInstances.id, id), eq(classSessionInstances.userId, userId))
    ).returning();
    return updated;
  }

  async getSessionBookingsCount(sessionInstanceId: string): Promise<number> {
    const bookings = await db.select().from(classBookings).where(
      and(eq(classBookings.sessionInstanceId, sessionInstanceId), eq(classBookings.status, "booked"))
    );
    return bookings.length;
  }

  async getSessionBookings(userId: string, sessionInstanceId: string): Promise<ClassBooking[]> {
    return db.select().from(classBookings).where(
      and(eq(classBookings.userId, userId), eq(classBookings.sessionInstanceId, sessionInstanceId))
    );
  }

  async getStudentBookings(userId: string, studentId: string): Promise<(ClassBooking & { session?: ClassSessionInstance })[]> {
    const bookings = await db.select().from(classBookings).where(
      and(eq(classBookings.userId, userId), eq(classBookings.studentId, studentId))
    );
    const results: (ClassBooking & { session?: ClassSessionInstance })[] = [];
    for (const booking of bookings) {
      const [session] = await db.select().from(classSessionInstances).where(eq(classSessionInstances.id, booking.sessionInstanceId));
      results.push({ ...booking, session });
    }
    return results;
  }

  async createBooking(userId: string, data: Omit<InsertClassBooking, 'userId'>): Promise<ClassBooking> {
    const [created] = await db.insert(classBookings).values({ ...data, userId }).returning();
    return created;
  }

  async cancelBooking(userId: string, bookingId: string): Promise<ClassBooking> {
    const [updated] = await db.update(classBookings).set({
      status: "cancelled",
      cancelledAt: new Date().toISOString()
    }).where(
      and(eq(classBookings.id, bookingId), eq(classBookings.userId, userId))
    ).returning();
    return updated;
  }

  async getBooking(userId: string, bookingId: string): Promise<ClassBooking | undefined> {
    const [booking] = await db.select().from(classBookings).where(
      and(eq(classBookings.id, bookingId), eq(classBookings.userId, userId))
    );
    return booking;
  }

  async getSessionWaitlist(userId: string, sessionInstanceId: string): Promise<ClassWaitlistEntry[]> {
    return db.select().from(classWaitlist).where(
      and(
        eq(classWaitlist.userId, userId),
        eq(classWaitlist.sessionInstanceId, sessionInstanceId),
        eq(classWaitlist.status, "waiting")
      )
    ).orderBy(asc(classWaitlist.position));
  }

  async joinWaitlist(userId: string, data: Omit<InsertClassWaitlist, 'userId'>): Promise<ClassWaitlistEntry> {
    const [created] = await db.insert(classWaitlist).values({ ...data, userId }).returning();
    return created;
  }

  async getNextWaitlistPosition(sessionInstanceId: string): Promise<number> {
    const entries = await db.select().from(classWaitlist).where(
      eq(classWaitlist.sessionInstanceId, sessionInstanceId)
    );
    return entries.length + 1;
  }

  async promoteWaitlistEntry(userId: string, waitlistId: string): Promise<{ booking: ClassBooking; waitlistEntry: ClassWaitlistEntry } | null> {
    const [entry] = await db.select().from(classWaitlist).where(
      and(eq(classWaitlist.id, waitlistId), eq(classWaitlist.userId, userId), eq(classWaitlist.status, "waiting"))
    );
    if (!entry) return null;
    const booking = await this.createBooking(userId, {
      sessionInstanceId: entry.sessionInstanceId,
      studentId: entry.studentId,
      status: "booked",
      source: "waitlist",
    });
    const [updatedEntry] = await db.update(classWaitlist).set({
      status: "promoted",
      promotedToBookingId: booking.id,
    }).where(eq(classWaitlist.id, waitlistId)).returning();
    return { booking, waitlistEntry: updatedEntry };
  }

  async removeWaitlistEntry(userId: string, waitlistId: string): Promise<void> {
    await db.update(classWaitlist).set({ status: "removed" }).where(
      and(eq(classWaitlist.id, waitlistId), eq(classWaitlist.userId, userId))
    );
  }

  async getStudentWaitlistEntries(userId: string, studentId: string): Promise<(ClassWaitlistEntry & { session?: ClassSessionInstance })[]> {
    const entries = await db.select().from(classWaitlist).where(
      and(eq(classWaitlist.userId, userId), eq(classWaitlist.studentId, studentId), eq(classWaitlist.status, "waiting"))
    );
    const results: (ClassWaitlistEntry & { session?: ClassSessionInstance })[] = [];
    for (const entry of entries) {
      const [session] = await db.select().from(classSessionInstances).where(eq(classSessionInstances.id, entry.sessionInstanceId));
      results.push({ ...entry, session });
    }
    return results;
  }

  async autoPromoteWaitlist(userId: string, sessionInstanceId: string, capacity: number): Promise<{ booking: ClassBooking; waitlistEntry: ClassWaitlistEntry } | null> {
    const bookedCount = await this.getSessionBookingsCount(sessionInstanceId);
    if (bookedCount >= capacity) return null;
    const waitlist = await this.getSessionWaitlist(userId, sessionInstanceId);
    if (waitlist.length === 0) return null;
    return this.promoteWaitlistEntry(userId, waitlist[0].id);
  }

  // ========== Booking Forms ==========

  async getBookingForms(userId: string): Promise<BookingForm[]> {
    return db.select().from(bookingForms).where(eq(bookingForms.userId, userId));
  }

  async getBookingForm(userId: string, formId: string): Promise<BookingForm | undefined> {
    const [form] = await db.select().from(bookingForms).where(
      and(eq(bookingForms.id, formId), eq(bookingForms.userId, userId))
    );
    return form;
  }

  async createBookingForm(userId: string, data: Omit<InsertBookingForm, 'userId'>): Promise<BookingForm> {
    const [created] = await db.insert(bookingForms).values({ ...data, userId }).returning();
    return created;
  }

  async updateBookingForm(userId: string, formId: string, data: Partial<Omit<InsertBookingForm, 'userId'>>): Promise<BookingForm> {
    const [updated] = await db.update(bookingForms).set(data).where(
      and(eq(bookingForms.id, formId), eq(bookingForms.userId, userId))
    ).returning();
    return updated;
  }

  async getBookingFormVersions(userId: string, formId: string): Promise<BookingFormVersion[]> {
    return db.select().from(bookingFormVersions).where(
      and(eq(bookingFormVersions.userId, userId), eq(bookingFormVersions.formId, formId))
    ).orderBy(desc(bookingFormVersions.versionNumber));
  }

  async getLatestBookingFormVersion(userId: string, formId: string): Promise<BookingFormVersion | undefined> {
    const versions = await this.getBookingFormVersions(userId, formId);
    return versions[0];
  }

  async createBookingFormVersion(userId: string, data: Omit<InsertBookingFormVersion, 'userId'>): Promise<BookingFormVersion> {
    const existing = await this.getBookingFormVersions(userId, data.formId);
    const nextVersion = existing.length > 0 ? (existing[0].versionNumber + 1) : 1;
    const [created] = await db.insert(bookingFormVersions).values({
      ...data, userId, versionNumber: nextVersion
    }).returning();
    return created;
  }

  async createBookingFormResponse(userId: string, data: Omit<InsertBookingFormResponse, 'userId'>): Promise<BookingFormResponse> {
    const [created] = await db.insert(bookingFormResponses).values({ ...data, userId }).returning();
    return created;
  }

  async getBookingFormResponse(userId: string, responseId: string): Promise<BookingFormResponse | undefined> {
    const [response] = await db.select().from(bookingFormResponses).where(
      and(eq(bookingFormResponses.id, responseId), eq(bookingFormResponses.userId, userId))
    );
    return response;
  }

  async getBookingFormResponseByBooking(userId: string, bookingId: string): Promise<BookingFormResponse | undefined> {
    const [response] = await db.select().from(bookingFormResponses).where(
      and(eq(bookingFormResponses.userId, userId), eq(bookingFormResponses.bookingId, bookingId))
    );
    return response;
  }

  // ========== Student Eligibility for Booking ==========
  
  // ========== Finance Categories ==========

  async getFinanceCategories(userId: string): Promise<FinanceCategory[]> {
    return db.select().from(financeCategories)
      .where(eq(financeCategories.userId, userId))
      .orderBy(asc(financeCategories.type), asc(financeCategories.name));
  }

  async getFinanceCategory(userId: string, id: string): Promise<FinanceCategory | undefined> {
    const [cat] = await db.select().from(financeCategories)
      .where(and(eq(financeCategories.id, id), eq(financeCategories.userId, userId)));
    return cat;
  }

  async createFinanceCategory(userId: string, data: Omit<InsertFinanceCategory, 'userId'>): Promise<FinanceCategory> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(financeCategories).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateFinanceCategory(userId: string, id: string, data: Partial<Omit<InsertFinanceCategory, 'userId'>>): Promise<FinanceCategory> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(financeCategories)
      .set({ ...sanitized, updatedAt: new Date().toISOString() })
      .where(and(eq(financeCategories.id, id), eq(financeCategories.userId, userId)))
      .returning();
    return updated;
  }

  async deleteFinanceCategory(userId: string, id: string): Promise<void> {
    await db.update(financeCategories)
      .set({ isArchived: 1, updatedAt: new Date().toISOString() })
      .where(and(eq(financeCategories.id, id), eq(financeCategories.userId, userId)));
  }

  async seedDefaultFinanceCategories(userId: string): Promise<FinanceCategory[]> {
    const existing = await this.getFinanceCategories(userId);
    if (existing.length > 0) return existing;

    const defaults = [
      { type: 'income', name: 'Membership Fees' },
      { type: 'income', name: 'Grading Fees' },
      { type: 'income', name: 'Merchandise Sales' },
      { type: 'income', name: 'Event Income' },
      { type: 'income', name: 'Private Lessons' },
      { type: 'income', name: 'Other Income' },
      { type: 'expense', name: 'Rent' },
      { type: 'expense', name: 'Utilities' },
      { type: 'expense', name: 'Insurance' },
      { type: 'expense', name: 'Equipment' },
      { type: 'expense', name: 'Marketing' },
      { type: 'expense', name: 'Staff Wages' },
      { type: 'expense', name: 'Supplies' },
      { type: 'expense', name: 'Other Expenses' },
    ];

    const created = await db.insert(financeCategories)
      .values(defaults.map(d => ({ ...d, userId, isDefault: 1 })))
      .returning();
    return created;
  }

  // ========== Finance Transactions ==========

  async getFinanceTransactions(userId: string, filters?: { type?: string; categoryId?: string; locationId?: string; startDate?: string; endDate?: string }): Promise<FinanceTransaction[]> {
    const conditions = [eq(financeTransactions.userId, userId)];
    if (filters?.type) conditions.push(eq(financeTransactions.type, filters.type));
    if (filters?.categoryId) conditions.push(eq(financeTransactions.categoryId, filters.categoryId));
    if (filters?.locationId) conditions.push(eq(financeTransactions.locationId, filters.locationId));
    if (filters?.startDate) conditions.push(gte(financeTransactions.date, filters.startDate));
    if (filters?.endDate) conditions.push(lte(financeTransactions.date, filters.endDate));

    return db.select().from(financeTransactions)
      .where(and(...conditions))
      .orderBy(desc(financeTransactions.date));
  }

  async getFinanceTransaction(userId: string, id: string): Promise<FinanceTransaction | undefined> {
    const [txn] = await db.select().from(financeTransactions)
      .where(and(eq(financeTransactions.id, id), eq(financeTransactions.userId, userId)));
    return txn;
  }

  async createFinanceTransaction(userId: string, data: Omit<InsertFinanceTransaction, 'userId'>): Promise<FinanceTransaction> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(financeTransactions).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateFinanceTransaction(userId: string, id: string, data: Partial<Omit<InsertFinanceTransaction, 'userId'>>): Promise<FinanceTransaction> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(financeTransactions)
      .set({ ...sanitized, updatedAt: new Date().toISOString() })
      .where(and(eq(financeTransactions.id, id), eq(financeTransactions.userId, userId)))
      .returning();
    return updated;
  }

  async deleteFinanceTransaction(userId: string, id: string): Promise<void> {
    await db.delete(financeTransactions)
      .where(and(eq(financeTransactions.id, id), eq(financeTransactions.userId, userId)));
  }

  // ========== Finance Recurring Rules ==========

  async getFinanceRecurringRules(userId: string): Promise<FinanceRecurringRule[]> {
    return db.select().from(financeRecurringRules)
      .where(eq(financeRecurringRules.userId, userId))
      .orderBy(desc(financeRecurringRules.createdAt));
  }

  async getFinanceRecurringRule(userId: string, id: string): Promise<FinanceRecurringRule | undefined> {
    const [rule] = await db.select().from(financeRecurringRules)
      .where(and(eq(financeRecurringRules.id, id), eq(financeRecurringRules.userId, userId)));
    return rule;
  }

  async createFinanceRecurringRule(userId: string, data: Omit<InsertFinanceRecurringRule, 'userId'>): Promise<FinanceRecurringRule> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(financeRecurringRules).values({ ...sanitized, userId }).returning();
    return created;
  }

  async updateFinanceRecurringRule(userId: string, id: string, data: Partial<Omit<InsertFinanceRecurringRule, 'userId'>>): Promise<FinanceRecurringRule> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(financeRecurringRules)
      .set({ ...sanitized, updatedAt: new Date().toISOString() })
      .where(and(eq(financeRecurringRules.id, id), eq(financeRecurringRules.userId, userId)))
      .returning();
    return updated;
  }

  async deleteFinanceRecurringRule(userId: string, id: string): Promise<void> {
    await db.update(financeRecurringRules)
      .set({ isActive: 0, updatedAt: new Date().toISOString() })
      .where(and(eq(financeRecurringRules.id, id), eq(financeRecurringRules.userId, userId)));
  }

  async getDueRecurringRules(date: string): Promise<FinanceRecurringRule[]> {
    return db.select().from(financeRecurringRules)
      .where(and(
        eq(financeRecurringRules.isActive, 1),
        lte(financeRecurringRules.nextRunDate, date)
      ));
  }

  async getStudentEligibleClasses(userId: string, studentId: string): Promise<string[]> {
    const studentProgs = await db.select().from(studentProgrammes).where(
      and(
        eq(studentProgrammes.userId, userId),
        eq(studentProgrammes.studentId, studentId),
        eq(studentProgrammes.status, "active")
      )
    );
    if (studentProgs.length === 0) return [];
    const progIds = studentProgs.map(sp => sp.programmeId);
    const classProgs = await db.select().from(classProgrammes).where(
      and(
        eq(classProgrammes.userId, userId),
        inArray(classProgrammes.programmeId, progIds)
      )
    );
    return [...new Set(classProgs.map(cp => cp.classId))];
  }

  // Calendar Events
  async getCalendarEvents(userId: string): Promise<CalendarEvent[]> {
    return db.select().from(calendarEvents).where(eq(calendarEvents.userId, userId)).orderBy(asc(calendarEvents.date));
  }

  async getCalendarEvent(userId: string, id: string): Promise<CalendarEvent | undefined> {
    const [event] = await db.select().from(calendarEvents).where(and(eq(calendarEvents.id, id), eq(calendarEvents.userId, userId)));
    return event;
  }

  async createCalendarEvent(userId: string, data: Omit<InsertCalendarEvent, 'userId'>): Promise<CalendarEvent> {
    const [event] = await db.insert(calendarEvents).values({ ...data, userId }).returning();
    return event;
  }

  async updateCalendarEvent(userId: string, id: string, data: Partial<Omit<InsertCalendarEvent, 'userId'>>): Promise<CalendarEvent> {
    const [event] = await db.update(calendarEvents).set({ ...data, updatedAt: new Date().toISOString() }).where(and(eq(calendarEvents.id, id), eq(calendarEvents.userId, userId))).returning();
    return event;
  }

  async deleteCalendarEvent(userId: string, id: string): Promise<void> {
    await db.delete(calendarEvents).where(and(eq(calendarEvents.id, id), eq(calendarEvents.userId, userId)));
  }

  // Class Log Templates
  async getClassLogTemplates(userId: string): Promise<ClassLogTemplate[]> {
    return db.select().from(classLogTemplates).where(eq(classLogTemplates.userId, userId));
  }

  async createClassLogTemplate(userId: string, data: Omit<InsertClassLogTemplate, 'userId'>): Promise<ClassLogTemplate> {
    const [template] = await db.insert(classLogTemplates).values({ ...data, userId }).returning();
    return template;
  }

  async updateClassLogTemplate(userId: string, id: string, data: Partial<InsertClassLogTemplate>): Promise<ClassLogTemplate> {
    const { userId: _, ...rest } = data as any;
    const [template] = await db.update(classLogTemplates).set(rest).where(and(eq(classLogTemplates.id, id), eq(classLogTemplates.userId, userId))).returning();
    return template;
  }

  async deleteClassLogTemplate(userId: string, id: string): Promise<void> {
    await db.delete(classLogTemplateFields).where(
      sql`${classLogTemplateFields.templateId} = ${id}`
    );
    await db.delete(classLogTemplates).where(and(eq(classLogTemplates.id, id), eq(classLogTemplates.userId, userId)));
  }

  // Class Log Template Fields
  async getClassLogTemplateFields(templateId: string): Promise<ClassLogTemplateField[]> {
    return db.select().from(classLogTemplateFields).where(eq(classLogTemplateFields.templateId, templateId)).orderBy(asc(classLogTemplateFields.sortOrder));
  }

  async createClassLogTemplateField(data: InsertClassLogTemplateField): Promise<ClassLogTemplateField> {
    const [field] = await db.insert(classLogTemplateFields).values(data).returning();
    return field;
  }

  async updateClassLogTemplateField(id: string, data: Partial<InsertClassLogTemplateField>): Promise<ClassLogTemplateField> {
    const [field] = await db.update(classLogTemplateFields).set(data).where(eq(classLogTemplateFields.id, id)).returning();
    return field;
  }

  async deleteClassLogTemplateField(id: string): Promise<void> {
    await db.delete(classLogTemplateFields).where(eq(classLogTemplateFields.id, id));
  }

  // Class Log Entries
  async getClassLogEntries(userId: string, classId?: string, sessionDate?: string): Promise<ClassLogEntry[]> {
    const conditions = [eq(classLogEntries.userId, userId)];
    if (classId) conditions.push(eq(classLogEntries.classId, classId));
    if (sessionDate) conditions.push(eq(classLogEntries.sessionDate, sessionDate));
    return db.select().from(classLogEntries).where(and(...conditions)).orderBy(desc(classLogEntries.submittedAt));
  }

  async createClassLogEntry(data: InsertClassLogEntry): Promise<ClassLogEntry> {
    const [entry] = await db.insert(classLogEntries).values(data).returning();
    return entry;
  }

  async getClassLogEntry(id: string): Promise<ClassLogEntry | undefined> {
    const [entry] = await db.select().from(classLogEntries).where(eq(classLogEntries.id, id));
    return entry;
  }

  // Timesheets
  async getTimesheets(userId: string): Promise<Timesheet[]> {
    return db.select().from(timesheets)
      .where(eq(timesheets.userId, userId))
      .orderBy(desc(timesheets.createdAt));
  }

  async getTimesheet(userId: string, id: string): Promise<Timesheet | undefined> {
    const [ts] = await db.select().from(timesheets)
      .where(and(eq(timesheets.id, id), eq(timesheets.userId, userId)));
    return ts;
  }

  async createTimesheet(userId: string, data: Omit<InsertTimesheet, 'userId'>): Promise<Timesheet> {
    const [ts] = await db.insert(timesheets).values({ ...data, userId }).returning();
    return ts;
  }

  async updateTimesheet(userId: string, id: string, data: Partial<Omit<InsertTimesheet, 'userId'>>): Promise<Timesheet> {
    const [ts] = await db.update(timesheets).set(data)
      .where(and(eq(timesheets.id, id), eq(timesheets.userId, userId)))
      .returning();
    return ts;
  }

  async deleteTimesheet(userId: string, id: string): Promise<void> {
    await db.delete(timesheetEntries).where(and(eq(timesheetEntries.timesheetId, id), eq(timesheetEntries.userId, userId)));
    await db.delete(timesheets).where(and(eq(timesheets.id, id), eq(timesheets.userId, userId)));
  }

  async getTimesheetEntries(userId: string, timesheetId: string): Promise<TimesheetEntry[]> {
    return db.select().from(timesheetEntries)
      .where(and(eq(timesheetEntries.userId, userId), eq(timesheetEntries.timesheetId, timesheetId)))
      .orderBy(asc(timesheetEntries.date), asc(timesheetEntries.startTime));
  }

  async getTimesheetEntry(userId: string, id: string): Promise<TimesheetEntry | undefined> {
    const [entry] = await db.select().from(timesheetEntries)
      .where(and(eq(timesheetEntries.id, id), eq(timesheetEntries.userId, userId)));
    return entry;
  }

  async createTimesheetEntry(userId: string, data: Omit<InsertTimesheetEntry, 'userId'>): Promise<TimesheetEntry> {
    const [entry] = await db.insert(timesheetEntries).values({ ...data, userId }).returning();
    return entry;
  }

  async updateTimesheetEntry(userId: string, id: string, data: Partial<Omit<InsertTimesheetEntry, 'userId'>>): Promise<TimesheetEntry> {
    const [entry] = await db.update(timesheetEntries).set(data)
      .where(and(eq(timesheetEntries.id, id), eq(timesheetEntries.userId, userId)))
      .returning();
    return entry;
  }

  async deleteTimesheetEntry(userId: string, id: string): Promise<void> {
    await db.delete(timesheetEntries).where(and(eq(timesheetEntries.id, id), eq(timesheetEntries.userId, userId)));
  }

  async deleteTimesheetEntriesByTimesheet(userId: string, timesheetId: string): Promise<void> {
    await db.delete(timesheetEntries).where(and(eq(timesheetEntries.timesheetId, timesheetId), eq(timesheetEntries.userId, userId)));
  }

  async getTimesheetsByInstructor(userId: string, instructorId: string): Promise<Timesheet[]> {
    return db.select().from(timesheets)
      .where(and(eq(timesheets.userId, userId), eq(timesheets.status, 'published')))
      .orderBy(desc(timesheets.weekStarting));
  }

  async getTimesheetEntriesByInstructor(userId: string, timesheetId: string, instructorId: string): Promise<TimesheetEntry[]> {
    return db.select().from(timesheetEntries)
      .where(and(
        eq(timesheetEntries.userId, userId),
        eq(timesheetEntries.timesheetId, timesheetId),
        eq(timesheetEntries.instructorId, instructorId)
      ))
      .orderBy(asc(timesheetEntries.date), asc(timesheetEntries.startTime));
  }
  // Franchise Groups
  async getFranchiseGroups(): Promise<(FranchiseGroup & { memberCount: number; ownerEmail: string; ownerName: string; members: FranchiseMember[] })[]> {
    const groups = await db.select().from(franchiseGroups).orderBy(desc(franchiseGroups.createdAt));
    const results = [];
    for (const group of groups) {
      const allMembers = await db.select().from(franchiseMembers)
        .where(eq(franchiseMembers.franchiseGroupId, group.id));
      const activeMembers = allMembers.filter(m => m.status === 'active');
      const [owner] = await db.select().from(users).where(eq(users.id, group.ownerId));
      results.push({
        ...group,
        memberCount: activeMembers.length,
        members: allMembers.filter(m => m.status !== 'removed'),
        ownerEmail: owner?.email || '',
        ownerName: owner ? `${owner.firstName || ''} ${owner.lastName || ''}`.trim() : '',
      });
    }
    return results;
  }

  async getFranchiseGroup(id: string): Promise<FranchiseGroup | undefined> {
    const [group] = await db.select().from(franchiseGroups).where(eq(franchiseGroups.id, id));
    return group;
  }

  async getFranchiseGroupByOwner(ownerId: string): Promise<FranchiseGroup | undefined> {
    const [group] = await db.select().from(franchiseGroups).where(eq(franchiseGroups.ownerId, ownerId));
    return group;
  }

  async createFranchiseGroup(data: InsertFranchiseGroup): Promise<FranchiseGroup> {
    const [group] = await db.insert(franchiseGroups).values(data).returning();
    return group;
  }

  async updateFranchiseGroup(id: string, data: Partial<InsertFranchiseGroup>): Promise<FranchiseGroup> {
    const [group] = await db.update(franchiseGroups).set({ ...data, updatedAt: new Date().toISOString() })
      .where(eq(franchiseGroups.id, id)).returning();
    return group;
  }

  async deleteFranchiseGroup(id: string): Promise<void> {
    await db.delete(franchiseMembers).where(eq(franchiseMembers.franchiseGroupId, id));
    await db.delete(franchiseGroups).where(eq(franchiseGroups.id, id));
  }

  // Franchise Members
  async getFranchiseMembers(franchiseGroupId: string): Promise<(FranchiseMember & { studentCount?: number })[]> {
    const members = await db.select().from(franchiseMembers)
      .where(eq(franchiseMembers.franchiseGroupId, franchiseGroupId))
      .orderBy(desc(franchiseMembers.createdAt));
    const results = [];
    for (const member of members) {
      let studentCount = 0;
      if (member.schoolUserId) {
        const studentRows = await db.select().from(students)
          .where(eq(students.userId, member.schoolUserId));
        studentCount = studentRows.length;
      }
      results.push({ ...member, studentCount });
    }
    return results;
  }

  async getFranchiseMember(id: string): Promise<FranchiseMember | undefined> {
    const [member] = await db.select().from(franchiseMembers).where(eq(franchiseMembers.id, id));
    return member;
  }

  async getFranchiseMemberByInviteCode(inviteCode: string): Promise<FranchiseMember | undefined> {
    const [member] = await db.select().from(franchiseMembers).where(eq(franchiseMembers.inviteCode, inviteCode));
    return member;
  }

  async createFranchiseMember(data: InsertFranchiseMember): Promise<FranchiseMember> {
    const [member] = await db.insert(franchiseMembers).values(data).returning();
    return member;
  }

  async updateFranchiseMember(id: string, data: Partial<InsertFranchiseMember>): Promise<FranchiseMember> {
    const [member] = await db.update(franchiseMembers).set(data)
      .where(eq(franchiseMembers.id, id)).returning();
    return member;
  }

  async deleteFranchiseMember(id: string): Promise<void> {
    await db.delete(franchiseMembers).where(eq(franchiseMembers.id, id));
  }

  // Franchise tenant setting
  async setFranchiseEnabled(userId: string, enabled: boolean): Promise<void> {
    await pool.query('UPDATE tenant_settings SET franchise_enabled = $1 WHERE user_id = $2', [enabled ? 1 : 0, userId]);
  }

  async isFranchiseEnabled(userId: string): Promise<boolean> {
    const result = await pool.query('SELECT franchise_enabled FROM tenant_settings WHERE user_id = $1', [userId]);
    return result.rows.length > 0 && result.rows[0].franchise_enabled === 1;
  }

  // School Forms
  async getSchoolForms(userId: string): Promise<SchoolForm[]> {
    return db.select().from(schoolForms).where(eq(schoolForms.userId, userId)).orderBy(desc(schoolForms.createdAt));
  }

  async getSchoolForm(userId: string, id: string): Promise<SchoolForm | undefined> {
    const [form] = await db.select().from(schoolForms).where(and(eq(schoolForms.id, id), eq(schoolForms.userId, userId)));
    return form;
  }

  async createSchoolForm(userId: string, data: Omit<InsertSchoolForm, 'userId'>): Promise<SchoolForm> {
    const [form] = await db.insert(schoolForms).values({ ...data, userId }).returning();
    return form;
  }

  async updateSchoolForm(userId: string, id: string, data: Partial<Omit<InsertSchoolForm, 'userId'>>): Promise<SchoolForm> {
    const [form] = await db.update(schoolForms).set({ ...data, updatedAt: new Date().toISOString() })
      .where(and(eq(schoolForms.id, id), eq(schoolForms.userId, userId))).returning();
    return form;
  }

  async deleteSchoolForm(userId: string, id: string): Promise<void> {
    const [form] = await db.select().from(schoolForms).where(and(eq(schoolForms.id, id), eq(schoolForms.userId, userId)));
    if (!form) return;
    await db.delete(schoolFormSubmissions).where(eq(schoolFormSubmissions.formId, id));
    await db.delete(schoolFormFields).where(eq(schoolFormFields.formId, id));
    await db.delete(schoolForms).where(eq(schoolForms.id, id));
  }

  async getSchoolFormFields(userId: string, formId: string): Promise<SchoolFormField[]> {
    const [form] = await db.select().from(schoolForms).where(and(eq(schoolForms.id, formId), eq(schoolForms.userId, userId)));
    if (!form) return [];
    return db.select().from(schoolFormFields).where(eq(schoolFormFields.formId, formId)).orderBy(asc(schoolFormFields.sortOrder));
  }

  async createSchoolFormField(userId: string, data: Omit<InsertSchoolFormField, 'userId'>): Promise<SchoolFormField> {
    const [field] = await db.insert(schoolFormFields).values({ ...data, userId }).returning();
    return field;
  }

  async updateSchoolFormField(userId: string, id: string, data: Partial<InsertSchoolFormField>): Promise<SchoolFormField> {
    const [field] = await db.update(schoolFormFields).set(data)
      .where(and(eq(schoolFormFields.id, id), eq(schoolFormFields.userId, userId))).returning();
    return field;
  }

  async deleteSchoolFormField(userId: string, id: string): Promise<void> {
    await db.delete(schoolFormFields).where(and(eq(schoolFormFields.id, id), eq(schoolFormFields.userId, userId)));
  }

  async getSchoolFormSubmissions(userId: string, formId: string): Promise<SchoolFormSubmission[]> {
    const [form] = await db.select().from(schoolForms).where(and(eq(schoolForms.id, formId), eq(schoolForms.userId, userId)));
    if (!form) return [];
    return db.select().from(schoolFormSubmissions).where(eq(schoolFormSubmissions.formId, formId)).orderBy(desc(schoolFormSubmissions.submittedAt));
  }

  async createSchoolFormSubmission(data: InsertSchoolFormSubmission): Promise<SchoolFormSubmission> {
    const [sub] = await db.insert(schoolFormSubmissions).values(data).returning();
    return sub;
  }

  async updateSchoolFormSubmissionStatus(userId: string, id: string, status: string): Promise<SchoolFormSubmission> {
    const [sub] = await db.update(schoolFormSubmissions)
      .set({ status, reviewedAt: new Date().toISOString() })
      .where(and(eq(schoolFormSubmissions.id, id), eq(schoolFormSubmissions.userId, userId)))
      .returning();
    return sub;
  }

  // Cash Payments
  async getCashPayments(userId: string): Promise<CashPayment[]> {
    return await db.select().from(cashPayments).where(eq(cashPayments.userId, userId)).orderBy(desc(cashPayments.dueDate));
  }

  async createCashPayment(userId: string, data: Omit<InsertCashPayment, "userId">): Promise<CashPayment> {
    const sanitized = sanitizeData(data as any);
    const [created] = await db.insert(cashPayments).values({ ...sanitized, userId }).returning();
    return created;
  }

  async bulkCreateCashPayments(userId: string, studentIds: string[], amountCents: number, dueDate: string, notes?: string): Promise<CashPayment[]> {
    if (studentIds.length === 0) return [];
    // Verify every studentId belongs to this tenant before inserting
    const owned = await db.select({ id: students.id }).from(students)
      .where(and(eq(students.userId, userId), inArray(students.id, studentIds)));
    const ownedIds = new Set(owned.map(s => s.id));
    const validIds = studentIds.filter(id => ownedIds.has(id));
    if (validIds.length === 0) return [];
    const rows = validIds.map(studentId => ({ userId, studentId, amountCents, dueDate, notes: notes || null, status: "pending" as const }));
    return await db.insert(cashPayments).values(rows).returning();
  }

  async updateCashPayment(userId: string, id: string, data: Partial<InsertCashPayment>): Promise<CashPayment | undefined> {
    const sanitized = sanitizeData(data as any);
    const [updated] = await db.update(cashPayments)
      .set({ ...sanitized, updatedAt: new Date().toISOString() })
      .where(and(eq(cashPayments.id, id), eq(cashPayments.userId, userId)))
      .returning();
    return updated;
  }

  async deleteCashPayment(userId: string, id: string): Promise<void> {
    await db.delete(cashPayments).where(and(eq(cashPayments.id, id), eq(cashPayments.userId, userId)));
  }

  async bulkMarkCashPaymentsPaid(userId: string, ids: string[], paidDate: string): Promise<number> {
    if (ids.length === 0) return 0;
    const result = await db.update(cashPayments)
      .set({ status: "paid", paidDate, updatedAt: new Date().toISOString() })
      .where(and(inArray(cashPayments.id, ids), eq(cashPayments.userId, userId)))
      .returning();
    return result.length;
  }

  async bulkDeleteCashPayments(userId: string, ids: string[]): Promise<number> {
    if (ids.length === 0) return 0;
    const result = await db.delete(cashPayments)
      .where(and(inArray(cashPayments.id, ids), eq(cashPayments.userId, userId)))
      .returning();
    return result.length;
  }
}

export const storage = new DatabaseStorage();
