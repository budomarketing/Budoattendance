import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

// Locations/Schools Table
export const locations = pgTable("locations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  address: text("address"),
  country: text("country"),
  logo: text("logo"),
});

// Students Table
export const students = pgTable("students", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  enrollmentNumber: text("enrollment_number").notNull().unique(),
  email: text("email").notNull(),
  role: text("role").notNull().default("Student"),
  rank: text("rank").notNull(),
  beltColor: text("belt_color").notNull(),
  beltStripe: text("belt_stripe"),
  status: text("status").notNull().default("active"),
  joinDate: text("join_date").notNull(),
  country: text("country").notNull(),
  school: text("school").notNull(),
  attendanceRate: integer("attendance_rate").notNull().default(0),
  lastAttendance: text("last_attendance").default("Never"),
});

// Classes Table
export const classes = pgTable("classes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  instructor: text("instructor").notNull(),
  day: text("day").notNull(),
  time: text("time").notNull(),
  duration: integer("duration").notNull(),
  capacity: integer("capacity").notNull(),
  enrolled: integer("enrolled").notNull().default(0),
  location: text("location").notNull(),
  level: text("level").notNull(),
});

// Class Enrollments (many-to-many relationship)
export const classEnrollments = pgTable("class_enrollments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  classId: varchar("class_id").notNull().references(() => classes.id, { onDelete: "cascade" }),
  studentId: varchar("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
});

// Attendance Records Table
export const attendanceRecords = pgTable("attendance_records", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  studentId: varchar("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  classId: varchar("class_id").notNull().references(() => classes.id, { onDelete: "cascade" }),
  className: text("class_name").notNull(),
  date: text("date").notNull(),
  status: text("status").notNull(),
  instructor: text("instructor").notNull(),
});

// Location Schedules Table
export const locationSchedules = pgTable("location_schedules", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  locationId: varchar("location_id").notNull().references(() => locations.id, { onDelete: "cascade" }),
  day: text("day").notNull(),
  time: text("time").notNull(),
  activity: text("activity").notNull(),
});

// Relations
export const locationsRelations = relations(locations, ({ many }) => ({
  schedules: many(locationSchedules),
}));

export const locationSchedulesRelations = relations(locationSchedules, ({ one }) => ({
  location: one(locations, {
    fields: [locationSchedules.locationId],
    references: [locations.id],
  }),
}));

export const studentsRelations = relations(students, ({ many }) => ({
  enrollments: many(classEnrollments),
  attendanceRecords: many(attendanceRecords),
}));

export const classesRelations = relations(classes, ({ many }) => ({
  enrollments: many(classEnrollments),
  attendanceRecords: many(attendanceRecords),
}));

export const classEnrollmentsRelations = relations(classEnrollments, ({ one }) => ({
  class: one(classes, {
    fields: [classEnrollments.classId],
    references: [classes.id],
  }),
  student: one(students, {
    fields: [classEnrollments.studentId],
    references: [students.id],
  }),
}));

export const attendanceRecordsRelations = relations(attendanceRecords, ({ one }) => ({
  student: one(students, {
    fields: [attendanceRecords.studentId],
    references: [students.id],
  }),
  class: one(classes, {
    fields: [attendanceRecords.classId],
    references: [classes.id],
  }),
}));

// School Profile Settings Table
export const schoolProfile = pgTable("school_profile", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolName: text("school_name").notNull().default("Budo Attendance Academy"),
  contactEmail: text("contact_email").notNull().default("contact@budoattendance.com"),
  currency: text("currency").notNull().default("USD"),
});

// Integration Settings Table (for payment/CRM connections)
export const integrationSettings = pgTable("integration_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  provider: text("provider").notNull(), // 'stripe', 'gocardless', 'gohighlevel'
  apiKey: text("api_key"),
  secretKey: text("secret_key"),
  webhookSecret: text("webhook_secret"),
  isEnabled: boolean("is_enabled").notNull().default(false),
  isConfigured: boolean("is_configured").notNull().default(false),
  lastTestedAt: text("last_tested_at"),
  metadata: text("metadata"), // JSON string for additional provider-specific config
});

// Users Table (staff/admin users for each location)
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone"),
  role: text("role").notNull().default("staff"), // owner, admin, instructor, assistant, staff
  status: text("status").notNull().default("active"), // active, inactive
  createdAt: text("created_at").notNull().default(sql`now()`),
});

// User-Location assignments (many-to-many)
export const userLocations = pgTable("user_locations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  locationId: varchar("location_id").notNull().references(() => locations.id, { onDelete: "cascade" }),
  isPrimary: boolean("is_primary").notNull().default(false),
});

// User relations
export const usersRelations = relations(users, ({ many }) => ({
  locationAssignments: many(userLocations),
}));

export const userLocationsRelations = relations(userLocations, ({ one }) => ({
  user: one(users, {
    fields: [userLocations.userId],
    references: [users.id],
  }),
  location: one(locations, {
    fields: [userLocations.locationId],
    references: [locations.id],
  }),
}));

// Insert Schemas
export const insertLocationSchema = createInsertSchema(locations).omit({ id: true });
export const insertStudentSchema = createInsertSchema(students).omit({ id: true });
export const insertClassSchema = createInsertSchema(classes).omit({ id: true, enrolled: true });
export const insertClassEnrollmentSchema = createInsertSchema(classEnrollments).omit({ id: true });
export const insertAttendanceRecordSchema = createInsertSchema(attendanceRecords).omit({ id: true });
export const insertLocationScheduleSchema = createInsertSchema(locationSchedules).omit({ id: true });
export const insertIntegrationSettingSchema = createInsertSchema(integrationSettings).omit({ id: true });
export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true });
export const insertUserLocationSchema = createInsertSchema(userLocations).omit({ id: true });
export const insertSchoolProfileSchema = createInsertSchema(schoolProfile).omit({ id: true });

// Types
export type Location = typeof locations.$inferSelect;
export type InsertLocation = z.infer<typeof insertLocationSchema>;

export type Student = typeof students.$inferSelect;
export type InsertStudent = z.infer<typeof insertStudentSchema>;

export type Class = typeof classes.$inferSelect;
export type InsertClass = z.infer<typeof insertClassSchema>;

export type ClassEnrollment = typeof classEnrollments.$inferSelect;
export type InsertClassEnrollment = z.infer<typeof insertClassEnrollmentSchema>;

export type AttendanceRecord = typeof attendanceRecords.$inferSelect;
export type InsertAttendanceRecord = z.infer<typeof insertAttendanceRecordSchema>;

export type LocationSchedule = typeof locationSchedules.$inferSelect;
export type InsertLocationSchedule = z.infer<typeof insertLocationScheduleSchema>;

export type IntegrationSetting = typeof integrationSettings.$inferSelect;
export type InsertIntegrationSetting = z.infer<typeof insertIntegrationSettingSchema>;

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type UserLocation = typeof userLocations.$inferSelect;
export type InsertUserLocation = z.infer<typeof insertUserLocationSchema>;

export type SchoolProfile = typeof schoolProfile.$inferSelect;
export type InsertSchoolProfile = z.infer<typeof insertSchoolProfileSchema>;
