import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, unique, boolean, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Re-export auth schema (users and sessions tables)
export * from "./models/auth";

export const students = pgTable("students", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  enrollmentNumber: text("enrollment_number").notNull(),
  email: text("email").notNull(),
  secondaryEmail: text("secondary_email"),
  phone: text("phone"),
  role: text("role").notNull().default("Student"),
  rank: text("rank").notNull(),
  beltColor: text("belt_color").notNull(),
  beltStripe: text("belt_stripe"),
  stripeCount: integer("stripe_count").default(0),
  status: text("status").notNull().default("active"),
  joinDate: text("join_date").notNull(),
  dateOfBirth: text("date_of_birth"),
  country: text("country").notNull(),
  nationality: text("nationality"),
  school: text("school").notNull(),
  attendanceRate: integer("attendance_rate").notNull().default(0),
  lastAttendance: text("last_attendance").default("Never"),
  ghlContactId: text("ghl_contact_id"),
  photoUrl: text("photo_url"),
  address: text("address"),
  city: text("city"),
  postalCode: text("postal_code"),
  emergencyContactName: text("emergency_contact_name"),
  emergencyContactPhone: text("emergency_contact_phone"),
  emergencyContactRelation: text("emergency_contact_relation"),
  medicalConditions: text("medical_conditions"),
  allergies: text("allergies"),
  medications: text("medications"),
  medicalNotes: text("medical_notes"),
  physicianName: text("physician_name"),
  physicianPhone: text("physician_phone"),
  eligibilityOverride: integer("eligibility_override").default(0),
  overrideReason: text("override_reason"),
  overrideBy: text("override_by"),
  overrideDate: text("override_date"),
  // Style & Belt System fields for multi-style support
  styleId: varchar("style_id"), // FK to styles
  beltSystemId: varchar("belt_system_id"), // FK to belt_systems
  currentBeltId: varchar("current_belt_id"), // FK to belt_ranks
  lastPromotedAt: text("last_promoted_at"), // ISO date string
  photoPermission: integer("photo_permission").default(1), // 1 = allowed, 0 = not allowed
  // Class limit & over-training settings
  maxClassesPerWeek: integer("max_classes_per_week"), // null = unlimited
  overTrainingWarningEnabled: integer("over_training_warning_enabled").default(1), // 1 = enabled
  convertedFromProspectId: varchar("converted_from_prospect_id"),
  billingEmail: text("billing_email"),
  billingPhone: text("billing_phone"),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
});

export const insertStudentSchema = createInsertSchema(students).omit({ id: true });
export type InsertStudent = z.infer<typeof insertStudentSchema>;
export type Student = typeof students.$inferSelect;

export const classes = pgTable("classes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  name: text("name").notNull(),
  instructor: text("instructor").notNull(),
  day: text("day").notNull(),
  time: text("time").notNull(),
  duration: integer("duration").notNull(),
  capacity: integer("capacity").notNull(),
  enrolled: integer("enrolled").notNull().default(0),
  location: text("location").notNull(),
  level: text("level").notNull(),
  classType: text("class_type").notNull().default('training'), // training, 1to1, belt_test, workshop, seminar
  recurrence: text("recurrence").notNull().default('weekly'), // one_off, weekly, monthly, quarterly, yearly
  permanentQrToken: varchar("permanent_qr_token"), // Permanent QR code token for class check-in
});

export const insertClassSchema = createInsertSchema(classes).omit({ id: true, enrolled: true });
export type InsertClass = z.infer<typeof insertClassSchema>;
export type ClassSession = typeof classes.$inferSelect;

export const locations = pgTable("locations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  name: text("name").notNull(),
  address: text("address"),
  country: text("country"),
  logo: text("logo"),
  email: text("email"),
  phone: text("phone"),
  schedule: jsonb("schedule").$type<{ day: string; time: string; activity: string }[]>(),
});

export const insertLocationSchema = createInsertSchema(locations).omit({ id: true });
export type InsertLocation = z.infer<typeof insertLocationSchema>;
export type Location = typeof locations.$inferSelect;

export const attendanceSessions = pgTable("attendance_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  classId: varchar("class_id").notNull(),
  className: text("class_name").notNull(),
  date: text("date").notNull(), // YYYY-MM-DD format
  startTime: text("start_time").notNull(), // HH:MM format from class schedule
  createdAt: text("created_at").notNull(), // ISO timestamp when session was created
  instructor: text("instructor").notNull(),
}, (table) => [
  unique("attendance_sessions_user_class_date").on(table.userId, table.classId, table.date),
]);

export const insertAttendanceSessionSchema = createInsertSchema(attendanceSessions).omit({ id: true });
export type InsertAttendanceSession = z.infer<typeof insertAttendanceSessionSchema>;
export type AttendanceSession = typeof attendanceSessions.$inferSelect;

export const attendanceRecords = pgTable("attendance_records", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  studentId: varchar("student_id").notNull(),
  classId: varchar("class_id").notNull(),
  className: text("class_name").notNull(),
  date: text("date").notNull(),
  status: text("status").notNull(),
  instructor: text("instructor").notNull(),
  isCatchUp: integer("is_catch_up").default(0), // 1 = catch-up class for missed session
  isTrial: integer("is_trial").default(0), // 1 = trial/prospect attending class
  prospectId: varchar("prospect_id"), // Links to prospects table for trial attendance
  sessionId: varchar("session_id"), // Links to class_sessions table for grouped attendance
});

export const insertAttendanceSchema = createInsertSchema(attendanceRecords).omit({ id: true });
export type InsertAttendance = z.infer<typeof insertAttendanceSchema>;
export type AttendanceRecord = typeof attendanceRecords.$inferSelect;

export const classEnrollments = pgTable("class_enrollments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  classId: varchar("class_id").notNull(),
  studentId: varchar("student_id").notNull(),
});

export const insertClassEnrollmentSchema = createInsertSchema(classEnrollments).omit({ id: true });
export type InsertClassEnrollment = z.infer<typeof insertClassEnrollmentSchema>;
export type ClassEnrollment = typeof classEnrollments.$inferSelect;

// Staff members (renamed from users to avoid conflict with auth users table)
export const staffMembers = pgTable("staff_members", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  role: text("role").notNull().default("staff"),
  status: text("status").notNull().default("active"),
  permissions: text("permissions").array().default([]),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertStaffMemberSchema = createInsertSchema(staffMembers).omit({ id: true, createdAt: true });
export type InsertStaffMember = z.infer<typeof insertStaffMemberSchema>;
export type StaffMember = typeof staffMembers.$inferSelect;

export const staffLocations = pgTable("staff_locations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  staffMemberId: varchar("staff_member_id").notNull(),
  locationId: varchar("location_id").notNull(),
});

export const insertStaffLocationSchema = createInsertSchema(staffLocations).omit({ id: true });
export type InsertStaffLocation = z.infer<typeof insertStaffLocationSchema>;
export type StaffLocation = typeof staffLocations.$inferSelect;

// Staff Leave Requests - holiday, sick leave, and time off
export const leaveRequests = pgTable("leave_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  staffMemberId: varchar("staff_member_id").notNull(),
  type: text("type").notNull(), // holiday, sick, personal, other
  startDate: text("start_date").notNull(),
  endDate: text("end_date").notNull(),
  reason: text("reason"),
  status: text("status").notNull().default("pending"), // pending, approved, rejected
  approvedBy: varchar("approved_by"),
  approvedAt: text("approved_at"),
  notes: text("notes"),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertLeaveRequestSchema = createInsertSchema(leaveRequests).omit({ id: true, createdAt: true });
export type InsertLeaveRequest = z.infer<typeof insertLeaveRequestSchema>;
export type LeaveRequest = typeof leaveRequests.$inferSelect;

// Staff Working Hours - regular schedule for each staff member
export const staffSchedules = pgTable("staff_schedules", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  staffMemberId: varchar("staff_member_id").notNull(),
  dayOfWeek: text("day_of_week").notNull(), // Monday, Tuesday, etc.
  startTime: text("start_time").notNull(), // HH:mm format
  endTime: text("end_time").notNull(), // HH:mm format
  isWorkingDay: integer("is_working_day").notNull().default(1),
});

export const insertStaffScheduleSchema = createInsertSchema(staffSchedules).omit({ id: true });
export type InsertStaffSchedule = z.infer<typeof insertStaffScheduleSchema>;
export type StaffSchedule = typeof staffSchedules.$inferSelect;

export const schoolProfile = pgTable("school_profile", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().unique(),
  schoolName: text("school_name").notNull().default(""),
  contactEmail: text("contact_email").default(""),
  phoneNumber: text("phone_number").default(""),
  address: text("address").default(""),
  currency: text("currency").default("USD"),
  logoUrl: text("logo_url"),
  calendarShowClasses: boolean("calendar_show_classes").notNull().default(true),
  calendarShowGradingSessions: boolean("calendar_show_grading_sessions").notNull().default(true),
  defaultClassCapacity: integer("default_class_capacity").default(20),
  slug: varchar("slug", { length: 100 }),
  primaryColor: text("primary_color").default("#dc2626"),
  secondaryColor: text("secondary_color").default("#1e40af"),
  accentColor: text("accent_color").default("#E11D48"),
  sidebarStyle: text("sidebar_style").default("dark"),
  welcomeMessage: text("welcome_message"),
  enabledModules: text("enabled_modules").default("dashboard,attendance,progress,timetable,announcements"),
  appAccessEnabled: boolean("app_access_enabled").notNull().default(false),
  smtpEmail: text("smtp_email"),
  smtpPassword: text("smtp_password"),
  instructorAppEnabled: boolean("instructor_app_enabled").notNull().default(false),
});

export const insertSchoolProfileSchema = createInsertSchema(schoolProfile).omit({ id: true });
export type InsertSchoolProfile = z.infer<typeof insertSchoolProfileSchema>;
export type SchoolProfile = typeof schoolProfile.$inferSelect;

export const externalLinks = pgTable("external_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  name: text("name").notNull(),
  url: text("url").notNull(),
  icon: text("icon").default("link"),
  sortOrder: integer("sort_order").default(0),
});

export const insertExternalLinkSchema = createInsertSchema(externalLinks).omit({ id: true });
export type InsertExternalLink = z.infer<typeof insertExternalLinkSchema>;
export type ExternalLink = typeof externalLinks.$inferSelect;

export const beltRanks = pgTable("belt_ranks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  beltSystemId: varchar("belt_system_id"), // FK to belt_systems (null for legacy belts)
  name: text("name").notNull(),
  color: text("color").notNull(),
  secondaryColor: text("secondary_color"), // For split belts (bottom half) or block belts (alternating colour)
  beltDisplayType: text("belt_display_type").default("solid"), // solid, split, block
  stripe: text("stripe"),
  stripeCount: integer("stripe_count").default(0),
  endStripeColor: text("end_stripe_color"),
  sortOrder: integer("sort_order").default(0),
  isActive: integer("is_active").notNull().default(1), // 1 = active, 0 = archived
});

export const insertBeltRankSchema = createInsertSchema(beltRanks).omit({ id: true });
export type InsertBeltRank = z.infer<typeof insertBeltRankSchema>;
export type BeltRank = typeof beltRanks.$inferSelect;

// Belt Requirements - configurable requirements per belt for eligibility
export const beltRequirements = pgTable("belt_requirements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  beltRankId: varchar("belt_rank_id").notNull(),
  requiredAttendanceCount: integer("required_attendance_count").notNull().default(20),
  requiredWorkshopCount: integer("required_workshop_count").notNull().default(2),
  attendanceWindowDays: integer("attendance_window_days").notNull().default(90),
  workshopWindowDays: integer("workshop_window_days").notNull().default(180),
  nearlyReadyThreshold: integer("nearly_ready_threshold").notNull().default(80),
});

export const insertBeltRequirementSchema = createInsertSchema(beltRequirements).omit({ id: true });
export type InsertBeltRequirement = z.infer<typeof insertBeltRequirementSchema>;
export type BeltRequirement = typeof beltRequirements.$inferSelect;

// Belt History - tracks when students pass each belt
export const beltHistory = pgTable("belt_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  studentId: varchar("student_id").notNull(),
  beltRankId: varchar("belt_rank_id").notNull(),
  beltName: text("belt_name").notNull(),
  datePassed: text("date_passed").notNull(),
  notes: text("notes"),
  lastModifiedBy: text("last_modified_by"),
  lastModifiedAt: text("last_modified_at"),
});

export const insertBeltHistorySchema = createInsertSchema(beltHistory).omit({ id: true });
export type InsertBeltHistory = z.infer<typeof insertBeltHistorySchema>;
export type BeltHistory = typeof beltHistory.$inferSelect;

// Martial Arts Styles (e.g., Karate, Kickboxing, Krav Maga)
export const styles = pgTable("styles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  name: text("name").notNull(),
  isActive: integer("is_active").notNull().default(1), // 1 = active, 0 = inactive
  isDefault: integer("is_default").notNull().default(0), // 1 = default style for new students
  sortOrder: integer("sort_order").default(0),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertStyleSchema = createInsertSchema(styles).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertStyle = z.infer<typeof insertStyleSchema>;
export type Style = typeof styles.$inferSelect;

// Belt Systems - each style can have one or more belt systems
export const beltSystems = pgTable("belt_systems", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  styleId: varchar("style_id").notNull(), // FK to styles
  name: text("name").notNull(),
  isDefaultForStyle: integer("is_default_for_style").notNull().default(0), // 1 = default belt system for this style
  isActive: integer("is_active").notNull().default(1),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertBeltSystemSchema = createInsertSchema(beltSystems).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertBeltSystem = z.infer<typeof insertBeltSystemSchema>;
export type BeltSystem = typeof beltSystems.$inferSelect;

// Student Styles - links students to multiple styles with their belt ranks (for cross-training)
export const studentStyles = pgTable("student_styles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  studentId: varchar("student_id").notNull(), // FK to students
  styleId: varchar("style_id").notNull(), // FK to styles
  beltSystemId: varchar("belt_system_id"), // FK to belt_systems
  beltRankId: varchar("belt_rank_id"), // FK to belt_ranks
  isPrimary: integer("is_primary").notNull().default(0), // 1 = primary style, 0 = secondary
  startedAt: text("started_at"), // When the student started this style
  notes: text("notes"),
  beltColor: text("belt_color"), // Denormalized belt color for display
  beltName: text("belt_name"), // Denormalized belt name for display
  stripeCount: integer("stripe_count").default(0),
  lastPromotedAt: text("last_promoted_at"), // Date of last promotion in this style
});

export const insertStudentStyleSchema = createInsertSchema(studentStyles).omit({ id: true });
export type InsertStudentStyle = z.infer<typeof insertStudentStyleSchema>;
export type StudentStyle = typeof studentStyles.$inferSelect;

// Student Instructors - links students to multiple instructors (for cross-training with different coaches)
export const studentInstructors = pgTable("student_instructors", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  studentId: varchar("student_id").notNull(), // FK to students
  staffMemberId: varchar("staff_member_id").notNull(), // FK to staff_members
  styleId: varchar("style_id"), // Optional: FK to styles (which style this instructor teaches)
  isPrimary: integer("is_primary").notNull().default(0), // 1 = primary instructor, 0 = additional
  notes: text("notes"),
  assignedAt: text("assigned_at").default(sql`now()`),
});

export const insertStudentInstructorSchema = createInsertSchema(studentInstructors).omit({ id: true });
export type InsertStudentInstructor = z.infer<typeof insertStudentInstructorSchema>;
export type StudentInstructor = typeof studentInstructors.$inferSelect;

// Promotion History - audit trail for belt promotions with rollback support
export const promotionHistory = pgTable("promotion_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  studentId: varchar("student_id").notNull(),
  styleId: varchar("style_id"),
  beltSystemId: varchar("belt_system_id"),
  fromBeltId: varchar("from_belt_id"),
  toBeltId: varchar("to_belt_id").notNull(),
  fromBeltName: text("from_belt_name"),
  toBeltName: text("to_belt_name").notNull(),
  promotedAt: text("promoted_at").notNull(), // ISO date string
  promotedByUserId: varchar("promoted_by_user_id").notNull(),
  promotedByName: text("promoted_by_name"),
  promotionEventId: varchar("promotion_event_id"), // Groups bulk promotions together
  notes: text("notes"),
  rollbackOfHistoryId: varchar("rollback_of_history_id"), // If this is a rollback, references the original promotion
  isRolledBack: integer("is_rolled_back").notNull().default(0), // 1 = this promotion was rolled back
});

export const insertPromotionHistorySchema = createInsertSchema(promotionHistory).omit({ id: true });
export type InsertPromotionHistory = z.infer<typeof insertPromotionHistorySchema>;
export type PromotionHistory = typeof promotionHistory.$inferSelect;

// Workshop Records - tracks workshop attendance for students
export const workshopRecords = pgTable("workshop_records", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  studentId: varchar("student_id").notNull(),
  workshopName: text("workshop_name").notNull(),
  date: text("date").notNull(),
  notes: text("notes"),
});

export const insertWorkshopRecordSchema = createInsertSchema(workshopRecords).omit({ id: true });
export type InsertWorkshopRecord = z.infer<typeof insertWorkshopRecordSchema>;
export type WorkshopRecord = typeof workshopRecords.$inferSelect;

// Award Types - configurable award options with point values
export const awardTypes = pgTable("award_types", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  name: text("name").notNull(),
  pointValue: integer("point_value").notNull().default(1),
  isActive: integer("is_active").notNull().default(1), // 1 = active, 0 = inactive
  sortOrder: integer("sort_order").default(0),
});

export const insertAwardTypeSchema = createInsertSchema(awardTypes).omit({ id: true });
export type InsertAwardType = z.infer<typeof insertAwardTypeSchema>;
export type AwardType = typeof awardTypes.$inferSelect;

// Student Awards - records of points awarded to students
export const studentAwards = pgTable("student_awards", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  studentId: varchar("student_id").notNull(),
  awardTypeId: varchar("award_type_id").notNull(),
  awardTypeName: text("award_type_name").notNull(), // Denormalized for history
  pointsAwarded: integer("points_awarded").notNull(),
  awardedAt: text("awarded_at").notNull(), // ISO date string
  note: text("note"),
});

export const insertStudentAwardSchema = createInsertSchema(studentAwards).omit({ id: true });
export type InsertStudentAward = z.infer<typeof insertStudentAwardSchema>;
export type StudentAward = typeof studentAwards.$inferSelect;

// Award Settings - configuration for the award system
export const awardSettings = pgTable("award_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().unique(), // One settings record per tenant
  accumulationPeriod: text("accumulation_period").notNull().default("monthly"), // weekly, monthly, quarterly, yearly
  periodStartDate: text("period_start_date"), // Optional custom start date
});

export const insertAwardSettingsSchema = createInsertSchema(awardSettings).omit({ id: true });
export type InsertAwardSettings = z.infer<typeof insertAwardSettingsSchema>;
export type AwardSettings = typeof awardSettings.$inferSelect;

// Role Labels - per-school customisation of role display names
export const roleLabels = pgTable("role_labels", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  roleKey: text("role_key").notNull(), // e.g., "instructor", "manager", "assistant"
  displayName: text("display_name").notNull(), // e.g., "Coach", "Sensei"
  updatedAt: timestamp("updated_at").defaultNow(),
  updatedByUserId: varchar("updated_by_user_id"),
});

export const insertRoleLabelSchema = createInsertSchema(roleLabels).omit({ id: true, updatedAt: true });
export type InsertRoleLabel = z.infer<typeof insertRoleLabelSchema>;
export type RoleLabel = typeof roleLabels.$inferSelect;

// Star Levels - configurable star system based on accumulated points
export const starLevels = pgTable("star_levels", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  level: integer("level").notNull(), // 1-10
  minPoints: integer("min_points").notNull(), // Minimum points needed for this level
  color: text("color").notNull().default("#FFD700"), // Star color (hex code)
  label: text("label"), // Optional custom label (e.g., "Bronze Star", "Gold Star")
});

export const insertStarLevelSchema = createInsertSchema(starLevels).omit({ id: true });
export type InsertStarLevel = z.infer<typeof insertStarLevelSchema>;
export type StarLevel = typeof starLevels.$inferSelect;

// Star Rewards - physical rewards given at certain star levels
export const starRewards = pgTable("star_rewards", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  starLevelId: varchar("star_level_id").notNull(), // Links to star_levels
  name: text("name").notNull(), // e.g., "Bronze Medal", "Certificate"
  description: text("description"), // Optional description
});

export const insertStarRewardSchema = createInsertSchema(starRewards).omit({ id: true });
export type InsertStarReward = z.infer<typeof insertStarRewardSchema>;
export type StarReward = typeof starRewards.$inferSelect;

// Student Rewards - tracks which physical rewards have been issued to students
export const studentRewards = pgTable("student_rewards", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  studentId: varchar("student_id").notNull(),
  starRewardId: varchar("star_reward_id").notNull(), // Links to star_rewards
  starLevelId: varchar("star_level_id").notNull(), // Links to star_levels (denormalized)
  rewardName: text("reward_name").notNull(), // Denormalized for history
  issuedAt: text("issued_at").notNull(), // ISO date string when reward was given
  issuedBy: varchar("issued_by"), // Staff member who issued it
  notes: text("notes"),
});

export const insertStudentRewardSchema = createInsertSchema(studentRewards).omit({ id: true });
export type InsertStudentReward = z.infer<typeof insertStudentRewardSchema>;
export type StudentReward = typeof studentRewards.$inferSelect;

// QR Attendance Sessions - for QR code-based check-in
export const qrAttendanceSessions = pgTable("qr_attendance_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  classId: varchar("class_id").notNull(),
  date: text("date").notNull(), // ISO date string for the class date
  token: varchar("token").notNull().unique(), // Unique token for QR code
  expiresAt: text("expires_at").notNull(), // ISO timestamp when token expires
  status: text("status").notNull().default("active"), // active, expired, used
});

export const insertQrAttendanceSessionSchema = createInsertSchema(qrAttendanceSessions).omit({ id: true });
export type InsertQrAttendanceSession = z.infer<typeof insertQrAttendanceSessionSchema>;
export type QrAttendanceSession = typeof qrAttendanceSessions.$inferSelect;

// Integration Settings - for third-party service configuration
export const integrationSettings = pgTable("integration_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  provider: text("provider").notNull(), // stripe, gocardless, gohighlevel
  apiKey: text("api_key"),
  secretKey: text("secret_key"),
  metadata: text("metadata"), // JSON string for extra config
  isEnabled: integer("is_enabled").notNull().default(1),
  isConfigured: integer("is_configured").notNull().default(0),
  lastTestedAt: text("last_tested_at"),
});

export const insertIntegrationSettingSchema = createInsertSchema(integrationSettings).omit({ id: true });
export type InsertIntegrationSetting = z.infer<typeof insertIntegrationSettingSchema>;
export type IntegrationSetting = typeof integrationSettings.$inferSelect;

// Programme Sections - grouping categories for programmes
export const programmeSections = pgTable("programme_sections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").default(0),
});

export const insertProgrammeSectionSchema = createInsertSchema(programmeSections).omit({ id: true });
export type InsertProgrammeSection = z.infer<typeof insertProgrammeSectionSchema>;
export type ProgrammeSection = typeof programmeSections.$inferSelect;

// Programmes - fee-based membership/class packages
export const programmes = pgTable("programmes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  sectionId: varchar("section_id"), // FK to programme_sections
  sortOrder: integer("sort_order").default(0),
  name: text("name").notNull(),
  description: text("description"),
  billingType: text("billing_type").notNull().default("monthly"), // monthly, weekly, one_time, annual
  billingDuration: integer("billing_duration"), // e.g. 3, 6, 9 months/weeks
  amount: integer("amount").notNull(), // Amount in cents/pence
  currency: text("currency").notNull().default("GBP"),
  freeTrialEnabled: integer("free_trial_enabled").notNull().default(0),
  freeTrialDays: integer("free_trial_days"),
  isActive: integer("is_active").notNull().default(1),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertProgrammeSchema = createInsertSchema(programmes).omit({ id: true, createdAt: true });
export type InsertProgramme = z.infer<typeof insertProgrammeSchema>;
export type Programme = typeof programmes.$inferSelect;

// Class-Programme junction - which programmes apply to which classes
export const classProgrammes = pgTable("class_programmes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  classId: varchar("class_id").notNull(),
  programmeId: varchar("programme_id").notNull(),
});

export const insertClassProgrammeSchema = createInsertSchema(classProgrammes).omit({ id: true });
export type InsertClassProgramme = z.infer<typeof insertClassProgrammeSchema>;
export type ClassProgramme = typeof classProgrammes.$inferSelect;

// Payment Links - centrally managed payment URLs
export const paymentLinks = pgTable("payment_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  name: text("name").notNull(), // Display name for the link
  url: text("url").notNull(), // The actual payment URL
  programmeId: varchar("programme_id"), // Optional: link to specific programme
  description: text("description"), // Optional notes
  isActive: integer("is_active").notNull().default(1),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertPaymentLinkSchema = createInsertSchema(paymentLinks).omit({ id: true, createdAt: true });
export type InsertPaymentLink = z.infer<typeof insertPaymentLinkSchema>;
export type PaymentLink = typeof paymentLinks.$inferSelect;

// Student-Programme enrollments with payment status
export const studentProgrammes = pgTable("student_programmes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  studentId: varchar("student_id").notNull(),
  programmeId: varchar("programme_id").notNull(),
  status: text("status").notNull().default("pending"), // pending, active, cancelled, paused
  startDate: text("start_date"),
  endDate: text("end_date"),
  paymentLinkId: varchar("payment_link_id"), // Reference to centralized payment link
  paymentLink: text("payment_link"), // DEPRECATED: Use paymentLinkId instead
  paymentLinkLabel: text("payment_link_label"), // DEPRECATED
  goCardlessMandateId: text("gocardless_mandate_id"),
  goCardlessSubscriptionId: text("gocardless_subscription_id"),
  goCardlessCustomerId: text("gocardless_customer_id"),
  paymentStatus: text("payment_status").default("pending"), // pending, active, failed, cancelled
  createdAt: text("created_at").default(sql`now()`),
});

export const insertStudentProgrammeSchema = createInsertSchema(studentProgrammes).omit({ id: true, createdAt: true });
export type InsertStudentProgramme = z.infer<typeof insertStudentProgrammeSchema>;
export type StudentProgramme = typeof studentProgrammes.$inferSelect;

// Parents - linked to students for parent portal access
export const parents = pgTable("parents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  email: varchar("email").notNull(),
  password: varchar("password").notNull(), // Hashed password for parent login
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  phone: varchar("phone"),
  status: varchar("status").default("active"), // active, inactive
  lastLogin: text("last_login"),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertParentSchema = createInsertSchema(parents).omit({ id: true, createdAt: true, lastLogin: true });
export type InsertParent = z.infer<typeof insertParentSchema>;
export type Parent = typeof parents.$inferSelect;

// Parent-Student links (many-to-many - a parent can have multiple children)
export const parentStudents = pgTable("parent_students", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  parentId: varchar("parent_id").notNull(),
  studentId: varchar("student_id").notNull(),
  relationship: varchar("relationship").default("parent"), // parent, guardian, etc.
  createdAt: text("created_at").default(sql`now()`),
});

export const insertParentStudentSchema = createInsertSchema(parentStudents).omit({ id: true, createdAt: true });
export type InsertParentStudent = z.infer<typeof insertParentStudentSchema>;
export type ParentStudent = typeof parentStudents.$inferSelect;

// Announcements - school-wide or targeted announcements for parents
export const announcements = pgTable("announcements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  title: text("title").notNull(),
  content: text("content").notNull(),
  priority: varchar("priority").default("normal"), // low, normal, high, urgent
  targetAudience: varchar("target_audience").default("all"), // all, specific_classes, specific_locations
  linkUrl: text("link_url"), // Optional URL link
  linkText: text("link_text"), // Optional button/link text
  publishedAt: text("published_at"),
  expiresAt: text("expires_at"),
  isPublished: integer("is_published").default(0),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertAnnouncementSchema = createInsertSchema(announcements).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAnnouncement = z.infer<typeof insertAnnouncementSchema>;
export type Announcement = typeof announcements.$inferSelect;

// Parent Portal External Links - custom links shown in parent portal
export const parentExternalLinks = pgTable("parent_external_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  name: text("name").notNull(),
  url: text("url").notNull(),
  description: text("description"),
  icon: varchar("icon").default("link"), // lucide icon name
  sortOrder: integer("sort_order").default(0),
  isActive: integer("is_active").default(1),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertParentExternalLinkSchema = createInsertSchema(parentExternalLinks).omit({ id: true, createdAt: true });
export type InsertParentExternalLink = z.infer<typeof insertParentExternalLinkSchema>;
export type ParentExternalLink = typeof parentExternalLinks.$inferSelect;

// Student Messages - direct messages from school to specific students shown in the student portal
export const studentMessages = pgTable("student_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  studentId: varchar("student_id").notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  isRead: integer("is_read").default(0),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertStudentMessageSchema = createInsertSchema(studentMessages).omit({ id: true, createdAt: true });
export type InsertStudentMessage = z.infer<typeof insertStudentMessageSchema>;
export type StudentMessage = typeof studentMessages.$inferSelect;

// Partner Businesses - businesses shown to students/parents in the app
export const partnerBusinesses = pgTable("partner_businesses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  name: text("name").notNull(),
  url: text("url").notNull(),
  description: text("description"),
  logoPath: text("logo_path"),
  sortOrder: integer("sort_order").default(0),
  isActive: integer("is_active").default(1),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertPartnerBusinessSchema = createInsertSchema(partnerBusinesses).omit({ id: true, createdAt: true });
export type InsertPartnerBusiness = z.infer<typeof insertPartnerBusinessSchema>;
export type PartnerBusiness = typeof partnerBusinesses.$inferSelect;

// ============================================
// OWNER OPERATING SYSTEM (OOS) TABLES
// ============================================

// Tenant Settings - OOS feature flags and configuration per tenant (one row per owner)
export const tenantSettings = pgTable("tenant_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().unique(), // Owner (tenant) - one row per owner
  plan: text("plan").notNull().default("starter"), // "starter" | "pro" | "elite"
  locale: text("locale").notNull().default("en"), // "en" | "es" | etc.
  // Access Control Fields
  accessStartAt: text("access_start_at"), // ISO date when access started (e.g., "2025-01-20")
  accessExpiresAt: text("access_expires_at"), // ISO date when access expires (null = unlimited)
  accessMode: text("access_mode").notNull().default("trial"), // "trial" | "subscription" | "unlimited"
  accessStatus: text("access_status").notNull().default("active"), // "active" | "expired" | "suspended"
  // OOS Fields
  oosEnabled: integer("oos_enabled").notNull().default(0), // 0=disabled, 1=enabled
  oosLevel: text("oos_level").notNull().default("lite"), // "lite" | "full"
  oosThresholdProfile: text("oos_threshold_profile").notNull().default("small"), // "small" | "standard" | "advanced"
  oosDailyDigestEnabled: integer("oos_daily_digest_enabled").notNull().default(0),
  oosEnabledAt: text("oos_enabled_at"), // ISO timestamp when OOS was enabled
  oosEnabledBy: varchar("oos_enabled_by"), // Superadmin user id who enabled it
  leadershipAllowStudentMembers: integer("leadership_allow_student_members").notNull().default(1), // 1=true, 0=false
  leadershipRequireMentorForStudents: integer("leadership_require_mentor_for_students").notNull().default(0), // 1=true, 0=false
  leadershipRequireOwnerApproval: integer("leadership_require_owner_approval").notNull().default(1), // 1=true, 0=false
  leadershipManagePermission: text("leadership_manage_permission").notNull().default("owner_manager"), // "owner" | "owner_manager" | "senior_staff"
  // Billing fields (additive - legacy access fields preserved above)
  billingStatus: text("billing_status").default("none"), // "active" | "pending" | "failed" | "budo_pulse" | "manual" | "none"
  billingMode: text("billing_mode").default("standard"), // "standard" | "budo_pulse" — controls billing source
  isFree: integer("is_free").default(0), // Legacy: 1=budo_pulse account, 0=normal (use billingMode instead)
  freeReason: text("free_reason"), // Reason for Budo Pulse access (admin note)
  freeSetBy: varchar("free_set_by"), // Superadmin user id who set Budo Pulse
  freeSetAt: text("free_set_at"), // ISO timestamp when Budo Pulse was set
});

export const insertTenantSettingsSchema = createInsertSchema(tenantSettings).omit({ id: true });
export type InsertTenantSettings = z.infer<typeof insertTenantSettingsSchema>;
export type TenantSettings = typeof tenantSettings.$inferSelect;

// OOS Insights - generated insights from the decision engine
export const oosInsights = pgTable("oos_insights", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  category: text("category").notNull(), // "critical" | "important" | "growth" | "wins"
  type: text("type").notNull(), // slug like "churn_risk", "overdue_belt", "capacity_alert"
  severity: integer("severity").notNull().default(3), // 1-5 (5 is most severe)
  confidence: integer("confidence").notNull().default(80), // 0-100
  title: text("title").notNull(),
  summary: text("summary").notNull(), // Why it matters (1 sentence)
  recommendedAction: text("recommended_action").notNull(), // What to do
  recommendedPlaybookId: varchar("recommended_playbook_id"), // Optional link to playbook
  relatedStudentIds: text("related_student_ids").array().default([]), // Array of student IDs
  relatedClassIds: text("related_class_ids").array().default([]), // Array of class IDs
  status: text("status").notNull().default("open"), // "open" | "snoozed" | "resolved"
  assignedToUserId: varchar("assigned_to_user_id"), // Staff member assigned
  snoozedUntil: text("snoozed_until"), // ISO date for snooze expiry
  resolvedAt: text("resolved_at"), // ISO timestamp when resolved
  resolutionNotes: text("resolution_notes"), // What action was taken
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertOosInsightSchema = createInsertSchema(oosInsights).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertOosInsight = z.infer<typeof insertOosInsightSchema>;
export type OosInsight = typeof oosInsights.$inferSelect;

// OOS Playbooks - library of owner scripts and SOPs
export const oosPlaybooks = pgTable("oos_playbooks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id"), // null = system-wide playbooks, set = tenant-specific
  title: text("title").notNull(),
  category: text("category").notNull(), // "retention" | "progression" | "conversion" | "instructor"
  description: text("description"),
  steps: text("steps").notNull(), // JSON array of step objects
  suggestedMessages: text("suggested_messages"), // JSON array of message templates
  isSystemPlaybook: integer("is_system_playbook").notNull().default(0), // 1=built-in, 0=custom
  isActive: integer("is_active").notNull().default(1),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertOosPlaybookSchema = createInsertSchema(oosPlaybooks).omit({ id: true, createdAt: true });
export type InsertOosPlaybook = z.infer<typeof insertOosPlaybookSchema>;
export type OosPlaybook = typeof oosPlaybooks.$inferSelect;

// OOS Tasks - action items created from insights
export const oosTasks = pgTable("oos_tasks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  insightId: varchar("insight_id"),
  title: text("title").notNull(),
  description: text("description"),
  assignedToUserId: varchar("assigned_to_user_id"),
  dueDate: text("due_date"),
  priority: text("priority").notNull().default("medium"),
  status: text("status").notNull().default("pending"),
  completedAt: text("completed_at"),
  completedNotes: text("completed_notes"),
  relatedStudentIds: text("related_student_ids").array().default([]),
  relatedClassIds: text("related_class_ids").array().default([]),
  type: text("type"),
  relatedFinanceTransactionId: text("related_finance_transaction_id"),
  eventKey: text("event_key"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertOosTaskSchema = createInsertSchema(oosTasks).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertOosTask = z.infer<typeof insertOosTaskSchema>;
export type OosTask = typeof oosTasks.$inferSelect;

// OOS Weekly Scorecard - cached weekly health snapshots
export const oosWeeklyScorecards = pgTable("oos_weekly_scorecards", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  weekStartDate: text("week_start_date").notNull(), // ISO date (Monday of the week)
  retentionHealth: text("retention_health").notNull().default("green"), // "green" | "amber" | "red"
  progressionFlow: text("progression_flow").notNull().default("green"),
  capacityEfficiency: integer("capacity_efficiency").notNull().default(0), // percentage 0-100
  instructorStability: text("instructor_stability").notNull().default("green"),
  riskExposure: text("risk_exposure").notNull().default("low"), // "low" | "medium" | "high"
  nextWeekPrediction: text("next_week_prediction"), // AI-generated prediction text
  rawMetrics: text("raw_metrics"), // JSON with underlying data for drill-down
  generatedAt: text("generated_at").default(sql`now()`),
});

export const insertOosWeeklyScorecardSchema = createInsertSchema(oosWeeklyScorecards).omit({ id: true, generatedAt: true });
export type InsertOosWeeklyScorecard = z.infer<typeof insertOosWeeklyScorecardSchema>;
export type OosWeeklyScorecard = typeof oosWeeklyScorecards.$inferSelect;

// ============================================
// GLOBAL APP SETTINGS (Plan Control)
// ============================================

// App Settings - global settings controlled by superadmins (single row)
export const appSettings = pgTable("app_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  // Plan availability toggles
  starterPlanEnabled: integer("starter_plan_enabled").notNull().default(1), // 1=enabled, 0=disabled
  proPlanEnabled: integer("pro_plan_enabled").notNull().default(1),
  elitePlanEnabled: integer("elite_plan_enabled").notNull().default(1),
  // Audit fields
  updatedAt: text("updated_at").default(sql`now()`),
  updatedBy: varchar("updated_by"), // Superadmin user id who last updated
});

export const insertAppSettingsSchema = createInsertSchema(appSettings).omit({ id: true });
export type InsertAppSettings = z.infer<typeof insertAppSettingsSchema>;
export type AppSettings = typeof appSettings.$inferSelect;

// Plan types
export type PlanName = "starter" | "pro" | "elite";

// ============================================
// LEADERSHIP LEVELS
// ============================================

export const leadershipLevels = pgTable("leadership_levels", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  requirements: text("requirements"),
  minMonths: integer("min_months"),
  colour: text("colour"),
  badgeLabel: text("badge_label"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: integer("is_active").notNull().default(1),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertLeadershipLevelSchema = createInsertSchema(leadershipLevels).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertLeadershipLevel = z.infer<typeof insertLeadershipLevelSchema>;
export type LeadershipLevel = typeof leadershipLevels.$inferSelect;

// ============================================
// LEADERSHIP MEMBERS
// ============================================

export const leadershipMembers = pgTable("leadership_members", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant/school_id)
  memberType: text("member_type").notNull().default("staff"), // "staff" | "student"
  staffMemberId: varchar("staff_member_id"), // Required when memberType="staff"
  studentId: varchar("student_id"), // Required when memberType="student"
  title: text("title"), // Leadership title/position
  status: text("status").notNull().default("active"), // "active" | "paused" | "archived"
  mentorStaffId: varchar("mentor_staff_id"), // Optional mentor for student leaders
  startDate: text("start_date"), // When leadership started
  notes: text("notes"), // Additional notes
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: integer("is_active").notNull().default(1),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertLeadershipMemberSchema = createInsertSchema(leadershipMembers).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertLeadershipMember = z.infer<typeof insertLeadershipMemberSchema>;
export type LeadershipMember = typeof leadershipMembers.$inferSelect;

// ============================================
// TRAINING ITEMS (Content Library)
// ============================================

export const trainingItems = pgTable("training_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant/school_id)
  title: text("title").notNull(),
  description: text("description"),
  contentType: text("content_type").notNull().default("link"), // "link" | "text" | "file" | "video"
  contentUrl: text("content_url"),
  contentText: text("content_text"),
  isActive: integer("is_active").notNull().default(1),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
  createdByUserId: varchar("created_by_user_id"),
});

export const insertTrainingItemSchema = createInsertSchema(trainingItems).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertTrainingItem = z.infer<typeof insertTrainingItemSchema>;
export type TrainingItem = typeof trainingItems.$inferSelect;

// ============================================
// TRAINING ASSIGNMENTS (Push to Student App)
// ============================================

export const trainingAssignments = pgTable("training_assignments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant/school_id)
  studentId: varchar("student_id").notNull(),
  trainingItemId: varchar("training_item_id"), // Nullable for direct custom assignments
  customTitle: text("custom_title"),
  customMessage: text("custom_message"),
  dueDate: text("due_date"),
  status: text("status").notNull().default("assigned"), // "assigned" | "viewed" | "completed" | "archived"
  assignedAt: text("assigned_at").default(sql`now()`),
  assignedByUserId: varchar("assigned_by_user_id"),
  viewedAt: text("viewed_at"),
  completedAt: text("completed_at"),
});

export const insertTrainingAssignmentSchema = createInsertSchema(trainingAssignments).omit({ id: true, assignedAt: true });
export type InsertTrainingAssignment = z.infer<typeof insertTrainingAssignmentSchema>;
export type TrainingAssignment = typeof trainingAssignments.$inferSelect;

// ============================================
// LEADERSHIP DOCUMENTS (Secure Document Sharing)
// ============================================

export const leadershipDocuments = pgTable("leadership_documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant/school_id)
  title: text("title").notNull(),
  description: text("description"),
  fileType: text("file_type").notNull(), // "pdf" | "video" | "image" | "audio" | "document"
  fileName: text("file_name").notNull(),
  filePath: text("file_path").notNull(), // Object storage path
  fileSize: integer("file_size"), // Size in bytes
  mimeType: text("mime_type"),
  levelId: varchar("level_id"), // Optional link to leadership level
  accessLevel: text("access_level").notNull().default("leadership"), // "leadership" | "mentors" | "all_staff"
  isActive: integer("is_active").notNull().default(1),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
  uploadedByUserId: varchar("uploaded_by_user_id"),
});

export const insertLeadershipDocumentSchema = createInsertSchema(leadershipDocuments).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertLeadershipDocument = z.infer<typeof insertLeadershipDocumentSchema>;
export type LeadershipDocument = typeof leadershipDocuments.$inferSelect;

// ============================================
// SCHOOL FEATURES (Per-school feature toggles)
// ============================================

export const schoolFeatures = pgTable("school_features", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (school_id)
  featureKey: varchar("feature_key").notNull(),
  enabled: integer("enabled").notNull().default(1), // 1=enabled, 0=disabled
  updatedAt: text("updated_at").default(sql`now()`),
  updatedByUserId: varchar("updated_by_user_id"),
});

export const insertSchoolFeatureSchema = createInsertSchema(schoolFeatures).omit({ id: true });
export type InsertSchoolFeature = z.infer<typeof insertSchoolFeatureSchema>;
export type SchoolFeature = typeof schoolFeatures.$inferSelect;

// Default feature keys for new schools
export const DEFAULT_SCHOOL_FEATURES = [
  "feature_leadership_module",
  "feature_student_training_inbox",
] as const;

export type SchoolFeatureKey = typeof DEFAULT_SCHOOL_FEATURES[number];

// Feature names mapped to plans
export type FeatureName = 
  // Starter features
  | "attendance.log"
  | "belt_history.view"
  | "belt_history.edit"
  | "dashboard.basic"
  // Pro features
  | "belt_requirements"
  | "workshops.tracking"
  | "grading_ready.flag"
  | "instructor_override"
  | "eligibility_report"
  | "progress_bars"
  // Elite features
  | "missed_class_alerts"
  | "attendance_trend_warnings"
  | "monthly_readiness_report"
  | "coaching_flags"
  | "multi_programme_tracking"
  | "exports.advanced"
  | "oos.full"
  | "instructor_portal"
  | "elite_bi";

// ============================================
// DYNAMIC PLAN MANAGEMENT TABLES
// ============================================

// Features Catalog - master list of all available features
export const featuresCatalog = pgTable("features_catalog", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  featureKey: varchar("feature_key", { length: 100 }).notNull().unique(),
  label: text("label").notNull(),
  description: text("description"),
  category: text("category").default("general"), // "core" | "progression" | "insights" | "admin"
  sortOrder: integer("sort_order").default(0),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertFeaturesCatalogSchema = createInsertSchema(featuresCatalog).omit({ id: true, createdAt: true });
export type InsertFeaturesCatalog = z.infer<typeof insertFeaturesCatalogSchema>;
export type FeatureCatalogItem = typeof featuresCatalog.$inferSelect;

// Subscription Plans - customizable plan definitions
export const subscriptionPlans = pgTable("subscription_plans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 100 }).notNull(),
  slug: varchar("slug", { length: 50 }).notNull().unique(), // "starter", "pro", "elite", or custom
  description: text("description"),
  badgeLabel: varchar("badge_label", { length: 50 }), // "Attendance Only", "Progress & Grading"
  badgeColor: varchar("badge_color", { length: 50 }).default("bg-gray-500"),
  isActive: integer("is_active").default(1), // 0=disabled, 1=enabled
  isDefault: integer("is_default").default(0), // 1=assigned to new tenants
  paymentLink: text("payment_link"),
  monthlyPrice: text("monthly_price"), // e.g. "29.99"
  annualPrice: text("annual_price"), // e.g. "299.00"
  billingPeriod: text("billing_period").default("monthly"), // "monthly" | "annual" | "both"
  displayBenefits: text("display_benefits"), // JSON array of benefit strings shown on registration page
  trialEligible: integer("trial_eligible").default(1), // 1=can start a trial, 0=no trial
  isFree: integer("is_free").default(0), // 1=this is a free plan, 0=paid plan
  studentLimit: integer("student_limit"), // null=unlimited
  staffLimit: integer("staff_limit"), // null=unlimited
  locationLimit: integer("location_limit"), // null=unlimited
  oosLevel: text("oos_level"), // null=no OOS, "lite", "full"
  sortOrder: integer("sort_order").default(0),
  createdBy: varchar("created_by"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertSubscriptionPlanSchema = createInsertSchema(subscriptionPlans).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertSubscriptionPlan = z.infer<typeof insertSubscriptionPlanSchema>;
export type SubscriptionPlan = typeof subscriptionPlans.$inferSelect;

// Plan Features - many-to-many relationship between plans and features
export const planFeatures = pgTable("plan_features", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  planId: varchar("plan_id").notNull().references(() => subscriptionPlans.id, { onDelete: "cascade" }),
  featureKey: varchar("feature_key", { length: 100 }).notNull(),
  isEnabled: integer("is_enabled").default(1), // 0=disabled, 1=enabled
}, (table) => [
  unique("plan_feature_unique").on(table.planId, table.featureKey),
]);

export const insertPlanFeatureSchema = createInsertSchema(planFeatures).omit({ id: true });
export type InsertPlanFeature = z.infer<typeof insertPlanFeatureSchema>;
export type PlanFeature = typeof planFeatures.$inferSelect;

// School Feature Overrides - per-school admin overrides on top of plan entitlements
// Legacy school_features table is preserved for backward compatibility
export const schoolFeatureOverrides = pgTable("school_feature_overrides", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolUserId: varchar("school_user_id").notNull(), // Owner (tenant) user id
  featureKey: varchar("feature_key", { length: 100 }).notNull(),
  overrideMode: text("override_mode").notNull().default("inherit"), // "inherit" | "force_on" | "force_off"
  overrideLimit: integer("override_limit"), // Optional limit override
  reason: text("reason"), // Admin note
  createdBy: varchar("created_by"), // Superadmin who created
  createdAt: text("created_at").default(sql`now()`),
}, (table) => [
  unique("school_feature_override_unique").on(table.schoolUserId, table.featureKey),
]);

export const insertSchoolFeatureOverrideSchema = createInsertSchema(schoolFeatureOverrides).omit({ id: true, createdAt: true });
export type InsertSchoolFeatureOverride = z.infer<typeof insertSchoolFeatureOverrideSchema>;
export type SchoolFeatureOverride = typeof schoolFeatureOverrides.$inferSelect;

// ============================================
// STAFF ASSESSMENT SYSTEM
// ============================================

// Assessment Templates - customizable assessment definitions
export const assessmentTemplates = pgTable("assessment_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (school_id)
  name: varchar("name", { length: 200 }).notNull(),
  description: text("description"),
  frequency: varchar("frequency", { length: 50 }).default("monthly"), // "weekly", "monthly", "quarterly", "annually", "ad_hoc"
  isActive: integer("is_active").default(1),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertAssessmentTemplateSchema = createInsertSchema(assessmentTemplates).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAssessmentTemplate = z.infer<typeof insertAssessmentTemplateSchema>;
export type AssessmentTemplate = typeof assessmentTemplates.$inferSelect;

// Assessment Categories - sections within a template
export const assessmentCategories = pgTable("assessment_categories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (school_id)
  templateId: varchar("template_id").notNull().references(() => assessmentTemplates.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 200 }).notNull(),
  description: text("description"),
  weight: integer("weight").default(100), // Percentage weight for scoring
  sortOrder: integer("sort_order").default(0),
});

export const insertAssessmentCategorySchema = createInsertSchema(assessmentCategories).omit({ id: true });
export type InsertAssessmentCategory = z.infer<typeof insertAssessmentCategorySchema>;
export type AssessmentCategory = typeof assessmentCategories.$inferSelect;

// Assessment Questions - individual questions within a category
export const assessmentQuestions = pgTable("assessment_questions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (school_id)
  categoryId: varchar("category_id").notNull().references(() => assessmentCategories.id, { onDelete: "cascade" }),
  question: text("question").notNull(),
  questionType: varchar("question_type", { length: 50 }).default("rating"), // "rating", "text", "yes_no", "scale", "image", "table"
  options: text("options"), // image: URL; table: comma-separated column headers
  minRating: integer("min_rating").default(1),
  maxRating: integer("max_rating").default(5),
  weight: integer("weight").default(100), // Percentage weight within category
  sortOrder: integer("sort_order").default(0),
  isRequired: integer("is_required").default(1),
});

export const insertAssessmentQuestionSchema = createInsertSchema(assessmentQuestions).omit({ id: true });
export type InsertAssessmentQuestion = z.infer<typeof insertAssessmentQuestionSchema>;
export type AssessmentQuestion = typeof assessmentQuestions.$inferSelect;

// Assessment Instances - individual assessments given to staff
export const assessmentInstances = pgTable("assessment_instances", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (school_id)
  templateId: varchar("template_id").notNull().references(() => assessmentTemplates.id, { onDelete: "cascade" }),
  staffMemberId: varchar("staff_member_id").notNull(), // FK to staffMembers
  assessorId: varchar("assessor_id"), // User who performed the assessment
  status: varchar("status", { length: 50 }).default("pending"), // "pending", "in_progress", "completed", "acknowledged"
  dueDate: text("due_date"),
  completedAt: text("completed_at"),
  acknowledgedAt: text("acknowledged_at"),
  overallScore: integer("overall_score"), // Calculated score 0-100
  notes: text("notes"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertAssessmentInstanceSchema = createInsertSchema(assessmentInstances).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAssessmentInstance = z.infer<typeof insertAssessmentInstanceSchema>;
export type AssessmentInstance = typeof assessmentInstances.$inferSelect;

// Assessment Responses - answers to questions in an assessment instance
export const assessmentResponses = pgTable("assessment_responses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (school_id)
  instanceId: varchar("instance_id").notNull().references(() => assessmentInstances.id, { onDelete: "cascade" }),
  questionId: varchar("question_id").notNull().references(() => assessmentQuestions.id, { onDelete: "cascade" }),
  ratingValue: integer("rating_value"), // For rating/scale questions
  textValue: text("text_value"), // For text questions
  booleanValue: integer("boolean_value"), // For yes/no questions (1=yes, 0=no)
  createdAt: text("created_at").default(sql`now()`),
});

export const insertAssessmentResponseSchema = createInsertSchema(assessmentResponses).omit({ id: true, createdAt: true });
export type InsertAssessmentResponse = z.infer<typeof insertAssessmentResponseSchema>;
export type AssessmentResponse = typeof assessmentResponses.$inferSelect;

// ============================================
// STUDENT UPLOADS (Documents, Videos, Pictures uploaded by students via portal)
// ============================================

export const studentUploads = pgTable("student_uploads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (school_id/tenant)
  studentId: varchar("student_id").notNull(), // FK to students
  title: text("title").notNull(),
  description: text("description"),
  category: varchar("category", { length: 50 }).notNull(), // "document" | "video" | "picture"
  fileName: text("file_name").notNull(),
  filePath: text("file_path").notNull(), // Object storage path
  fileSize: integer("file_size"), // Size in bytes
  mimeType: text("mime_type"),
  uploadedBy: varchar("uploaded_by"), // Who uploaded (parent/student portal user or staff id)
  uploadedByType: varchar("uploaded_by_type", { length: 20 }).default("student"), // "student" | "parent" | "staff"
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertStudentUploadSchema = createInsertSchema(studentUploads).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertStudentUpload = z.infer<typeof insertStudentUploadSchema>;
export type StudentUpload = typeof studentUploads.$inferSelect;

// ============================================
// GAMIFICATION BADGES
// ============================================

// Badges - achievement badges that students can earn
export const badges = pgTable("badges", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (school_id/tenant)
  name: text("name").notNull(), // "Attendance Streak", "First Belt Promotion", etc.
  description: text("description"),
  iconName: varchar("icon_name", { length: 50 }).default("award"), // Lucide icon name
  iconColor: varchar("icon_color", { length: 20 }).default("#FFD700"), // Hex color
  badgeType: varchar("badge_type", { length: 50 }).notNull().default("achievement"), // "achievement", "attendance", "training", "belt", "special"
  criteria: text("criteria"), // Human-readable criteria description
  criteriaType: varchar("criteria_type", { length: 50 }), // "attendance_streak", "classes_attended", "belt_promotion", "training_completed", "points_earned", "manual"
  criteriaValue: integer("criteria_value"), // Numeric threshold (e.g., 10 for 10-class streak)
  pointsValue: integer("points_value").default(0), // Bonus points awarded when badge is earned
  isActive: integer("is_active").default(1),
  sortOrder: integer("sort_order").default(0),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertBadgeSchema = createInsertSchema(badges).omit({ id: true, createdAt: true });
export type InsertBadge = z.infer<typeof insertBadgeSchema>;
export type Badge = typeof badges.$inferSelect;

// Student Badges - tracks which badges each student has earned
export const studentBadges = pgTable("student_badges", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (school_id/tenant)
  studentId: varchar("student_id").notNull(), // FK to students
  badgeId: varchar("badge_id").notNull(), // FK to badges
  badgeName: text("badge_name").notNull(), // Denormalized for history
  earnedAt: text("earned_at").notNull(), // ISO date string when badge was earned
  awardedBy: varchar("awarded_by"), // Staff member who awarded (for manual badges)
  note: text("note"), // Optional note about how it was earned
});

export const insertStudentBadgeSchema = createInsertSchema(studentBadges).omit({ id: true });
export type InsertStudentBadge = z.infer<typeof insertStudentBadgeSchema>;
export type StudentBadge = typeof studentBadges.$inferSelect;

// ============================================
// INSTRUCTOR PORTAL
// ============================================

// Instructor accounts - separate login for instructors
export const instructors = pgTable("instructors", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  email: varchar("email").notNull(),
  password: varchar("password").notNull(), // Hashed password
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  phone: varchar("phone"),
  bio: text("bio"),
  specialties: text("specialties").array(), // Array of specialty areas
  linkedStaffId: varchar("linked_staff_id"), // Optional link to staff_members table
  isActive: integer("is_active").default(1), // 1 = active, 0 = inactive
  lastLoginAt: text("last_login_at"),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertInstructorSchema = createInsertSchema(instructors).omit({ id: true, createdAt: true });
export type InsertInstructor = z.infer<typeof insertInstructorSchema>;
export type Instructor = typeof instructors.$inferSelect;

export const instructorAppInvites = pgTable("instructor_app_invites", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  staffMemberId: varchar("staff_member_id"),
  instructorId: varchar("instructor_id"),
  email: text("email").notNull(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  role: text("role").default("instructor"),
  token: text("token").notNull(),
  status: text("status").notNull().default("pending"),
  expiresAt: text("expires_at").notNull(),
  acceptedAt: text("accepted_at"),
  createdAt: text("created_at").default(sql`now()`),
});

export type InstructorAppInvite = typeof instructorAppInvites.$inferSelect;

// Class Plans - documents/plans shared with instructors
export const classPlans = pgTable("class_plans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  title: text("title").notNull(),
  description: text("description"),
  category: varchar("category", { length: 50 }).default("general"), // general, curriculum, technique, drill, warmup, etc.
  fileName: text("file_name"), // For uploaded files
  filePath: text("file_path"), // Object storage path
  fileSize: integer("file_size"),
  mimeType: text("mime_type"),
  content: text("content"), // For text-based plans (optional)
  sections: text("sections"), // JSON array of {name, content} objects
  targetClasses: text("target_classes").array(), // Class IDs this plan applies to
  targetInstructors: text("target_instructors").array(), // Specific instructor IDs (null = all)
  isPublished: integer("is_published").default(1),
  publishedAt: text("published_at"),
  pushedAt: text("pushed_at"),
  pushedBy: varchar("pushed_by"),
  createdBy: varchar("created_by"), // Staff member who created
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertClassPlanSchema = createInsertSchema(classPlans).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertClassPlan = z.infer<typeof insertClassPlanSchema>;
export type ClassPlan = typeof classPlans.$inferSelect;

// Instructor Messages - direct messages/notes to instructors
export const instructorMessages = pgTable("instructor_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  title: text("title").notNull(),
  content: text("content").notNull(),
  priority: varchar("priority").default("normal"), // low, normal, high, urgent
  targetInstructors: text("target_instructors").array(), // Specific instructor IDs (null = all)
  readBy: text("read_by").array(), // Array of instructor IDs who have read this message
  publishedAt: text("published_at"),
  expiresAt: text("expires_at"),
  createdBy: varchar("created_by"),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertInstructorMessageSchema = createInsertSchema(instructorMessages).omit({ id: true, createdAt: true });
export type InsertInstructorMessage = z.infer<typeof insertInstructorMessageSchema>;
export type InstructorMessage = typeof instructorMessages.$inferSelect;

// Task Stripe Types - defines the different stripe types available for awarding
export const taskStripeTypes = pgTable("task_stripe_types", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  name: text("name").notNull(),
  colour: text("colour").notNull(), // Hex colour code
  category: varchar("category", { length: 50 }).notNull(), // 'physical' or 'life_skills'
  description: text("description"),
  displayOrder: integer("display_order").default(0),
  isActive: integer("is_active").default(1),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertTaskStripeTypeSchema = createInsertSchema(taskStripeTypes).omit({ id: true, createdAt: true });
export type InsertTaskStripeType = z.infer<typeof insertTaskStripeTypeSchema>;
export type TaskStripeType = typeof taskStripeTypes.$inferSelect;

// Student Task Stripes - tracks which stripes have been awarded to students
export const studentTaskStripes = pgTable("student_task_stripes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  studentId: varchar("student_id").notNull(),
  stripeTypeId: varchar("stripe_type_id").notNull(),
  awardedAt: text("awarded_at").default(sql`now()`),
  awardedByUserId: varchar("awarded_by_user_id"),
  notes: text("notes"),
});

export const insertStudentTaskStripeSchema = createInsertSchema(studentTaskStripes).omit({ id: true, awardedAt: true });
export type InsertStudentTaskStripe = z.infer<typeof insertStudentTaskStripeSchema>;
export type StudentTaskStripe = typeof studentTaskStripes.$inferSelect;

// Grading Templates - owner-defined grading sheets
export const gradingTemplates = pgTable("grading_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  name: text("name").notNull(),
  styleId: varchar("style_id"),
  beltSystemId: varchar("belt_system_id"),
  description: text("description"),
  passRate: integer("pass_rate").default(70),
  isActive: integer("is_active").notNull().default(1),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertGradingTemplateSchema = createInsertSchema(gradingTemplates).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertGradingTemplate = z.infer<typeof insertGradingTemplateSchema>;
export type GradingTemplate = typeof gradingTemplates.$inferSelect;

// Grading Template Criteria - individual test items within a template
export const gradingTemplateCriteria = pgTable("grading_template_criteria", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  templateId: varchar("template_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  scoringType: text("scoring_type").notNull().default("pass_fail"),
  options: text("options"),
  maxScore: integer("max_score"),
  passingScore: integer("passing_score"),
  beltRankIds: text("belt_rank_ids"),
  points: integer("points").default(0),
  sortOrder: integer("sort_order").default(0),
  isRequired: integer("is_required").notNull().default(1),
});

export const insertGradingTemplateCriteriaSchema = createInsertSchema(gradingTemplateCriteria).omit({ id: true });
export type InsertGradingTemplateCriteria = z.infer<typeof insertGradingTemplateCriteriaSchema>;
export type GradingTemplateCriteria = typeof gradingTemplateCriteria.$inferSelect;

// Grading Sessions - actual grading events
export const gradingSessions = pgTable("grading_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  templateId: varchar("template_id").notNull(),
  name: text("name").notNull(),
  date: text("date").notNull(),
  locationId: varchar("location_id"),
  instructorId: varchar("instructor_id"),
  styleId: varchar("style_id"),
  beltSystemId: varchar("belt_system_id"),
  status: text("status").notNull().default("draft"),
  notes: text("notes"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertGradingSessionSchema = createInsertSchema(gradingSessions).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertGradingSession = z.infer<typeof insertGradingSessionSchema>;
export type GradingSession = typeof gradingSessions.$inferSelect;

// Grading Session Students - students enrolled in a grading session
export const gradingSessionStudents = pgTable("grading_session_students", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  sessionId: varchar("session_id").notNull(),
  studentId: varchar("student_id").notNull(),
  targetBeltId: varchar("target_belt_id"),
  overallResult: text("overall_result"),
  notes: text("notes"),
});

export const insertGradingSessionStudentSchema = createInsertSchema(gradingSessionStudents).omit({ id: true });
export type InsertGradingSessionStudent = z.infer<typeof insertGradingSessionStudentSchema>;
export type GradingSessionStudent = typeof gradingSessionStudents.$inferSelect;

// Grading Scores - individual scores for each student per criterion
export const gradingScores = pgTable("grading_scores", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  sessionId: varchar("session_id").notNull(),
  sessionStudentId: varchar("session_student_id").notNull(),
  criteriaId: varchar("criteria_id").notNull(),
  score: text("score"),
  numericScore: integer("numeric_score"),
  notes: text("notes"),
});

export const insertGradingScoreSchema = createInsertSchema(gradingScores).omit({ id: true });
export type InsertGradingScore = z.infer<typeof insertGradingScoreSchema>;
export type GradingScore = typeof gradingScores.$inferSelect;

// ========== Ops & Compliance Vault ==========

export const vaultCategories = pgTable("vault_categories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  sortOrder: integer("sort_order").default(0),
  isActive: integer("is_active").notNull().default(1),
});

export const insertVaultCategorySchema = createInsertSchema(vaultCategories).omit({ id: true });
export type InsertVaultCategory = z.infer<typeof insertVaultCategorySchema>;
export type VaultCategory = typeof vaultCategories.$inferSelect;

export const vaultDocuments = pgTable("vault_documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  categoryId: varchar("category_id"),
  title: text("title").notNull(),
  description: text("description"),
  isPinned: integer("is_pinned").notNull().default(0),
  isRequired: integer("is_required").notNull().default(0),
  sharedToPortal: integer("shared_to_portal").notNull().default(0),
  scope: text("scope").notNull().default("GLOBAL"),
  isArchived: integer("is_archived").notNull().default(0),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertVaultDocumentSchema = createInsertSchema(vaultDocuments).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertVaultDocument = z.infer<typeof insertVaultDocumentSchema>;
export type VaultDocument = typeof vaultDocuments.$inferSelect;

export const vaultDocumentVersions = pgTable("vault_document_versions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  documentId: varchar("document_id").notNull(),
  versionLabel: text("version_label").notNull(),
  effectiveDate: text("effective_date"),
  objectPath: text("object_path").notNull(),
  fileName: text("file_name").notNull(),
  fileSize: integer("file_size"),
  isCurrent: integer("is_current").notNull().default(1),
  uploadedAt: text("uploaded_at").default(sql`now()`),
});

export const insertVaultDocumentVersionSchema = createInsertSchema(vaultDocumentVersions).omit({ id: true, uploadedAt: true });
export type InsertVaultDocumentVersion = z.infer<typeof insertVaultDocumentVersionSchema>;
export type VaultDocumentVersion = typeof vaultDocumentVersions.$inferSelect;

export const vaultDocumentLocations = pgTable("vault_document_locations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  documentId: varchar("document_id").notNull(),
  locationId: varchar("location_id").notNull(),
});

export const insertVaultDocumentLocationSchema = createInsertSchema(vaultDocumentLocations).omit({ id: true });
export type InsertVaultDocumentLocation = z.infer<typeof insertVaultDocumentLocationSchema>;
export type VaultDocumentLocation = typeof vaultDocumentLocations.$inferSelect;

export const vaultAcknowledgements = pgTable("vault_acknowledgements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  documentId: varchar("document_id").notNull(),
  versionId: varchar("version_id").notNull(),
  staffId: varchar("staff_id").notNull(),
  acknowledgedAt: text("acknowledged_at").default(sql`now()`),
});

export const insertVaultAcknowledgementSchema = createInsertSchema(vaultAcknowledgements).omit({ id: true, acknowledgedAt: true });
export type InsertVaultAcknowledgement = z.infer<typeof insertVaultAcknowledgementSchema>;
export type VaultAcknowledgement = typeof vaultAcknowledgements.$inferSelect;

// =====================
// PROSPECTS MANAGEMENT
// =====================

export const pipelineStages = pgTable("pipeline_stages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  key: varchar("key").notNull(),
  label: varchar("label").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: integer("is_active").notNull().default(1),
});

export const insertPipelineStageSchema = createInsertSchema(pipelineStages).omit({ id: true });
export type InsertPipelineStage = z.infer<typeof insertPipelineStageSchema>;
export type PipelineStage = typeof pipelineStages.$inferSelect;

export const trialTypes = pgTable("trial_types", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  name: varchar("name").notNull(),
  trialKind: varchar("trial_kind").notNull().default("FREE"),
  price: text("price"),
  paymentLink: text("payment_link"),
  durationMode: varchar("duration_mode").notNull().default("ONE_CLASS"),
  durationValue: integer("duration_value"),
  defaultProgrammeId: varchar("default_programme_id"),
  isActive: integer("is_active").notNull().default(1),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const insertTrialTypeSchema = createInsertSchema(trialTypes).omit({ id: true });
export type InsertTrialType = z.infer<typeof insertTrialTypeSchema>;
export type TrialType = typeof trialTypes.$inferSelect;

export const prospects = pgTable("prospects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  phone: text("phone"),
  email: text("email"),
  ageGroup: varchar("age_group").notNull().default("ADULTS"),
  guardianName: text("guardian_name"),
  leadSource: varchar("lead_source"),
  stage: varchar("stage").notNull().default("NEW_LEAD"),
  status: varchar("status").notNull().default("ACTIVE"),
  tags: text("tags").array(),
  notes: text("notes"),
  nextActionType: varchar("next_action_type").default("NONE"),
  nextActionDueAt: text("next_action_due_at"),
  createdByUserId: varchar("created_by_user_id"),
  source: text("source").default("manual"),
  trialStartAt: text("trial_start_at"),
  trialEndAt: text("trial_end_at"),
  programme: text("programme"),
  ghlLocationId: text("ghl_location_id"),
  ghlContactId: text("ghl_contact_id"),
  ghlAppointmentId: text("ghl_appointment_id"),
  ghlCalendarId: text("ghl_calendar_id"),
  ghlCalendarName: text("ghl_calendar_name"),
  lastEventType: text("last_event_type"),
  lastEventAt: text("last_event_at"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertProspectSchema = createInsertSchema(prospects).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertProspect = z.infer<typeof insertProspectSchema>;
export type Prospect = typeof prospects.$inferSelect;

export const trialBookings = pgTable("trial_bookings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  prospectId: varchar("prospect_id").notNull(),
  trialTypeId: varchar("trial_type_id").notNull(),
  classId: varchar("class_id"),
  startAt: text("start_at").notNull(),
  status: varchar("status").notNull().default("BOOKED"),
  paidStatus: varchar("paid_status").notNull().default("NOT_REQUIRED"),
  amountPaid: text("amount_paid"),
  paymentLink: text("payment_link"),
  bookedByUserId: varchar("booked_by_user_id"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertTrialBookingSchema = createInsertSchema(trialBookings).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertTrialBooking = z.infer<typeof insertTrialBookingSchema>;
export type TrialBooking = typeof trialBookings.$inferSelect;

export const prospectOutcomes = pgTable("prospect_outcomes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  prospectId: varchar("prospect_id").notNull(),
  trialBookingId: varchar("trial_booking_id"),
  outcome: varchar("outcome").notNull(),
  offerProgrammeId: varchar("offer_programme_id"),
  offerAmount: text("offer_amount"),
  notes: text("notes"),
  createdByUserId: varchar("created_by_user_id"),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertProspectOutcomeSchema = createInsertSchema(prospectOutcomes).omit({ id: true, createdAt: true });
export type InsertProspectOutcome = z.infer<typeof insertProspectOutcomeSchema>;
export type ProspectOutcome = typeof prospectOutcomes.$inferSelect;

// ===== CLASS BOOKING SYSTEM =====

export const classBookingSettings = pgTable("class_booking_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  classId: varchar("class_id").notNull().unique(),
  bookingOpenDaysAhead: integer("booking_open_days_ahead").notNull().default(14),
  bookingCloseMinutesBefore: integer("booking_close_minutes_before").notNull().default(60),
  cancelCloseMinutesBefore: integer("cancel_close_minutes_before").notNull().default(120),
  allowWaitlist: integer("allow_waitlist").notNull().default(1),
  allowedMembershipTypes: text("allowed_membership_types").array().default([]),
  defaultFormId: varchar("default_form_id"),
  isEnabled: integer("is_enabled").notNull().default(1),
});

export const insertClassBookingSettingsSchema = createInsertSchema(classBookingSettings).omit({ id: true });
export type InsertClassBookingSettings = z.infer<typeof insertClassBookingSettingsSchema>;
export type ClassBookingSettings = typeof classBookingSettings.$inferSelect;

export const classSessionInstances = pgTable("class_session_instances", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  classId: varchar("class_id").notNull(),
  sessionDate: text("session_date").notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  capacityOverride: integer("capacity_override"),
  status: text("status").notNull().default("open"),
  sessionFormId: varchar("session_form_id"),
  createdAt: text("created_at").default(sql`now()`),
}, (table) => [
  unique("class_session_instances_unique").on(table.userId, table.classId, table.sessionDate),
]);

export const insertClassSessionInstanceSchema = createInsertSchema(classSessionInstances).omit({ id: true, createdAt: true });
export type InsertClassSessionInstance = z.infer<typeof insertClassSessionInstanceSchema>;
export type ClassSessionInstance = typeof classSessionInstances.$inferSelect;

export const classBookings = pgTable("class_bookings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  sessionInstanceId: varchar("session_instance_id").notNull(),
  studentId: varchar("student_id").notNull(),
  status: text("status").notNull().default("booked"),
  source: text("source").notNull().default("portal"),
  formResponseId: varchar("form_response_id"),
  createdAt: text("created_at").default(sql`now()`),
  cancelledAt: text("cancelled_at"),
}, (table) => [
  unique("class_bookings_unique").on(table.sessionInstanceId, table.studentId),
]);

export const insertClassBookingSchema = createInsertSchema(classBookings).omit({ id: true, createdAt: true, cancelledAt: true });
export type InsertClassBooking = z.infer<typeof insertClassBookingSchema>;
export type ClassBooking = typeof classBookings.$inferSelect;

export const classWaitlist = pgTable("class_waitlist", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  sessionInstanceId: varchar("session_instance_id").notNull(),
  studentId: varchar("student_id").notNull(),
  position: integer("position").notNull(),
  status: text("status").notNull().default("waiting"),
  message: text("message"),
  promotedToBookingId: varchar("promoted_to_booking_id"),
  createdAt: text("created_at").default(sql`now()`),
}, (table) => [
  unique("class_waitlist_unique").on(table.sessionInstanceId, table.studentId),
]);

export const insertClassWaitlistSchema = createInsertSchema(classWaitlist).omit({ id: true, createdAt: true, promotedToBookingId: true });
export type InsertClassWaitlist = z.infer<typeof insertClassWaitlistSchema>;
export type ClassWaitlistEntry = typeof classWaitlist.$inferSelect;

export const bookingForms = pgTable("booking_forms", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  isActive: integer("is_active").notNull().default(1),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertBookingFormSchema = createInsertSchema(bookingForms).omit({ id: true, createdAt: true });
export type InsertBookingForm = z.infer<typeof insertBookingFormSchema>;
export type BookingForm = typeof bookingForms.$inferSelect;

export const bookingFormVersions = pgTable("booking_form_versions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  formId: varchar("form_id").notNull(),
  versionNumber: integer("version_number").notNull().default(1),
  schemaJson: text("schema_json").notNull(),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertBookingFormVersionSchema = createInsertSchema(bookingFormVersions).omit({ id: true, createdAt: true });
export type InsertBookingFormVersion = z.infer<typeof insertBookingFormVersionSchema>;
export type BookingFormVersion = typeof bookingFormVersions.$inferSelect;

export const bookingFormResponses = pgTable("booking_form_responses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  bookingId: varchar("booking_id").notNull(),
  formVersionId: varchar("form_version_id").notNull(),
  answersJson: text("answers_json").notNull(),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertBookingFormResponseSchema = createInsertSchema(bookingFormResponses).omit({ id: true, createdAt: true });
export type InsertBookingFormResponse = z.infer<typeof insertBookingFormResponseSchema>;
export type BookingFormResponse = typeof bookingFormResponses.$inferSelect;

// ============================================
// FINANCE MODULE
// ============================================

export const financeCategories = pgTable("finance_categories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  type: text("type").notNull(), // 'income' | 'expense'
  name: text("name").notNull(),
  isDefault: integer("is_default").notNull().default(0),
  isArchived: integer("is_archived").notNull().default(0),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertFinanceCategorySchema = createInsertSchema(financeCategories).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertFinanceCategory = z.infer<typeof insertFinanceCategorySchema>;
export type FinanceCategory = typeof financeCategories.$inferSelect;

export const financeTransactions = pgTable("finance_transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  locationId: varchar("location_id"),
  type: text("type").notNull(), // 'income' | 'expense'
  categoryId: varchar("category_id").notNull(),
  date: text("date").notNull(),
  amountCents: integer("amount_cents").notNull(),
  description: text("description").notNull(),
  vendor: text("vendor"),
  notes: text("notes"),
  receiptRef: text("receipt_ref"),
  isRecurringInstance: integer("is_recurring_instance").notNull().default(0),
  recurringRuleId: varchar("recurring_rule_id"),
  provider: text("provider"),
  providerTransactionId: text("provider_transaction_id"),
  status: text("status"),
  currency: text("currency").default("GBP"),
  studentId: varchar("student_id"),
  providerCustomerId: text("provider_customer_id"),
  providerSubscriptionId: text("provider_subscription_id"),
  mappingStatus: text("mapping_status").default("UNMAPPED"),
  mappingReason: text("mapping_reason"),
  autoCategory: text("auto_category"),
  categorySource: text("category_source").default("auto"),
  rawDescription: text("raw_description"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertFinanceTransactionSchema = createInsertSchema(financeTransactions).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertFinanceTransaction = z.infer<typeof insertFinanceTransactionSchema>;
export type FinanceTransaction = typeof financeTransactions.$inferSelect;

export const transactionCategoryRules = pgTable("transaction_category_rules", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  provider: text("provider"),
  matchType: text("match_type").notNull(),
  matchValue: text("match_value").notNull(),
  direction: text("direction").notNull().default("any"),
  category: text("category").notNull(),
  priority: integer("priority").notNull().default(0),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertTransactionCategoryRuleSchema = createInsertSchema(transactionCategoryRules).omit({ id: true, createdAt: true });
export type InsertTransactionCategoryRule = z.infer<typeof insertTransactionCategoryRuleSchema>;
export type TransactionCategoryRule = typeof transactionCategoryRules.$inferSelect;

export const financeRecurringRules = pgTable("finance_recurring_rules", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  locationId: varchar("location_id"),
  type: text("type").notNull(), // 'income' | 'expense'
  categoryId: varchar("category_id").notNull(),
  amountCents: integer("amount_cents").notNull(),
  description: text("description").notNull(),
  vendor: text("vendor"),
  notes: text("notes"),
  frequency: text("frequency").notNull(), // 'weekly' | 'monthly' | 'quarterly' | 'yearly'
  dayOfMonth: integer("day_of_month"),
  dayOfWeek: integer("day_of_week"),
  startDate: text("start_date").notNull(),
  endDate: text("end_date"),
  nextRunDate: text("next_run_date").notNull(),
  isActive: integer("is_active").notNull().default(1),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertFinanceRecurringRuleSchema = createInsertSchema(financeRecurringRules).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertFinanceRecurringRule = z.infer<typeof insertFinanceRecurringRuleSchema>;
export type FinanceRecurringRule = typeof financeRecurringRules.$inferSelect;

export const calendarEvents = pgTable("calendar_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  eventType: text("event_type").notNull(), // 'custom' | 'holiday' | 'closure' | 'staff_holiday' | 'seminar' | 'competition' | 'other'
  date: text("date").notNull(), // YYYY-MM-DD
  endDate: text("end_date"), // YYYY-MM-DD for multi-day events
  time: text("time"), // HH:MM
  endTime: text("end_time"), // HH:MM
  allDay: integer("all_day").notNull().default(1),
  locationId: varchar("location_id"),
  color: text("color").notNull().default("#6366f1"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertCalendarEventSchema = createInsertSchema(calendarEvents).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertCalendarEvent = z.infer<typeof insertCalendarEventSchema>;
export type CalendarEvent = typeof calendarEvents.$inferSelect;

// Class Log Templates & Entries
export const classLogTemplates = pgTable("class_log_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  name: text("name").notNull(),
  isActive: integer("is_active").notNull().default(1),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertClassLogTemplateSchema = createInsertSchema(classLogTemplates).omit({ id: true, createdAt: true });
export type InsertClassLogTemplate = z.infer<typeof insertClassLogTemplateSchema>;
export type ClassLogTemplate = typeof classLogTemplates.$inferSelect;

export const classLogTemplateFields = pgTable("class_log_template_fields", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  templateId: varchar("template_id").notNull(),
  label: text("label").notNull(),
  fieldType: text("field_type").notNull().default("text"),
  options: text("options"),
  required: integer("required").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const insertClassLogTemplateFieldSchema = createInsertSchema(classLogTemplateFields).omit({ id: true });
export type InsertClassLogTemplateField = z.infer<typeof insertClassLogTemplateFieldSchema>;
export type ClassLogTemplateField = typeof classLogTemplateFields.$inferSelect;

export const classLogEntries = pgTable("class_log_entries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  classId: varchar("class_id").notNull(),
  sessionDate: text("session_date").notNull(),
  instructorId: varchar("instructor_id"),
  instructorName: text("instructor_name"),
  templateId: varchar("template_id"),
  fieldValues: text("field_values"),
  notes: text("notes"),
  submittedAt: text("submitted_at").default(sql`now()`),
});

export const insertClassLogEntrySchema = createInsertSchema(classLogEntries).omit({ id: true, submittedAt: true });
export type InsertClassLogEntry = z.infer<typeof insertClassLogEntrySchema>;
export type ClassLogEntry = typeof classLogEntries.$inferSelect;

// Timesheets - owner builds and pushes to instructor portal
export const timesheets = pgTable("timesheets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  title: text("title").notNull(),
  weekStarting: text("week_starting").notNull(),
  status: text("status").notNull().default("draft"),
  publishedAt: text("published_at"),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertTimesheetSchema = createInsertSchema(timesheets).omit({ id: true, createdAt: true });
export type InsertTimesheet = z.infer<typeof insertTimesheetSchema>;
export type Timesheet = typeof timesheets.$inferSelect;

// Timesheet Entries - individual shifts/rows on a timesheet
export const timesheetEntries = pgTable("timesheet_entries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  timesheetId: varchar("timesheet_id").notNull(),
  instructorId: varchar("instructor_id").notNull(),
  date: text("date").notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  breakMinutes: integer("break_minutes").default(0),
  hourlyRatePence: integer("hourly_rate_pence"),
  status: text("status").notNull().default("pending"),
  role: text("role"),
  location: text("location"),
  notes: text("notes"),
});

export const insertTimesheetEntrySchema = createInsertSchema(timesheetEntries).omit({ id: true });
export type InsertTimesheetEntry = z.infer<typeof insertTimesheetEntrySchema>;
export type TimesheetEntry = typeof timesheetEntries.$inferSelect;

export const usageEvents = pgTable("usage_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull(),
  userId: varchar("user_id"),
  eventType: text("event_type").notNull(),
  eventCategory: text("event_category").notNull(),
  eventValue: integer("event_value"),
  metadata: text("metadata"),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertUsageEventSchema = createInsertSchema(usageEvents).omit({ id: true, createdAt: true });
export type InsertUsageEvent = z.infer<typeof insertUsageEventSchema>;
export type UsageEvent = typeof usageEvents.$inferSelect;

export const engagementDailyRollups = pgTable("engagement_daily_rollups", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull(),
  date: text("date").notNull(),
  loginsCount: integer("logins_count").notNull().default(0),
  attendanceLogsCount: integer("attendance_logs_count").notNull().default(0),
  studentEditsCount: integer("student_edits_count").notNull().default(0),
  reportsViewedCount: integer("reports_viewed_count").notNull().default(0),
  distinctFeaturesUsed: integer("distinct_features_used").notNull().default(0),
  totalEventsCount: integer("total_events_count").notNull().default(0),
});

export const insertEngagementDailyRollupSchema = createInsertSchema(engagementDailyRollups).omit({ id: true });
export type InsertEngagementDailyRollup = z.infer<typeof insertEngagementDailyRollupSchema>;
export type EngagementDailyRollup = typeof engagementDailyRollups.$inferSelect;

export const paymentProviderConnections = pgTable("payment_provider_connections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  provider: text("provider").notNull(),
  isConnected: integer("is_connected").notNull().default(0),
  lastSyncedAt: text("last_synced_at"),
  syncStatus: text("sync_status").notNull().default("OK"),
  lastError: text("last_error"),
  syncIntervalHours: integer("sync_interval_hours").notNull().default(6),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertPaymentProviderConnectionSchema = createInsertSchema(paymentProviderConnections).omit({ id: true });
export type InsertPaymentProviderConnection = z.infer<typeof insertPaymentProviderConnectionSchema>;
export type PaymentProviderConnection = typeof paymentProviderConnections.$inferSelect;

export const subscriptions = pgTable("subscriptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  studentId: varchar("student_id"),
  provider: text("provider").notNull(),
  providerSubscriptionId: text("provider_subscription_id").notNull(),
  providerCustomerId: text("provider_customer_id"),
  status: text("status").notNull().default("active"),
  amountCents: integer("amount_cents").notNull(),
  currency: text("currency").notNull().default("GBP"),
  interval: text("interval").notNull().default("monthly"),
  nextBillingDate: text("next_billing_date"),
  startDate: text("start_date").notNull(),
  cancelledAt: text("cancelled_at"),
  metadata: text("metadata"),
  needsMapping: integer("needs_mapping").notNull().default(0),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertSubscriptionSchema = createInsertSchema(subscriptions).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;
export type Subscription = typeof subscriptions.$inferSelect;

export const financeDailyRollups = pgTable("finance_daily_rollups", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  date: text("date").notNull(),
  totalIncomeCents: integer("total_income_cents").notNull().default(0),
  totalExpenseCents: integer("total_expense_cents").notNull().default(0),
  totalRefundCents: integer("total_refund_cents").notNull().default(0),
  mrrCents: integer("mrr_cents").notNull().default(0),
  activeSubscriptions: integer("active_subscriptions").notNull().default(0),
  failedPaymentsCents: integer("failed_payments_cents").notNull().default(0),
  failedPaymentsCount: integer("failed_payments_count").notNull().default(0),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertFinanceDailyRollupSchema = createInsertSchema(financeDailyRollups).omit({ id: true, createdAt: true });
export type InsertFinanceDailyRollup = z.infer<typeof insertFinanceDailyRollupSchema>;
export type FinanceDailyRollup = typeof financeDailyRollups.$inferSelect;

export const eliteFinanceSnapshots = pgTable("elite_finance_snapshots", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  snapshotDate: text("snapshot_date").notNull(),
  metrics: text("metrics").notNull(),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertEliteFinanceSnapshotSchema = createInsertSchema(eliteFinanceSnapshots).omit({ id: true, createdAt: true });
export type InsertEliteFinanceSnapshot = z.infer<typeof insertEliteFinanceSnapshotSchema>;
export type EliteFinanceSnapshot = typeof eliteFinanceSnapshots.$inferSelect;

export const automationOutbox = pgTable("automation_outbox", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  eventKey: text("event_key").notNull(),
  eventType: text("event_type").notNull(),
  payloadJson: text("payload_json").notNull(),
  status: text("status").notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0),
  lastError: text("last_error"),
  nextAttemptAt: text("next_attempt_at"),
  createdAt: text("created_at").default(sql`now()`),
  sentAt: text("sent_at"),
});

export const insertAutomationOutboxSchema = createInsertSchema(automationOutbox).omit({ id: true, createdAt: true });
export type InsertAutomationOutbox = z.infer<typeof insertAutomationOutboxSchema>;
export type AutomationOutbox = typeof automationOutbox.$inferSelect;

export const budoPulseIntegrations = pgTable("budo_pulse_integrations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  enabled: integer("enabled").notNull().default(0),
  ghlLocationId: text("ghl_location_id"),
  ghlApiKeyRef: text("ghl_api_key_ref"),
  webhookUrlPaymentFailed: text("webhook_url_payment_failed"),
  webhookUrlPaymentFailedEscalation: text("webhook_url_payment_failed_escalation"),
  webhookUrlPaymentRecovered: text("webhook_url_payment_recovered"),
  quietHoursStart: text("quiet_hours_start"),
  quietHoursEnd: text("quiet_hours_end"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertBudoPulseIntegrationSchema = createInsertSchema(budoPulseIntegrations).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertBudoPulseIntegration = z.infer<typeof insertBudoPulseIntegrationSchema>;
export type BudoPulseIntegration = typeof budoPulseIntegrations.$inferSelect;

export const ghlIntegrations = pgTable("ghl_integrations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  ghlLocationId: text("ghl_location_id"),
  inboundWebhookSecret: text("inbound_webhook_secret"),
  isEnabled: integer("is_enabled").notNull().default(1),
  studentSyncTags: text("student_sync_tags"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertGhlIntegrationSchema = createInsertSchema(ghlIntegrations).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertGhlIntegration = z.infer<typeof insertGhlIntegrationSchema>;
export type GhlIntegration = typeof ghlIntegrations.$inferSelect;

export const ghlCalendarProgrammeMap = pgTable("ghl_calendar_programme_map", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  ghlCalendarId: text("ghl_calendar_id"),
  ghlCalendarName: text("ghl_calendar_name"),
  programmeName: text("programme_name").notNull(),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertGhlCalendarProgrammeMapSchema = createInsertSchema(ghlCalendarProgrammeMap).omit({ id: true, createdAt: true });
export type InsertGhlCalendarProgrammeMap = z.infer<typeof insertGhlCalendarProgrammeMapSchema>;
export type GhlCalendarProgrammeMap = typeof ghlCalendarProgrammeMap.$inferSelect;

export const webhookEventLogs = pgTable("webhook_event_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id"),
  source: text("source").notNull().default("ghl"),
  eventType: text("event_type"),
  appointmentId: text("appointment_id"),
  payloadJson: text("payload_json"),
  receivedAt: text("received_at").default(sql`now()`),
  status: text("status").notNull().default("OK"),
  errorMessage: text("error_message"),
});

// Franchise Groups — HQ franchise/licence holders
export const franchiseGroups = pgTable("franchise_groups", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ownerId: varchar("owner_id").notNull(), // HQ owner userId
  name: text("name").notNull(),
  isActive: integer("is_active").notNull().default(1),
  hqMonthlyFee: integer("hq_monthly_fee").notNull().default(19900), // £199 in pence
  franchiseeMonthlyFee: integer("franchisee_monthly_fee").notNull().default(12900), // £129 in pence
  platformShare: integer("platform_share").notNull().default(7900), // £79 in pence
  ownerShare: integer("owner_share").notNull().default(5000), // £50 in pence
  notes: text("notes"),
  platformName: text("platform_name"),
  logoUrl: text("logo_url"),
  primaryColor: text("primary_color").default("#7c3aed"),
  supportEmail: text("support_email"),
  tagline: text("tagline"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertFranchiseGroupSchema = createInsertSchema(franchiseGroups).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertFranchiseGroup = z.infer<typeof insertFranchiseGroupSchema>;
export type FranchiseGroup = typeof franchiseGroups.$inferSelect;

// Franchise Members — sub-schools linked to a franchise group
export const franchiseMembers = pgTable("franchise_members", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  franchiseGroupId: varchar("franchise_group_id").notNull(),
  schoolUserId: varchar("school_user_id"), // franchisee owner userId, null until accepted
  status: text("status").notNull().default("pending"), // pending | active | suspended | removed
  joinedAt: text("joined_at"),
  inviteEmail: text("invite_email").notNull(),
  inviteCode: varchar("invite_code").notNull(),
  schoolName: text("school_name"),
  onboardingChecklist: text("onboarding_checklist"), // JSON: { steps: [{key,label,completed,completedAt}] }
  createdAt: text("created_at").default(sql`now()`),
});

export const insertFranchiseMemberSchema = createInsertSchema(franchiseMembers).omit({ id: true, createdAt: true });
export type InsertFranchiseMember = z.infer<typeof insertFranchiseMemberSchema>;
export type FranchiseMember = typeof franchiseMembers.$inferSelect;

// ===== HQ DASHBOARD =====

export const hqAlerts = pgTable("hq_alerts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  franchiseGroupId: varchar("franchise_group_id").notNull(),
  schoolUserId: varchar("school_user_id").notNull(),
  schoolName: text("school_name").notNull(),
  reason: text("reason").notNull(),
  severity: varchar("severity").notNull().default("info"),
  resolvedAt: text("resolved_at"),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertHqAlertSchema = createInsertSchema(hqAlerts).omit({ id: true, createdAt: true });
export type InsertHqAlert = z.infer<typeof insertHqAlertSchema>;
export type HqAlert = typeof hqAlerts.$inferSelect;

export const hqTasks = pgTable("hq_tasks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  franchiseGroupId: varchar("franchise_group_id").notNull(),
  schoolUserId: varchar("school_user_id").notNull(),
  title: text("title").notNull(),
  priority: varchar("priority").notNull().default("medium"),
  assignedTo: text("assigned_to"),
  dueDate: text("due_date"),
  status: varchar("status").notNull().default("open"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertHqTaskSchema = createInsertSchema(hqTasks).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertHqTask = z.infer<typeof insertHqTaskSchema>;
export type HqTask = typeof hqTasks.$inferSelect;

// ============================================
// SCHOOL FORMS (Custom Form Builder)
// ============================================

export const schoolForms = pgTable("school_forms", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  status: varchar("status", { length: 20 }).notNull().default("draft"),
  assignTo: varchar("assign_to", { length: 20 }).notNull().default("instructors"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertSchoolFormSchema = createInsertSchema(schoolForms).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertSchoolForm = z.infer<typeof insertSchoolFormSchema>;
export type SchoolForm = typeof schoolForms.$inferSelect;

export const schoolFormFields = pgTable("school_form_fields", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  formId: varchar("form_id").notNull(),
  userId: varchar("user_id").notNull(),
  label: text("label").notNull(),
  fieldType: varchar("field_type", { length: 30 }).notNull().default("text"),
  options: text("options"),
  required: integer("required").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
  imageUrl: text("image_url"),
  description: text("description"),
});

export const insertSchoolFormFieldSchema = createInsertSchema(schoolFormFields).omit({ id: true });
export type InsertSchoolFormField = z.infer<typeof insertSchoolFormFieldSchema>;
export type SchoolFormField = typeof schoolFormFields.$inferSelect;

export const schoolFormSubmissions = pgTable("school_form_submissions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  formId: varchar("form_id").notNull(),
  userId: varchar("user_id").notNull(),
  submittedByUserId: varchar("submitted_by_user_id").notNull(),
  submittedByName: text("submitted_by_name").notNull(),
  answersJson: text("answers_json").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  submittedAt: text("submitted_at").default(sql`now()`),
  reviewedAt: text("reviewed_at"),
});

export const insertSchoolFormSubmissionSchema = createInsertSchema(schoolFormSubmissions).omit({ id: true, submittedAt: true, reviewedAt: true });
export type InsertSchoolFormSubmission = z.infer<typeof insertSchoolFormSubmissionSchema>;
export type SchoolFormSubmission = typeof schoolFormSubmissions.$inferSelect;

export const appInvites = pgTable("app_invites", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  role: varchar("role", { length: 20 }).notNull().default("student"),
  studentId: varchar("student_id"),
  parentId: varchar("parent_id"),
  email: varchar("email").notNull(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  token: varchar("token").notNull().unique(),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  expiresAt: text("expires_at").notNull(),
  acceptedAt: text("accepted_at"),
  createdAt: text("created_at").default(sql`now()`),
});

export const insertAppInviteSchema = createInsertSchema(appInvites).omit({ id: true, createdAt: true, acceptedAt: true });
export type InsertAppInvite = z.infer<typeof insertAppInviteSchema>;
export type AppInvite = typeof appInvites.$inferSelect;

export const cashPayments = pgTable("cash_payments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  studentId: varchar("student_id").notNull(),
  amountCents: integer("amount_cents").notNull(),
  currency: text("currency").notNull().default("GBP"),
  dueDate: text("due_date").notNull(),
  paidDate: text("paid_date"),
  status: text("status").notNull().default("pending"),
  notes: text("notes"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

export const insertCashPaymentSchema = createInsertSchema(cashPayments).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertCashPayment = z.infer<typeof insertCashPaymentSchema>;
export type CashPayment = typeof cashPayments.$inferSelect;

// ===== Student Pulse AI =====
export const aiSettings = pgTable("ai_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().unique(), // Owner (tenant)
  mode: text("mode").notNull().default("off"), // off | watch | suggest
  allowSmsActions: integer("allow_sms_actions").notNull().default(0),
  allowEmailActions: integer("allow_email_actions").notNull().default(0),
  allowTaskActions: integer("allow_task_actions").notNull().default(0),
  allowPipelineActions: integer("allow_pipeline_actions").notNull().default(0),
  // Phase 4 — action permission toggles
  allowInternalTaskSuggestions: integer("allow_internal_task_suggestions").notNull().default(1),
  allowInstructorNotificationSuggestions: integer("allow_instructor_notification_suggestions").notNull().default(1),
  allowSmsSuggestions: integer("allow_sms_suggestions").notNull().default(0),
  allowEmailSuggestions: integer("allow_email_suggestions").notNull().default(0),
  allowPipelineTagSuggestions: integer("allow_pipeline_tag_suggestions").notNull().default(0),
  allowUpgradeSuggestions: integer("allow_upgrade_suggestions").notNull().default(1),
  allowPaymentRiskSuggestions: integer("allow_payment_risk_suggestions").notNull().default(1),
  allowGradingReadinessSuggestions: integer("allow_grading_readiness_suggestions").notNull().default(1),
  allowCelebrationSuggestions: integer("allow_celebration_suggestions").notNull().default(1),
  // Confidence thresholds (0-100)
  attendanceRiskThreshold: integer("attendance_risk_threshold").notNull().default(70),
  missedClassThreshold: integer("missed_class_threshold").notNull().default(65),
  gradingReadinessThreshold: integer("grading_readiness_threshold").notNull().default(75),
  upgradeOpportunityThreshold: integer("upgrade_opportunity_threshold").notNull().default(75),
  paymentRiskThreshold: integer("payment_risk_threshold").notNull().default(80),
  celebrationThreshold: integer("celebration_threshold").notNull().default(70),
  parentEngagementThreshold: integer("parent_engagement_threshold").notNull().default(70),
  safetyLevel: text("safety_level").notNull().default("balanced"), // conservative | balanced | proactive
  dryRunEnabled: integer("dry_run_enabled").notNull().default(0),
  // Phase 6 — global safety switch for live webhook sending
  allowLiveWebhookSending: integer("allow_live_webhook_sending").notNull().default(0),
  // Phase 8 — AI-assisted message personalisation
  messageTone: text("message_tone").notNull().default("friendly_supportive"), // friendly_supportive | professional_direct | motivational | parent_focused | student_focused
  // Phase 16 — Predictive Intelligence
  enablePredictiveEngine: integer("enable_predictive_engine").notNull().default(1),
  predictionSensitivity: text("prediction_sensitivity").notNull().default("balanced"), // conservative | balanced | proactive
  minimumPredictionProbability: integer("minimum_prediction_probability").notNull().default(65),
  // Phase 18 — Controlled Limited Autopilot
  autopilotEnabled: integer("autopilot_enabled").notNull().default(0),
  autopilotMode: text("autopilot_mode").notNull().default("disabled"), // disabled | limited
  autopilotMinimumConfidence: integer("autopilot_minimum_confidence").notNull().default(85),
  autopilotAllowedEventTypesJson: text("autopilot_allowed_event_types_json"),
  autopilotRequireOutcomeTracking: integer("autopilot_require_outcome_tracking").notNull().default(1),
  autopilotDailySendLimit: integer("autopilot_daily_send_limit").notNull().default(5),
  autopilotPauseOnFailures: integer("autopilot_pause_on_failures").notNull().default(1),
  autopilotFailureThreshold: integer("autopilot_failure_threshold").notNull().default(3),
  autopilotRequireManualReviewForHighPriority: integer("autopilot_require_manual_review_for_high_priority").notNull().default(1),
  autopilotPaused: integer("autopilot_paused").notNull().default(0),
  autopilotPausedReason: text("autopilot_paused_reason"),
  autopilotPausedAt: text("autopilot_paused_at"),
  // Phase 21 — AI Setup Wizard onboarding flags
  setupCompleted: integer("setup_completed").notNull().default(0),
  setupCompletedAt: text("setup_completed_at"),
  setupCompletedBy: varchar("setup_completed_by"),
  lastScanAt: text("last_scan_at"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});
export const insertAiSettingsSchema = createInsertSchema(aiSettings).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAiSettings = z.infer<typeof insertAiSettingsSchema>;
export type AiSettings = typeof aiSettings.$inferSelect;

// External automation connections (per-school provider configuration)
export const aiExternalConnections = pgTable("ai_external_connections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull(), // owner userId (tenant)
  providerName: text("provider_name").notNull(), // budo_pulse | ghl | webhook | zapier | make
  connectionName: text("connection_name").notNull(),
  webhookUrl: text("webhook_url"),
  apiKeyEncrypted: text("api_key_encrypted"),
  isEnabled: integer("is_enabled").notNull().default(0),
  testMode: integer("test_mode").notNull().default(1),
  lastTestedAt: text("last_tested_at"),
  lastTestStatus: text("last_test_status"), // success | failed | null
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});
export const insertAiExternalConnectionSchema = createInsertSchema(aiExternalConnections).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAiExternalConnection = z.infer<typeof insertAiExternalConnectionSchema>;
export type AiExternalConnection = typeof aiExternalConnections.$inferSelect;

// Automation events queue (drafts + test events; never sends live in this phase)
export const aiAutomationEvents = pgTable("ai_automation_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull(), // owner userId (tenant)
  studentId: varchar("student_id"),
  insightId: varchar("insight_id"),
  actionSuggestionId: varchar("action_suggestion_id"),
  eventType: text("event_type").notNull(),
  providerName: text("provider_name").notNull(), // budo_pulse | ghl | webhook | zapier | make | not_configured
  payloadJson: text("payload_json").notNull(),
  status: text("status").notNull().default("draft"), // draft | queued | ready_to_send | test_sent | sent | failed | live_failed | cancelled
  errorMessage: text("error_message"),
  // Phase 7 — workflow mapping linkage
  workflowMappingId: varchar("workflow_mapping_id"),
  workflowName: text("workflow_name"),
  workflowKey: text("workflow_key"),
  webhookUrlOverride: text("webhook_url_override"),
  mappingStatus: text("mapping_status").default("not_configured"), // mapped | not_configured | disabled | below_confidence_threshold
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});

// Phase 7 — Workflow trigger mappings (event_type -> external workflow)
export const aiWorkflowMappings = pgTable("ai_workflow_mappings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull(),
  providerName: text("provider_name").notNull(), // budo_pulse | ghl | make | zapier | webhook
  eventType: text("event_type").notNull(),
  workflowName: text("workflow_name").notNull(),
  workflowKey: text("workflow_key"),
  webhookUrlOverride: text("webhook_url_override"),
  isEnabled: integer("is_enabled").notNull().default(1),
  requiresManualApproval: integer("requires_manual_approval").notNull().default(1),
  minimumConfidenceScore: integer("minimum_confidence_score").notNull().default(70),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});
export const insertAiWorkflowMappingSchema = createInsertSchema(aiWorkflowMappings).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAiWorkflowMapping = z.infer<typeof insertAiWorkflowMappingSchema>;
export type AiWorkflowMapping = typeof aiWorkflowMappings.$inferSelect;
export const insertAiAutomationEventSchema = createInsertSchema(aiAutomationEvents).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAiAutomationEvent = z.infer<typeof insertAiAutomationEventSchema>;
export type AiAutomationEvent = typeof aiAutomationEvents.$inferSelect;

// Phase 6 — webhook delivery audit log
export const aiWebhookLogs = pgTable("ai_webhook_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull(),
  automationEventId: varchar("automation_event_id"),
  providerName: text("provider_name").notNull(),
  webhookUrlMasked: text("webhook_url_masked"),
  requestPayload: text("request_payload"),
  responseStatus: integer("response_status"),
  responseBody: text("response_body"),
  success: integer("success").notNull().default(0),
  errorMessage: text("error_message"),
  sentBy: varchar("sent_by"),
  sentAt: text("sent_at").default(sql`now()`),
  createdAt: text("created_at").default(sql`now()`),
});
export const insertAiWebhookLogSchema = createInsertSchema(aiWebhookLogs).omit({ id: true, createdAt: true });
export type InsertAiWebhookLog = z.infer<typeof insertAiWebhookLogSchema>;
export type AiWebhookLog = typeof aiWebhookLogs.$inferSelect;

export const aiStudentInsights = pgTable("ai_student_insights", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  studentId: varchar("student_id").notNull(),
  insightType: text("insight_type").notNull(), // attendance_risk | missed_class_warning | grading_ready | upgrade_opportunity | payment_risk | celebration_moment | parent_engagement_needed
  priority: text("priority").notNull().default("medium"), // low | medium | high | urgent
  confidenceScore: integer("confidence_score").notNull().default(50), // 0-100
  title: text("title").notNull(),
  explanation: text("explanation").notNull(),
  recommendedAction: text("recommended_action").notNull(),
  status: text("status").notNull().default("new"), // new | approved | ignored | completed
  ignoreReason: text("ignore_reason"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
}, (table) => [
  unique("ai_insights_unique_open").on(table.userId, table.studentId, table.insightType, table.status),
]);
export const insertAiStudentInsightSchema = createInsertSchema(aiStudentInsights).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAiStudentInsight = z.infer<typeof insertAiStudentInsightSchema>;
export type AiStudentInsight = typeof aiStudentInsights.$inferSelect;

export const aiActionSuggestions = pgTable("ai_action_suggestions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  studentId: varchar("student_id").notNull(),
  insightId: varchar("insight_id").notNull(),
  actionType: text("action_type").notNull(), // create_task | send_sms | send_email | apply_tag | move_pipeline | notify_instructor
  suggestedMessage: text("suggested_message"),
  internalNote: text("internal_note"),
  approvalStatus: text("approval_status").notNull().default("pending"), // pending | approved | edited | rejected
  approvedBy: varchar("approved_by"),
  approvedAt: text("approved_at"),
  // Phase 8 — AI-assisted message personalisation
  messageTone: text("message_tone"),
  messageChannel: text("message_channel"), // sms | email | internal_note | instructor_task
  aiGeneratedMessage: text("ai_generated_message"),
  editedMessage: text("edited_message"),
  finalMessage: text("final_message"),
  messageStatus: text("message_status").notNull().default("draft"), // draft | edited | approved | rejected
  messageExplanation: text("message_explanation"), // owner-only, never sent to parent/student
  messageGenerator: text("message_generator"), // template | openai
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});
export const insertAiActionSuggestionSchema = createInsertSchema(aiActionSuggestions).omit({ id: true, createdAt: true, updatedAt: true, approvedAt: true });
export type InsertAiActionSuggestion = z.infer<typeof insertAiActionSuggestionSchema>;
export type AiActionSuggestion = typeof aiActionSuggestions.$inferSelect;

// Phase 8 — message version history (regenerate keeps prior versions)
export const aiMessageVersions = pgTable("ai_message_versions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull(),
  studentId: varchar("student_id"),
  actionSuggestionId: varchar("action_suggestion_id").notNull(),
  insightId: varchar("insight_id"),
  messageChannel: text("message_channel"),
  messageTone: text("message_tone"),
  messageBody: text("message_body").notNull(),
  messageExplanation: text("message_explanation"),
  versionNumber: integer("version_number").notNull().default(1),
  generatedBy: text("generated_by").notNull().default("ai"), // ai | owner | system
  generator: text("generator"), // template | openai
  createdBy: varchar("created_by"),
  createdAt: text("created_at").default(sql`now()`),
});
export const insertAiMessageVersionSchema = createInsertSchema(aiMessageVersions).omit({ id: true, createdAt: true });
export type InsertAiMessageVersion = z.infer<typeof insertAiMessageVersionSchema>;
export type AiMessageVersion = typeof aiMessageVersions.$inferSelect;

export const aiActivityLog = pgTable("ai_activity_log", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant)
  studentId: varchar("student_id"),
  insightId: varchar("insight_id"),
  action: text("action").notNull(), // insight_created | insight_approved | insight_ignored | insight_completed | suggestion_approved | suggestion_rejected | mode_changed | scan_run
  details: text("details"),
  createdBy: varchar("created_by"), // null = system/AI
  createdAt: text("created_at").default(sql`now()`),
});
export const insertAiActivityLogSchema = createInsertSchema(aiActivityLog).omit({ id: true, createdAt: true });
export type InsertAiActivityLog = z.infer<typeof insertAiActivityLogSchema>;
export type AiActivityLog = typeof aiActivityLog.$inferSelect;

export const studentTasks = pgTable("student_tasks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant) — equivalent to school_id
  studentId: varchar("student_id").notNull(),
  insightId: varchar("insight_id"),
  title: text("title").notNull(),
  description: text("description"),
  assignedTo: varchar("assigned_to"),
  priority: text("priority").notNull().default("medium"), // low | medium | high | urgent
  status: text("status").notNull().default("open"), // open | in_progress | completed
  dueDate: text("due_date"),
  createdBy: varchar("created_by"), // null = system/AI
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});
export const insertStudentTaskSchema = createInsertSchema(studentTasks).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertStudentTask = z.infer<typeof insertStudentTaskSchema>;
export type StudentTask = typeof studentTasks.$inferSelect;

// Phase 20 — AI Training & School Preference System
export const aiSchoolPreferences = pgTable("ai_school_preferences", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull().unique(),
  preferredMessageTone: text("preferred_message_tone").default("friendly_supportive"),
  preferredFollowUpStyle: text("preferred_follow_up_style").default("balanced"), // soft_supportive | balanced | direct
  preferredParentLanguageStyle: text("preferred_parent_language_style").default("warm_family_focused"), // warm_family_focused | professional | motivational | simple_plain_english
  preferredStudentLanguageStyle: text("preferred_student_language_style").default("encouraging"), // encouraging | disciplined | fun | leadership_focused
  avoidPhrasesJson: text("avoid_phrases_json"),
  preferredPhrasesJson: text("preferred_phrases_json"),
  preferredCallToActionStyle: text("preferred_call_to_action_style").default("reassurance_first"), // question_based | direct_booking | reassurance_first | instructor_led
  sensitivityLevel: text("sensitivity_level").default("balanced"), // conservative | balanced | proactive
  ownerNotes: text("owner_notes"),
  schoolStyleSummary: text("school_style_summary"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});
export const insertAiSchoolPreferencesSchema = createInsertSchema(aiSchoolPreferences).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAiSchoolPreferences = z.infer<typeof insertAiSchoolPreferencesSchema>;
export type AiSchoolPreferences = typeof aiSchoolPreferences.$inferSelect;

export const aiMessageTrainingExamples = pgTable("ai_message_training_examples", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull(),
  originalMessage: text("original_message").notNull(),
  editedMessage: text("edited_message").notNull(),
  insightType: text("insight_type"),
  actionType: text("action_type"),
  messageTone: text("message_tone"),
  channel: text("channel"),
  trainingSummary: text("training_summary"),
  createdBy: varchar("created_by"),
  createdAt: text("created_at").default(sql`now()`),
});
export const insertAiMessageTrainingExampleSchema = createInsertSchema(aiMessageTrainingExamples).omit({ id: true, createdAt: true });
export type InsertAiMessageTrainingExample = z.infer<typeof insertAiMessageTrainingExampleSchema>;
export type AiMessageTrainingExample = typeof aiMessageTrainingExamples.$inferSelect;

// Phase 19 — AI Quality Control & Safety Review Centre
export const aiQualityReviews = pgTable("ai_quality_reviews", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull(),
  studentId: varchar("student_id"),
  relatedInsightId: varchar("related_insight_id"),
  relatedActionSuggestionId: varchar("related_action_suggestion_id"),
  relatedMessageVersionId: varchar("related_message_version_id"),
  relatedAutomationEventId: varchar("related_automation_event_id"),
  reviewType: text("review_type").notNull(), // message_quality | false_positive | false_negative | automation_safety | owner_feedback | outcome_mismatch
  rating: text("rating"), // excellent | good | needs_review | poor
  issueCategory: text("issue_category"), // too_many_alerts | weak_message | wrong_tone | unnecessary_action | missed_risk | wrong_priority | unsafe_automation | poor_timing | irrelevant_recommendation
  ownerFeedback: text("owner_feedback"),
  improvementSuggestion: text("improvement_suggestion"),
  reviewedBy: varchar("reviewed_by"),
  reviewedAt: text("reviewed_at"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});
export const insertAiQualityReviewSchema = createInsertSchema(aiQualityReviews).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAiQualityReview = z.infer<typeof insertAiQualityReviewSchema>;
export type AiQualityReview = typeof aiQualityReviews.$inferSelect;

// Phase 18 — Controlled Limited Autopilot Logs
export const aiAutopilotLogs = pgTable("ai_autopilot_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull(),
  automationEventId: varchar("automation_event_id"),
  studentId: varchar("student_id"),
  eventType: text("event_type").notNull(),
  autopilotDecision: text("autopilot_decision").notNull(), // approved | blocked | manual_review_required
  reason: text("reason"),
  confidenceScore: integer("confidence_score").notNull().default(0),
  readinessLevel: text("readiness_level"),
  webhookSent: integer("webhook_sent").notNull().default(0),
  decidedBy: text("decided_by").notNull().default("autopilot"), // autopilot | manual_override
  createdAt: text("created_at").default(sql`now()`),
});
export const insertAiAutopilotLogSchema = createInsertSchema(aiAutopilotLogs).omit({ id: true, createdAt: true });
export type InsertAiAutopilotLog = z.infer<typeof insertAiAutopilotLogSchema>;
export type AiAutopilotLog = typeof aiAutopilotLogs.$inferSelect;

// Phase 17 — Autopilot Readiness System
export const aiAutopilotReadiness = pgTable("ai_autopilot_readiness", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull().unique(),
  readinessScore: integer("readiness_score").notNull().default(0),
  readinessLevel: text("readiness_level").notNull().default("testing"), // not_ready | testing | nearly_ready | ready_for_limited_autopilot
  approvedActionsCount: integer("approved_actions_count").notNull().default(0),
  editedActionsCount: integer("edited_actions_count").notNull().default(0),
  rejectedActionsCount: integer("rejected_actions_count").notNull().default(0),
  successfulOutcomesCount: integer("successful_outcomes_count").notNull().default(0),
  failedOutcomesCount: integer("failed_outcomes_count").notNull().default(0),
  averageConfidenceScore: integer("average_confidence_score").notNull().default(0),
  automationErrorCount: integer("automation_error_count").notNull().default(0),
  webhookSuccessRate: integer("webhook_success_rate").notNull().default(0), // 0-100
  ownerTrustScore: integer("owner_trust_score").notNull().default(0), // 0-100
  recommendedNextStep: text("recommended_next_step"),
  summary: text("summary"),
  whatWorkingJson: text("what_working_json"), // string[]
  whatNeedsImprovementJson: text("what_needs_improvement_json"), // string[]
  generatedBy: text("generated_by").notNull().default("template"), // template | openai
  calculatedAt: text("calculated_at").default(sql`now()`),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});
export const insertAiAutopilotReadinessSchema = createInsertSchema(aiAutopilotReadiness).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAiAutopilotReadiness = z.infer<typeof insertAiAutopilotReadinessSchema>;
export type AiAutopilotReadiness = typeof aiAutopilotReadiness.$inferSelect;

// Phase 16 — Predictive Intelligence Engine
export const aiStudentPredictions = pgTable("ai_student_predictions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull(),
  studentId: varchar("student_id").notNull(),
  predictionType: text("prediction_type").notNull(), // likely_dropout | attendance_decline | likely_recovery | likely_upgrade | grading_delay_risk | engagement_drop | referral_opportunity
  probabilityScore: integer("probability_score").notNull().default(0), // 0-100
  confidenceLevel: text("confidence_level").notNull().default("low"), // low | medium | high
  predictionSummary: text("prediction_summary").notNull(),
  keyFactorsJson: text("key_factors_json"),
  recommendedNextAction: text("recommended_next_action"),
  predictionWindowDays: integer("prediction_window_days").notNull().default(30),
  status: text("status").notNull().default("active"), // active | dismissed | confirmed | expired
  expiresAt: text("expires_at"),
  createdInsightId: varchar("created_insight_id"),
  generatedBy: text("generated_by").notNull().default("template"), // template | openai
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
}, (table) => [
  unique("ai_predictions_unique_open").on(table.schoolId, table.studentId, table.predictionType, table.status),
]);
export const insertAiStudentPredictionSchema = createInsertSchema(aiStudentPredictions).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAiStudentPrediction = z.infer<typeof insertAiStudentPredictionSchema>;
export type AiStudentPrediction = typeof aiStudentPredictions.$inferSelect;

// Phase 15 — Network Intelligence (reuses franchise_groups + franchise_members as the network structure)
export const aiSchoolHealthScores = pgTable("ai_school_health_scores", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull(), // school_user_id
  networkId: varchar("network_id").notNull(), // franchise_group_id
  healthScore: integer("health_score").notNull().default(100),
  healthStatus: text("health_status").notNull().default("healthy"), // healthy | watch | needs_support | urgent
  redRiskCount: integer("red_risk_count").notNull().default(0),
  amberRiskCount: integer("amber_risk_count").notNull().default(0),
  retentionRate: integer("retention_rate").notNull().default(0), // pct *10
  recoveryRate: integer("recovery_rate").notNull().default(0),
  upgradeConversionRate: integer("upgrade_conversion_rate").notNull().default(0),
  openRecommendationsCount: integer("open_recommendations_count").notNull().default(0),
  summary: text("summary"),
  calculatedAt: text("calculated_at").default(sql`now()`),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
}, (table) => [
  unique("ai_school_health_unique").on(table.networkId, table.schoolId),
]);
export const insertAiSchoolHealthScoreSchema = createInsertSchema(aiSchoolHealthScores).omit({ id: true, createdAt: true, updatedAt: true, calculatedAt: true });
export type InsertAiSchoolHealthScore = z.infer<typeof insertAiSchoolHealthScoreSchema>;
export type AiSchoolHealthScore = typeof aiSchoolHealthScores.$inferSelect;

export const aiNetworkAlerts = pgTable("ai_network_alerts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  networkId: varchar("network_id").notNull(),
  schoolId: varchar("school_id").notNull(),
  alertType: text("alert_type").notNull(),
  priority: text("priority").notNull().default("medium"), // low | medium | high | urgent
  title: text("title").notNull(),
  description: text("description"),
  recommendedAction: text("recommended_action"),
  status: text("status").notNull().default("new"), // new | acknowledged | resolved
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});
export const insertAiNetworkAlertSchema = createInsertSchema(aiNetworkAlerts).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAiNetworkAlert = z.infer<typeof insertAiNetworkAlertSchema>;
export type AiNetworkAlert = typeof aiNetworkAlerts.$inferSelect;

// Phase 14 — Retention Analytics & BI cache
export const aiAnalyticsSnapshots = pgTable("ai_analytics_snapshots", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull(),
  snapshotKey: text("snapshot_key").notNull().default("dashboard"),
  payload: text("payload").notNull(), // JSON string
  computedAt: text("computed_at").default(sql`now()`),
}, (table) => [
  unique("ai_analytics_snapshot_unique").on(table.schoolId, table.snapshotKey),
]);
export const insertAiAnalyticsSnapshotSchema = createInsertSchema(aiAnalyticsSnapshots).omit({ id: true, computedAt: true });
export type InsertAiAnalyticsSnapshot = z.infer<typeof insertAiAnalyticsSnapshotSchema>;
export type AiAnalyticsSnapshot = typeof aiAnalyticsSnapshots.$inferSelect;

// Phase 13 — Parent Engagement Intelligence
export const aiParentEngagementProfiles = pgTable("ai_parent_engagement_profiles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull(),
  parentId: varchar("parent_id").notNull(),
  primaryStudentId: varchar("primary_student_id"),
  engagementScore: integer("engagement_score").notNull().default(0),
  communicationScore: integer("communication_score").notNull().default(0),
  attendanceSupportScore: integer("attendance_support_score").notNull().default(0),
  positivityScore: integer("positivity_score").notNull().default(0),
  responsivenessScore: integer("responsiveness_score").notNull().default(0),
  engagementLevel: text("engagement_level").notNull().default("medium"), // low | medium | high
  summary: text("summary"),
  lastInteractionDate: text("last_interaction_date"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
}, (table) => [
  unique("ai_parent_engagement_unique").on(table.schoolId, table.parentId),
]);
export const insertAiParentEngagementProfileSchema = createInsertSchema(aiParentEngagementProfiles).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAiParentEngagementProfile = z.infer<typeof insertAiParentEngagementProfileSchema>;
export type AiParentEngagementProfile = typeof aiParentEngagementProfiles.$inferSelect;

// Phase 12 — Instructor Command Centre notes
export const aiInstructorNotes = pgTable("ai_instructor_notes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull(),
  studentId: varchar("student_id").notNull(),
  instructorId: varchar("instructor_id").notNull(),
  noteType: text("note_type").notNull(), // encouragement | attendance_follow_up | skill_review | confidence_progress | behaviour_note | owner_review_needed | check_in | post_class
  noteBody: text("note_body"),
  visibility: text("visibility").notNull().default("instructor"), // instructor | owner
  relatedInsightId: varchar("related_insight_id"),
  relatedTaskId: varchar("related_task_id"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});
export const insertAiInstructorNoteSchema = createInsertSchema(aiInstructorNotes).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAiInstructorNote = z.infer<typeof insertAiInstructorNoteSchema>;
export type AiInstructorNote = typeof aiInstructorNotes.$inferSelect;

// Phase 11 — AI Outcome Tracking & Learning
export const aiOutcomeTracking = pgTable("ai_outcome_tracking", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull(),
  studentId: varchar("student_id").notNull(),
  insightId: varchar("insight_id"),
  actionSuggestionId: varchar("action_suggestion_id"),
  automationEventId: varchar("automation_event_id"),
  outcomeType: text("outcome_type").notNull(), // attendance_recovered | no_change | student_cancelled | upgrade_completed | grading_completed | engagement_improved | parent_replied | payment_recovered
  outcomeScore: integer("outcome_score").notNull().default(0), // -100..+100
  outcomeSummary: text("outcome_summary"),
  // Snapshot of intervention metadata for aggregation later
  insightType: text("insight_type"),
  actionType: text("action_type"),
  messageTone: text("message_tone"),
  measuredFromDate: text("measured_from_date"),
  measuredToDate: text("measured_to_date"),
  measuredBy: text("measured_by").notNull().default("system"), // system | owner | instructor
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
}, (table) => [
  unique("ai_outcome_unique_per_suggestion").on(table.schoolId, table.actionSuggestionId),
]);
export const insertAiOutcomeTrackingSchema = createInsertSchema(aiOutcomeTracking).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAiOutcomeTracking = z.infer<typeof insertAiOutcomeTrackingSchema>;
export type AiOutcomeTracking = typeof aiOutcomeTracking.$inferSelect;

// Phase 22 — Instructor Intervention Coaching Engine
export const aiInterventionGuidance = pgTable("ai_intervention_guidance", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull(),
  studentId: varchar("student_id").notNull(),
  relatedInsightId: varchar("related_insight_id"),
  relatedPredictionId: varchar("related_prediction_id"),
  interventionType: text("intervention_type").notNull(),
  coachingPriority: text("coaching_priority").notNull().default("medium"),
  recommendedApproach: text("recommended_approach"),
  inClassStrategy: text("in_class_strategy"),
  suggestedLanguage: text("suggested_language"),
  avoidLanguage: text("avoid_language"),
  instructorFocus: text("instructor_focus"),
  parentGuidance: text("parent_guidance"),
  emotionalContext: text("emotional_context"),
  recommendedNextStep: text("recommended_next_step"),
  confidenceScore: integer("confidence_score").notNull().default(70),
  visibility: text("visibility").notNull().default("instructor"),
  status: text("status").notNull().default("active"),
  ageGroup: text("age_group"),
  createdBy: varchar("created_by"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});
export const insertAiInterventionGuidanceSchema = createInsertSchema(aiInterventionGuidance).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAiInterventionGuidance = z.infer<typeof insertAiInterventionGuidanceSchema>;
export type AiInterventionGuidance = typeof aiInterventionGuidance.$inferSelect;

export const aiLearningMetrics = pgTable("ai_learning_metrics", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull(),
  eventType: text("event_type"), // insight_type
  actionType: text("action_type"),
  messageTone: text("message_tone"),
  totalAttempts: integer("total_attempts").notNull().default(0),
  successfulOutcomes: integer("successful_outcomes").notNull().default(0),
  failedOutcomes: integer("failed_outcomes").notNull().default(0),
  averageOutcomeScore: integer("average_outcome_score").notNull().default(0),
  lastCalculatedAt: text("last_calculated_at"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
});
export const insertAiLearningMetricSchema = createInsertSchema(aiLearningMetrics).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAiLearningMetric = z.infer<typeof insertAiLearningMetricSchema>;
export type AiLearningMetric = typeof aiLearningMetrics.$inferSelect;

// Phase 10 — Student Retention Timeline
export const aiStudentTimelineEvents = pgTable("ai_student_timeline_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull(),
  studentId: varchar("student_id").notNull(),
  eventType: text("event_type").notNull(),
  eventTitle: text("event_title").notNull(),
  eventDescription: text("event_description"),
  relatedInsightId: varchar("related_insight_id"),
  relatedActionSuggestionId: varchar("related_action_suggestion_id"),
  relatedAutomationEventId: varchar("related_automation_event_id"),
  relatedTaskId: varchar("related_task_id"),
  relatedScoreId: varchar("related_score_id"),
  priority: text("priority").notNull().default("medium"), // low | medium | high | urgent
  visibility: text("visibility").notNull().default("owner"), // owner | instructor | admin
  source: text("source").notNull().default("auto"), // auto | manual
  createdBy: varchar("created_by"),
  eventDate: text("event_date").notNull().default(sql`now()`),
  createdAt: text("created_at").default(sql`now()`),
});
export const insertAiStudentTimelineEventSchema = createInsertSchema(aiStudentTimelineEvents).omit({ id: true, createdAt: true });
export type InsertAiStudentTimelineEvent = z.infer<typeof insertAiStudentTimelineEventSchema>;
export type AiStudentTimelineEvent = typeof aiStudentTimelineEvents.$inferSelect;

// Phase 9 — AI Daily Briefing for school owners
export const aiDailyBriefings = pgTable("ai_daily_briefings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id").notNull(),
  briefingDate: text("briefing_date").notNull(), // YYYY-MM-DD
  totalStudentsChecked: integer("total_students_checked").notNull().default(0),
  redRiskCount: integer("red_risk_count").notNull().default(0),
  amberRiskCount: integer("amber_risk_count").notNull().default(0),
  greenCount: integer("green_count").notNull().default(0),
  missedClassWarnings: integer("missed_class_warnings").notNull().default(0),
  attendanceRiskAlerts: integer("attendance_risk_alerts").notNull().default(0),
  upgradeOpportunities: integer("upgrade_opportunities").notNull().default(0),
  gradingReadyStudents: integer("grading_ready_students").notNull().default(0),
  celebrationMoments: integer("celebration_moments").notNull().default(0),
  paymentRiskAlerts: integer("payment_risk_alerts").notNull().default(0),
  parentEngagementAlerts: integer("parent_engagement_alerts").notNull().default(0),
  automationEventsAwaiting: integer("automation_events_awaiting").notNull().default(0),
  failedEventsCount: integer("failed_events_count").notNull().default(0),
  suggestionsAwaitingApproval: integer("suggestions_awaiting_approval").notNull().default(0),
  summaryText: text("summary_text"),
  summaryGenerator: text("summary_generator").notNull().default("template"), // template | openai
  topPrioritiesJson: text("top_priorities_json"), // JSON: array of priority objects
  recommendedActionsJson: text("recommended_actions_json"), // JSON: array of action strings
  mode: text("mode").notNull().default("watch"), // mode at time of generation
  generatedBy: varchar("generated_by"),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
}, (table) => [
  unique("ai_daily_briefings_unique_per_day").on(table.schoolId, table.briefingDate),
]);
export const insertAiDailyBriefingSchema = createInsertSchema(aiDailyBriefings).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAiDailyBriefing = z.infer<typeof insertAiDailyBriefingSchema>;
export type AiDailyBriefing = typeof aiDailyBriefings.$inferSelect;

export const aiStudentScores = pgTable("ai_student_scores", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Owner (tenant) — equivalent to school_id
  studentId: varchar("student_id").notNull(),
  retentionRiskScore: integer("retention_risk_score").notNull().default(0),
  momentumScore: integer("momentum_score").notNull().default(0),
  upgradeOpportunityScore: integer("upgrade_opportunity_score").notNull().default(0),
  engagementScore: integer("engagement_score").notNull().default(0),
  riskLevel: text("risk_level").notNull().default("green"), // green | amber | red
  summary: text("summary"),
  calculatedAt: text("calculated_at").default(sql`now()`),
  createdAt: text("created_at").default(sql`now()`),
  updatedAt: text("updated_at").default(sql`now()`),
}, (table) => [
  unique("ai_scores_unique_student").on(table.userId, table.studentId),
]);
export const insertAiStudentScoreSchema = createInsertSchema(aiStudentScores).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAiStudentScore = z.infer<typeof insertAiStudentScoreSchema>;
export type AiStudentScore = typeof aiStudentScores.$inferSelect;
