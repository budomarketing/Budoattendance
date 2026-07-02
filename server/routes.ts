import type { Express, Request } from "express";
import { type Server } from "http";
import { storage } from "./storage";
import { db } from "./db";
import { trackEvent, EVENT_TYPES } from "./trackEvent";
import { eq, and, ne, sql, count, inArray, desc as descOrder } from "drizzle-orm";
import { users } from "@shared/models/auth";
import {
  insertStudentSchema,
  insertClassSchema,
  insertLocationSchema,
  insertAttendanceSchema,
  insertStaffMemberSchema,
  insertBeltRankSchema,
  insertAwardTypeSchema,
  insertStudentAwardSchema,
  insertAwardSettingsSchema,
  insertParentSchema,
  insertAnnouncementSchema,
  insertLeaveRequestSchema,
  insertStaffScheduleSchema,
  insertAssessmentTemplateSchema,
  insertAssessmentCategorySchema,
  insertAssessmentQuestionSchema,
  insertAssessmentInstanceSchema,
  insertAssessmentResponseSchema,
  insertSchoolProfileSchema,
  schoolProfile,
  studentStyles,
  insertCalendarEventSchema,
  financeTransactions,
  integrationSettings,
  students,
  budoPulseIntegrations,
  automationOutbox,
  oosTasks,
  ghlIntegrations,
  ghlCalendarProgrammeMap,
  webhookEventLogs,
  franchiseGroups,
  franchiseMembers,
  hqAlerts,
  hqTasks,
  schoolFeatureOverrides,
  tenantSettings,
  subscriptionPlans,
  planFeatures,
  locations,
  featuresCatalog,
  staffMembers,
  classes,
  attendanceRecords,
  vaultDocuments,
  prospects as prospectsTable,
  appInvites,
  instructorAppInvites,
  partnerBusinesses,
  insertPartnerBusinessSchema,
  studentMessages,
  insertStudentMessageSchema,
  aiSettings,
  aiStudentInsights,
  aiActionSuggestions,
  aiActivityLog,
  studentTasks,
  programmes,
  studentProgrammes,
  beltRanks,
  aiStudentScores,
  aiExternalConnections,
  aiAutomationEvents,
  aiWebhookLogs,
  aiWorkflowMappings,
  aiMessageVersions,
  aiDailyBriefings,
  aiStudentTimelineEvents,
  aiStudentScores,
  aiOutcomeTracking,
  aiLearningMetrics,
  aiInstructorNotes,
  aiParentEngagementProfiles,
} from "@shared/schema";
import { generateDailyBriefing, parseBriefingPriorities, parseBriefingActions } from "./aiDailyBriefingGenerator";
import { getStudentTimeline, addManualTimelineNote } from "./aiTimeline";
import { evaluateOutcomesForOwner, recalculateLearningMetrics, generateSchoolInsights, getOutcomeDashboard } from "./aiOutcomes";
import { buildCommandCentre } from "./aiInstructorCenter";
import { calculateParentEngagement, getParentEngagementDashboard } from "./aiParentEngagement";
import { getDashboard as getAnalyticsDashboard, buildCsv as buildAnalyticsCsv } from "./aiAnalytics";
import { resolveNetworkAccess, buildNetworkDashboard, buildSchoolDrilldown, buildNetworkCsv } from "./aiNetworkIntelligence";
import { generatePredictionsForOwner, expirePredictionsForOwner, getPredictionDashboard, predictionToInsightType, INSTRUCTOR_SAFE_PREDICTIONS, type PredictionType } from "./aiPredictions";
import { aiStudentPredictions } from "@shared/schema";
import { calculateReadinessForOwner, getReadinessForOwner, LOW_RISK_AUTOMATION_CATEGORIES, HIGHER_RISK_AUTOMATION_CATEGORIES } from "./aiAutopilotReadiness";
import { evaluateAutopilotEligibility, evaluateAndLogQueue, getAutopilotQueue, manualOverride as autopilotManualOverride, resumeAutopilot, checkAndApplySafetyPause, DEFAULT_ALLOWED_AUTOPILOT_EVENT_TYPES, PERMANENTLY_DISALLOWED_EVENT_TYPES } from "./aiAutopilot";
import { aiAutopilotLogs, aiSettings as aiSettingsTable, aiQualityReviews } from "@shared/schema";
import { createQualityReview, getQualityDashboard, getSafetyStatusBadge, listQualityReviews, REVIEW_TYPES, RATINGS, ISSUE_CATEGORIES } from "./aiQualityControl";
import { getPreferences, upsertPreferences, saveTrainingExample, getTrainingObservations, listTrainingExamples, regenerateStyleSummary, FOLLOW_UP_STYLES, PARENT_LANGUAGE_STYLES, STUDENT_LANGUAGE_STYLES, CALL_TO_ACTION_STYLES, SENSITIVITY_LEVELS } from "./aiTraining";
import { getSetupStatus, generateDryRunPreview, completeSetup, RECOMMENDED_DEFAULTS } from "./aiSetupWizard";
import { aiSchoolHealthScores, aiNetworkAlerts } from "@shared/schema";
import {
  generateMessageForSuggestion,
  VALID_MESSAGE_TONES,
  VALID_MESSAGE_CHANNELS,
  type MessageTone,
  type MessageChannel,
} from "./aiMessageGenerator";
import { calculateScoreForStudent, calculateScoresForOwner } from "./aiScoring";
import type { FranchiseGroup } from "@shared/schema";
import { z } from "zod";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";
import { setupAuth, isAuthenticated, registerAuthRoutes, authStorage } from "./replit_integrations/auth";
import { requirePermission, requireAnyPermission } from "./middleware/permissions";
import { requireSchoolFeature } from "./middleware/schoolFeatures";
import { requirePlanFeature } from "./middleware/planGating";
import { requireActiveAccess } from "./middleware/accessControl";
import { sendStaffCredentialsEmail, sendAppInviteEmail, sendAppLinkEmail, sendCustomEmail } from "./email";
import { runScanForOwner } from "./aiPulse";
import { getTemplate as getAiTemplate } from "./aiTemplates";
import { encryptApiKey, decryptApiKey, maskApiKey, maskWebhookUrl, formatPayloadForProvider, buildEventPayload, createDraftAutomationEvent } from "./aiAutomation";

// Helper to get userId from authenticated request
// For staff members, returns the ownerId (the owner whose data they should access)
// For owners, returns their own id
function getUserId(req: Request): string {
  const user = req.user as any;
  // If user has an ownerId, they are staff - use the owner's id for data access
  if (user?.ownerId) {
    return user.ownerId;
  }
  return user?.claims?.sub;
}

// Helper to strip userId from request body (to prevent tampering)
function sanitizeBody<T extends Record<string, any>>(body: T): Omit<T, 'userId'> {
  const { userId, ...rest } = body;
  return rest as Omit<T, 'userId'>;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // Setup authentication FIRST (before other routes)
  await setupAuth(app);
  registerAuthRoutes(app);

  app.post("/api/account/change-password", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ message: "Not authenticated" });
      const { currentPassword, newPassword } = req.body;
      if (!currentPassword || !newPassword) return res.status(400).json({ message: "Current password and new password are required" });
      if (newPassword.length < 6) return res.status(400).json({ message: "New password must be at least 6 characters" });
      const user = await authStorage.getUser(userId);
      if (!user) return res.status(404).json({ message: "User not found" });
      const isValid = await bcrypt.compare(currentPassword, user.password);
      if (!isValid) return res.status(400).json({ message: "Current password is incorrect" });
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await authStorage.updateUserPassword(userId, hashedPassword);
      res.json({ message: "Password updated successfully" });
    } catch (error) {
      console.error("Change password error:", error);
      res.status(500).json({ message: "Failed to update password" });
    }
  });

  app.post("/api/account/change-email", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ message: "Not authenticated" });
      const { newEmail, password } = req.body;
      if (!newEmail || !password) return res.status(400).json({ message: "New email and password are required" });
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(newEmail)) return res.status(400).json({ message: "Please enter a valid email address" });
      const user = await authStorage.getUser(userId);
      if (!user) return res.status(404).json({ message: "User not found" });
      const isValid = await bcrypt.compare(password, user.password);
      if (!isValid) return res.status(400).json({ message: "Password is incorrect" });
      const existing = await authStorage.getUserByEmail(newEmail);
      if (existing && existing.id !== userId) return res.status(400).json({ message: "This email is already in use" });
      await authStorage.updateUserEmail(userId, newEmail);
      if (req.user) req.user.email = newEmail;
      res.json({ message: "Email updated successfully" });
    } catch (error) {
      console.error("Change email error:", error);
      res.status(500).json({ message: "Failed to update email" });
    }
  });

  app.post("/api/account/calendar-token", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ message: "Not authenticated" });
      const token = await authStorage.generateCalendarToken(userId);
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const feedUrl = `${baseUrl}/api/calendar/${token}/feed.ics`;
      res.json({ token, feedUrl });
    } catch (error) {
      console.error("Generate calendar token error:", error);
      res.status(500).json({ message: "Failed to generate calendar token" });
    }
  });

  app.get("/api/account/calendar-token", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ message: "Not authenticated" });
      const user = await authStorage.getUser(userId);
      if (!user || !user.calendarToken) return res.json({ token: null, feedUrl: null });
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const feedUrl = `${baseUrl}/api/calendar/${user.calendarToken}/feed.ics`;
      res.json({ token: user.calendarToken, feedUrl });
    } catch (error) {
      console.error("Get calendar token error:", error);
      res.status(500).json({ message: "Failed to get calendar token" });
    }
  });

  app.delete("/api/account/calendar-token", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ message: "Not authenticated" });
      const user = await authStorage.getUser(userId);
      if (user) {
        await db.update(users).set({ calendarToken: null, updatedAt: new Date() }).where(eq(users.id, userId));
      }
      res.json({ message: "Calendar feed disabled" });
    } catch (error) {
      console.error("Delete calendar token error:", error);
      res.status(500).json({ message: "Failed to disable calendar feed" });
    }
  });

  app.get("/api/calendar/:token/feed.ics", async (req, res) => {
    try {
      const { token } = req.params;
      const user = await authStorage.getUserByCalendarToken(token);
      if (!user) return res.status(404).send("Calendar feed not found");
      if (user.status === 'suspended') return res.status(403).send("Account suspended");
      const ownerId = user.ownerId || user.id;
      const allClasses = await storage.getClasses(ownerId);
      const schoolEvents = await storage.getCalendarEvents(ownerId);
      const dayMap: Record<string, number> = { "Sunday": 0, "Monday": 1, "Tuesday": 2, "Wednesday": 3, "Thursday": 4, "Friday": 5, "Saturday": 6 };
      const now = new Date();
      const weeksAhead = 8;
      const icalEvents: string[] = [];
      const pad = (n: number) => n.toString().padStart(2, '0');
      const escapeIcal = (text: string) => text.replace(/[\\;,]/g, (m) => '\\' + m).replace(/\n/g, '\\n');

      for (const cls of allClasses) {
        const dayNum = dayMap[cls.day];
        if (dayNum === undefined) continue;
        const [hours, minutes] = (cls.time || "09:00").split(":").map(Number);
        const h = hours || 9;
        const m = minutes || 0;
        const durMins = cls.duration || 60;
        const endH = h + Math.floor((m + durMins) / 60);
        const endM = (m + durMins) % 60;
        for (let w = 0; w < weeksAhead; w++) {
          const eventDate = new Date(now);
          eventDate.setDate(now.getDate() + ((dayNum - now.getDay() + 7) % 7) + (w * 7));
          if (eventDate < new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)) continue;
          const y = eventDate.getFullYear();
          const mo = pad(eventDate.getMonth() + 1);
          const d = pad(eventDate.getDate());
          const dtStart = `${y}${mo}${d}T${pad(h)}${pad(m)}00`;
          const dtEnd = `${y}${mo}${d}T${pad(endH)}${pad(endM)}00`;
          const uid = `${cls.id}-w${w}@budoattendance`;
          icalEvents.push([
            "BEGIN:VEVENT",
            `UID:${uid}`,
            `DTSTART:${dtStart}`,
            `DTEND:${dtEnd}`,
            `SUMMARY:${escapeIcal(cls.name)}`,
            `DESCRIPTION:Instructor: ${escapeIcal(cls.instructor || '')}\\nLevel: ${escapeIcal(cls.level || '')}\\nType: ${escapeIcal(cls.classType || '')}`,
            `LOCATION:${escapeIcal(cls.location || '')}`,
            "END:VEVENT"
          ].join("\r\n"));
        }
      }

      const eventTypeLabels: Record<string, string> = {
        holiday: "Holiday",
        closure: "School Closure",
        staff_holiday: "Staff Holiday",
        seminar: "Seminar",
        competition: "Competition",
        custom: "",
        other: "",
      };

      for (const evt of schoolEvents) {
        const evtDate = new Date(evt.date);
        if (isNaN(evtDate.getTime())) continue;
        const prefix = eventTypeLabels[evt.eventType] || "";
        const summary = prefix ? `${prefix}: ${evt.title}` : evt.title;
        const uid = `evt-${evt.id}@budoattendance`;

        if (evt.allDay === 1) {
          const startStr = evt.date.replace(/-/g, '');
          let endStr: string;
          if (evt.endDate) {
            const endDt = new Date(evt.endDate);
            endDt.setDate(endDt.getDate() + 1);
            endStr = `${endDt.getFullYear()}${pad(endDt.getMonth() + 1)}${pad(endDt.getDate())}`;
          } else {
            const nextDay = new Date(evtDate);
            nextDay.setDate(nextDay.getDate() + 1);
            endStr = `${nextDay.getFullYear()}${pad(nextDay.getMonth() + 1)}${pad(nextDay.getDate())}`;
          }
          const lines = [
            "BEGIN:VEVENT",
            `UID:${uid}`,
            `DTSTART;VALUE=DATE:${startStr}`,
            `DTEND;VALUE=DATE:${endStr}`,
            `SUMMARY:${escapeIcal(summary)}`,
          ];
          if (evt.description) lines.push(`DESCRIPTION:${escapeIcal(evt.description)}`);
          lines.push("END:VEVENT");
          icalEvents.push(lines.join("\r\n"));
        } else {
          const [eh, em] = (evt.time || "09:00").split(":").map(Number);
          const startH = eh || 9;
          const startM = em || 0;
          let endH = startH + 1;
          let endM = startM;
          if (evt.endTime) {
            const [eeh, eem] = evt.endTime.split(":").map(Number);
            endH = eeh || endH;
            endM = eem || 0;
          }
          const dateStr = evt.date.replace(/-/g, '');
          const dtStart = `${dateStr}T${pad(startH)}${pad(startM)}00`;
          const dtEnd = `${dateStr}T${pad(endH)}${pad(endM)}00`;
          const lines = [
            "BEGIN:VEVENT",
            `UID:${uid}`,
            `DTSTART:${dtStart}`,
            `DTEND:${dtEnd}`,
            `SUMMARY:${escapeIcal(summary)}`,
          ];
          if (evt.description) lines.push(`DESCRIPTION:${escapeIcal(evt.description)}`);
          lines.push("END:VEVENT");
          icalEvents.push(lines.join("\r\n"));
        }
      }

      const ical = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Budo Attendance//Class Schedule//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        `X-WR-CALNAME:${user.firstName ? user.firstName + "'s " : ""}Class Schedule`,
        ...icalEvents,
        "END:VCALENDAR"
      ].join("\r\n");
      res.set("Content-Type", "text/calendar; charset=utf-8");
      res.set("Content-Disposition", 'attachment; filename="schedule.ics"');
      res.send(ical);
    } catch (error) {
      console.error("Calendar feed error:", error);
      res.status(500).send("Failed to generate calendar feed");
    }
  });

  // Create middleware that chains isAuthenticated with access control check
  // This ensures access control runs AFTER authentication has populated req.user
  const protectedRoute = [isAuthenticated, requireActiveAccess()];

  // Public endpoint: fetch active subscription plans (no auth required for signup page)
  app.get("/api/public/plans", async (req, res) => {
    try {
      const plans = await storage.getSubscriptionPlans();
      const activePlans = plans
        .filter(p => p.isActive === 1)
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
        .map(p => {
          let displayBenefits: string[] = [];
          try {
            if (p.displayBenefits) {
              const parsed = JSON.parse(p.displayBenefits);
              if (Array.isArray(parsed)) displayBenefits = parsed.filter((b: unknown) => typeof b === 'string');
            }
          } catch {}
          return {
            id: p.id,
            name: p.name,
            slug: p.slug,
            description: p.description,
            badgeLabel: p.badgeLabel,
            badgeColor: p.badgeColor,
            sortOrder: p.sortOrder,
            paymentLink: p.paymentLink,
            monthlyPrice: p.monthlyPrice,
            annualPrice: p.annualPrice,
            billingPeriod: p.billingPeriod,
            features: p.features || [],
            displayBenefits,
          };
        });
      res.json(activePlans);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch plans" });
    }
  });

  // Students
  app.get("/api/students", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const [studentList, allAttendance] = await Promise.all([
        storage.getStudents(userId),
        storage.getAttendanceRecords(userId),
      ]);
      const studentsWithRate = studentList.map(s => {
        const records = allAttendance.filter(a => a.studentId === s.id);
        const total = records.length;
        const present = records.filter(r => r.status?.toLowerCase() === 'present').length;
        const attendanceRate = total > 0 ? Math.round((present / total) * 100) : 0;
        return { ...s, attendanceRate };
      });
      res.json(studentsWithRate);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch students" });
    }
  });

  app.get("/api/students/:id", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const student = await storage.getStudent(userId, req.params.id);
      if (!student) {
        return res.status(404).json({ message: "Student not found" });
      }
      const records = await storage.getAttendanceByStudent(userId, req.params.id);
      const total = records.length;
      const present = records.filter(r => r.status?.toLowerCase() === 'present').length;
      const attendanceRate = total > 0 ? Math.round((present / total) * 100) : 0;
      res.json({ ...student, attendanceRate });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch student" });
    }
  });

  // Get student over-training status
  app.get("/api/students/:id/over-training", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const student = await storage.getStudent(userId, req.params.id);
      if (!student) {
        return res.status(404).json({ message: "Student not found" });
      }
      
      const weeklyCount = await storage.getWeeklyAttendanceCount(userId, req.params.id);
      const maxClasses = student.maxClassesPerWeek;
      const isOverTraining = maxClasses !== null && weeklyCount > maxClasses;
      const warningEnabled = student.overTrainingWarningEnabled === 1;
      
      res.json({
        weeklyAttendanceCount: weeklyCount,
        maxClassesPerWeek: maxClasses,
        isOverTraining: isOverTraining && warningEnabled,
        warningEnabled,
      });
    } catch (error) {
      console.error("Error fetching over-training status:", error);
      res.status(500).json({ message: "Failed to fetch over-training status" });
    }
  });

  app.get("/api/students/:id/payment-health", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { getStudentPaymentHealth } = await import("./studentPaymentHealth");
      const health = await getStudentPaymentHealth(userId, req.params.id);
      res.json(health);
    } catch (error) {
      console.error("Error fetching payment health:", error);
      res.status(500).json({ message: "Failed to fetch payment health" });
    }
  });

  // Get all over-training students for owner dashboard
  app.get("/api/students/over-training", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const allStudents = await storage.getStudents(userId);
      
      const overTrainingStudents = [];
      for (const student of allStudents) {
        if (student.maxClassesPerWeek !== null && student.overTrainingWarningEnabled === 1) {
          const weeklyCount = await storage.getWeeklyAttendanceCount(userId, student.id);
          if (weeklyCount > student.maxClassesPerWeek) {
            overTrainingStudents.push({
              ...student,
              weeklyAttendanceCount: weeklyCount,
            });
          }
        }
      }
      
      res.json(overTrainingStudents);
    } catch (error) {
      console.error("Error fetching over-training students:", error);
      res.status(500).json({ message: "Failed to fetch over-training students" });
    }
  });

  app.post("/api/students", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertStudentSchema.omit({ userId: true }).parse(body);

      if (!data.enrollmentNumber || data.enrollmentNumber.trim() === "") {
        const profile = await storage.getSchoolProfile(userId);
        const schoolName = profile?.schoolName || "School";
        const initials = schoolName
          .split(/\s+/)
          .map((w: string) => w.charAt(0).toUpperCase())
          .join("")
          .slice(0, 4);
        const allStudents = await storage.getStudents(userId);
        const prefix = initials + "-";
        let maxNum = 0;
        for (const s of allStudents) {
          if (s.enrollmentNumber?.startsWith(prefix)) {
            const num = parseInt(s.enrollmentNumber.slice(prefix.length), 10);
            if (!isNaN(num) && num > maxNum) maxNum = num;
          }
        }
        data.enrollmentNumber = prefix + String(maxNum + 1).padStart(4, "0");
      }

      const student = await storage.createStudent(userId, data);
      try { await trackEvent(userId, userId, EVENT_TYPES.ADD_STUDENT); } catch {}
      res.status(201).json(student);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid student data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create student" });
    }
  });

  app.patch("/api/students/:id", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);

      if (!body.enrollmentNumber || (typeof body.enrollmentNumber === 'string' && body.enrollmentNumber.trim() === "")) {
        const profile = await storage.getSchoolProfile(userId);
        const schoolName = profile?.schoolName || "School";
        const initials = schoolName
          .split(/\s+/)
          .map((w: string) => w.charAt(0).toUpperCase())
          .join("")
          .slice(0, 4);
        const allStudents = await storage.getStudents(userId);
        const prefix = initials + "-";
        let maxNum = 0;
        for (const s of allStudents) {
          if (s.enrollmentNumber?.startsWith(prefix)) {
            const num = parseInt(s.enrollmentNumber.slice(prefix.length), 10);
            if (!isNaN(num) && num > maxNum) maxNum = num;
          }
        }
        body.enrollmentNumber = prefix + String(maxNum + 1).padStart(4, "0");
      }

      const student = await storage.updateStudent(userId, req.params.id, body);
      try { await trackEvent(userId, userId, EVENT_TYPES.EDIT_STUDENT); } catch {}
      res.json(student);
    } catch (error) {
      res.status(500).json({ message: "Failed to update student" });
    }
  });

  app.delete("/api/students/:id", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteStudent(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete student" });
    }
  });

  app.post("/api/students/bulk-delete", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { studentIds } = req.body;
      if (!Array.isArray(studentIds) || studentIds.length === 0) {
        return res.status(400).json({ message: "No students selected" });
      }
      const uniqueIds = [...new Set(studentIds)].slice(0, 200);
      let deleted = 0;
      const failedIds: string[] = [];
      for (const id of uniqueIds) {
        try {
          await storage.deleteStudent(userId, id);
          deleted++;
        } catch {
          failedIds.push(id);
        }
      }
      res.json({ deleted, failedIds });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete students" });
    }
  });

  // Admin - get student uploads
  app.get("/api/students/:id/uploads", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id: studentId } = req.params;
      const uploads = await storage.getStudentUploads(userId, studentId);
      res.json(uploads);
    } catch (error) {
      console.error("Error fetching student uploads:", error);
      res.status(500).json({ message: "Failed to fetch student uploads" });
    }
  });

  // Admin - download student upload
  app.get("/api/students/:id/uploads/:uploadId/download", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id: studentId, uploadId } = req.params;
      
      const upload = await storage.getStudentUpload(userId, uploadId);
      if (!upload || upload.studentId !== studentId) {
        return res.status(404).json({ message: "Upload not found" });
      }
      
      const { ObjectStorageService } = await import('./replit_integrations/object_storage/objectStorage');
      const objectService = new ObjectStorageService();
      
      try {
        const file = await objectService.getObjectEntityFile(upload.filePath);
        res.setHeader('Content-Disposition', `attachment; filename="${upload.fileName}"`);
        await objectService.downloadObject(file, res);
      } catch (fileError: any) {
        if (fileError.name === 'ObjectNotFoundError') {
          return res.status(404).json({ message: "File not found in storage" });
        }
        throw fileError;
      }
    } catch (error) {
      console.error("Error downloading student upload:", error);
      res.status(500).json({ message: "Failed to download file" });
    }
  });

  // Student Styles (cross-training support)
  app.get("/api/students/:studentId/styles", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const styles = await storage.getStudentStyles(userId, req.params.studentId);
      res.json(styles);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch student styles" });
    }
  });

  app.get("/api/students-by-style/:styleId", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const allStudentStyles = await db
        .select({ studentId: studentStyles.studentId })
        .from(studentStyles)
        .where(and(eq(studentStyles.userId, userId), eq(studentStyles.styleId, req.params.styleId)));
      const studentIds = [...new Set(allStudentStyles.map(s => s.studentId))];
      res.json(studentIds);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch students by style" });
    }
  });

  app.post("/api/students/:studentId/styles", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const style = await storage.createStudentStyle(userId, {
        ...body,
        studentId: req.params.studentId,
      });
      res.status(201).json(style);
    } catch (error) {
      res.status(500).json({ message: "Failed to add style to student" });
    }
  });

  app.patch("/api/students/:studentId/styles/:styleId", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const style = await storage.updateStudentStyle(userId, req.params.styleId, body);
      res.json(style);
    } catch (error) {
      res.status(500).json({ message: "Failed to update student style" });
    }
  });

  app.delete("/api/students/:studentId/styles/:styleId", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteStudentStyle(userId, req.params.styleId);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to remove style from student" });
    }
  });

  app.post("/api/students/:studentId/styles/:styleRecordId/primary", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const studentStyle = await storage.getStudentStyle(userId, req.params.styleRecordId);
      if (!studentStyle) {
        return res.status(404).json({ message: "Student style not found" });
      }
      const style = await storage.setPrimaryStudentStyle(userId, req.params.studentId, studentStyle.styleId);
      res.json(style);
    } catch (error) {
      res.status(500).json({ message: "Failed to set primary style" });
    }
  });

  // Student Instructors (cross-training instructor assignments)
  app.get("/api/students/:studentId/instructors", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const instructors = await storage.getStudentInstructors(userId, req.params.studentId);
      // Map staffMemberId to staffId for frontend
      const response = instructors.map(i => ({ ...i, staffId: i.staffMemberId }));
      res.json(response);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch student instructors" });
    }
  });

  app.post("/api/students/:studentId/instructors", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      // Map staffId from frontend to staffMemberId in database
      const { staffId, ...rest } = body;
      const instructor = await storage.createStudentInstructor(userId, {
        ...rest,
        staffMemberId: staffId,
        studentId: req.params.studentId,
      });
      // Map back to frontend format for response
      const response = {
        ...instructor,
        staffId: instructor.staffMemberId,
      };
      res.status(201).json(response);
    } catch (error) {
      console.error("Error creating student instructor:", error);
      res.status(500).json({ message: "Failed to add instructor to student" });
    }
  });

  app.patch("/api/students/:studentId/instructors/:instructorId", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      // Map staffId to staffMemberId if present
      const { staffId, ...rest } = body;
      const updateData = staffId ? { ...rest, staffMemberId: staffId } : rest;
      const instructor = await storage.updateStudentInstructor(userId, req.params.instructorId, updateData);
      // Map back to frontend format
      res.json({ ...instructor, staffId: instructor.staffMemberId });
    } catch (error) {
      res.status(500).json({ message: "Failed to update student instructor" });
    }
  });

  app.delete("/api/students/:studentId/instructors/:instructorId", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteStudentInstructor(userId, req.params.instructorId);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to remove instructor from student" });
    }
  });

  app.post("/api/students/:studentId/instructors/:instructorRecordId/primary", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const studentInstructor = await storage.getStudentInstructor(userId, req.params.instructorRecordId);
      if (!studentInstructor) {
        return res.status(404).json({ message: "Student instructor not found" });
      }
      const instructor = await storage.setPrimaryStudentInstructor(userId, req.params.studentId, req.params.instructorRecordId);
      // Map back to frontend format
      res.json({ ...instructor, staffId: instructor.staffMemberId });
    } catch (error) {
      res.status(500).json({ message: "Failed to set primary instructor" });
    }
  });

  // Classes
  app.get("/api/classes", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const classes = await storage.getClasses(userId);
      res.json(classes);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch classes" });
    }
  });

  app.get("/api/classes/:id", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const cls = await storage.getClass(userId, req.params.id);
      if (!cls) {
        return res.status(404).json({ message: "Class not found" });
      }
      res.json(cls);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch class" });
    }
  });

  app.post("/api/classes", protectedRoute, requirePermission("classes.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      // Coerce string values from form inputs to numbers (handle empty strings, undefined, null properly)
      if (body.duration !== undefined && body.duration !== null) {
        const str = String(body.duration).trim();
        body.duration = str === '' ? undefined : (isNaN(Number(str)) ? undefined : Number(str));
      }
      if (body.capacity !== undefined && body.capacity !== null) {
        const str = String(body.capacity).trim();
        body.capacity = str === '' ? undefined : (isNaN(Number(str)) ? undefined : Number(str));
      }
      const data = insertClassSchema.omit({ userId: true }).parse(body);
      const created = await storage.createClass(userId, data);
      const cls = await storage.getClass(userId, created.id);
      try { await trackEvent(userId, userId, EVENT_TYPES.CREATE_CLASS); } catch {}
      res.status(201).json(cls);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid class data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create class" });
    }
  });

  app.patch("/api/classes/:id", protectedRoute, requirePermission("classes.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      // Coerce string values from form inputs to numbers (handle empty strings, undefined, null properly)
      if (body.duration !== undefined && body.duration !== null) {
        const str = String(body.duration).trim();
        if (str === '') {
          return res.status(400).json({ message: "Duration is required" });
        }
        if (isNaN(Number(str))) {
          return res.status(400).json({ message: "Duration must be a valid number" });
        }
        body.duration = Number(str);
      }
      if (body.capacity !== undefined && body.capacity !== null) {
        const str = String(body.capacity).trim();
        if (str === '') {
          return res.status(400).json({ message: "Capacity is required" });
        }
        if (isNaN(Number(str))) {
          return res.status(400).json({ message: "Capacity must be a valid number" });
        }
        body.capacity = Number(str);
      }
      // Validate with partial schema
      const partialSchema = insertClassSchema.omit({ userId: true }).partial();
      const validated = partialSchema.parse(body);
      await storage.updateClass(userId, req.params.id, validated);
      const cls = await storage.getClass(userId, req.params.id);
      res.json(cls);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid class data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update class" });
    }
  });

  app.delete("/api/classes/:id", protectedRoute, requirePermission("classes.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteClass(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete class" });
    }
  });

  app.post("/api/classes/:classId/enroll/:studentId", protectedRoute, requirePermission("classes.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.enrollStudent(userId, req.params.classId, req.params.studentId);
      res.status(200).json({ message: "Student enrolled" });
    } catch (error: any) {
      const msg = error?.message || "Failed to enrol student";
      const status = msg.includes("full") ? 400 : 500;
      res.status(status).json({ message: msg });
    }
  });

  app.post("/api/classes/:classId/bulk-enroll", protectedRoute, requirePermission("classes.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const classId = req.params.classId;
      const { studentIds } = req.body as { studentIds?: string[] };
      if (!Array.isArray(studentIds) || studentIds.length === 0) {
        return res.status(400).json({ message: "studentIds must be a non-empty array" });
      }
      const deduped = Array.from(new Set(studentIds));
      const truncated = deduped.length > 200;
      const uniqueIds = deduped.slice(0, 200);
      const cls = await storage.getClass(userId, classId);
      if (!cls) return res.status(404).json({ message: "Class not found" });
      // Tenant-scope: only enroll students that belong to this owner.
      const tenantStudents = await storage.getStudents(userId);
      const tenantStudentIds = new Set(tenantStudents.map(s => s.id));
      const skippedNotInTenant: string[] = [];
      const validIds: string[] = [];
      for (const sid of uniqueIds) {
        if (tenantStudentIds.has(sid)) validIds.push(sid);
        else skippedNotInTenant.push(sid);
      }
      let enrolled = 0;
      let alreadyEnrolled = 0;
      const failed: { studentId: string; reason: string }[] = [];
      for (const sid of validIds) {
        if (cls.studentIds.includes(sid)) {
          alreadyEnrolled++;
          continue;
        }
        try {
          await storage.enrollStudent(userId, classId, sid);
          enrolled++;
        } catch (e: any) {
          failed.push({ studentId: sid, reason: e?.message || "unknown" });
        }
      }
      res.json({
        enrolled,
        alreadyEnrolled,
        failed,
        skippedNotInTenant: skippedNotInTenant.length,
        totalConsidered: validIds.length,
        truncated,
        ignoredCount: truncated ? deduped.length - uniqueIds.length : 0,
      });
    } catch (error: any) {
      res.status(500).json({ message: error?.message || "Failed to bulk enrol students" });
    }
  });

  app.post("/api/students/:id/enroll-all-classes", protectedRoute, requirePermission("classes.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const studentId = req.params.id;
      const { locationNames } = req.body as { locationNames?: string[] };
      const allClasses = await storage.getClasses(userId);
      const targetClasses = (Array.isArray(locationNames) && locationNames.length > 0)
        ? allClasses.filter(c => locationNames.includes(c.location))
        : allClasses;
      let enrolled = 0;
      let alreadyEnrolled = 0;
      const failed: { classId: string; reason: string }[] = [];
      for (const cls of targetClasses) {
        if (cls.studentIds.includes(studentId)) {
          alreadyEnrolled++;
          continue;
        }
        try {
          await storage.enrollStudent(userId, cls.id, studentId);
          enrolled++;
        } catch (e: any) {
          failed.push({ classId: cls.id, reason: e?.message || "unknown" });
        }
      }
      res.json({ enrolled, alreadyEnrolled, failed, totalConsidered: targetClasses.length });
    } catch (error: any) {
      res.status(500).json({ message: error?.message || "Failed to enroll student in all classes" });
    }
  });

  app.delete("/api/classes/:classId/enroll/:studentId", protectedRoute, requirePermission("classes.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.unenrollStudent(userId, req.params.classId, req.params.studentId);
      res.status(200).json({ message: "Student unenrolled" });
    } catch (error) {
      res.status(500).json({ message: "Failed to unenroll student" });
    }
  });

  // Locations
  app.get("/api/locations", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const locs = await storage.getLocations(userId);
      res.json(locs);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch locations" });
    }
  });

  app.get("/api/locations/:id", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const loc = await storage.getLocation(userId, req.params.id);
      if (!loc) {
        return res.status(404).json({ message: "Location not found" });
      }
      res.json(loc);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch location" });
    }
  });

  app.post("/api/locations", protectedRoute, requirePermission("schools.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertLocationSchema.omit({ userId: true }).parse(body);
      const loc = await storage.createLocation(userId, data);
      res.status(201).json(loc);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid location data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create location" });
    }
  });

  app.patch("/api/locations/:id", protectedRoute, requirePermission("schools.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const loc = await storage.updateLocation(userId, req.params.id, body);
      res.json(loc);
    } catch (error) {
      res.status(500).json({ message: "Failed to update location" });
    }
  });

  app.delete("/api/locations/:id", protectedRoute, requirePermission("schools.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteLocation(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete location" });
    }
  });

  // Attendance
  app.get("/api/attendance", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const records = await storage.getAttendanceRecords(userId);
      res.json(records);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch attendance" });
    }
  });

  app.get("/api/attendance/student/:studentId", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const records = await storage.getAttendanceByStudent(userId, req.params.studentId);
      res.json(records);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch student attendance" });
    }
  });

  app.get("/api/attendance/class/:classId/:date", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const records = await storage.getAttendanceByClass(userId, req.params.classId, req.params.date);
      res.json(records);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch class attendance" });
    }
  });

  app.post("/api/attendance", protectedRoute, requirePermission("attendance.mark"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertAttendanceSchema.omit({ userId: true }).parse(body);
      const record = await storage.createAttendance(userId, data);
      try { await trackEvent(userId, userId, EVENT_TYPES.LOG_ATTENDANCE, { classId: data.classId }); } catch {}
      res.status(201).json(record);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid attendance data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create attendance record" });
    }
  });

  app.post("/api/attendance/batch", protectedRoute, requirePermission("attendance.mark"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { records } = req.body;
      if (!Array.isArray(records)) {
        return res.status(400).json({ message: "Records must be an array" });
      }
      const parsedRecords = records.map((r: unknown) => {
        const sanitized = sanitizeBody(r as any);
        return insertAttendanceSchema.omit({ userId: true }).parse(sanitized);
      });
      // A batch represents one class register for one date. The transactional
      // save below deletes existing records for the first record's class+date
      // and re-inserts, so a mixed payload would silently leave stale rows for
      // the other class/date combinations. Reject non-homogeneous batches.
      if (parsedRecords.length > 0) {
        const { classId, date } = parsedRecords[0];
        const mixed = parsedRecords.some(r => r.classId !== classId || r.date !== date);
        if (mixed) {
          return res.status(400).json({ message: "All attendance records in a batch must share the same class and date" });
        }
      }
      // createAttendanceBatch deletes existing records for this class + date
      // and re-inserts atomically in a single transaction (preventing both
      // duplicates and the risk of wiping attendance on a failed save).
      const created = await storage.createAttendanceBatch(userId, parsedRecords);

      for (const record of parsedRecords) {
        if (record.isTrial && record.prospectId && record.status === 'present') {
          try {
            await storage.updateProspect(userId, record.prospectId, { stage: "TRIAL_ATTENDED" });
          } catch (e) {
            console.error("Failed to update prospect stage:", e);
          }
        }
      }

      try { await trackEvent(userId, userId, EVENT_TYPES.BULK_LOG_ATTENDANCE, { count: parsedRecords.length }); } catch {}
      res.status(201).json(created);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid attendance data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create attendance records" });
    }
  });

  // Attendance Sessions
  app.get("/api/attendance-sessions/class/:classId", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const sessions = await storage.getAttendanceSessionsForClass(userId, req.params.classId);
      res.json(sessions);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch attendance sessions" });
    }
  });

  app.get("/api/attendance-sessions/class/:classId/date/:date", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const session = await storage.getAttendanceSessionByClassAndDate(userId, req.params.classId, req.params.date);
      res.json(session || null);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch attendance session" });
    }
  });

  app.get("/api/attendance-sessions/:id", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const session = await storage.getAttendanceSession(userId, req.params.id);
      if (!session) {
        return res.status(404).json({ message: "Session not found" });
      }
      res.json(session);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch attendance session" });
    }
  });

  app.get("/api/attendance-sessions/:id/records", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const records = await storage.getAttendanceBySession(userId, req.params.id);
      res.json(records);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch session attendance records" });
    }
  });

  app.post("/api/attendance-sessions", protectedRoute, requirePermission("attendance.mark"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const { classId, className, date, startTime, instructor } = body;
      
      // Check if session already exists for this class and date
      const existing = await storage.getAttendanceSessionByClassAndDate(userId, classId, date);
      if (existing) {
        return res.status(409).json({ 
          message: "An attendance session already exists for this class on this date",
          existingSession: existing
        });
      }
      
      const session = await storage.createAttendanceSession(userId, {
        classId,
        className,
        date,
        startTime,
        instructor,
        createdAt: new Date().toISOString(),
      });
      res.status(201).json(session);
    } catch (error) {
      console.error("Failed to create attendance session:", error);
      res.status(500).json({ message: "Failed to create attendance session" });
    }
  });

  app.delete("/api/attendance-sessions/:id", protectedRoute, requirePermission("attendance.mark"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const session = await storage.getAttendanceSession(userId, req.params.id);
      if (!session) {
        return res.status(404).json({ message: "Session not found" });
      }
      await storage.deleteAttendanceSession(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete attendance session" });
    }
  });

  // Staff Members
  app.get("/api/staff", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const locationId = req.query.locationId as string | undefined;
      const staffData = await storage.getStaffMembers(userId, locationId);
      res.json(staffData);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch staff members" });
    }
  });

  app.get("/api/staff/:id", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const staff = await storage.getStaffMember(userId, req.params.id);
      if (!staff) {
        return res.status(404).json({ message: "Staff member not found" });
      }
      res.json(staff);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch staff member" });
    }
  });

  app.post("/api/staff", protectedRoute, requirePermission("staff.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { locations, ...rawStaffData } = req.body;
      const staffData = sanitizeBody(rawStaffData);
      const data = insertStaffMemberSchema.omit({ userId: true }).parse(staffData);
      const staff = await storage.createStaffMember(userId, data, locations || []);
      try { await trackEvent(userId, userId, EVENT_TYPES.INVITE_STAFF); } catch {}
      res.status(201).json(staff);
    } catch (error) {
      console.error("Error creating staff member:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid staff data", errors: error.errors });
      }
      const message = error instanceof Error ? error.message : "Failed to create staff member";
      res.status(500).json({ message });
    }
  });

  app.patch("/api/staff/:id", protectedRoute, requirePermission("staff.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { locations, ...rawStaffData } = req.body;
      const staffData = sanitizeBody(rawStaffData);
      const staff = await storage.updateStaffMember(userId, req.params.id, staffData, locations);
      res.json(staff);
    } catch (error) {
      console.error("Error updating staff member:", error);
      res.status(500).json({ message: "Failed to update staff member" });
    }
  });

  app.delete("/api/staff/:id", protectedRoute, requirePermission("staff.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteStaffMember(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete staff member" });
    }
  });

  // Create login account for staff member
  app.post("/api/staff/:id/create-account", protectedRoute, requirePermission("staff.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const staff = await storage.getStaffMember(userId, req.params.id);
      if (!staff) {
        return res.status(404).json({ message: "Staff member not found" });
      }

      // Check if user already exists
      const existingUser = await authStorage.getUserByEmail(staff.email);
      if (existingUser) {
        return res.status(400).json({ message: "An account with this email already exists" });
      }

      // Generate a random password
      const generatePassword = () => {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
        let password = '';
        for (let i = 0; i < 12; i++) {
          password += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return password;
      };

      const tempPassword = generatePassword();
      const hashedPassword = await bcrypt.hash(tempPassword, 10);

      await authStorage.createUser({
        email: staff.email,
        password: hashedPassword,
        firstName: staff.firstName,
        lastName: staff.lastName,
        role: staff.role || 'instructor',
        ownerId: userId, // Link staff to the owner who created them
      });

      const loginUrl = `${req.protocol}://${req.get('host')}/`;
      const [ownerProfile] = await db.select().from(schoolProfile).where(eq(schoolProfile.userId, userId));
      const emailSent = await sendStaffCredentialsEmail(
        staff.email,
        staff.firstName,
        tempPassword,
        loginUrl,
        ownerProfile ? { smtpEmail: ownerProfile.smtpEmail || '', smtpPassword: ownerProfile.smtpPassword || '' } : null
      );

      res.json({
        email: staff.email,
        tempPassword: tempPassword,
        message: "Account created successfully",
        emailSent: emailSent,
      });
    } catch (error) {
      console.error("Failed to create staff account:", error);
      res.status(500).json({ message: "Failed to create account" });
    }
  });

  // Reset password for staff member
  app.post("/api/staff/:id/reset-password", protectedRoute, requirePermission("staff.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const staff = await storage.getStaffMember(userId, req.params.id);
      if (!staff) {
        return res.status(404).json({ message: "Staff member not found" });
      }

      // Check if user account exists
      const existingUser = await authStorage.getUserByEmail(staff.email);
      if (!existingUser) {
        return res.status(400).json({ message: "No account exists for this staff member" });
      }

      // Generate a new password
      const generatePassword = () => {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
        let password = '';
        for (let i = 0; i < 12; i++) {
          password += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return password;
      };

      const tempPassword = generatePassword();
      const hashedPassword = await bcrypt.hash(tempPassword, 10);

      // Update the user's password
      await authStorage.updateUserPassword(existingUser.id, hashedPassword);

      const loginUrl = `${req.protocol}://${req.get('host')}/`;
      const [ownerProfile2] = await db.select().from(schoolProfile).where(eq(schoolProfile.userId, userId));
      const emailSent = await sendStaffCredentialsEmail(
        staff.email,
        staff.firstName,
        tempPassword,
        loginUrl,
        ownerProfile2 ? { smtpEmail: ownerProfile2.smtpEmail || '', smtpPassword: ownerProfile2.smtpPassword || '' } : null
      );

      res.json({
        email: staff.email,
        tempPassword: tempPassword,
        message: "Password reset successfully",
        emailSent: emailSent,
      });
    } catch (error) {
      console.error("Failed to reset password:", error);
      res.status(500).json({ message: "Failed to reset password" });
    }
  });

  // Leave Requests
  app.get("/api/leave-requests", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const status = req.query.status as string | undefined;
      const requests = await storage.getLeaveRequests(userId, status);
      res.json(requests);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch leave requests" });
    }
  });

  app.get("/api/leave-requests/active-today", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const activeLeave = await storage.getActiveLeaveToday(userId);
      res.json(activeLeave);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch active leave" });
    }
  });

  app.get("/api/leave-requests/upcoming", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const days = parseInt(req.query.days as string) || 14;
      const upcoming = await storage.getUpcomingLeave(userId, days);
      res.json(upcoming);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch upcoming leave" });
    }
  });

  app.get("/api/leave-requests/:id", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const request = await storage.getLeaveRequest(userId, req.params.id);
      if (!request) {
        return res.status(404).json({ message: "Leave request not found" });
      }
      res.json(request);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch leave request" });
    }
  });

  app.post("/api/leave-requests", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertLeaveRequestSchema.omit({ userId: true }).parse(body);
      const request = await storage.createLeaveRequest(userId, data);
      res.status(201).json(request);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid leave request data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create leave request" });
    }
  });

  app.patch("/api/leave-requests/:id", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const request = await storage.updateLeaveRequest(userId, req.params.id, body);
      res.json(request);
    } catch (error) {
      res.status(500).json({ message: "Failed to update leave request" });
    }
  });

  app.post("/api/leave-requests/:id/approve", protectedRoute, requirePermission("leave.approve"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const approvedBy = user?.claims?.sub || userId;
      const request = await storage.approveLeaveRequest(userId, req.params.id, approvedBy);
      res.json(request);
    } catch (error) {
      res.status(500).json({ message: "Failed to approve leave request" });
    }
  });

  app.post("/api/leave-requests/:id/reject", protectedRoute, requirePermission("leave.approve"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { notes } = req.body;
      const request = await storage.rejectLeaveRequest(userId, req.params.id, notes);
      res.json(request);
    } catch (error) {
      res.status(500).json({ message: "Failed to reject leave request" });
    }
  });

  app.post("/api/leave-requests/:id/cancel", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const request = await storage.updateLeaveRequest(userId, req.params.id, { status: "cancelled" });
      res.json(request);
    } catch (error) {
      res.status(500).json({ message: "Failed to cancel leave request" });
    }
  });

  app.delete("/api/leave-requests/:id", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteLeaveRequest(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete leave request" });
    }
  });

  // Staff Schedules
  app.get("/api/staff-schedules", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const staffMemberId = req.query.staffMemberId as string | undefined;
      const schedules = await storage.getStaffSchedules(userId, staffMemberId);
      res.json(schedules);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch staff schedules" });
    }
  });

  app.get("/api/staff-schedules/:id", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const schedule = await storage.getStaffSchedule(userId, req.params.id);
      if (!schedule) {
        return res.status(404).json({ message: "Staff schedule not found" });
      }
      res.json(schedule);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch staff schedule" });
    }
  });

  app.post("/api/staff-schedules", protectedRoute, requirePermission("staff.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertStaffScheduleSchema.omit({ userId: true }).parse(body);
      const schedule = await storage.createStaffSchedule(userId, data);
      res.status(201).json(schedule);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid schedule data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create staff schedule" });
    }
  });

  app.put("/api/staff/:staffId/schedules", protectedRoute, requirePermission("staff.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { staffId } = req.params;
      const schedules = req.body.schedules || [];
      const result = await storage.bulkUpdateStaffSchedules(userId, staffId, schedules);
      res.json(result);
    } catch (error) {
      res.status(500).json({ message: "Failed to update staff schedules" });
    }
  });

  app.patch("/api/staff-schedules/:id", protectedRoute, requirePermission("staff.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const schedule = await storage.updateStaffSchedule(userId, req.params.id, body);
      res.json(schedule);
    } catch (error) {
      res.status(500).json({ message: "Failed to update staff schedule" });
    }
  });

  app.delete("/api/staff-schedules/:id", protectedRoute, requirePermission("staff.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteStaffSchedule(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete staff schedule" });
    }
  });

  // School Profile
  app.get("/api/school-profile", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const profile = await storage.getSchoolProfile(userId);
      if (profile) {
        const { smtpPassword: _pw, ...safeProfile } = profile as any;
        res.json({ ...safeProfile, smtpConfigured: !!(profile.smtpEmail && _pw) });
      } else {
        res.json({ userId, schoolName: "", contactEmail: "", currency: "USD", smtpConfigured: false });
      }
    } catch (error: any) {
      console.error("School profile fetch error:", error?.message || error);
      res.status(500).json({ message: "Failed to fetch school profile" });
    }
  });

  app.put("/api/school-profile", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const profile = await storage.updateSchoolProfile(userId, body);
      const { smtpPassword: _sp, ...safeProfile } = (profile || {}) as any;
      res.json({ ...safeProfile, smtpConfigured: !!(safeProfile.smtpEmail && _sp) });
    } catch (error: any) {
      console.error("School profile update error:", error);
      res.status(500).json({ message: "Failed to update school profile", error: error?.message || "Unknown error" });
    }
  });

  app.patch("/api/school-profile", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { slug, schoolName, primaryColor, secondaryColor, accentColor, sidebarStyle, logoUrl, welcomeMessage, appAccessEnabled, enabledModules, smtpEmail, smtpPassword, instructorAppEnabled } = req.body;
      const updates: any = {};
      if (slug !== undefined) {
        const cleanSlug = slug.toLowerCase().replace(/[^a-z0-9-]/g, "");
        if (cleanSlug) {
          const [existing] = await db.select().from(schoolProfile)
            .where(and(eq(schoolProfile.slug, cleanSlug), sql`${schoolProfile.userId} != ${userId}`));
          if (existing) {
            return res.status(400).json({ message: "This slug is already taken by another school" });
          }
        }
        updates.slug = cleanSlug || null;
      }
      if (schoolName !== undefined) updates.schoolName = String(schoolName).trim();
      const isValidHex = (v: string) => /^#[0-9A-Fa-f]{6}$/.test(v);
      if (primaryColor !== undefined) {
        if (!isValidHex(primaryColor)) return res.status(400).json({ message: "Invalid primary color. Use hex format #RRGGBB." });
        updates.primaryColor = primaryColor;
      }
      if (secondaryColor !== undefined) {
        if (!isValidHex(secondaryColor)) return res.status(400).json({ message: "Invalid secondary color. Use hex format #RRGGBB." });
        updates.secondaryColor = secondaryColor;
      }
      if (accentColor !== undefined) {
        if (!isValidHex(accentColor)) return res.status(400).json({ message: "Invalid accent color. Use hex format #RRGGBB." });
        updates.accentColor = accentColor;
      }
      if (sidebarStyle !== undefined && ["dark", "light"].includes(sidebarStyle)) updates.sidebarStyle = sidebarStyle;
      if (logoUrl !== undefined) updates.logoUrl = logoUrl;
      if (welcomeMessage !== undefined) updates.welcomeMessage = welcomeMessage;
      if (appAccessEnabled !== undefined) updates.appAccessEnabled = appAccessEnabled;
      if (enabledModules !== undefined) updates.enabledModules = enabledModules;
      if (smtpEmail !== undefined) updates.smtpEmail = smtpEmail;
      if (smtpPassword !== undefined) updates.smtpPassword = smtpPassword;
      if (instructorAppEnabled !== undefined) updates.instructorAppEnabled = !!instructorAppEnabled;
      if (Object.keys(updates).length > 0) {
        await db.update(schoolProfile).set(updates).where(eq(schoolProfile.userId, userId));
      }
      const [updated] = await db.select().from(schoolProfile).where(eq(schoolProfile.userId, userId));
      if (updated) {
        const { smtpPassword: _sp2, ...safePatch } = updated as any;
        res.json({ ...safePatch, smtpConfigured: !!(safePatch.smtpEmail && _sp2) });
      } else {
        res.json(updated);
      }
    } catch (error: any) {
      console.error("School profile PATCH error:", error);
      res.status(500).json({ message: "Failed to update school profile" });
    }
  });

  // Language/Locale Settings
  app.get("/api/locale", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const settings = await storage.getTenantSettings(userId);
      res.json({ locale: settings?.locale || 'en' });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch locale" });
    }
  });

  app.put("/api/locale", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { locale } = req.body;
      const supportedLocales = ['en', 'es', 'pt', 'fr', 'de', 'it', 'nl', 'ja', 'ko', 'zh', 'th', 'ar', 'fi', 'no', 'da', 'sv'];
      if (!supportedLocales.includes(locale)) {
        return res.status(400).json({ message: `Locale must be one of: ${supportedLocales.join(', ')}` });
      }
      await storage.createOrUpdateTenantSettings(userId, { locale });
      res.json({ success: true, locale });
    } catch (error) {
      console.error("Failed to update locale:", error);
      res.status(500).json({ message: "Failed to update locale" });
    }
  });

  // External Links
  app.get("/api/external-links", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const links = await storage.getExternalLinks(userId);
      res.json(links);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch external links" });
    }
  });

  app.post("/api/external-links", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const link = await storage.createExternalLink(userId, body);
      res.status(201).json(link);
    } catch (error) {
      res.status(500).json({ message: "Failed to create external link" });
    }
  });

  app.patch("/api/external-links/:id", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const link = await storage.updateExternalLink(userId, req.params.id, body);
      res.json(link);
    } catch (error) {
      res.status(500).json({ message: "Failed to update external link" });
    }
  });

  app.delete("/api/external-links/:id", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteExternalLink(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete external link" });
    }
  });

  // Partner Businesses
  app.get("/api/partner-businesses", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const partners = await db.select().from(partnerBusinesses).where(eq(partnerBusinesses.userId, userId)).orderBy(partnerBusinesses.sortOrder);
      res.json(partners);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch partner businesses" });
    }
  });

  app.post("/api/partner-businesses", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const data = insertPartnerBusinessSchema.parse({ ...req.body, userId });
      const [partner] = await db.insert(partnerBusinesses).values(data).returning();
      res.json(partner);
    } catch (error) {
      res.status(500).json({ message: "Failed to create partner business" });
    }
  });

  app.patch("/api/partner-businesses/:id", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { name, url, description, logoPath, sortOrder, isActive } = req.body;
      const [updated] = await db.update(partnerBusinesses)
        .set({ name, url, description, logoPath, sortOrder, isActive })
        .where(and(eq(partnerBusinesses.id, req.params.id), eq(partnerBusinesses.userId, userId)))
        .returning();
      if (!updated) return res.status(404).json({ message: "Not found" });
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update partner business" });
    }
  });

  app.delete("/api/partner-businesses/:id", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await db.delete(partnerBusinesses).where(and(eq(partnerBusinesses.id, req.params.id), eq(partnerBusinesses.userId, userId)));
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete partner business" });
    }
  });

  // Student Messages (direct messages to individual students)
  app.post("/api/student-messages", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { studentId, title, content } = req.body;
      if (!studentId || !title || !content) return res.status(400).json({ message: "Student, title and message are required" });
      const [msg] = await db.insert(studentMessages).values({ userId, studentId, title, content, isRead: 0 }).returning();
      res.status(201).json(msg);
    } catch (error) {
      console.error("Error sending student message:", error);
      res.status(500).json({ message: "Failed to send message" });
    }
  });

  app.get("/api/student-messages/:studentId", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const msgs = await db.select().from(studentMessages)
        .where(and(eq(studentMessages.userId, userId), eq(studentMessages.studentId, req.params.studentId)))
        .orderBy(descOrder(studentMessages.createdAt));
      res.json(msgs);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  app.delete("/api/student-messages/:id", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await db.delete(studentMessages).where(and(eq(studentMessages.id, req.params.id), eq(studentMessages.userId, userId)));
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete message" });
    }
  });

  // Belt Ranks
  app.get("/api/belt-ranks", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const ranks = await storage.getBeltRanks(userId);
      res.json(ranks);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch belt ranks" });
    }
  });

  app.post("/api/belt-ranks", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertBeltRankSchema.omit({ userId: true }).parse(body);
      const rank = await storage.createBeltRank(userId, data);
      res.status(201).json(rank);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid belt rank data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create belt rank" });
    }
  });

  app.patch("/api/belt-ranks/:id", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const user = req.user as any;
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const rank = user?.isSuperadmin 
        ? await storage.updateBeltRankById(req.params.id, body)
        : await storage.updateBeltRank(userId, req.params.id, body);
      res.json(rank);
    } catch (error) {
      console.error("Failed to update belt rank:", error);
      res.status(500).json({ message: "Failed to update belt rank" });
    }
  });

  app.delete("/api/belt-ranks/:id", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteBeltRank(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete belt rank" });
    }
  });

  // Belt Requirements
  app.get("/api/belt-requirements", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const beltSystemId = req.query.beltSystemId as string | undefined;
      let requirements = await storage.getBeltRequirements(userId);
      if (beltSystemId) {
        requirements = requirements.filter(r => r.beltSystemId === beltSystemId);
      }
      res.json(requirements);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch belt requirements" });
    }
  });

  app.post("/api/belt-requirements", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const requirement = await storage.createBeltRequirement(userId, body);
      res.status(201).json(requirement);
    } catch (error) {
      res.status(500).json({ message: "Failed to create belt requirement" });
    }
  });

  app.patch("/api/belt-requirements/:id", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const requirement = await storage.updateBeltRequirement(userId, req.params.id, body);
      res.json(requirement);
    } catch (error) {
      res.status(500).json({ message: "Failed to update belt requirement" });
    }
  });

  app.delete("/api/belt-requirements/:id", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteBeltRequirement(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete belt requirement" });
    }
  });

  // Belt History
  app.get("/api/students/:studentId/belt-history", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const history = await storage.getBeltHistory(userId, req.params.studentId);
      res.json(history);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch belt history" });
    }
  });

  app.post("/api/students/:studentId/belt-history", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const history = await storage.createBeltHistory(userId, {
        ...body,
        studentId: req.params.studentId,
        lastModifiedAt: new Date().toISOString(),
      });
      res.status(201).json(history);
    } catch (error) {
      res.status(500).json({ message: "Failed to create belt history" });
    }
  });

  app.patch("/api/belt-history/:id", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const history = await storage.updateBeltHistory(userId, req.params.id, {
        ...body,
        lastModifiedAt: new Date().toISOString(),
      });
      res.json(history);
    } catch (error) {
      res.status(500).json({ message: "Failed to update belt history" });
    }
  });

  app.delete("/api/belt-history/:id", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteBeltHistory(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete belt history" });
    }
  });

  // Martial Arts Styles
  app.get("/api/styles", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const stylesList = await storage.getStyles(userId);
      res.json(stylesList);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch styles" });
    }
  });

  app.get("/api/styles/:id", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const style = await storage.getStyle(userId, req.params.id);
      if (!style) {
        return res.status(404).json({ message: "Style not found" });
      }
      res.json(style);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch style" });
    }
  });

  app.post("/api/styles", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const style = await storage.createStyle(userId, body);
      res.status(201).json(style);
    } catch (error) {
      res.status(500).json({ message: "Failed to create style" });
    }
  });

  app.patch("/api/styles/:id", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const style = await storage.updateStyle(userId, req.params.id, body);
      res.json(style);
    } catch (error) {
      res.status(500).json({ message: "Failed to update style" });
    }
  });

  app.delete("/api/styles/:id", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      // Check if any students are using this style
      const allStudents = await storage.getStudents(userId);
      const studentsUsingStyle = allStudents.filter(s => s.styleId === req.params.id);
      if (studentsUsingStyle.length > 0) {
        return res.status(400).json({ 
          message: `Cannot delete style: ${studentsUsingStyle.length} student(s) are assigned to it. Archive it instead.` 
        });
      }
      await storage.deleteStyle(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete style" });
    }
  });

  app.post("/api/styles/:id/set-default", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const style = await storage.setDefaultStyle(userId, req.params.id);
      res.json(style);
    } catch (error) {
      res.status(500).json({ message: "Failed to set default style" });
    }
  });

  // Belt Systems
  app.get("/api/belt-systems", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const styleId = req.query.styleId as string | undefined;
      const systems = await storage.getBeltSystems(userId, styleId);
      res.json(systems);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch belt systems" });
    }
  });

  app.get("/api/belt-systems/:id", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const system = await storage.getBeltSystem(userId, req.params.id);
      if (!system) {
        return res.status(404).json({ message: "Belt system not found" });
      }
      res.json(system);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch belt system" });
    }
  });

  app.post("/api/belt-systems", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const system = await storage.createBeltSystem(userId, body);
      res.status(201).json(system);
    } catch (error) {
      res.status(500).json({ message: "Failed to create belt system" });
    }
  });

  app.get("/api/styles/:styleId/default-belt-system", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const system = await storage.getOrCreateDefaultBeltSystem(userId, req.params.styleId);
      res.json(system);
    } catch (error) {
      res.status(500).json({ message: "Failed to get default belt system" });
    }
  });

  app.patch("/api/belt-systems/:id", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const system = await storage.updateBeltSystem(userId, req.params.id, body);
      res.json(system);
    } catch (error) {
      res.status(500).json({ message: "Failed to update belt system" });
    }
  });

  app.delete("/api/belt-systems/:id", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      // Check if any students are using this belt system
      const allStudents = await storage.getStudents(userId);
      const studentsUsingSystem = allStudents.filter(s => s.beltSystemId === req.params.id);
      if (studentsUsingSystem.length > 0) {
        return res.status(400).json({ 
          message: `Cannot delete belt system: ${studentsUsingSystem.length} student(s) are using it. Archive it instead.` 
        });
      }
      await storage.deleteBeltSystem(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete belt system" });
    }
  });

  app.post("/api/belt-systems/:id/set-default", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { styleId } = req.body;
      if (!styleId) {
        return res.status(400).json({ message: "styleId is required" });
      }
      const system = await storage.setDefaultBeltSystem(userId, styleId, req.params.id);
      res.json(system);
    } catch (error) {
      res.status(500).json({ message: "Failed to set default belt system" });
    }
  });

  // Belt Ranks by Belt System
  app.get("/api/belt-systems/:beltSystemId/belt-ranks", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const ranks = await storage.getBeltRanksBySystem(userId, req.params.beltSystemId);
      res.json(ranks);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch belt ranks for system" });
    }
  });

  app.post("/api/belt-systems/:beltSystemId/belt-ranks", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertBeltRankSchema.omit({ userId: true }).parse({
        ...body,
        beltSystemId: req.params.beltSystemId,
      });
      const rank = await storage.createBeltRank(userId, data);
      res.status(201).json(rank);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid belt rank data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create belt rank" });
    }
  });

  app.patch("/api/belt-systems/:beltSystemId/belt-ranks/:id", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const rank = await storage.updateBeltRank(userId, req.params.id, {
        ...body,
        beltSystemId: req.params.beltSystemId,
      });
      res.json(rank);
    } catch (error) {
      console.error("Failed to update belt rank:", error);
      res.status(500).json({ message: "Failed to update belt rank" });
    }
  });

  app.delete("/api/belt-systems/:beltSystemId/belt-ranks/:id", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteBeltRank(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete belt rank" });
    }
  });

  app.post("/api/belt-systems/:beltSystemId/belt-ranks/reorder", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { orderedIds } = req.body;
      if (!Array.isArray(orderedIds)) {
        return res.status(400).json({ message: "orderedIds must be an array" });
      }
      for (let i = 0; i < orderedIds.length; i++) {
        await storage.updateBeltRank(userId, orderedIds[i], { sortOrder: i });
      }
      const ranks = await storage.getBeltRanksBySystem(userId, req.params.beltSystemId);
      res.json(ranks);
    } catch (error) {
      res.status(500).json({ message: "Failed to reorder belt ranks" });
    }
  });

  // Promotion History
  app.get("/api/promotion-history", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const studentId = req.query.studentId as string | undefined;
      const eventId = req.query.eventId as string | undefined;
      const history = await storage.getPromotionHistory(userId, studentId, eventId);
      res.json(history);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch promotion history" });
    }
  });

  app.get("/api/promotion-history/event/:eventId", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const promotions = await storage.getPromotionEvent(userId, req.params.eventId);
      res.json(promotions);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch promotion event" });
    }
  });

  // Bulk Promotions
  app.post("/api/promotions/bulk", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const promotedByUserId = user?.claims?.sub || userId;
      const promotedByName = user?.claims?.email || "Unknown";
      
      const { studentPromotions, notes } = req.body;
      // studentPromotions: Array of { studentId, fromBeltId, toBeltId, fromBeltName, toBeltName, styleId?, beltSystemId? }
      
      if (!Array.isArray(studentPromotions) || studentPromotions.length === 0) {
        return res.status(400).json({ message: "No students selected for promotion" });
      }

      // Generate a unique event ID for this batch
      const promotionEventId = crypto.randomUUID();
      const promotedAt = new Date().toISOString();

      // Create promotion records
      const promotionRecords = studentPromotions.map((p: any) => ({
        studentId: p.studentId,
        styleId: p.styleId || null,
        beltSystemId: p.beltSystemId || null,
        fromBeltId: p.fromBeltId || null,
        toBeltId: p.toBeltId,
        fromBeltName: p.fromBeltName || null,
        toBeltName: p.toBeltName,
        promotedAt,
        promotedByUserId,
        promotedByName,
        promotionEventId,
        notes: notes || null,
      }));

      const createdPromotions = await storage.createBulkPromotions(userId, promotionRecords);

      // Update each student's belt consistently across all records
      for (const promo of studentPromotions) {
        await storage.promoteStudentBelt(userId, promo.studentId, promo.toBeltId, {
          beltSystemId: promo.beltSystemId || undefined,
          styleId: promo.styleId || undefined,
        });
      }

      res.status(201).json({
        message: `Successfully promoted ${createdPromotions.length} student(s)`,
        promotionEventId,
        promotions: createdPromotions,
      });
      try { await trackEvent(userId, userId, EVENT_TYPES.PROMOTE_BELT, { count: studentPromotions.length }); } catch {}
    } catch (error) {
      console.error("Bulk promotion error:", error);
      res.status(500).json({ message: "Failed to process bulk promotions" });
    }
  });

  // Rollback single promotion
  app.post("/api/promotions/:historyId/rollback", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const rollbackByUserId = user?.claims?.sub || userId;
      const rollbackByName = user?.claims?.email || "Unknown";
      
      const rollback = await storage.rollbackPromotion(userId, req.params.historyId, rollbackByUserId, rollbackByName);
      res.json(rollback);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to rollback promotion" });
    }
  });

  // Rollback entire promotion batch
  app.post("/api/promotions/event/:eventId/rollback", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const rollbackByUserId = user?.claims?.sub || userId;
      const rollbackByName = user?.claims?.email || "Unknown";
      
      const rollbacks = await storage.rollbackPromotionBatch(userId, req.params.eventId, rollbackByUserId, rollbackByName);
      res.json({
        message: `Successfully rolled back ${rollbacks.length} promotion(s)`,
        rollbacks,
      });
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to rollback promotion batch" });
    }
  });

  // Get next belt for a student (helper endpoint)
  app.get("/api/students/:studentId/next-belt", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const student = await storage.getStudent(userId, req.params.studentId);
      if (!student) {
        return res.status(404).json({ message: "Student not found" });
      }
      if (!student.beltSystemId || !student.currentBeltId) {
        return res.json({ nextBelt: null, message: "Student has no belt system or current belt assigned" });
      }
      const nextBelt = await storage.getNextBeltRank(userId, student.beltSystemId, student.currentBeltId);
      res.json({ nextBelt });
    } catch (error) {
      res.status(500).json({ message: "Failed to get next belt" });
    }
  });

  // School Features - per-school feature toggles
  app.get("/api/schools/me/features", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.seedSchoolFeatures(userId);
      const features = await storage.getSchoolFeatures(userId);
      
      const result: Record<string, boolean> = {
        feature_leadership_module: true,
        feature_student_training_inbox: true,
      };
      
      for (const feature of features) {
        result[feature.featureKey] = feature.enabled === 1;
      }
      
      res.json(result);
    } catch (error) {
      console.error("Failed to fetch school features:", error);
      res.status(500).json({ message: "Failed to fetch school features" });
    }
  });

  // Role Labels (Owner Operating System) - per-school customisation
  app.get("/api/schools/me/role-labels", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      // Seed defaults on first access
      await storage.seedRoleLabels(userId);
      const labels = await storage.getRoleLabels(userId);
      res.json(labels);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch role labels" });
    }
  });

  app.put("/api/schools/me/role-labels", protectedRoute, requirePermission("roles.rename"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const updatedByUserId = user?.claims?.sub || userId;
      const { labels } = req.body;
      
      if (!Array.isArray(labels)) {
        return res.status(400).json({ message: "labels must be an array" });
      }
      
      const updatedLabels = [];
      for (const item of labels) {
        if (!item.roleKey || !item.displayName) {
          continue;
        }
        const displayName = String(item.displayName).trim();
        if (displayName.length === 0) {
          return res.status(400).json({ message: `displayName is required for ${item.roleKey}` });
        }
        if (displayName.length > 30) {
          return res.status(400).json({ message: `displayName for ${item.roleKey} exceeds 30 characters` });
        }
        const label = await storage.upsertRoleLabel(userId, item.roleKey, displayName, updatedByUserId);
        updatedLabels.push(label);
      }
      
      res.json(updatedLabels);
    } catch (error) {
      res.status(500).json({ message: "Failed to update role labels" });
    }
  });

  // Legacy endpoint for backwards compatibility
  app.get("/api/role-labels", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.seedRoleLabels(userId);
      const labels = await storage.getRoleLabels(userId);
      res.json(labels);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch role labels" });
    }
  });

  // Leadership Settings (rules for leadership programme)
  app.get("/api/schools/me/leadership-settings", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const settings = await storage.getTenantSettings(userId);
      res.json({
        allowStudentMembers: settings?.leadershipAllowStudentMembers !== undefined 
          ? settings.leadershipAllowStudentMembers === 1 
          : true,
        requireMentorForStudents: settings?.leadershipRequireMentorForStudents !== undefined 
          ? settings.leadershipRequireMentorForStudents === 1 
          : false,
        requireOwnerApproval: settings?.leadershipRequireOwnerApproval !== undefined 
          ? settings.leadershipRequireOwnerApproval === 1 
          : true,
        managePermission: settings?.leadershipManagePermission || "owner_manager",
      });
    } catch (error) {
      console.error("Failed to fetch leadership settings:", error);
      res.status(500).json({ message: "Failed to fetch leadership settings" });
    }
  });

  app.put("/api/schools/me/leadership-settings", protectedRoute, requireAnyPermission(["owner.dashboard", "settings.manage"]), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { allowStudentMembers, requireMentorForStudents, requireOwnerApproval, managePermission } = req.body;
      
      const validPermissions = ["owner", "owner_manager", "senior_staff"];
      if (managePermission && !validPermissions.includes(managePermission)) {
        return res.status(400).json({ message: "Invalid managePermission value" });
      }
      
      const updateData: Record<string, any> = {};
      if (typeof allowStudentMembers === "boolean") {
        updateData.leadershipAllowStudentMembers = allowStudentMembers ? 1 : 0;
      }
      if (typeof requireMentorForStudents === "boolean") {
        updateData.leadershipRequireMentorForStudents = requireMentorForStudents ? 1 : 0;
      }
      if (typeof requireOwnerApproval === "boolean") {
        updateData.leadershipRequireOwnerApproval = requireOwnerApproval ? 1 : 0;
      }
      if (managePermission) {
        updateData.leadershipManagePermission = managePermission;
      }
      
      await storage.createOrUpdateTenantSettings(userId, updateData);
      
      const settings = await storage.getTenantSettings(userId);
      res.json({
        allowStudentMembers: settings?.leadershipAllowStudentMembers === 1,
        requireMentorForStudents: settings?.leadershipRequireMentorForStudents === 1,
        requireOwnerApproval: settings?.leadershipRequireOwnerApproval === 1,
        managePermission: settings?.leadershipManagePermission || "owner_manager",
      });
    } catch (error) {
      console.error("Failed to update leadership settings:", error);
      res.status(500).json({ message: "Failed to update leadership settings" });
    }
  });

  // Workshop Records
  app.get("/api/workshop-records", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const records = await storage.getWorkshopRecords(userId);
      res.json(records);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch workshop records" });
    }
  });

  app.get("/api/students/:studentId/workshop-records", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const records = await storage.getWorkshopRecordsByStudent(userId, req.params.studentId);
      res.json(records);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch workshop records" });
    }
  });

  app.post("/api/workshop-records", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const record = await storage.createWorkshopRecord(userId, body);
      res.status(201).json(record);
    } catch (error) {
      res.status(500).json({ message: "Failed to create workshop record" });
    }
  });

  app.patch("/api/workshop-records/:id", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const record = await storage.updateWorkshopRecord(userId, req.params.id, body);
      res.json(record);
    } catch (error) {
      res.status(500).json({ message: "Failed to update workshop record" });
    }
  });

  app.delete("/api/workshop-records/:id", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteWorkshopRecord(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete workshop record" });
    }
  });

  // Student Eligibility Override
  app.patch("/api/students/:id/eligibility-override", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { eligibilityOverride, overrideReason } = req.body;
      const user = req.user as any;
      const overrideBy = user?.claims?.sub || "Unknown";
      
      const student = await storage.updateStudent(userId, req.params.id, {
        eligibilityOverride: eligibilityOverride ? 1 : 0,
        overrideReason: eligibilityOverride ? overrideReason : null,
        overrideBy: eligibilityOverride ? overrideBy : null,
        overrideDate: eligibilityOverride ? new Date().toISOString() : null,
      });
      res.json(student);
    } catch (error) {
      res.status(500).json({ message: "Failed to update eligibility override" });
    }
  });

  // Mark Belt Passed (creates history, updates student belt, clears override)
  app.post("/api/students/:id/mark-belt-passed", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { beltRankId, beltName, beltColor, datePassed, notes } = req.body;
      const user = req.user as any;
      const modifiedBy = user?.claims?.sub || "Unknown";
      
      // Create belt history entry
      await storage.createBeltHistory(userId, {
        studentId: req.params.id,
        beltRankId,
        beltName,
        datePassed: datePassed || new Date().toISOString().split('T')[0],
        notes: notes || null,
        lastModifiedBy: modifiedBy,
        lastModifiedAt: new Date().toISOString(),
      });
      
      // Update student's current belt consistently across all records
      const student = await storage.promoteStudentBelt(userId, req.params.id, beltRankId);
      
      res.json(student);
    } catch (error) {
      res.status(500).json({ message: "Failed to mark belt passed" });
    }
  });

  // Testing Candidates - students with their eligibility status, separated by style
  app.get("/api/testing-candidates", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { beltFilter, locationFilter, styleFilter } = req.query;
      
      // Get all required data
      const [allStudents, beltRanks, beltRequirements, attendanceRecords, workshopRecords, allStudentStyles, allStyles] = await Promise.all([
        storage.getStudents(userId),
        storage.getBeltRanks(userId),
        storage.getBeltRequirements(userId),
        storage.getAttendanceRecords(userId),
        storage.getWorkshopRecords(userId),
        storage.getAllStudentStyles(userId),
        storage.getStyles(userId),
      ]);
      
      // Filter students if needed
      let students = allStudents.filter(s => s.status === 'active');
      if (locationFilter && locationFilter !== 'all') {
        students = students.filter(s => s.school === locationFilter);
      }

      // Build a map of style id -> style name
      const styleMap = new Map(allStyles.map(s => [s.id, s.name]));
      
      // Build candidates: one entry per student per style
      const candidates: any[] = [];
      
      for (const student of students) {
        const studentStyleEntries = allStudentStyles.filter(ss => ss.studentId === student.id);
        
        // If student has styles, create one candidate entry per style
        if (studentStyleEntries.length > 0) {
          for (const ss of studentStyleEntries) {
            const styleName = styleMap.get(ss.styleId) || 'Unknown Style';
            const ssSystemId = ss.beltSystemId && ss.beltSystemId.trim() ? ss.beltSystemId : null;
            const ssBeltId = ss.beltRankId && ss.beltRankId.trim() ? ss.beltRankId : null;
            const currentBeltName = ss.beltName || student.rank || '';
            const currentBeltColor = ss.beltColor || student.beltColor || '';
            
            // Filter by belt if needed
            if (beltFilter && beltFilter !== 'all' && currentBeltName !== beltFilter) continue;
            // Filter by style if needed
            if (styleFilter && styleFilter !== 'all' && ss.styleId !== styleFilter) continue;
            
            const systemRanks = ssSystemId 
              ? beltRanks.filter(b => b.beltSystemId === ssSystemId)
              : beltRanks;
            
            let currentBeltIndex = -1;
            if (ssBeltId && systemRanks.length > 0) {
              currentBeltIndex = systemRanks.findIndex(b => b.id === ssBeltId);
            }
            if (currentBeltIndex < 0 && currentBeltName && systemRanks.length > 0) {
              currentBeltIndex = systemRanks.findIndex(b => b.name === currentBeltName);
              if (currentBeltIndex < 0) {
                currentBeltIndex = systemRanks.findIndex(b => 
                  b.name.toLowerCase() === currentBeltName.toLowerCase() ||
                  b.name.toLowerCase().replace(' belt', '') === currentBeltName.toLowerCase().replace(' belt', '')
                );
              }
            }
            
            const nextBelt = currentBeltIndex >= 0 && currentBeltIndex < systemRanks.length - 1 
              ? systemRanks[currentBeltIndex + 1] 
              : null;
            
            const candidateEntry = buildCandidateEntry(
              student, nextBelt, currentBeltName, currentBeltColor, 
              styleName, ss.styleId, beltRequirements, attendanceRecords, workshopRecords
            );
            candidates.push(candidateEntry);
          }
        } else {
          // No styles assigned — use the student table fields directly
          if (beltFilter && beltFilter !== 'all' && student.rank !== beltFilter) continue;
          if (styleFilter && styleFilter !== 'all') continue;
          
          const studentSystemId = student.beltSystemId && student.beltSystemId.trim() ? student.beltSystemId : null;
          const studentBeltId = student.currentBeltId && student.currentBeltId.trim() ? student.currentBeltId : null;
          const systemRanks = studentSystemId 
            ? beltRanks.filter(b => b.beltSystemId === studentSystemId)
            : beltRanks;
          
          let currentBeltIndex = -1;
          if (studentBeltId) {
            currentBeltIndex = systemRanks.findIndex(b => b.id === studentBeltId);
          }
          if (currentBeltIndex < 0 && student.rank) {
            currentBeltIndex = systemRanks.findIndex(b => b.name === student.rank);
            if (currentBeltIndex < 0) {
              currentBeltIndex = systemRanks.findIndex(b => 
                b.name.toLowerCase() === student.rank.toLowerCase() ||
                b.name.toLowerCase().replace(' belt', '') === student.rank.toLowerCase().replace(' belt', '')
              );
            }
          }
          
          const nextBelt = currentBeltIndex >= 0 && currentBeltIndex < systemRanks.length - 1 
            ? systemRanks[currentBeltIndex + 1] 
            : null;
          
          const candidateEntry = buildCandidateEntry(
            student, nextBelt, student.rank || '', student.beltColor || '',
            'No Style Assigned', null, beltRequirements, attendanceRecords, workshopRecords
          );
          candidates.push(candidateEntry);
        }
      }
      
      // Sort: override/ready first, then nearly_ready, then not_ready
      const statusOrder = { 'override': 0, 'ready': 1, 'nearly_ready': 2, 'not_ready': 3, 'highest_rank': 4 };
      candidates.sort((a: any, b: any) => (statusOrder[a.eligibilityStatus as keyof typeof statusOrder] || 4) - (statusOrder[b.eligibilityStatus as keyof typeof statusOrder] || 4));
      
      res.json(candidates);
    } catch (error) {
      console.error('Error fetching testing candidates:', error);
      res.status(500).json({ message: "Failed to fetch testing candidates" });
    }
  });
  
  function buildCandidateEntry(
    student: any, nextBelt: any, currentBeltName: string, currentBeltColor: string,
    styleName: string, styleId: string | null,
    beltRequirements: any[], attendanceRecords: any[], workshopRecords: any[]
  ) {
    if (!nextBelt) {
      return {
        ...student,
        rank: currentBeltName,
        beltColor: currentBeltColor,
        styleName,
        styleId,
        nextBelt: null,
        eligibilityStatus: 'highest_rank',
        attendanceCount: 0,
        requiredAttendance: 0,
        workshopCount: 0,
        requiredWorkshops: 0,
        attendancePercentage: 100,
        workshopPercentage: 100,
      };
    }
    
    const requirement = beltRequirements.find((r: any) => r.beltRankId === nextBelt.id);
    const requiredAttendance = requirement?.requiredAttendanceCount || 20;
    const requiredWorkshops = requirement?.requiredWorkshopCount || 2;
    const attendanceWindowDays = requirement?.attendanceWindowDays || 90;
    const workshopWindowDays = requirement?.workshopWindowDays || 180;
    const nearlyReadyThreshold = requirement?.nearlyReadyThreshold || 80;
    
    const now = new Date();
    const attendanceWindow = attendanceWindowDays === 0 
      ? new Date(0) 
      : new Date(now.getTime() - attendanceWindowDays * 24 * 60 * 60 * 1000);
    const workshopWindow = workshopWindowDays === 0
      ? new Date(0)
      : new Date(now.getTime() - workshopWindowDays * 24 * 60 * 60 * 1000);
    
    const studentAttendance = attendanceRecords.filter((a: any) => 
      a.studentId === student.id && 
      a.status?.toLowerCase() === 'present' &&
      new Date(a.date) >= attendanceWindow
    );
    
    const studentWorkshops = workshopRecords.filter((w: any) => 
      w.studentId === student.id &&
      new Date(w.date) >= workshopWindow
    );
    
    const attendanceCount = studentAttendance.length;
    const workshopCount = studentWorkshops.length;
    
    const attendancePercentage = requiredAttendance > 0 
      ? Math.min(100, Math.round((attendanceCount / requiredAttendance) * 100))
      : 100;
    const workshopPercentage = requiredWorkshops > 0
      ? Math.min(100, Math.round((workshopCount / requiredWorkshops) * 100))
      : 100;
    
    let eligibilityStatus: string;
    if (student.eligibilityOverride === 1) {
      eligibilityStatus = 'override';
    } else if (attendancePercentage >= 100 && workshopPercentage >= 100) {
      eligibilityStatus = 'ready';
    } else if (attendancePercentage >= nearlyReadyThreshold && workshopPercentage >= nearlyReadyThreshold) {
      eligibilityStatus = 'nearly_ready';
    } else {
      eligibilityStatus = 'not_ready';
    }
    
    return {
      ...student,
      rank: currentBeltName,
      beltColor: currentBeltColor,
      styleName,
      styleId,
      nextBelt: {
        id: nextBelt.id,
        name: nextBelt.name,
        color: nextBelt.color,
      },
      eligibilityStatus,
      attendanceCount,
      requiredAttendance,
      workshopCount,
      requiredWorkshops,
      attendancePercentage,
      workshopPercentage,
    };
  }

  // Award Types
  app.get("/api/award-types", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const awardTypes = await storage.getAwardTypes(userId);
      res.json(awardTypes);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch award types" });
    }
  });

  app.post("/api/award-types", protectedRoute, requirePermission("awards.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertAwardTypeSchema.omit({ userId: true }).parse(body);
      const awardType = await storage.createAwardType(userId, data);
      res.status(201).json(awardType);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid award type data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create award type" });
    }
  });

  app.patch("/api/award-types/:id", protectedRoute, requirePermission("awards.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const awardType = await storage.updateAwardType(userId, req.params.id, body);
      res.json(awardType);
    } catch (error) {
      res.status(500).json({ message: "Failed to update award type" });
    }
  });

  app.delete("/api/award-types/:id", protectedRoute, requirePermission("awards.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteAwardType(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete award type" });
    }
  });

  // Student Awards
  app.get("/api/students/:studentId/awards", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const awards = await storage.getStudentAwards(userId, req.params.studentId);
      res.json(awards);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch student awards" });
    }
  });

  app.get("/api/students/:studentId/points", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const since = req.query.since as string || new Date(0).toISOString();
      const totalPoints = await storage.getStudentPointsSummary(userId, req.params.studentId, since);
      res.json({ totalPoints });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch student points" });
    }
  });

  app.post("/api/students/:studentId/awards", protectedRoute, requirePermission("awards.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { awardTypeId, note } = req.body;
      
      if (!awardTypeId) {
        return res.status(400).json({ message: "awardTypeId is required" });
      }
      
      // Fetch award type to verify ownership and get name/points
      const awardType = await storage.getAwardType(userId, awardTypeId);
      if (!awardType) {
        return res.status(404).json({ message: "Award type not found" });
      }
      
      if (awardType.isActive !== 1) {
        return res.status(400).json({ message: "Award type is not active" });
      }
      
      const data = {
        studentId: req.params.studentId,
        awardTypeId: awardType.id,
        awardTypeName: awardType.name,
        pointsAwarded: awardType.pointValue,
        awardedAt: new Date().toISOString(),
        note: note || null,
      };
      
      const award = await storage.createStudentAward(userId, data);
      res.status(201).json(award);
    } catch (error) {
      res.status(500).json({ message: "Failed to create student award" });
    }
  });

  app.delete("/api/awards/:id", protectedRoute, requirePermission("awards.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteStudentAward(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete award" });
    }
  });

  // Award Settings
  app.get("/api/award-settings", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const settings = await storage.getAwardSettings(userId);
      res.json(settings || { accumulationPeriod: "monthly", periodStartDate: null });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch award settings" });
    }
  });

  app.put("/api/award-settings", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertAwardSettingsSchema.omit({ userId: true }).parse(body);
      const settings = await storage.updateAwardSettings(userId, data);
      res.json(settings);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid settings data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update award settings" });
    }
  });

  // Star Levels
  app.get("/api/star-levels", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const levels = await storage.getStarLevels(userId);
      if (levels.length === 0) {
        const defaults = await storage.initializeDefaultStarLevels(userId);
        return res.json(defaults);
      }
      res.json(levels);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch star levels" });
    }
  });

  app.put("/api/star-levels", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      if (!Array.isArray(body.levels)) {
        return res.status(400).json({ message: "levels must be an array" });
      }
      const levels = await storage.updateStarLevels(userId, body.levels);
      res.json(levels);
    } catch (error) {
      res.status(500).json({ message: "Failed to update star levels" });
    }
  });

  // Leaderboard - get all students ranked by points
  app.get("/api/leaderboard", protectedRoute, requirePermission("leaderboard.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const since = req.query.since as string || new Date(0).toISOString();
      
      const [allStudents, allAwards, levels] = await Promise.all([
        storage.getStudents(userId),
        storage.getAllStudentAwards(userId),
        storage.getStarLevels(userId),
      ]);
      
      // Calculate points per student
      const studentPoints = new Map<string, number>();
      for (const award of allAwards) {
        if (award.awardedAt >= since) {
          const current = studentPoints.get(award.studentId) || 0;
          studentPoints.set(award.studentId, current + award.pointsAwarded);
        }
      }
      
      // Build leaderboard with star levels
      const leaderboard = allStudents.map(student => {
        const points = studentPoints.get(student.id) || 0;
        const starLevel = levels
          .filter(l => points >= l.minPoints)
          .sort((a, b) => b.minPoints - a.minPoints)[0] || null;
        
        return {
          id: student.id,
          firstName: student.firstName,
          lastName: student.lastName,
          email: student.email,
          photoUrl: student.photoUrl,
          locationId: student.school,
          points,
          starLevel: starLevel ? {
            level: starLevel.level,
            color: starLevel.color,
            label: starLevel.label,
          } : null,
        };
      });
      
      // Sort by points descending
      leaderboard.sort((a, b) => b.points - a.points);
      
      res.json(leaderboard);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch leaderboard" });
    }
  });

  // Student Points Export (CSV)
  app.get("/api/students/points/export", protectedRoute, requirePermission("reports.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const since = req.query.since as string || new Date(0).toISOString();
      
      // Get all students and their awards
      const [students, allAwards] = await Promise.all([
        storage.getStudents(userId),
        storage.getAllStudentAwards(userId),
      ]);
      
      // Calculate points per student
      const studentPoints = new Map<string, number>();
      for (const award of allAwards) {
        if (award.awardedAt >= since) {
          const current = studentPoints.get(award.studentId) || 0;
          studentPoints.set(award.studentId, current + award.pointsAwarded);
        }
      }
      
      // Build CSV
      const csvRows = ['Student Name,Email,Total Points'];
      for (const student of students) {
        const points = studentPoints.get(student.id) || 0;
        const name = `${student.firstName} ${student.lastName}`.replace(/,/g, ' ');
        const email = (student.email || '').replace(/,/g, ' ');
        csvRows.push(`${name},${email},${points}`);
      }
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="student-points.csv"');
      res.send(csvRows.join('\n'));
    } catch (error) {
      res.status(500).json({ message: "Failed to export student points" });
    }
  });

  // Reports
  app.get("/api/reports/students", protectedRoute, requirePermission("reports.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      
      const students = await storage.getStudents(userId);
      
      const csvRows = ['First Name,Last Name,Email,Phone,Belt Rank,Status,Enrollment Number'];
      for (const student of students) {
        const firstName = (student.firstName || '').replace(/,/g, ' ');
        const lastName = (student.lastName || '').replace(/,/g, ' ');
        const email = (student.email || '').replace(/,/g, ' ');
        const phone = (student.phone || '').replace(/,/g, ' ');
        const rank = (student.rank || '').replace(/,/g, ' ');
        const status = student.status || 'active';
        const enrollmentNumber = student.enrollmentNumber || '';
        csvRows.push(`${firstName},${lastName},${email},${phone},${rank},${status},${enrollmentNumber}`);
      }
      
      try { await trackEvent(userId, userId, EVENT_TYPES.EXPORT_REPORT, { report: "students" }); } catch {}
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="student-list.csv"');
      res.send(csvRows.join('\n'));
    } catch (error) {
      res.status(500).json({ message: "Failed to generate student report" });
    }
  });

  app.get("/api/reports/attendance", protectedRoute, requirePermission("reports.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const locationId = req.query.locationId as string | undefined;
      const startDate = req.query.startDate as string | undefined;
      const endDate = req.query.endDate as string | undefined;
      
      const [students, classes, attendanceRecords, locations] = await Promise.all([
        storage.getStudents(userId),
        storage.getClasses(userId),
        storage.getAttendanceRecords(userId),
        storage.getLocations(userId),
      ]);
      
      type StudentType = typeof students[number];
      type ClassType = typeof classes[number];
      const studentMap = new Map<string, StudentType>(students.map(s => [s.id, s]));
      const classMap = new Map<string, ClassType>(classes.map(c => [c.id, c]));
      
      let records = attendanceRecords.filter(a => a.status === 'present');
      if (locationId && locationId !== "all") {
        const location = locations.find(l => l.id === locationId);
        const locationName = location?.name || locationId;
        const locationClassIds = new Set(classes.filter(c => c.location === locationName).map(c => c.id));
        records = records.filter(a => locationClassIds.has(a.classId));
      }
      if (startDate) {
        records = records.filter(a => a.date && a.date >= startDate);
      }
      if (endDate) {
        records = records.filter(a => a.date && a.date <= endDate);
      }
      
      const csvRows = ['Student Name,Class Name,Date,Status'];
      for (const record of records) {
        const student = studentMap.get(record.studentId);
        const cls = classMap.get(record.classId);
        if (!student || !cls) continue;
        
        const studentName = `${student.firstName} ${student.lastName}`.replace(/,/g, ' ');
        const className = (cls.name || '').replace(/,/g, ' ');
        const date = record.date || '';
        csvRows.push(`${studentName},${className},${date},Present`);
      }
      
      try { await trackEvent(userId, userId, EVENT_TYPES.EXPORT_REPORT, { report: "attendance" }); } catch {}
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="attendance-report.csv"');
      res.send(csvRows.join('\n'));
    } catch (error) {
      res.status(500).json({ message: "Failed to generate attendance report" });
    }
  });

  app.get("/api/attendance/analytics", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const weeksBack = parseInt(req.query.weeks as string) || 12;
      const filterDate = req.query.date as string | undefined;

      const [allRecords, classes] = await Promise.all([
        storage.getAttendanceRecords(userId),
        storage.getClasses(userId),
      ]);

      const classMap = new Map(classes.map(c => [c.id, c]));

      if (filterDate) {
        const dateRecords = allRecords.filter(r => r.date === filterDate);
        const perClass: Record<string, { className: string; classId: number; present: number; absent: number; total: number; students: { name: string; status: string }[] }> = {};
        for (const r of dateRecords) {
          const cls = classMap.get(r.classId);
          const name = cls?.name || r.className || 'Unknown';
          if (!perClass[r.classId]) perClass[r.classId] = { className: name, classId: r.classId, present: 0, absent: 0, total: 0, students: [] };
          perClass[r.classId].total++;
          if (r.status === 'present') perClass[r.classId].present++;
          else perClass[r.classId].absent++;
          perClass[r.classId].students.push({ name: r.studentName || 'Unknown', status: r.status });
        }
        const perClassArr = Object.values(perClass).map(c => ({
          ...c,
          rate: c.total > 0 ? Math.round((c.present / c.total) * 100) : 0,
          students: c.students.sort((a, b) => a.name.localeCompare(b.name)),
        }));
        const totalPresent = dateRecords.filter(r => r.status === 'present').length;
        const totalAbsent = dateRecords.filter(r => r.status === 'absent').length;
        return res.json({
          date: filterDate,
          summary: { totalPresent, totalAbsent, totalRecords: dateRecords.length, overallRate: dateRecords.length > 0 ? Math.round((totalPresent / dateRecords.length) * 100) : 0 },
          perClass: perClassArr,
        });
      }

      const now = new Date();
      const cutoff = new Date(now);
      cutoff.setDate(cutoff.getDate() - weeksBack * 7);
      const cutoffStr = cutoff.toISOString().split('T')[0];

      const records = allRecords.filter(r => r.date && r.date >= cutoffStr);

      const perClass: Record<string, { className: string; present: number; absent: number; total: number }> = {};
      for (const r of records) {
        const cls = classMap.get(r.classId);
        const name = cls?.name || r.className || 'Unknown';
        if (!perClass[r.classId]) perClass[r.classId] = { className: name, present: 0, absent: 0, total: 0 };
        perClass[r.classId].total++;
        if (r.status === 'present') perClass[r.classId].present++;
        else perClass[r.classId].absent++;
      }

      const getWeekStart = (dateStr: string) => {
        const d = new Date(dateStr + 'T12:00:00');
        const day = d.getDay();
        const diff = day === 0 ? -6 : 1 - day;
        d.setDate(d.getDate() + diff);
        return d.toISOString().split('T')[0];
      };

      const weeklyMap: Record<string, { present: number; absent: number; total: number }> = {};
      for (const r of records) {
        if (!r.date) continue;
        const week = getWeekStart(r.date);
        if (!weeklyMap[week]) weeklyMap[week] = { present: 0, absent: 0, total: 0 };
        weeklyMap[week].total++;
        if (r.status === 'present') weeklyMap[week].present++;
        else weeklyMap[week].absent++;
      }

      const weeklyTrend = Object.entries(weeklyMap)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([weekStart, data]) => ({
          weekStart,
          label: new Date(weekStart + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
          ...data,
          rate: data.total > 0 ? Math.round((data.present / data.total) * 100) : 0,
        }));

      const dailyMap: Record<string, { present: number; absent: number; total: number }> = {};
      for (const r of records) {
        if (!r.date) continue;
        if (!dailyMap[r.date]) dailyMap[r.date] = { present: 0, absent: 0, total: 0 };
        dailyMap[r.date].total++;
        if (r.status === 'present') dailyMap[r.date].present++;
        else dailyMap[r.date].absent++;
      }

      const dailyTrend = Object.entries(dailyMap)
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-30)
        .map(([date, data]) => ({
          date,
          label: new Date(date + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
          ...data,
          rate: data.total > 0 ? Math.round((data.present / data.total) * 100) : 0,
        }));

      const totalPresent = records.filter(r => r.status === 'present').length;
      const totalAbsent = records.filter(r => r.status === 'absent').length;
      const totalRecords = records.length;

      res.json({
        summary: {
          totalPresent,
          totalAbsent,
          totalRecords,
          overallRate: totalRecords > 0 ? Math.round((totalPresent / totalRecords) * 100) : 0,
          weeksAnalysed: weeksBack,
        },
        perClass: Object.entries(perClass).map(([classId, data]) => ({
          classId,
          ...data,
          rate: data.total > 0 ? Math.round((data.present / data.total) * 100) : 0,
        })).sort((a, b) => b.total - a.total),
        weeklyTrend,
        dailyTrend,
      });
    } catch (error) {
      console.error("Error fetching attendance analytics:", error);
      res.status(500).json({ message: "Failed to fetch attendance analytics" });
    }
  });

  app.get("/api/reports/missed-classes", protectedRoute, requirePermission("reports.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const locationId = req.query.locationId as string | undefined;
      const startDate = req.query.startDate as string | undefined;
      const endDate = req.query.endDate as string | undefined;
      
      const [students, classes, attendanceRecords, locations] = await Promise.all([
        storage.getStudents(userId),
        storage.getClasses(userId),
        storage.getAttendanceRecords(userId),
        storage.getLocations(userId),
      ]);
      
      type StudentType = typeof students[number];
      type ClassType = typeof classes[number];
      const studentMap = new Map<string, StudentType>(students.map(s => [s.id, s]));
      const classMap = new Map<string, ClassType>(classes.map(c => [c.id, c]));
      
      let records = attendanceRecords.filter(a => a.status === 'absent');
      if (locationId && locationId !== "all") {
        const location = locations.find(l => l.id === locationId);
        const locationName = location?.name || locationId;
        const locationClassIds = new Set(classes.filter(c => c.location === locationName).map(c => c.id));
        records = records.filter(a => locationClassIds.has(a.classId));
      }
      if (startDate) {
        records = records.filter(a => a.date && a.date >= startDate);
      }
      if (endDate) {
        records = records.filter(a => a.date && a.date <= endDate);
      }
      
      const csvRows = ['Student Name,Class Name,Date'];
      for (const record of records) {
        const student = studentMap.get(record.studentId);
        const cls = classMap.get(record.classId);
        if (!student || !cls) continue;
        
        const studentName = `${student.firstName} ${student.lastName}`.replace(/,/g, ' ');
        const className = (cls.name || '').replace(/,/g, ' ');
        const date = record.date || '';
        csvRows.push(`${studentName},${className},${date}`);
      }
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="missed-classes.csv"');
      res.send(csvRows.join('\n'));
    } catch (error) {
      res.status(500).json({ message: "Failed to generate missed classes report" });
    }
  });

  app.get("/api/reports/points", protectedRoute, requirePermission("reports.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const startDate = req.query.startDate as string | undefined;
      const endDate = req.query.endDate as string | undefined;
      
      const [students, allAwards] = await Promise.all([
        storage.getStudents(userId),
        storage.getAllStudentAwards(userId),
      ]);
      
      const studentIds = new Set(students.map(s => s.id));
      
      let filteredAwards = allAwards.filter(a => studentIds.has(a.studentId));
      if (startDate) {
        filteredAwards = filteredAwards.filter(a => a.awardedAt && a.awardedAt >= startDate);
      }
      if (endDate) {
        filteredAwards = filteredAwards.filter(a => a.awardedAt && a.awardedAt <= endDate);
      }
      
      const csvRows = ['Student Name,Email,Award Type,Points,Date,Note'];
      for (const award of filteredAwards) {
        const student = students.find(s => s.id === award.studentId);
        if (!student) continue;
        
        const studentName = `${student.firstName} ${student.lastName}`.replace(/,/g, ' ');
        const email = (student.email || '').replace(/,/g, ' ');
        const awardType = (award.awardTypeName || '').replace(/,/g, ' ');
        const points = award.pointsAwarded || 0;
        const date = award.awardedAt || '';
        const note = (award.note || '').replace(/,/g, ' ').replace(/\n/g, ' ');
        csvRows.push(`${studentName},${email},${awardType},${points},${date},${note}`);
      }
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="points-awards.csv"');
      res.send(csvRows.join('\n'));
    } catch (error) {
      res.status(500).json({ message: "Failed to generate points report" });
    }
  });

  // Get grading history for a specific student
  app.get("/api/students/:studentId/gradings", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { studentId } = req.params;

      const sessionStudents = await storage.getGradingSessionStudentsByStudent(userId, studentId);
      const sessions = await storage.getGradingSessions(userId);
      const templates = await storage.getGradingTemplates(userId);

      const results = [];
      for (const ss of sessionStudents) {
        const session = sessions.find(s => s.id === ss.sessionId);
        if (!session) continue;
        const template = templates.find(t => t.id === session.templateId);
        const criteria = template ? await storage.getGradingTemplateCriteria(userId, template.id) : [];
        const scores = await storage.getGradingScoresBySessionStudent(userId, ss.id);

        const layoutTypes = ['section_header', 'image', 'table'];
        let totalPoints = 0;
        let earnedPoints = 0;
        for (const c of criteria) {
          if (layoutTypes.includes(c.scoringType)) continue;
          const maxPts = (c.points && c.points > 0) ? c.points
            : c.scoringType === "pass_fail" ? 1
            : c.scoringType === "score_1_to_5" ? 5
            : c.scoringType === "score_1_to_10" ? 10 : 0;
          totalPoints += maxPts;
          const score = scores.find(sc => sc.criteriaId === c.id);
          if (score) {
            if (c.scoringType === "pass_fail") {
              earnedPoints += score.score === "pass" ? 1 : 0;
            } else {
              earnedPoints += score.numericScore || 0;
            }
          }
        }
        const percentage = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;

        results.push({
          sessionId: session.id,
          sessionName: session.name,
          date: session.status === 'completed' && session.updatedAt
            ? new Date(session.updatedAt).toISOString().split('T')[0]
            : session.date,
          templateName: template?.name || 'Unknown',
          status: session.status,
          targetBeltId: ss.targetBeltId,
          overallResult: ss.overallResult,
          earnedPoints,
          totalPoints,
          percentage,
        });
      }

      results.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      res.json(results);
    } catch (error) {
      console.error("Error fetching student gradings:", error);
      res.status(500).json({ message: "Failed to fetch student gradings" });
    }
  });

  // Grading Results Report
  app.get("/api/reports/grading", protectedRoute, requirePermission("reports.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const startDate = req.query.startDate as string | undefined;
      const endDate = req.query.endDate as string | undefined;

      const [sessions, students, templates, belts] = await Promise.all([
        storage.getGradingSessions(userId),
        storage.getStudents(userId),
        storage.getGradingTemplates(userId),
        storage.getBeltRanks(userId),
      ]);

      let filteredSessions = sessions;
      if (startDate) filteredSessions = filteredSessions.filter(s => s.date >= startDate);
      if (endDate) filteredSessions = filteredSessions.filter(s => s.date <= endDate);

      const csvRows = ['Session Name,Date,Template,Student Name,Target Belt,Score,Percentage,Result'];

      for (const session of filteredSessions) {
        const sessionStudents = await storage.getGradingSessionStudents(userId, session.id);
        const scores = await storage.getGradingScores(userId, session.id);
        const template = templates.find(t => t.id === session.templateId);
        const criteria = template ? await storage.getGradingTemplateCriteria(userId, template.id) : [];

        for (const ss of sessionStudents) {
          const student = students.find(s => s.id === ss.studentId);
          const studentName = student ? `${student.firstName} ${student.lastName}` : 'Unknown';

          const layoutTypes2 = ['section_header', 'image', 'table'];
          let totalPoints = 0;
          let earnedPoints = 0;
          for (const c of criteria) {
            if (layoutTypes2.includes(c.scoringType)) continue;
            const maxPts = (c.points && c.points > 0) ? c.points
              : c.scoringType === "pass_fail" ? 1
              : c.scoringType === "score_1_to_5" ? 5
              : c.scoringType === "score_1_to_10" ? 10 : 0;
            totalPoints += maxPts;
            const score = scores.find(sc => sc.sessionStudentId === ss.id && sc.criteriaId === c.id);
            if (score) {
              if (c.scoringType === "pass_fail") {
                earnedPoints += score.score === "pass" ? 1 : 0;
              } else {
                earnedPoints += score.numericScore || 0;
              }
            }
          }
          const percentage = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
          const result = ss.overallResult || (percentage >= 70 ? 'pass' : 'fail');
          const belt = belts.find(b => b.id === ss.targetBeltId);
          const targetBeltName = belt ? belt.name : '';

          const sessionName = (session.name || '').replace(/,/g, ' ');
          const templateName = (template?.name || '').replace(/,/g, ' ');
          const cleanStudentName = studentName.replace(/,/g, ' ');

          csvRows.push(`${sessionName},${session.date},${templateName},${cleanStudentName},${targetBeltName},${earnedPoints}/${totalPoints},${percentage}%,${result.toUpperCase()}`);
        }
      }

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="grading-results.csv"');
      res.send(csvRows.join('\n'));
    } catch (error) {
      console.error("Error generating grading report:", error);
      res.status(500).json({ message: "Failed to generate grading report" });
    }
  });

  // Attendance vs Membership Length Report
  app.get("/api/reports/attendance-vs-membership", protectedRoute, requirePermission("reports.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const students = await storage.getStudents(userId);
      const activeStudents = students.filter(s => s.status === "active" && s.joinDate);
      const now = new Date();

      const csvRows = ['Student Name,Join Date,Membership Length (Months),Attendance Rate (%)'];

      for (const s of activeStudents) {
        const joinDate = new Date(s.joinDate);
        const months = Math.max(1, Math.round((now.getTime() - joinDate.getTime()) / (1000 * 60 * 60 * 24 * 30.44)));
        const name = `${s.firstName} ${s.lastName}`.replace(/,/g, ' ');
        csvRows.push(`${name},${s.joinDate},${months},${s.attendanceRate}`);
      }

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="attendance-vs-membership.csv"');
      res.send(csvRows.join('\n'));
    } catch (error) {
      console.error("Error generating attendance vs membership report:", error);
      res.status(500).json({ message: "Failed to generate report" });
    }
  });

  // ========== Ops & Compliance Vault ==========

  // Vault Categories
  app.get("/api/vault/categories", protectedRoute, requirePermission("vault.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const categories = await storage.getVaultCategories(userId);
      res.json(categories);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch vault categories" });
    }
  });

  app.post("/api/vault/categories", protectedRoute, requirePermission("vault.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { name } = req.body;
      if (!name || typeof name !== "string") {
        return res.status(400).json({ message: "Category name is required" });
      }
      const category = await storage.createVaultCategory(userId, sanitizeBody(req.body));
      res.json(category);
    } catch (error) {
      res.status(500).json({ message: "Failed to create vault category" });
    }
  });

  app.patch("/api/vault/categories/:id", protectedRoute, requirePermission("vault.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const category = await storage.updateVaultCategory(userId, req.params.id, sanitizeBody(req.body));
      res.json(category);
    } catch (error) {
      res.status(500).json({ message: "Failed to update vault category" });
    }
  });

  app.delete("/api/vault/categories/:id", protectedRoute, requirePermission("vault.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteVaultCategory(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete vault category" });
    }
  });

  // Vault Documents
  app.get("/api/vault/documents", protectedRoute, requirePermission("vault.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const documents = await storage.getVaultDocuments(userId);
      const allLocations = await Promise.all(
        documents.map(d => storage.getVaultDocumentLocations(userId, d.id))
      );
      const allVersions = await Promise.all(
        documents.map(d => storage.getCurrentVaultVersion(userId, d.id))
      );
      const enriched = documents.map((doc, i) => ({
        ...doc,
        locations: allLocations[i].map(l => l.locationId),
        currentVersion: allVersions[i] || null,
      }));
      res.json(enriched);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch vault documents" });
    }
  });

  app.get("/api/vault/documents/:id", protectedRoute, requirePermission("vault.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const doc = await storage.getVaultDocument(userId, req.params.id);
      if (!doc) return res.status(404).json({ message: "Document not found" });
      const locations = await storage.getVaultDocumentLocations(userId, doc.id);
      const versions = await storage.getVaultDocumentVersions(userId, doc.id);
      const currentVersion = versions.find(v => v.isCurrent === 1);
      res.json({ ...doc, locations: locations.map(l => l.locationId), versions, currentVersion: currentVersion || null });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch vault document" });
    }
  });

  app.post("/api/vault/documents", protectedRoute, requirePermission("vault.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { locationIds, ...docData } = sanitizeBody(req.body);
      if (!docData.title || typeof docData.title !== "string") {
        return res.status(400).json({ message: "Document title is required" });
      }
      const doc = await storage.createVaultDocument(userId, docData);
      if (locationIds && locationIds.length > 0) {
        await storage.setVaultDocumentLocations(userId, doc.id, locationIds);
      }
      res.json(doc);
    } catch (error) {
      res.status(500).json({ message: "Failed to create vault document" });
    }
  });

  app.patch("/api/vault/documents/:id", protectedRoute, requirePermission("vault.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { locationIds, ...docData } = sanitizeBody(req.body);
      const doc = await storage.updateVaultDocument(userId, req.params.id, docData);
      if (locationIds !== undefined) {
        await storage.setVaultDocumentLocations(userId, req.params.id, locationIds);
      }
      res.json(doc);
    } catch (error) {
      res.status(500).json({ message: "Failed to update vault document" });
    }
  });

  app.delete("/api/vault/documents/:id", protectedRoute, requirePermission("vault.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.archiveVaultDocument(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to archive vault document" });
    }
  });

  // Vault Document Versions
  app.get("/api/vault/documents/:id/versions", protectedRoute, requirePermission("vault.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const versions = await storage.getVaultDocumentVersions(userId, req.params.id);
      res.json(versions);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch document versions" });
    }
  });

  app.post("/api/vault/documents/:id/versions", protectedRoute, requirePermission("vault.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const version = await storage.createVaultDocumentVersion(userId, {
        documentId: req.params.id,
        ...req.body,
      });
      res.json(version);
    } catch (error) {
      res.status(500).json({ message: "Failed to create document version" });
    }
  });

  // Vault Acknowledgements
  app.get("/api/vault/acknowledgements", protectedRoute, requirePermission("vault.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const acks = await storage.getVaultAcknowledgements(userId);
      res.json(acks);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch acknowledgements" });
    }
  });

  app.get("/api/vault/my-staff", protectedRoute, requirePermission("vault.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const staffMembers = await storage.getStaffMembers(userId);
      if (user?.ownerId && user?.email) {
        const match = staffMembers.find((s: any) => s.email?.toLowerCase() === user.email.toLowerCase());
        if (match) return res.json(match);
      }
      if (staffMembers.length > 0) return res.json(staffMembers[0]);
      return res.status(404).json({ message: "No staff record found" });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch staff identity" });
    }
  });

  app.post("/api/vault/acknowledgements", protectedRoute, requirePermission("vault.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const { staffId, versionId, documentId } = req.body;
      if (!staffId || !versionId || !documentId) {
        return res.status(400).json({ message: "staffId, versionId, and documentId are required" });
      }
      const staffMembers = await storage.getStaffMembers(userId);
      const staffMember = staffMembers.find(s => s.id === staffId);
      if (!staffMember) {
        return res.status(403).json({ message: "Invalid staff member" });
      }
      if (user?.ownerId && user?.email) {
        if (staffMember.email?.toLowerCase() !== user.email.toLowerCase()) {
          return res.status(403).json({ message: "You can only acknowledge documents for yourself" });
        }
      }
      const ack = await storage.createVaultAcknowledgement(userId, { staffId, versionId, documentId });
      res.json(ack);
    } catch (error) {
      res.status(500).json({ message: "Failed to create acknowledgement" });
    }
  });

  // Vault Compliance Report
  app.get("/api/vault/compliance", protectedRoute, requirePermission("vault.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const [documents, staff, acknowledgements, allLocations] = await Promise.all([
        storage.getVaultDocuments(userId),
        storage.getStaffMembers(userId),
        storage.getVaultAcknowledgements(userId),
        storage.getLocations(userId),
      ]);
      const requiredDocs = documents.filter(d => d.isRequired === 1);
      const currentVersions = await Promise.all(
        requiredDocs.map(d => storage.getCurrentVaultVersion(userId, d.id))
      );
      const docVersionMap = new Map<string, string>();
      requiredDocs.forEach((d, i) => {
        docVersionMap.set(d.id, currentVersions[i]?.id || `doc-${d.id}`);
      });

      const report = staff.map(s => {
        const staffAcks = acknowledgements.filter(a => a.staffId === s.id);
        const docStatuses = requiredDocs.map(d => {
          const currentVersionId = docVersionMap.get(d.id)!;
          const acked = staffAcks.some(a => a.versionId === currentVersionId || a.documentId === d.id);
          return { documentId: d.id, title: d.title, acknowledged: acked };
        });
        const total = docStatuses.length;
        const completed = docStatuses.filter(d => d.acknowledged).length;
        return {
          staffId: s.id,
          staffName: `${s.firstName} ${s.lastName}`.trim(),
          role: s.role,
          locations: s.locations,
          documents: docStatuses,
          total,
          completed,
          percentage: total > 0 ? Math.round((completed / total) * 100) : 0,
        };
      });

      res.json({ report, requiredDocs: requiredDocs.map(d => ({ id: d.id, title: d.title })) });
    } catch (error) {
      res.status(500).json({ message: "Failed to generate compliance report" });
    }
  });

  // Vault Compliance CSV Export
  app.get("/api/vault/compliance/csv", protectedRoute, requirePermission("vault.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const [documents, staff, acknowledgements] = await Promise.all([
        storage.getVaultDocuments(userId),
        storage.getStaffMembers(userId),
        storage.getVaultAcknowledgements(userId),
      ]);
      const requiredDocs = documents.filter(d => d.isRequired === 1);
      const currentVersions = await Promise.all(
        requiredDocs.map(d => storage.getCurrentVaultVersion(userId, d.id))
      );
      const docVersionMap = new Map<string, string>();
      requiredDocs.forEach((d, i) => {
        docVersionMap.set(d.id, currentVersions[i]?.id || `doc-${d.id}`);
      });

      const headers = ['Staff Name', 'Role', ...requiredDocs.map(d => d.title.replace(/,/g, ' ')), 'Completion %'];
      const rows = staff.map(s => {
        const staffAcks = acknowledgements.filter(a => a.staffId === s.id);
        const statuses = requiredDocs.map(d => {
          const vId = docVersionMap.get(d.id)!;
          return staffAcks.some(a => a.versionId === vId || a.documentId === d.id) ? 'Yes' : 'No';
        });
        const completed = statuses.filter(s => s === 'Yes').length;
        const pct = requiredDocs.length > 0 ? Math.round((completed / requiredDocs.length) * 100) : 0;
        const fullName = `${s.firstName} ${s.lastName}`.trim().replace(/,/g, ' ');
        return [fullName, s.role, ...statuses, `${pct}%`].join(',');
      });

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="compliance-report.csv"');
      res.send([headers.join(','), ...rows].join('\n'));
    } catch (error) {
      res.status(500).json({ message: "Failed to export compliance CSV" });
    }
  });

  // Secure file download for vault documents
  app.get("/api/vault/download/:versionId", protectedRoute, requirePermission("vault.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { versionId } = req.params;
      const documents = await storage.getVaultDocuments(userId);
      let targetVersion = null;
      for (const doc of documents) {
        const versions = await storage.getVaultDocumentVersions(userId, doc.id);
        const found = versions.find(v => v.id === versionId);
        if (found) { targetVersion = found; break; }
      }
      if (!targetVersion) return res.status(404).json({ message: "Version not found" });
      res.redirect(targetVersion.objectPath);
    } catch (error) {
      res.status(500).json({ message: "Failed to download document" });
    }
  });

  // QR Attendance
  app.post("/api/qr-sessions", protectedRoute, requirePermission("attendance.mark"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { classId, date, expiryMinutes = 10 } = req.body;
      
      if (!classId || !date) {
        return res.status(400).json({ message: "classId and date are required" });
      }
      
      // Validate class belongs to this user (tenant isolation)
      const cls = await storage.getClass(userId, classId);
      if (!cls) {
        return res.status(404).json({ message: "Class not found" });
      }
      
      // Limit expiry to max 30 minutes
      const safeExpiryMinutes = Math.min(Math.max(1, expiryMinutes), 30);
      const token = crypto.randomUUID();
      const expiresAt = new Date(Date.now() + safeExpiryMinutes * 60 * 1000).toISOString();
      
      const session = await storage.createQrSession(userId, {
        classId,
        date,
        token,
        expiresAt,
        status: "active",
      });
      
      res.status(201).json(session);
    } catch (error) {
      res.status(500).json({ message: "Failed to create QR session" });
    }
  });

  // Public check-in endpoint (no auth required - validates via token)
  app.post("/api/qr-checkin", async (req, res) => {
    try {
      const { token, studentName, enrollmentNumber } = req.body;
      
      if (!token || (!studentName && !enrollmentNumber)) {
        return res.status(400).json({ message: "Token and either student name or enrolment number are required" });
      }
      
      const session = await storage.getQrSessionByToken(token);
      if (!session) {
        return res.status(404).json({ message: "Invalid or expired QR code" });
      }
      
      if (session.status !== "active") {
        return res.status(400).json({ message: "This QR code is no longer active" });
      }
      
      if (new Date(session.expiresAt) < new Date()) {
        return res.status(400).json({ message: "This QR code has expired. Please ask the instructor for a new one." });
      }
      
      let student;
      if (enrollmentNumber) {
        student = await storage.getStudentByEnrollmentNumber(session.userId, enrollmentNumber.trim());
        if (!student) {
          return res.status(404).json({ message: "Student not found. Please check your enrolment number and try again." });
        }
      } else {
        const matches = await storage.getStudentsByName(session.userId, studentName);
        if (matches.length === 0) {
          return res.status(404).json({ message: "Student not found. Please check your name and try again." });
        }
        if (matches.length > 1) {
          return res.status(400).json({ message: "Multiple students found with that name. Please speak to the instructor." });
        }
        student = matches[0];
      }
      
      const hasExisting = await storage.hasAttendanceRecord(session.userId, session.classId, student.id, session.date);
      if (hasExisting) {
        return res.status(400).json({ message: "You are already checked in for this class." });
      }
      
      const cls = await storage.getClass(session.userId, session.classId);
      if (!cls) {
        return res.status(404).json({ message: "Class not found" });
      }
      
      await storage.createAttendance(session.userId, {
        studentId: student.id,
        classId: session.classId,
        className: cls.name,
        date: session.date,
        status: "present",
        instructor: cls.instructor,
      });
      
      res.json({ 
        success: true, 
        message: `Welcome, ${student.firstName}! You're checked in.`,
        studentName: `${student.firstName} ${student.lastName}`
      });
    } catch (error) {
      res.status(500).json({ message: "Check-in failed. Please try again." });
    }
  });

  // Get session info for check-in page
  app.get("/api/qr-sessions/:token", async (req, res) => {
    try {
      const session = await storage.getQrSessionByToken(req.params.token);
      if (!session) {
        return res.status(404).json({ message: "Session not found" });
      }
      
      const cls = await storage.getClass(session.userId, session.classId);
      
      res.json({
        className: cls?.name || "Unknown Class",
        date: session.date,
        expiresAt: session.expiresAt,
        isExpired: new Date(session.expiresAt) < new Date() || session.status !== "active",
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch session" });
    }
  });

  // Get or generate permanent QR token for a class
  app.post("/api/classes/:classId/permanent-qr", protectedRoute, requirePermission("attendance.mark"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { classId } = req.params;
      
      const cls = await storage.getClass(userId, classId);
      if (!cls) {
        return res.status(404).json({ message: "Class not found" });
      }
      
      // If class already has a permanent token, return it
      if (cls.permanentQrToken) {
        return res.json({ token: cls.permanentQrToken, classId, className: cls.name });
      }
      
      // Generate a new permanent token
      const token = `perm_${crypto.randomUUID()}`;
      await storage.updateClass(userId, classId, { permanentQrToken: token });
      
      res.json({ token, classId, className: cls.name });
    } catch (error) {
      res.status(500).json({ message: "Failed to generate permanent QR code" });
    }
  });

  // Get permanent QR session info for check-in page
  app.get("/api/permanent-qr/:token", async (req, res) => {
    try {
      const { token } = req.params;
      
      // Find the class with this permanent token
      const cls = await storage.getClassByPermanentQrToken(token);
      if (!cls) {
        return res.status(404).json({ message: "Invalid QR code" });
      }
      
      res.json({
        className: cls.name,
        classId: cls.id,
        isPermanent: true,
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch session" });
    }
  });

  // Public permanent QR check-in endpoint (no auth required - validates via token)
  app.post("/api/permanent-qr-checkin", async (req, res) => {
    try {
      const { token, studentName, enrollmentNumber } = req.body;
      
      if (!token || (!studentName && !enrollmentNumber)) {
        return res.status(400).json({ message: "Token and either student name or enrolment number are required" });
      }
      
      const cls = await storage.getClassByPermanentQrToken(token);
      if (!cls) {
        return res.status(404).json({ message: "Invalid QR code" });
      }
      
      let student;
      if (enrollmentNumber) {
        student = await storage.getStudentByEnrollmentNumber(cls.userId, enrollmentNumber.trim());
        if (!student) {
          return res.status(404).json({ message: "Student not found. Please check your enrolment number and try again." });
        }
      } else {
        const matches = await storage.getStudentsByName(cls.userId, studentName);
        if (matches.length === 0) {
          return res.status(404).json({ message: "Student not found. Please check your name and try again." });
        }
        if (matches.length > 1) {
          return res.status(400).json({ message: "Multiple students found with that name. Please speak to the instructor." });
        }
        student = matches[0];
      }
      
      // Use today's date for check-in
      const today = new Date().toISOString().split('T')[0];
      
      const hasExisting = await storage.hasAttendanceRecord(cls.userId, cls.id, student.id, today);
      if (hasExisting) {
        return res.status(400).json({ message: "You are already checked in for this class today." });
      }
      
      await storage.createAttendance(cls.userId, {
        studentId: student.id,
        classId: cls.id,
        className: cls.name,
        date: today,
        status: "present",
        instructor: cls.instructor,
      });
      
      res.json({
        success: true,
        message: `Welcome, ${student.firstName}! You're checked in.`,
        studentName: `${student.firstName} ${student.lastName}`,
      });
    } catch (error) {
      res.status(500).json({ message: "Check-in failed. Please try again." });
    }
  });

  // Programme Sections Routes
  app.get("/api/programme-sections", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const sections = await storage.getProgrammeSections(userId);
      res.json(sections);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch programme sections" });
    }
  });

  app.post("/api/programme-sections", protectedRoute, requirePermission("billing.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { name, sortOrder } = req.body;
      if (!name) return res.status(400).json({ message: "Section name is required" });
      const section = await storage.createProgrammeSection(userId, { name, sortOrder: sortOrder ?? 0 });
      res.status(201).json(section);
    } catch (error) {
      res.status(500).json({ message: "Failed to create programme section" });
    }
  });

  app.put("/api/programme-sections/reorder", protectedRoute, requirePermission("billing.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { orderedIds } = req.body;
      if (!Array.isArray(orderedIds)) return res.status(400).json({ message: "orderedIds array required" });
      await storage.reorderProgrammeSections(userId, orderedIds);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to reorder sections" });
    }
  });

  app.put("/api/programme-sections/:id", protectedRoute, requirePermission("billing.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { name, sortOrder } = req.body;
      const updateData: any = {};
      if (name !== undefined) updateData.name = name;
      if (sortOrder !== undefined) updateData.sortOrder = sortOrder;
      const section = await storage.updateProgrammeSection(userId, req.params.id, updateData);
      res.json(section);
    } catch (error) {
      res.status(500).json({ message: "Failed to update programme section" });
    }
  });

  app.delete("/api/programme-sections/:id", protectedRoute, requirePermission("billing.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteProgrammeSection(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete programme section" });
    }
  });

  app.put("/api/programmes/reorder", protectedRoute, requirePermission("billing.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { updates } = req.body;
      if (!Array.isArray(updates)) return res.status(400).json({ message: "updates array required" });
      await storage.reorderProgrammes(userId, updates);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to reorder programmes" });
    }
  });

  // Programmes Routes
  app.get("/api/programmes", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const allProgrammes = await storage.getProgrammes(userId);
      res.json(allProgrammes);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch programmes" });
    }
  });

  app.get("/api/programmes/:id", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const programme = await storage.getProgramme(userId, req.params.id);
      if (!programme) {
        return res.status(404).json({ message: "Programme not found" });
      }
      res.json(programme);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch programme" });
    }
  });

  app.post("/api/programmes", protectedRoute, requirePermission("billing.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { name, description, billingType, billingDuration, amount, currency, isActive, freeTrialEnabled, freeTrialDays, sectionId } = req.body;
      
      if (!name) {
        return res.status(400).json({ message: "Programme name is required" });
      }
      
      if (sectionId) {
        const sections = await storage.getProgrammeSections(userId);
        if (!sections.find(s => s.id === sectionId)) {
          return res.status(400).json({ message: "Invalid section" });
        }
      }

      const programme = await storage.createProgramme(userId, {
        name,
        description: description || null,
        sectionId: sectionId || null,
        billingType: billingType || "monthly",
        billingDuration: billingDuration ? parseInt(billingDuration) : null,
        amount: amount !== undefined && amount !== null ? parseInt(amount) : 0,
        currency: currency || "GBP",
        freeTrialEnabled: freeTrialEnabled ? 1 : 0,
        freeTrialDays: freeTrialDays ? parseInt(freeTrialDays) : null,
        isActive: isActive !== undefined ? (isActive ? 1 : 0) : 1,
      });
      
      res.status(201).json(programme);
    } catch (error) {
      res.status(500).json({ message: "Failed to create programme" });
    }
  });

  app.put("/api/programmes/:id", protectedRoute, requirePermission("billing.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { name, description, billingType, billingDuration, amount, currency, isActive, freeTrialEnabled, freeTrialDays, sectionId } = req.body;
      
      const updateData: any = {};
      if (name !== undefined) updateData.name = name;
      if (description !== undefined) updateData.description = description;
      if (sectionId !== undefined) {
        if (sectionId) {
          const sections = await storage.getProgrammeSections(userId);
          if (!sections.find(s => s.id === sectionId)) {
            return res.status(400).json({ message: "Invalid section" });
          }
        }
        updateData.sectionId = sectionId || null;
      }
      if (billingType !== undefined) updateData.billingType = billingType;
      if (billingDuration !== undefined) updateData.billingDuration = billingDuration ? parseInt(billingDuration) : null;
      if (amount !== undefined) updateData.amount = parseInt(amount);
      if (currency !== undefined) updateData.currency = currency;
      if (isActive !== undefined) updateData.isActive = isActive ? 1 : 0;
      if (freeTrialEnabled !== undefined) updateData.freeTrialEnabled = freeTrialEnabled ? 1 : 0;
      if (freeTrialDays !== undefined) updateData.freeTrialDays = freeTrialDays ? parseInt(freeTrialDays) : null;
      
      const programme = await storage.updateProgramme(userId, req.params.id, updateData);
      res.json(programme);
    } catch (error) {
      res.status(500).json({ message: "Failed to update programme" });
    }
  });

  app.delete("/api/programmes/:id", protectedRoute, requirePermission("billing.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteProgramme(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete programme" });
    }
  });

  // Student Programmes Routes
  app.get("/api/students/:studentId/programmes", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const studentProgrammes = await storage.getStudentProgrammes(userId, req.params.studentId);
      res.json(studentProgrammes);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch student programmes" });
    }
  });

  app.post("/api/students/:studentId/programmes", protectedRoute, requirePermission("billing.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { programmeId, startDate } = req.body;
      
      if (!programmeId) {
        return res.status(400).json({ message: "Programme ID is required" });
      }
      
      const studentProgramme = await storage.createStudentProgramme(userId, {
        studentId: req.params.studentId,
        programmeId,
        status: "pending",
        startDate: startDate || new Date().toISOString().split('T')[0],
        endDate: null,
        goCardlessMandateId: null,
        goCardlessSubscriptionId: null,
        goCardlessCustomerId: null,
        paymentStatus: "pending",
      });
      
      res.status(201).json(studentProgramme);
    } catch (error) {
      res.status(500).json({ message: "Failed to add programme to student" });
    }
  });

  app.put("/api/student-programmes/:id", protectedRoute, requirePermission("billing.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const updated = await storage.updateStudentProgramme(userId, req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update student programme" });
    }
  });

  app.delete("/api/student-programmes/:id", protectedRoute, requirePermission("billing.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteStudentProgramme(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to remove programme from student" });
    }
  });

  // Payment Link Assignment (assign student to pre-configured link)
  app.put("/api/student-programmes/:id/payment-link", protectedRoute, requirePermission("billing.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { paymentLinkId } = req.body;
      const updated = await storage.updateStudentProgramme(userId, req.params.id, { 
        paymentLinkId: paymentLinkId || null 
      });
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update payment link assignment" });
    }
  });

  // Integration Settings Routes
  app.get("/api/integrations", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const integrations = await storage.getIntegrations(userId);
      res.json(integrations);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch integrations" });
    }
  });

  app.post("/api/integrations", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { provider, apiKey, secretKey, metadata } = req.body;
      
      if (!provider || !apiKey) {
        return res.status(400).json({ message: "Provider and API key are required" });
      }
      
      const integration = await storage.saveIntegration(userId, {
        provider,
        apiKey,
        secretKey: secretKey || null,
        metadata: metadata || null,
        isEnabled: 1,
        isConfigured: 1,
        lastTestedAt: null,
      });
      
      res.status(201).json(integration);
    } catch (error) {
      res.status(500).json({ message: "Failed to save integration" });
    }
  });

  app.post("/api/integrations/:provider/test", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { provider } = req.params;
      
      const integration = await storage.getIntegration(userId, provider);
      if (!integration) {
        return res.status(404).json({ message: "Integration not found" });
      }
      
      // Update last tested timestamp
      const updated = await storage.updateIntegration(userId, provider, {
        lastTestedAt: new Date().toISOString(),
      });
      
      res.json({ success: true, integration: updated });
    } catch (error) {
      res.status(500).json({ message: "Failed to test integration" });
    }
  });

  app.post("/api/integrations/:provider/toggle", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { provider } = req.params;
      
      const integration = await storage.getIntegration(userId, provider);
      if (!integration) {
        return res.status(404).json({ message: "Integration not found" });
      }
      
      const updated = await storage.updateIntegration(userId, provider, {
        isEnabled: integration.isEnabled === 1 ? 0 : 1,
      });
      
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to toggle integration" });
    }
  });

  app.delete("/api/integrations/:provider", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { provider } = req.params;
      
      await storage.deleteIntegration(userId, provider);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete integration" });
    }
  });

  // GoHighLevel API Proxy Routes
  const GHL_BASE = "https://services.leadconnectorhq.com";
  const GHL_VERSION = "2021-07-28";
  const GHL_V2_VERSION = "2021-04-15";

  app.get("/api/ghl/tags", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const integration = await storage.getIntegration(userId, "gohighlevel");
      if (!integration?.apiKey || !integration.isEnabled) {
        return res.status(400).json({ message: "GoHighLevel is not connected or enabled" });
      }
      const metadata = integration.metadata ? JSON.parse(integration.metadata) : {};
      const locationId = metadata.locationId;
      if (!locationId) {
        return res.status(400).json({ message: "Location ID is required. Please add it in Settings > Integrations." });
      }
      const ghlHeaders = {
        Authorization: `Bearer ${integration.apiKey}`,
        Version: GHL_VERSION,
        Accept: "application/json",
        "Content-Type": "application/json",
      };

      // Try the location tags endpoint first
      let tags: Array<{id: string; name: string}> = [];
      const tagsResponse = await fetch(`${GHL_BASE}/locations/${locationId}/tags`, {
        headers: ghlHeaders,
      });
      if (tagsResponse.ok) {
        const tagsData = await tagsResponse.json();
        tags = tagsData.tags || [];
      } else {
        const tagsError = await tagsResponse.text();
        console.log("GHL location tags endpoint failed:", tagsResponse.status, tagsError);

        // Fallback: extract unique tags from contacts using search endpoint
        console.log("Extracting tags from contacts instead...");
        const tagSet = new Map<string, string>();
        let page = 1;
        let hasMore = true;

        while (hasMore && page <= 50) {
          const searchBody: any = { locationId, page, pageLimit: 100 };
          const contactsResp = await fetch(`${GHL_BASE}/contacts/search`, {
            method: "POST",
            headers: ghlHeaders,
            body: JSON.stringify(searchBody),
          });

          if (!contactsResp.ok) {
            // Try the legacy GET endpoint as another fallback
            const getParams = new URLSearchParams({ locationId, limit: "100" });
            if (page > 1) getParams.set("page", String(page));
            const legacyResp = await fetch(`${GHL_BASE}/contacts/?${getParams.toString()}`, {
              headers: ghlHeaders,
            });

            if (!legacyResp.ok) {
              const errorText = await legacyResp.text();
              console.error("GHL all contacts endpoints failed:", legacyResp.status, errorText);
              return res.status(401).json({
                message: "GoHighLevel API authentication failed. Please check that your API key is valid and has the required permissions (contacts.readonly). You may need to regenerate your Private Integration Token in GoHighLevel Settings.",
              });
            }

            const legacyData = await legacyResp.json();
            const contacts = legacyData.contacts || [];
            for (const contact of contacts) {
              for (const tag of (contact.tags || [])) {
                if (!tagSet.has(tag.toLowerCase())) tagSet.set(tag.toLowerCase(), tag);
              }
            }
            if (contacts.length < 100) hasMore = false;
            else page++;
            continue;
          }

          const contactsData = await contactsResp.json();
          const contacts = contactsData.contacts || [];

          for (const contact of contacts) {
            for (const tag of (contact.tags || [])) {
              if (!tagSet.has(tag.toLowerCase())) tagSet.set(tag.toLowerCase(), tag);
            }
          }

          const total = contactsData.total || 0;
          if (page * 100 >= total || contacts.length < 100) {
            hasMore = false;
          } else {
            page++;
          }
        }

        tags = Array.from(tagSet.entries()).map(([key, name]) => ({ id: key, name }));
      }

      tags.sort((a, b) => a.name.localeCompare(b.name));
      res.json(tags);
    } catch (error) {
      console.error("Error fetching GHL tags:", error);
      res.status(500).json({ message: "Failed to fetch tags from GoHighLevel" });
    }
  });

  app.post("/api/ghl/sync-contacts", protectedRoute, requirePermission("prospects.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const integration = await storage.getIntegration(userId, "gohighlevel");
      if (!integration?.apiKey || !integration.isEnabled) {
        return res.status(400).json({ message: "GoHighLevel is not connected or enabled. Please check your API key in Settings > Integrations." });
      }
      const metadata = integration.metadata ? JSON.parse(integration.metadata) : {};
      const locationId = metadata.locationId;
      if (!locationId) {
        return res.status(400).json({ message: "Location ID is required. Please add it in Settings > Integrations." });
      }

      const { selectedTags = [], stage = "NEW_LEAD" } = req.body;
      const validStages = ["NEW_LEAD", "CONTACTED", "TRIAL_BOOKED", "TRIAL_ATTENDED", "FOLLOW_UP"];
      const prospectStage = validStages.includes(stage) ? stage : "NEW_LEAD";
      const filterByTags = selectedTags.length > 0;

      let allContacts: any[] = [];
      const ghlHeaders = {
        Authorization: `Bearer ${integration.apiKey}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      };

      // Try V2 search endpoint first (works with newer tokens)
      let useSearch = true;
      let page = 1;
      let hasMore = true;

      while (hasMore) {
        let contacts: any[] = [];
        let total = 0;

        if (useSearch) {
          const searchBody: any = { locationId, page, pageLimit: 100 };
          const searchResp = await fetch(`${GHL_BASE}/contacts/search`, {
            method: "POST",
            headers: { ...ghlHeaders, Version: GHL_V2_VERSION },
            body: JSON.stringify(searchBody),
          });

          if (searchResp.ok) {
            const searchData = await searchResp.json();
            contacts = searchData.contacts || [];
            total = searchData.total || 0;
          } else {
            const errText = await searchResp.text();
            console.log("[GHL sync] Search endpoint failed:", searchResp.status, errText);

            // Try with the older version header
            const retryResp = await fetch(`${GHL_BASE}/contacts/search`, {
              method: "POST",
              headers: { ...ghlHeaders, Version: GHL_VERSION },
              body: JSON.stringify(searchBody),
            });

            if (retryResp.ok) {
              const retryData = await retryResp.json();
              contacts = retryData.contacts || [];
              total = retryData.total || 0;
            } else {
              console.log("[GHL sync] Search with old version also failed, trying legacy GET...");
              useSearch = false;
            }
          }
        }

        if (!useSearch) {
          // Fallback to legacy GET contacts endpoint
          const params = new URLSearchParams({ locationId, limit: "100" });
          if (page > 1) params.set("startAfterId", allContacts[allContacts.length - 1]?.id || "");
          const legacyResp = await fetch(`${GHL_BASE}/contacts/?${params.toString()}`, {
            headers: { ...ghlHeaders, Version: GHL_VERSION },
          });

          if (!legacyResp.ok) {
            const errorText = await legacyResp.text();
            console.error("[GHL sync] All endpoints failed:", legacyResp.status, errorText);
            return res.status(legacyResp.status).json({
              message: `GoHighLevel API error (${legacyResp.status}). Please check that your API key is valid and has contacts permissions. You may need to regenerate it in GoHighLevel Settings.`,
            });
          }
          const legacyData = await legacyResp.json();
          contacts = legacyData.contacts || [];
        }

        allContacts = allContacts.concat(contacts);

        if (useSearch) {
          if (page * 100 >= total || contacts.length < 100) hasMore = false;
          else page++;
        } else {
          if (contacts.length < 100) hasMore = false;
          else page++;
        }

        if (allContacts.length > 5000) hasMore = false;
      }

      let filteredContacts = allContacts;
      if (filterByTags) {
        const selectedTagNames = selectedTags.map((t: string) => t.toLowerCase());
        filteredContacts = allContacts.filter((contact: any) => {
          const contactTags = (contact.tags || []).map((t: string) => t.toLowerCase());
          return selectedTagNames.some((tag: string) => contactTags.includes(tag));
        });
      }

      const existingProspects = await storage.getProspects(userId);
      const emailMap = new Map<string, typeof existingProspects[0]>();
      const phoneMap = new Map<string, typeof existingProspects[0]>();
      for (const p of existingProspects) {
        if (p.email) emailMap.set(p.email.toLowerCase(), p);
        if (p.phone) phoneMap.set(p.phone.replace(/\D/g, ''), p);
      }

      let synced = 0;
      let merged = 0;
      let unchanged = 0;

      for (const contact of filteredContacts) {
        const email = (contact.email || "").toLowerCase();
        const phone = (contact.phone || "").replace(/\D/g, '');
        const ghlFirstName = contact.firstName || contact.name?.split(' ')[0] || "";
        const ghlLastName = contact.lastName || contact.name?.split(' ').slice(1).join(' ') || "";
        const ghlEmail = contact.email || "";
        const ghlPhone = contact.phone || "";
        const ghlTags = contact.tags || [];

        const existing = (email && emailMap.get(email)) || (phone && phoneMap.get(phone));

        if (existing) {
          const updates: Record<string, any> = {};
          if (!existing.email && ghlEmail) updates.email = ghlEmail;
          if (!existing.phone && ghlPhone) updates.phone = ghlPhone;
          if ((!existing.firstName || existing.firstName === "Unknown") && ghlFirstName) updates.firstName = ghlFirstName;
          if (!existing.lastName && ghlLastName) updates.lastName = ghlLastName;
          if (!existing.leadSource) updates.leadSource = "GO_HIGH_LEVEL";

          const existingTags: string[] = (existing as any).tags || [];
          const mergedTags = [...new Set([...existingTags, ...ghlTags])];
          if (mergedTags.length > existingTags.length) updates.tags = mergedTags;

          const ghlNote = `GHL ID: ${contact.id}`;
          if (!existing.notes?.includes(ghlNote)) {
            updates.notes = existing.notes
              ? `${existing.notes}\n[GHL Merge] ${ghlNote}. Tags: ${ghlTags.join(', ')}`
              : `Merged from GoHighLevel. ${ghlNote}. Tags: ${ghlTags.join(', ')}`;
          }

          if (Object.keys(updates).length > 0) {
            try {
              await storage.updateProspect(userId, existing.id, updates);
              merged++;
            } catch (err) {
              console.error("Error merging GHL contact into prospect:", err);
              unchanged++;
            }
          } else {
            unchanged++;
          }
        } else {
          try {
            const created = await storage.createProspect(userId, {
              firstName: ghlFirstName || "Unknown",
              lastName: ghlLastName,
              email: ghlEmail,
              phone: ghlPhone,
              ageGroup: "ADULTS",
              leadSource: "GO_HIGH_LEVEL",
              tags: ghlTags,
              notes: `Synced from GoHighLevel. GHL ID: ${contact.id}. Tags: ${ghlTags.join(', ')}`,
              stage: prospectStage,
              status: "ACTIVE",
            });
            synced++;
            if (email) emailMap.set(email, created);
            if (phone) phoneMap.set(phone, created);
          } catch (err) {
            console.error("Error creating prospect from GHL contact:", err);
            unchanged++;
          }
        }
      }

      res.json({
        totalFetched: allContacts.length,
        matchedTags: filteredContacts.length,
        synced,
        merged,
        unchanged,
      });
    } catch (error) {
      console.error("Error syncing GHL contacts:", error);
      res.status(500).json({ message: "Failed to sync contacts from GoHighLevel" });
    }
  });

  app.post("/api/students/merge", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { primaryId, duplicateIds } = req.body as { primaryId?: string; duplicateIds?: string[] };
      if (!primaryId || !Array.isArray(duplicateIds) || duplicateIds.length === 0) {
        return res.status(400).json({ message: "primaryId and at least one duplicateId are required" });
      }
      if (duplicateIds.includes(primaryId)) {
        return res.status(400).json({ message: "primaryId cannot also be in duplicateIds" });
      }

      // Verify all students belong to this tenant
      const all = await storage.getStudents(userId);
      const ids = new Set(all.map(s => s.id));
      if (!ids.has(primaryId) || duplicateIds.some(id => !ids.has(id))) {
        return res.status(403).json({ message: "One or more students do not belong to your account" });
      }

      const primary = all.find(s => s.id === primaryId)!;
      const dupes = duplicateIds.map(id => all.find(s => s.id === id)!);

      // Discover all tables that have a student_id column (except students itself)
      const colsResult: any = await db.execute(sql`
        SELECT table_name, column_name
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND column_name IN ('student_id', 'related_student_ids')
          AND table_name <> 'students'
      `);
      const cols = colsResult.rows || colsResult || [];

      // Discover unique constraints involving student_id so we can pre-dedupe
      // rows that would otherwise collide when reassigned to the primary.
      const uniqResult: any = await db.execute(sql`
        SELECT tc.table_name, kcu.constraint_name,
               array_agg(kcu.column_name ORDER BY kcu.ordinal_position) AS cols
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
          ON kcu.constraint_name = tc.constraint_name
         AND kcu.table_schema = tc.table_schema
        WHERE tc.constraint_type IN ('UNIQUE', 'PRIMARY KEY')
          AND tc.table_schema = 'public'
        GROUP BY tc.table_name, kcu.constraint_name
        HAVING 'student_id' = ANY(array_agg(kcu.column_name))
      `);
      const uniqRows = uniqResult.rows || uniqResult || [];

      const dupesArr = duplicateIds;
      const dupesInList = sql.join(dupesArr.map(id => sql`${id}`), sql`, `);
      const updateCounts: Record<string, number> = {};
      const dedupedCounts: Record<string, number> = {};

      // Profile field merge calc
      const fillable: (keyof typeof primary)[] = [
        "secondaryEmail", "phone", "dateOfBirth", "nationality",
        "photoUrl", "address", "city", "postalCode",
        "emergencyContactName", "emergencyContactPhone", "emergencyContactRelation",
        "medicalConditions", "allergies", "medications", "medicalNotes",
        "physicianName", "physicianPhone",
        "billingEmail", "billingPhone", "stripeCustomerId", "stripeSubscriptionId",
      ];
      const profileUpdates: Record<string, any> = {};
      for (const field of fillable) {
        if (!primary[field]) {
          for (const d of dupes) {
            if (d[field]) {
              profileUpdates[field as string] = d[field];
              break;
            }
          }
        }
      }

      let deleted = 0;
      let failContext = "init";
      // Run everything in a single transaction — fail-fast on any error.
      try {
      await db.transaction(async (tx) => {
        // 1. For each unique constraint involving student_id, delete duplicate-owned
        //    rows that would collide with the primary's existing rows on the other key cols.
        for (const u of uniqRows) {
          const tableName: string = u.table_name;
          failContext = `dedup ${tableName}`;
          let rawCols: any = u.cols;
          if (typeof rawCols === 'string') {
            // Postgres array literal like "{a,b,c}"
            rawCols = rawCols.replace(/^\{|\}$/g, '').split(',').map((s: string) => s.replace(/^"|"$/g, ''));
          }
          const colsArr: string[] = Array.isArray(rawCols) ? rawCols : [];
          const otherCols: string[] = colsArr.filter((c: string) => c && c !== 'student_id');
          if (otherCols.length === 0) continue; // unique on student_id alone — handled by reassignment

          // Build join condition on the "other" columns
          const joinChunks = otherCols.map(c => sql`t.${sql.identifier(c)} = p.${sql.identifier(c)}`);
          const joinExpr = sql.join(joinChunks, sql` AND `);

          const r: any = await tx.execute(sql`
            DELETE FROM ${sql.identifier(tableName)} AS t
            WHERE t.student_id IN (${dupesInList})
              AND EXISTS (
                SELECT 1 FROM ${sql.identifier(tableName)} AS p
                WHERE p.student_id = ${primaryId}
                  AND ${joinExpr}
              )
          `);
          const c = r.rowCount ?? 0;
          if (c > 0) dedupedCounts[`${tableName}`] = c;
        }

        // 2. Reassign all student_id and related_student_ids references
        for (const row of cols) {
          const tableName: string = row.table_name;
          const columnName: string = row.column_name;
          failContext = `update ${tableName}.${columnName}`;
          if (columnName === 'student_id') {
            const r: any = await tx.execute(sql`
              UPDATE ${sql.identifier(tableName)}
              SET student_id = ${primaryId}
              WHERE student_id IN (${dupesInList})
                AND user_id = ${userId}
            `);
            const c = r.rowCount ?? 0;
            if (c > 0) updateCounts[`${tableName}.student_id`] = c;
          } else if (columnName === 'related_student_ids') {
            const r: any = await tx.execute(sql`
              UPDATE ${sql.identifier(tableName)}
              SET related_student_ids = (
                SELECT ARRAY(
                  SELECT DISTINCT CASE WHEN x IN (${dupesInList}) THEN ${primaryId} ELSE x END
                  FROM unnest(related_student_ids) AS x
                )
              )
              WHERE EXISTS (SELECT 1 FROM unnest(related_student_ids) AS x WHERE x IN (${dupesInList}))
                AND user_id = ${userId}
            `);
            const c = r.rowCount ?? 0;
            if (c > 0) updateCounts[`${tableName}.related_student_ids`] = c;
          }
        }

        failContext = "profile fill";
        // 3. Fill missing profile fields on primary
        if (Object.keys(profileUpdates).length > 0) {
          const setExprs = Object.entries(profileUpdates).map(([k, v]) => {
            // snake_case the camelCase key
            const col = k.replace(/[A-Z]/g, (m) => '_' + m.toLowerCase());
            return sql`${sql.identifier(col)} = ${v}`;
          });
          await tx.execute(sql`
            UPDATE students SET ${sql.join(setExprs, sql`, `)}
            WHERE id = ${primaryId} AND user_id = ${userId}
          `);
        }

        failContext = "delete duplicates";
        // 4. Delete duplicate student rows directly (FKs already reassigned/deduped)
        const delResult: any = await tx.execute(sql`
          DELETE FROM students
          WHERE id IN (${dupesInList})
            AND user_id = ${userId}
        `);
        deleted = delResult.rowCount ?? 0;
      });
      } catch (txErr: any) {
        console.error(`[merge students] transaction failed at "${failContext}":`, txErr.message, txErr.code);
        return res.status(500).json({ message: `Merge failed at ${failContext}: ${txErr.message}` });
      }

      res.json({
        primaryId,
        merged: deleted,
        profileFieldsFilled: Object.keys(profileUpdates),
        updateCounts,
        dedupedCounts,
      });
    } catch (error: any) {
      console.error("Error merging students:", error);
      res.status(500).json({ message: error?.message || "Failed to merge students" });
    }
  });

  app.post("/api/ghl/sync-students", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const integration = await storage.getIntegration(userId, "gohighlevel");
      if (!integration?.apiKey || !integration.isEnabled) {
        return res.status(400).json({ message: "GoHighLevel is not connected or enabled. Please check your API key in Settings > Integrations." });
      }
      const metadata = integration.metadata ? JSON.parse(integration.metadata) : {};
      const locationId = metadata.locationId;
      if (!locationId) {
        return res.status(400).json({ message: "Location ID is required. Please add it in Settings > Integrations." });
      }

      const { selectedTags = [], school: schoolOverride, country: countryOverride, onlyNew = true } = req.body;
      const filterByTags = Array.isArray(selectedTags) && selectedTags.length > 0;

      let allContacts: any[] = [];
      const ghlHeaders = {
        Authorization: `Bearer ${integration.apiKey}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      };

      let useSearch = true;
      let page = 1;
      let hasMore = true;
      while (hasMore) {
        let contacts: any[] = [];
        let total = 0;
        if (useSearch) {
          const searchResp = await fetch(`${GHL_BASE}/contacts/search`, {
            method: "POST",
            headers: { ...ghlHeaders, Version: GHL_V2_VERSION },
            body: JSON.stringify({ locationId, page, pageLimit: 100 }),
          });
          if (searchResp.ok) {
            const data = await searchResp.json();
            contacts = data.contacts || [];
            total = data.total || 0;
          } else {
            useSearch = false;
          }
        }
        if (!useSearch) {
          const params = new URLSearchParams({ locationId, limit: "100" });
          if (page > 1) params.set("startAfterId", allContacts[allContacts.length - 1]?.id || "");
          const legacyResp = await fetch(`${GHL_BASE}/contacts/?${params.toString()}`, {
            headers: { ...ghlHeaders, Version: GHL_VERSION },
          });
          if (!legacyResp.ok) {
            const errorText = await legacyResp.text();
            return res.status(legacyResp.status).json({
              message: `GoHighLevel API error (${legacyResp.status}). Check your API key has contacts.readonly permission.`,
            });
          }
          const data = await legacyResp.json();
          contacts = data.contacts || [];
        }
        allContacts = allContacts.concat(contacts);
        if (useSearch) {
          if (page * 100 >= total || contacts.length < 100) hasMore = false;
          else page++;
        } else {
          if (contacts.length < 100) hasMore = false;
          else page++;
        }
        if (allContacts.length > 5000) hasMore = false;
      }

      let filteredContacts = allContacts;
      if (filterByTags) {
        const selectedTagNames = selectedTags.map((t: string) => t.toLowerCase());
        filteredContacts = allContacts.filter((c: any) => {
          const tags = (c.tags || []).map((t: string) => t.toLowerCase());
          return selectedTagNames.some((tag: string) => tags.includes(tag));
        });
      }

      // Existing students for dedupe — matched by email, phone, or full name
      // (name matching catches students who were added without an email/phone
      // on file, which would otherwise be re-created as duplicates)
      const existingStudents = await storage.getStudents(userId);
      const emailMap = new Map<string, typeof existingStudents[0]>();
      const phoneMap = new Map<string, typeof existingStudents[0]>();
      const nameMap = new Map<string, typeof existingStudents[0]>();
      const normName = (first: string, last: string) =>
        `${(first || "").trim().toLowerCase()}|${(last || "").trim().toLowerCase()}`;
      for (const s of existingStudents) {
        if (s.email) emailMap.set(s.email.toLowerCase(), s);
        if (s.phone) phoneMap.set(s.phone.replace(/\D/g, ''), s);
        const key = normName(s.firstName, s.lastName);
        if (key !== "|") nameMap.set(key, s);
      }

      // Defaults
      const profile = await storage.getSchoolProfile(userId);
      const defaultCountry = countryOverride || (profile as any)?.country || "United Kingdom";
      const defaultSchool = schoolOverride || (profile as any)?.schoolName || "Main";
      const beltRanksList = await (storage as any).getBeltRanks?.(userId).catch(() => []) || [];
      const defaultBelt = beltRanksList[0] || { name: "White Belt", color: "white" };
      const today = new Date().toISOString().split("T")[0];

      let synced = 0, merged = 0, skipped = 0, unchanged = 0;
      const skippedReasons: string[] = [];

      for (const contact of filteredContacts) {
        const email = (contact.email || "").toLowerCase();
        const phone = (contact.phone || "").replace(/\D/g, '');
        const ghlFirstName = contact.firstName || contact.name?.split(' ')[0] || "";
        const ghlLastName = contact.lastName || contact.name?.split(' ').slice(1).join(' ') || "";
        const ghlEmail = contact.email || "";
        const ghlPhone = contact.phone || "";
        const ghlTags: string[] = contact.tags || [];

        const nameKey = normName(ghlFirstName, ghlLastName);
        const existing =
          (email && emailMap.get(email)) ||
          (phone && phoneMap.get(phone)) ||
          (nameKey !== "|" && nameMap.get(nameKey));

        if (existing && onlyNew) {
          // Only-new mode: leave existing students completely untouched
          unchanged++;
          continue;
        }

        if (existing) {
          const updates: Record<string, any> = {};
          if (!existing.email && ghlEmail) updates.email = ghlEmail;
          if (!existing.phone && ghlPhone) updates.phone = ghlPhone;
          if ((!existing.firstName || existing.firstName === "Unknown") && ghlFirstName) updates.firstName = ghlFirstName;
          if (!existing.lastName && ghlLastName) updates.lastName = ghlLastName;
          const ghlNote = `GHL ID: ${contact.id}`;
          const tagNote = ghlTags.length ? ` Tags: ${ghlTags.join(', ')}.` : '';
          if (!existing.medicalNotes?.includes(ghlNote) && !((existing as any).overrideReason || '').includes(ghlNote)) {
            // store ghl ref in overrideReason isn't ideal — append to medicalNotes instead, but only as a marker line
          }
          if (Object.keys(updates).length > 0) {
            try {
              await storage.updateStudent(userId, existing.id, updates);
              merged++;
            } catch (err) {
              console.error("[GHL students sync] merge error:", err);
              unchanged++;
            }
          } else {
            unchanged++;
          }
          continue;
        }

        if (!ghlEmail) {
          skipped++;
          skippedReasons.push(`${ghlFirstName} ${ghlLastName} — no email`);
          continue;
        }

        try {
          const created = await storage.createStudent(userId, {
            firstName: ghlFirstName || "Unknown",
            lastName: ghlLastName || "(GHL)",
            enrollmentNumber: `GHL-${Date.now()}-${synced}`,
            email: ghlEmail,
            phone: ghlPhone || null,
            role: "Student",
            rank: defaultBelt.name,
            beltColor: defaultBelt.color,
            status: "active",
            joinDate: today,
            country: defaultCountry,
            school: defaultSchool,
            attendanceRate: 0,
            lastAttendance: "Never",
          } as any);
          synced++;
          if (email) emailMap.set(email, created);
          if (phone) phoneMap.set(phone, created);
          if (nameKey !== "|") nameMap.set(nameKey, created);
        } catch (err) {
          console.error("[GHL students sync] create error:", err);
          skipped++;
          skippedReasons.push(`${ghlFirstName} ${ghlLastName} — create failed`);
        }
      }

      res.json({
        totalFetched: allContacts.length,
        matchedTags: filteredContacts.length,
        synced,
        merged,
        unchanged,
        skipped,
        skippedReasons: skippedReasons.slice(0, 20),
      });
    } catch (error) {
      console.error("Error syncing GHL students:", error);
      res.status(500).json({ message: "Failed to sync students from GoHighLevel" });
    }
  });

  app.get("/api/ghl/test-connection", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const integration = await storage.getIntegration(userId, "gohighlevel");
      if (!integration?.apiKey || !integration.isEnabled) {
        return res.json({ ok: false, error: "GoHighLevel integration not configured or not enabled" });
      }
      const metadata = integration.metadata ? JSON.parse(integration.metadata) : {};
      const locationId = metadata.locationId;
      if (!locationId) {
        return res.json({ ok: false, error: "No Location ID set" });
      }

      const apiKey = integration.apiKey;
      const keyPreview = apiKey.substring(0, 20) + "...";
      const results: any = { locationId, keyPreview, keyLength: apiKey.length, attempts: [] };

      const authMethods = [
        { name: "Bearer token", headers: { Authorization: `Bearer ${apiKey}` } },
        { name: "Direct Authorization", headers: { Authorization: apiKey } },
      ];
      const versions = [GHL_V2_VERSION, GHL_VERSION];

      for (const auth of authMethods) {
        for (const version of versions) {
          try {
            const resp = await fetch(`${GHL_BASE}/contacts/?locationId=${locationId}&limit=1`, {
              headers: {
                ...auth.headers,
                Version: version,
                Accept: "application/json",
              },
            });
            const body = resp.ok
              ? `${(await resp.json()).contacts?.length ?? 0} contacts returned`
              : await resp.text();
            results.attempts.push({
              endpoint: `GET /contacts (${auth.name}, v${version})`,
              status: resp.status,
              ok: resp.ok,
              body: typeof body === "string" ? body.substring(0, 150) : body,
            });
            if (resp.ok) break;
          } catch (e: any) {
            results.attempts.push({
              endpoint: `GET /contacts (${auth.name}, v${version})`,
              status: 0,
              ok: false,
              body: e.message,
            });
          }
        }
        if (results.attempts.some((a: any) => a.ok)) break;
      }

      // Also try POST search
      if (!results.attempts.some((a: any) => a.ok)) {
        for (const auth of authMethods) {
          try {
            const resp = await fetch(`${GHL_BASE}/contacts/search`, {
              method: "POST",
              headers: {
                ...auth.headers,
                Version: GHL_V2_VERSION,
                Accept: "application/json",
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ locationId, page: 1, pageLimit: 1 }),
            });
            const body = resp.ok
              ? `${(await resp.json()).total ?? 0} contacts total`
              : await resp.text();
            results.attempts.push({
              endpoint: `POST /contacts/search (${auth.name})`,
              status: resp.status,
              ok: resp.ok,
              body: typeof body === "string" ? body.substring(0, 150) : body,
            });
            if (resp.ok) break;
          } catch (e: any) {
            results.attempts.push({
              endpoint: `POST /contacts/search (${auth.name})`,
              status: 0,
              ok: false,
              body: e.message,
            });
          }
        }
      }

      const anyOk = results.attempts.some((a: any) => a.ok);
      const workingMethod = results.attempts.find((a: any) => a.ok);
      res.json({ ok: anyOk, workingMethod: workingMethod?.endpoint || null, ...results });
    } catch (error: any) {
      res.json({ ok: false, error: error.message });
    }
  });

  app.patch("/api/ghl/update-key", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { apiKey } = req.body;
      if (!apiKey || typeof apiKey !== "string" || apiKey.trim().length < 10) {
        return res.status(400).json({ message: "Please provide a valid API key" });
      }
      const existing = await storage.getIntegration(userId, "gohighlevel");
      if (!existing) {
        return res.status(404).json({ message: "GoHighLevel integration not found. Please set it up in Settings first." });
      }
      await db.update(integrations).set({ apiKey: apiKey.trim() }).where(eq(integrations.id, existing.id));
      res.json({ message: "API key updated successfully" });
    } catch (error) {
      console.error("Error updating GHL API key:", error);
      res.status(500).json({ message: "Failed to update API key" });
    }
  });

  // Notification Settings Routes (uses integrations table with provider="notifications")
  app.get("/api/integration-settings/notifications", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const integration = await storage.getIntegration(userId, "notifications");
      res.json(integration || { metadata: null });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch notification settings" });
    }
  });

  app.put("/api/integration-settings/notifications", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { metadata, isEnabled, isConfigured } = req.body;
      
      const existing = await storage.getIntegration(userId, "notifications");
      
      if (existing) {
        const updated = await storage.updateIntegration(userId, "notifications", {
          metadata,
          isEnabled: isEnabled ?? 1,
          isConfigured: isConfigured ?? 1,
        });
        res.json(updated);
      } else {
        const created = await storage.saveIntegration(userId, {
          provider: "notifications",
          apiKey: null,
          secretKey: null,
          metadata,
          isEnabled: isEnabled ?? 1,
          isConfigured: isConfigured ?? 1,
          lastTestedAt: null,
        });
        res.status(201).json(created);
      }
    } catch (error) {
      res.status(500).json({ message: "Failed to save notification settings" });
    }
  });

  // Payment Links CRUD
  app.get("/api/payment-links", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const links = await storage.getPaymentLinks(userId);
      res.json(links);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch payment links" });
    }
  });

  app.post("/api/payment-links", protectedRoute, requirePermission("billing.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { name, url, programmeId, description, isActive } = req.body;
      
      if (!name || !url) {
        return res.status(400).json({ message: "Name and URL are required" });
      }
      
      const link = await storage.createPaymentLink(userId, {
        name,
        url,
        programmeId: programmeId || null,
        description: description || null,
        isActive: isActive ?? 1,
      });
      
      res.status(201).json(link);
    } catch (error) {
      res.status(500).json({ message: "Failed to create payment link" });
    }
  });

  app.put("/api/payment-links/:id", protectedRoute, requirePermission("billing.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const updated = await storage.updatePaymentLink(userId, req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update payment link" });
    }
  });

  app.delete("/api/payment-links/:id", protectedRoute, requirePermission("billing.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deletePaymentLink(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete payment link" });
    }
  });

  // Star Rewards (physical rewards at star levels)
  app.get("/api/star-rewards", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const rewards = await storage.getStarRewards(userId);
      res.json(rewards);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch star rewards" });
    }
  });

  app.post("/api/star-rewards", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { starLevelId, name, description } = req.body;
      
      if (!starLevelId || !name) {
        return res.status(400).json({ message: "Star level ID and name are required" });
      }
      
      const reward = await storage.createStarReward(userId, {
        starLevelId,
        name,
        description: description || null,
      });
      
      res.status(201).json(reward);
    } catch (error) {
      res.status(500).json({ message: "Failed to create star reward" });
    }
  });

  app.put("/api/star-rewards/:id", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const updated = await storage.updateStarReward(userId, req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update star reward" });
    }
  });

  app.delete("/api/star-rewards/:id", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteStarReward(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete star reward" });
    }
  });

  // Student Rewards (tracking issued physical rewards)
  app.get("/api/students/:studentId/rewards", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const rewards = await storage.getStudentRewards(userId, req.params.studentId);
      res.json(rewards);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch student rewards" });
    }
  });

  app.get("/api/pending-rewards", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const pending = await storage.getPendingRewards(userId);
      res.json(pending);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch pending rewards" });
    }
  });

  app.post("/api/student-rewards", protectedRoute, requirePermission("awards.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const { studentId, starRewardId, starLevelId, rewardName, notes } = req.body;
      
      if (!studentId || !starRewardId || !starLevelId || !rewardName) {
        return res.status(400).json({ message: "Student ID, reward ID, star level ID, and reward name are required" });
      }
      
      const reward = await storage.issueStudentReward(userId, {
        studentId,
        starRewardId,
        starLevelId,
        rewardName,
        issuedAt: new Date().toISOString(),
        notes: notes || null,
        issuedBy: user?.firstName && user?.lastName ? `${user.firstName} ${user.lastName}` : user?.email || 'Unknown',
      });
      
      res.status(201).json(reward);
    } catch (error) {
      res.status(500).json({ message: "Failed to issue student reward" });
    }
  });

  app.delete("/api/student-rewards/:id", protectedRoute, requirePermission("awards.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteStudentReward(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete student reward" });
    }
  });

  // Master Dashboard Routes (Superadmin only)
  // Middleware to check superadmin status
  const requireSuperadmin = (req: any, res: any, next: any) => {
    const user = req.user as any;
    if (!user?.isSuperadmin) {
      return res.status(403).json({ message: "Superadmin access required" });
    }
    next();
  };

  // Get all tenants (schools)
  app.get("/api/admin/tenants", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const tenants = await storage.getAllTenants();
      res.json(tenants);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch tenants" });
    }
  });

  // Get single tenant by ID
  app.get("/api/admin/tenants/:id", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const tenant = await storage.getTenantById(req.params.id);
      if (!tenant) {
        return res.status(404).json({ message: "Tenant not found" });
      }
      res.json(tenant);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch tenant" });
    }
  });

  // Update tenant status (suspend/reactivate)
  app.patch("/api/admin/tenants/:id/status", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const { status } = req.body;
      if (status !== 'active' && status !== 'suspended') {
        return res.status(400).json({ message: "Status must be 'active' or 'suspended'" });
      }
      await storage.updateTenantStatus(req.params.id, status);
      res.json({ success: true, status });
    } catch (error) {
      res.status(500).json({ message: "Failed to update tenant status" });
    }
  });

  // Delete tenant and all associated data
  app.delete("/api/admin/tenants/:id", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const tenant = await storage.getTenantById(req.params.id);
      if (!tenant) {
        return res.status(404).json({ message: "Tenant not found" });
      }
      await storage.deleteTenant(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to delete tenant:", error);
      res.status(500).json({ message: "Failed to delete tenant" });
    }
  });

  // Update tenant's subscription plan
  app.patch("/api/admin/tenants/:id/plan", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const { plan } = req.body;
      if (!['starter', 'pro', 'elite'].includes(plan)) {
        return res.status(400).json({ message: "Plan must be 'starter', 'pro', or 'elite'" });
      }
      
      // Check if the plan is enabled globally
      const appSettings = await storage.getAppSettings();
      const { isPlanEnabled } = await import("@shared/planPermissions");
      
      if (!isPlanEnabled(appSettings, plan)) {
        return res.status(400).json({ 
          message: `The ${plan} plan is currently disabled globally. Enable it in the Plans tab first.` 
        });
      }
      
      // Update or create tenant settings with the new plan
      const targetUserId = req.params.id;
      await storage.createOrUpdateTenantSettings(targetUserId, { plan });
      
      res.json({ success: true, plan });
    } catch (error) {
      console.error("Failed to update tenant plan:", error);
      res.status(500).json({ message: "Failed to update tenant plan" });
    }
  });

  // Get tenant's school profile for admin editing
  app.get("/api/admin/tenants/:id/profile", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const profile = await storage.getSchoolProfile(req.params.id);
      if (profile) {
        const { smtpPassword: _sp3, ...safeP } = profile as any;
        res.json(safeP);
      } else {
        res.json({ userId: req.params.id, schoolName: "", contactEmail: "", phoneNumber: "", address: "", currency: "GBP" });
      }
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch school profile" });
    }
  });

  // Update tenant's school profile (for superadmin to set school name, contact info, etc.)
  app.patch("/api/admin/tenants/:id/profile", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const targetUserId = req.params.id;
      
      // Verify tenant exists before updating
      const tenant = await storage.getTenantById(targetUserId);
      if (!tenant) {
        return res.status(404).json({ message: "Tenant not found" });
      }
      
      // Validate request body with Zod
      const profileSchema = insertSchoolProfileSchema.omit({ userId: true }).partial();
      const validatedData = profileSchema.parse(req.body);
      
      const profile = await storage.updateSchoolProfile(targetUserId, {
        schoolName: validatedData.schoolName ?? "",
        contactEmail: validatedData.contactEmail ?? "",
        phoneNumber: validatedData.phoneNumber ?? "",
        address: validatedData.address ?? "",
        currency: validatedData.currency ?? "USD",
      });
      
      res.json(profile);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid request data", errors: error.errors });
      }
      console.error("Failed to update school profile:", error);
      res.status(500).json({ message: "Failed to update school profile" });
    }
  });

  // Check if current user is superadmin
  app.get("/api/admin/check-superadmin", protectedRoute, async (req, res) => {
    const user = req.user as any;
    res.json({ isSuperadmin: !!user?.isSuperadmin });
  });

  // Get all users (for superadmin management)
  app.get("/api/admin/users", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const allUsers = await db.select({
        id: users.id,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
        role: users.role,
        isSuperadmin: users.isSuperadmin,
        status: users.status,
        createdAt: users.createdAt,
      }).from(users);
      res.json(allUsers);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  app.post("/api/admin/users/:id/reset-password", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const targetUserId = req.params.id;
      const { newPassword } = req.body;

      if (!newPassword || newPassword.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await db.update(users).set({ password: hashedPassword }).where(eq(users.id, targetUserId));
      res.json({ success: true, message: "Password has been reset successfully" });
    } catch (error) {
      console.error("Admin password reset error:", error);
      res.status(500).json({ message: "Failed to reset password" });
    }
  });

  // Transfer a sub-user (admin/instructor/etc.) to a different school owner
  app.patch("/api/admin/users/:id/transfer-school", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const targetUserId = req.params.id;
      const { newOwnerId } = req.body;

      if (!newOwnerId || typeof newOwnerId !== 'string') {
        return res.status(400).json({ message: "newOwnerId is required" });
      }

      const [targetUser] = await db.select().from(users).where(eq(users.id, targetUserId));
      if (!targetUser) {
        return res.status(404).json({ message: "User not found" });
      }
      if (targetUser.role === 'owner') {
        return res.status(400).json({ message: "Cannot transfer a school owner. Owners ARE the school." });
      }

      const [newOwner] = await db.select().from(users).where(eq(users.id, newOwnerId));
      if (!newOwner) {
        return res.status(404).json({ message: "Destination owner not found" });
      }
      if (newOwner.role !== 'owner') {
        return res.status(400).json({ message: "Destination user is not a school owner" });
      }

      await storage.transferUserToSchool(targetUserId, newOwnerId);
      res.json({ success: true, message: `${targetUser.email} has been moved to ${newOwner.email}'s school.` });
    } catch (error) {
      console.error("Transfer user error:", error);
      res.status(500).json({ message: "Failed to transfer user" });
    }
  });

  // Set/unset superadmin status for a user
  app.patch("/api/admin/users/:id/superadmin", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const currentUser = req.user as any;
      const targetUserId = req.params.id;
      const { isSuperadmin } = req.body;
      
      // Prevent removing your own superadmin status
      if (targetUserId === currentUser.id && isSuperadmin === false) {
        return res.status(400).json({ message: "You cannot remove your own superadmin status" });
      }
      
      if (typeof isSuperadmin !== 'boolean') {
        return res.status(400).json({ message: "isSuperadmin must be a boolean" });
      }
      
      await storage.setUserSuperadmin(targetUserId, isSuperadmin);
      res.json({ success: true, isSuperadmin });
    } catch (error) {
      res.status(500).json({ message: "Failed to update superadmin status" });
    }
  });

  // ===== Tenant Access Control Routes (Superadmin) =====
  
  // Get all tenants with their access settings
  app.get("/api/admin/tenants-access", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      // Get all owner users (tenants)
      const allOwners = await db.select({
        id: users.id,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
        status: users.status,
        createdAt: users.createdAt,
      }).from(users).where(eq(users.role, 'owner'));
      
      // Get all tenant settings
      const allSettings = await storage.getAllTenantSettings();
      const settingsMap = new Map(allSettings.map(s => [s.userId, s]));
      
      // Get all school profiles
      const allProfiles = await db.select().from(schoolProfile);
      const profilesMap = new Map(allProfiles.map(p => [p.userId, p]));
      
      // Combine data
      const tenantsWithAccess = allOwners.map(owner => {
        const settings = settingsMap.get(owner.id);
        const profile = profilesMap.get(owner.id);
        return {
          id: owner.id,
          email: owner.email,
          firstName: owner.firstName,
          lastName: owner.lastName,
          status: owner.status,
          createdAt: owner.createdAt,
          schoolName: profile?.schoolName || null,
          plan: settings?.plan || 'starter',
          accessStartAt: settings?.accessStartAt || null,
          accessExpiresAt: settings?.accessExpiresAt || null,
          accessMode: settings?.accessMode || 'trial',
          accessStatus: settings?.accessStatus || 'active',
          billingMode: (settings?.billingMode === 'budo_pulse' || settings?.isFree === 1) ? 'budo_pulse' : 'standard',
        };
      });
      
      res.json(tenantsWithAccess);
    } catch (error) {
      console.error("Failed to fetch tenants access:", error);
      res.status(500).json({ message: "Failed to fetch tenants access" });
    }
  });

  // Update tenant access settings
  app.patch("/api/admin/tenants/:id/access", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const targetUserId = req.params.id;
      const { accessStartAt, accessExpiresAt, accessMode, accessStatus } = req.body;
      
      // Validate accessMode if provided
      if (accessMode && !['trial', 'subscription', 'unlimited'].includes(accessMode)) {
        return res.status(400).json({ message: "accessMode must be 'trial', 'subscription', or 'unlimited'" });
      }
      
      // Validate accessStatus if provided
      if (accessStatus && !['active', 'expired', 'suspended'].includes(accessStatus)) {
        return res.status(400).json({ message: "accessStatus must be 'active', 'expired', or 'suspended'" });
      }
      
      // Build update data
      const updateData: { accessStartAt?: string | null; accessExpiresAt?: string | null; accessMode?: string; accessStatus?: string } = {};
      if (accessStartAt !== undefined) updateData.accessStartAt = accessStartAt;
      if (accessExpiresAt !== undefined) updateData.accessExpiresAt = accessExpiresAt;
      if (accessMode !== undefined) updateData.accessMode = accessMode;
      if (accessStatus !== undefined) updateData.accessStatus = accessStatus;
      
      const updated = await storage.updateTenantAccess(targetUserId, updateData);
      res.json(updated);
    } catch (error) {
      console.error("Failed to update tenant access:", error);
      res.status(500).json({ message: "Failed to update tenant access" });
    }
  });

  // Quick action: Set trial period for a tenant
  app.post("/api/admin/tenants/:id/set-trial", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const targetUserId = req.params.id;
      const { durationDays } = req.body;
      
      if (!durationDays || typeof durationDays !== 'number' || durationDays < 1) {
        return res.status(400).json({ message: "durationDays must be a positive number" });
      }
      
      const startDate = new Date().toISOString().split('T')[0];
      const expiryDate = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      
      const updated = await storage.updateTenantAccess(targetUserId, {
        accessStartAt: startDate,
        accessExpiresAt: expiryDate,
        accessMode: 'trial',
        accessStatus: 'active',
      });
      
      res.json(updated);
    } catch (error) {
      console.error("Failed to set trial:", error);
      res.status(500).json({ message: "Failed to set trial" });
    }
  });

  // Quick action: Set unlimited access for a tenant
  app.post("/api/admin/tenants/:id/set-unlimited", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const targetUserId = req.params.id;
      
      const updated = await storage.updateTenantAccess(targetUserId, {
        accessStartAt: new Date().toISOString().split('T')[0],
        accessExpiresAt: null,
        accessMode: 'unlimited',
        accessStatus: 'active',
      });
      
      res.json(updated);
    } catch (error) {
      console.error("Failed to set unlimited access:", error);
      res.status(500).json({ message: "Failed to set unlimited access" });
    }
  });

  // Quick action: Revoke tenant access (set to expired)
  app.post("/api/admin/tenants/:id/revoke-access", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const targetUserId = req.params.id;
      
      const updated = await storage.updateTenantAccess(targetUserId, {
        accessStatus: 'expired',
      });
      
      res.json(updated);
    } catch (error) {
      console.error("Failed to revoke access:", error);
      res.status(500).json({ message: "Failed to revoke access" });
    }
  });

  // Quick action: Reinstate tenant access
  app.post("/api/admin/tenants/:id/reinstate-access", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const targetUserId = req.params.id;
      
      const updated = await storage.updateTenantAccess(targetUserId, {
        accessStatus: 'active',
      });
      
      res.json(updated);
    } catch (error) {
      console.error("Failed to reinstate access:", error);
      res.status(500).json({ message: "Failed to reinstate access" });
    }
  });

  // ===== School Feature Overrides (Superadmin) =====

  app.get("/api/admin/tenants/:id/feature-overrides", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const overrides = await db.select().from(schoolFeatureOverrides)
        .where(eq(schoolFeatureOverrides.schoolUserId, req.params.id));
      res.json(overrides);
    } catch (error) {
      console.error("Failed to get feature overrides:", error);
      res.status(500).json({ message: "Failed to get feature overrides" });
    }
  });

  app.put("/api/admin/tenants/:id/feature-overrides", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const { featureKey, overrideMode, overrideLimit, reason } = req.body;
      if (!featureKey || !overrideMode) {
        return res.status(400).json({ message: "featureKey and overrideMode required" });
      }
      const existing = await db.select().from(schoolFeatureOverrides)
        .where(and(
          eq(schoolFeatureOverrides.schoolUserId, req.params.id),
          eq(schoolFeatureOverrides.featureKey, featureKey)
        ));
      if (existing.length > 0) {
        const [updated] = await db.update(schoolFeatureOverrides)
          .set({ overrideMode, overrideLimit: overrideLimit ?? null, reason: reason ?? null, createdBy: (req as any).user?.id })
          .where(eq(schoolFeatureOverrides.id, existing[0].id))
          .returning();
        return res.json(updated);
      }
      const [created] = await db.insert(schoolFeatureOverrides)
        .values({
          schoolUserId: req.params.id,
          featureKey,
          overrideMode,
          overrideLimit: overrideLimit ?? null,
          reason: reason ?? null,
          createdBy: (req as any).user?.id,
        })
        .returning();
      res.json(created);
    } catch (error) {
      console.error("Failed to set feature override:", error);
      res.status(500).json({ message: "Failed to set feature override" });
    }
  });

  app.delete("/api/admin/tenants/:id/feature-overrides/:featureKey", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      await db.delete(schoolFeatureOverrides)
        .where(and(
          eq(schoolFeatureOverrides.schoolUserId, req.params.id),
          eq(schoolFeatureOverrides.featureKey, req.params.featureKey)
        ));
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to delete feature override:", error);
      res.status(500).json({ message: "Failed to delete feature override" });
    }
  });

  // ===== Budo Pulse Access Management (Superadmin) =====

  app.post("/api/admin/tenants/:id/set-free", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const { reason } = req.body;
      const [updated] = await db.update(tenantSettings)
        .set({
          isFree: 1,
          billingMode: "budo_pulse",
          freeReason: reason || "Budo Pulse access",
          freeSetBy: (req as any).user?.id,
          freeSetAt: new Date().toISOString(),
          billingStatus: "budo_pulse",
          accessMode: "unlimited",
          accessStatus: "active",
          accessExpiresAt: null,
        })
        .where(eq(tenantSettings.userId, req.params.id))
        .returning();
      res.json(updated);
    } catch (error) {
      console.error("Failed to set Budo Pulse access:", error);
      res.status(500).json({ message: "Failed to set Budo Pulse access" });
    }
  });

  app.post("/api/admin/tenants/:id/remove-free", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const [updated] = await db.update(tenantSettings)
        .set({
          isFree: 0,
          billingMode: "standard",
          freeReason: null,
          freeSetBy: null,
          freeSetAt: null,
          billingStatus: "none",
        })
        .where(eq(tenantSettings.userId, req.params.id))
        .returning();
      res.json(updated);
    } catch (error) {
      console.error("Failed to remove Budo Pulse access:", error);
      res.status(500).json({ message: "Failed to remove Budo Pulse access" });
    }
  });

  // ===== Admin Dashboard Summary (Superadmin) =====

  app.get("/api/admin/dashboard-summary", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const allTenants = await db.select({
        userId: tenantSettings.userId,
        plan: tenantSettings.plan,
        accessMode: tenantSettings.accessMode,
        accessStatus: tenantSettings.accessStatus,
        isFree: tenantSettings.isFree,
        billingMode: tenantSettings.billingMode,
        billingStatus: tenantSettings.billingStatus,
        accessExpiresAt: tenantSettings.accessExpiresAt,
      }).from(tenantSettings);

      const franchiseGroups = await storage.getFranchiseGroups();

      const now = new Date().toISOString();
      const totalSchools = allTenants.length;
      const activeSchools = allTenants.filter(t => t.accessStatus === "active").length;
      const budoPulseSchools = allTenants.filter(t => t.billingMode === "budo_pulse" || t.isFree === 1).length;
      const trialSchools = allTenants.filter(t => t.accessMode === "trial" && t.accessStatus === "active").length;
      const suspendedSchools = allTenants.filter(t => t.accessStatus === "suspended").length;
      const expiredSchools = allTenants.filter(t => t.accessStatus === "expired").length;
      const pastDueSchools = allTenants.filter(t => t.billingStatus === "failed" || t.billingStatus === "pending").length;

      const planBreakdown: Record<string, number> = {};
      allTenants.forEach(t => {
        planBreakdown[t.plan] = (planBreakdown[t.plan] || 0) + 1;
      });

      res.json({
        totalSchools,
        activeSchools,
        budoPulseSchools,
        trialSchools,
        suspendedSchools,
        expiredSchools,
        pastDueSchools,
        franchiseGroups: franchiseGroups.length,
        planBreakdown,
      });
    } catch (error) {
      console.error("Failed to get dashboard summary:", error);
      res.status(500).json({ message: "Failed to get dashboard summary" });
    }
  });

  // ===== Enhanced School Detail (Superadmin) =====

  app.get("/api/admin/tenants/:id/full-profile", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const targetUserId = req.params.id;
      
      const [owner] = await db.select().from(users).where(eq(users.id, targetUserId));
      if (!owner) return res.status(404).json({ message: "School not found" });

      const [settings] = await db.select().from(tenantSettings).where(eq(tenantSettings.userId, targetUserId));
      
      const plan = settings ? await db.select().from(subscriptionPlans).where(eq(subscriptionPlans.slug, settings.plan)) : [];
      const planData = plan[0] || null;

      let planFeaturesData: any[] = [];
      if (planData) {
        planFeaturesData = await db.select().from(planFeatures)
          .where(and(eq(planFeatures.planId, planData.id), eq(planFeatures.isEnabled, 1)));
      }

      const overrides = await db.select().from(schoolFeatureOverrides)
        .where(eq(schoolFeatureOverrides.schoolUserId, targetUserId));

      const studentCount = await db.select({ count: sql<number>`count(*)` }).from(students)
        .where(eq(students.userId, targetUserId));
      const staffCount = await db.select({ count: sql<number>`count(*)` }).from(users)
        .where(and(eq(users.ownerId, targetUserId), ne(users.id, targetUserId)));
      const locationCount = await db.select({ count: sql<number>`count(*)` }).from(locations)
        .where(eq(locations.userId, targetUserId));

      res.json({
        owner: { id: owner.id, username: owner.username, email: owner.email, schoolName: owner.schoolName, role: owner.role, firstName: owner.firstName, lastName: owner.lastName, status: owner.status },
        settings: settings || null,
        plan: planData,
        planFeatures: Object.fromEntries(planFeaturesData.map(f => [f.featureKey, true])),
        overrides: overrides,
        usage: {
          students: Number(studentCount[0]?.count || 0),
          staff: Number(staffCount[0]?.count || 0),
          locations: Number(locationCount[0]?.count || 0),
        },
      });
    } catch (error) {
      console.error("Failed to get full profile:", error);
      res.status(500).json({ message: "Failed to get full profile" });
    }
  });

  // ===== Franchise Management Routes (Superadmin) =====

  app.get("/api/admin/franchise-groups", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const groups = await storage.getFranchiseGroups();
      res.json(groups);
    } catch (error) {
      console.error("Failed to get franchise groups:", error);
      res.status(500).json({ message: "Failed to get franchise groups" });
    }
  });

  app.post("/api/admin/franchise-groups", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const { ownerId, name, hqMonthlyFee, franchiseeMonthlyFee, platformShare, ownerShare, notes } = req.body;
      if (!ownerId || !name) return res.status(400).json({ message: "Owner ID and name are required" });
      const existing = await storage.getFranchiseGroupByOwner(ownerId);
      if (existing) return res.status(400).json({ message: "This owner already has a franchise group" });
      const group = await storage.createFranchiseGroup({
        ownerId, name, isActive: 1,
        hqMonthlyFee: hqMonthlyFee || 19900,
        franchiseeMonthlyFee: franchiseeMonthlyFee || 12900,
        platformShare: platformShare || 7900,
        ownerShare: ownerShare || 5000,
        notes: notes || null,
      });
      await storage.setFranchiseEnabled(ownerId, true);
      res.json(group);
    } catch (error) {
      console.error("Failed to create franchise group:", error);
      res.status(500).json({ message: "Failed to create franchise group" });
    }
  });

  app.patch("/api/admin/franchise-groups/:id", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const group = await storage.updateFranchiseGroup(req.params.id, req.body);
      res.json(group);
    } catch (error) {
      console.error("Failed to update franchise group:", error);
      res.status(500).json({ message: "Failed to update franchise group" });
    }
  });

  app.delete("/api/admin/franchise-groups/:id", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const group = await storage.getFranchiseGroup(req.params.id);
      if (group) {
        await storage.setFranchiseEnabled(group.ownerId, false);
      }
      await storage.deleteFranchiseGroup(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to delete franchise group:", error);
      res.status(500).json({ message: "Failed to delete franchise group" });
    }
  });

  app.patch("/api/admin/tenants/:id/franchise", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const { enabled } = req.body;
      await storage.setFranchiseEnabled(req.params.id, !!enabled);
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to toggle franchise:", error);
      res.status(500).json({ message: "Failed to toggle franchise" });
    }
  });

  app.post("/api/admin/franchise-groups/:id/add-school", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const { schoolUserId, schoolEmail, schoolName } = req.body;
      if (!schoolUserId || !schoolEmail) {
        return res.status(400).json({ message: "School user ID and email are required" });
      }
      const group = await storage.getFranchiseGroup(req.params.id);
      if (!group) return res.status(404).json({ message: "Franchise group not found" });

      const existingMembers = await storage.getFranchiseMembers(group.id);
      const alreadyMember = existingMembers.find(m => m.schoolUserId === schoolUserId && m.status !== 'removed');
      if (alreadyMember) return res.status(400).json({ message: "This school is already in this franchise group" });

      const inviteCode = `FRN-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
      const member = await storage.createFranchiseMember({
        franchiseGroupId: group.id,
        schoolUserId,
        status: "active",
        joinedAt: new Date().toISOString(),
        inviteEmail: schoolEmail,
        inviteCode,
        schoolName: schoolName || null,
      });
      res.json(member);
    } catch (error) {
      console.error("Failed to add school to franchise group:", error);
      res.status(500).json({ message: "Failed to add school to franchise group" });
    }
  });

  // ===== Bulk Network Assignment Routes =====

  app.post("/api/admin/franchise/bulk-assign", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const { schoolUserIds, franchiseGroupId, billingMode } = req.body;
      if (!schoolUserIds?.length || !franchiseGroupId) {
        return res.status(400).json({ message: "schoolUserIds and franchiseGroupId are required" });
      }
      const group = await storage.getFranchiseGroup(franchiseGroupId);
      if (!group) return res.status(404).json({ message: "Franchise group not found" });

      const existingMembers = await storage.getFranchiseMembers(group.id);
      const results: any[] = [];

      for (const schoolUserId of schoolUserIds) {
        const already = existingMembers.find(m => m.schoolUserId === schoolUserId && m.status !== 'removed');
        if (already) {
          results.push({ schoolUserId, status: "skipped", reason: "Already in this network" });
          continue;
        }
        const tenant = (await db.select().from(users).where(eq(users.id, schoolUserId)))[0];
        const inviteCode = `FRN-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
        const defaultChecklist = JSON.stringify({
          steps: [
            { key: "owner_activated", label: "Owner Activated", completed: false, completedAt: null },
            { key: "staff_added", label: "Staff Added", completed: false, completedAt: null },
            { key: "students_imported", label: "Students Imported", completed: false, completedAt: null },
            { key: "attendance_configured", label: "Attendance Configured", completed: false, completedAt: null },
            { key: "compliance_uploaded", label: "Compliance Docs Uploaded", completed: false, completedAt: null },
            { key: "first_activity", label: "First Activity Logged", completed: false, completedAt: null },
          ]
        });
        await storage.createFranchiseMember({
          franchiseGroupId: group.id,
          schoolUserId,
          status: "active",
          joinedAt: new Date().toISOString(),
          inviteEmail: tenant?.email || "",
          inviteCode,
          schoolName: tenant?.schoolName || null,
          onboardingChecklist: defaultChecklist,
        });
        if (billingMode === "franchise_managed") {
          await db.update(tenantSettings).set({ billingMode: "franchise_managed" }).where(eq(tenantSettings.userId, schoolUserId));
        }
        results.push({ schoolUserId, status: "assigned" });
      }
      res.json({ results });
    } catch (error) {
      console.error("Bulk franchise assign error:", error);
      res.status(500).json({ message: "Failed to assign schools to network" });
    }
  });

  app.post("/api/admin/franchise/bulk-remove", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const { schoolUserIds, franchiseGroupId } = req.body;
      if (!schoolUserIds?.length || !franchiseGroupId) {
        return res.status(400).json({ message: "schoolUserIds and franchiseGroupId are required" });
      }
      const members = await storage.getFranchiseMembers(franchiseGroupId);
      const results: any[] = [];

      for (const schoolUserId of schoolUserIds) {
        const member = members.find(m => m.schoolUserId === schoolUserId && m.status !== 'removed');
        if (!member) {
          results.push({ schoolUserId, status: "skipped", reason: "Not in this network" });
          continue;
        }
        await storage.updateFranchiseMember(member.id, { status: "removed" });
        const settings = await db.select().from(tenantSettings).where(eq(tenantSettings.userId, schoolUserId));
        if (settings[0]?.billingMode === "franchise_managed") {
          await db.update(tenantSettings).set({ billingMode: "standard" }).where(eq(tenantSettings.userId, schoolUserId));
        }
        results.push({ schoolUserId, status: "removed" });
      }
      res.json({ results });
    } catch (error) {
      console.error("Bulk franchise remove error:", error);
      res.status(500).json({ message: "Failed to remove schools from network" });
    }
  });

  app.post("/api/admin/franchise/bulk-transfer", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const { schoolUserIds, fromGroupId, toGroupId } = req.body;
      if (!schoolUserIds?.length || !fromGroupId || !toGroupId) {
        return res.status(400).json({ message: "schoolUserIds, fromGroupId, and toGroupId are required" });
      }
      const toGroup = await storage.getFranchiseGroup(toGroupId);
      if (!toGroup) return res.status(404).json({ message: "Target franchise group not found" });

      const fromMembers = await storage.getFranchiseMembers(fromGroupId);
      const toMembers = await storage.getFranchiseMembers(toGroupId);
      const results: any[] = [];

      for (const schoolUserId of schoolUserIds) {
        const member = fromMembers.find(m => m.schoolUserId === schoolUserId && m.status !== 'removed');
        if (!member) {
          results.push({ schoolUserId, status: "skipped", reason: "Not in source network" });
          continue;
        }
        const alreadyInTarget = toMembers.find(m => m.schoolUserId === schoolUserId && m.status !== 'removed');
        if (alreadyInTarget) {
          results.push({ schoolUserId, status: "skipped", reason: "Already in target network" });
          continue;
        }
        await storage.updateFranchiseMember(member.id, { status: "removed" });
        const inviteCode = `FRN-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
        await storage.createFranchiseMember({
          franchiseGroupId: toGroupId,
          schoolUserId,
          status: "active",
          joinedAt: new Date().toISOString(),
          inviteEmail: member.inviteEmail,
          inviteCode,
          schoolName: member.schoolName,
          onboardingChecklist: member.onboardingChecklist,
        });
        results.push({ schoolUserId, status: "transferred" });
      }
      res.json({ results });
    } catch (error) {
      console.error("Bulk franchise transfer error:", error);
      res.status(500).json({ message: "Failed to transfer schools" });
    }
  });

  // ===== Franchise Onboarding Routes =====

  app.get("/api/hq/onboarding/:memberId", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const member = await storage.getFranchiseMember(req.params.memberId);
      if (!member) return res.status(404).json({ message: "Member not found" });
      const group = await storage.getFranchiseGroupByOwner(userId);
      if (!group || member.franchiseGroupId !== group.id) {
        return res.status(403).json({ message: "Not authorised" });
      }
      let checklist = null;
      if (member.schoolUserId) {
        checklist = await computeOnboardingChecklist(member.schoolUserId);
        await storage.updateFranchiseMember(member.id, { onboardingChecklist: JSON.stringify(checklist) });
      }
      res.json({ memberId: member.id, schoolUserId: member.schoolUserId, checklist });
    } catch (error) {
      console.error("Onboarding fetch error:", error);
      res.status(500).json({ message: "Failed to fetch onboarding" });
    }
  });

  app.get("/api/hq/onboarding-all", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const enabled = await storage.isFranchiseEnabled(userId);
      if (!enabled) return res.status(403).json({ message: "Franchise not enabled" });
      const group = await storage.getFranchiseGroupByOwner(userId);
      if (!group) return res.status(403).json({ message: "No franchise group found" });
      const members = await storage.getFranchiseMembers(group.id);
      const activeMembers = members.filter(m => m.status === "active" && m.schoolUserId);

      const results = [];
      for (const m of activeMembers) {
        let checklist = null;
        if (m.schoolUserId) {
          checklist = await computeOnboardingChecklist(m.schoolUserId);
          await storage.updateFranchiseMember(m.id, { onboardingChecklist: JSON.stringify(checklist) });
        }
        const steps = checklist?.steps || [];
        const completed = steps.filter((s: any) => s.completed).length;
        results.push({
          memberId: m.id,
          schoolUserId: m.schoolUserId,
          schoolName: m.schoolName || m.inviteEmail,
          totalSteps: steps.length,
          completedSteps: completed,
          progress: steps.length > 0 ? Math.round((completed / steps.length) * 100) : 0,
          steps,
        });
      }
      res.json(results);
    } catch (error) {
      console.error("Onboarding all error:", error);
      res.status(500).json({ message: "Failed to fetch onboarding data" });
    }
  });

  async function computeOnboardingChecklist(schoolUserId: string) {
    const now = new Date().toISOString();
    const staffRows = await db.select({ cnt: count() }).from(staffMembers).where(eq(staffMembers.userId, schoolUserId));
    const studentRows = await db.select({ cnt: count() }).from(students).where(eq(students.userId, schoolUserId));
    const attendanceRows = await db.select({ cnt: count() }).from(attendanceRecords).where(eq(attendanceRecords.userId, schoolUserId));
    const classRows = await db.select({ cnt: count() }).from(classes).where(eq(classes.userId, schoolUserId));
    const compDocs = await db.select({ cnt: count() }).from(vaultDocuments).where(and(eq(vaultDocuments.userId, schoolUserId), eq(vaultDocuments.isRequired, 1)));

    const hasStaff = (staffRows[0]?.cnt || 0) > 0;
    const hasStudents = (studentRows[0]?.cnt || 0) > 0;
    const hasAttendance = (attendanceRows[0]?.cnt || 0) > 0;
    const hasClasses = (classRows[0]?.cnt || 0) > 0;
    const hasCompliance = (compDocs[0]?.cnt || 0) > 0;

    return {
      steps: [
        { key: "owner_activated", label: "Owner Activated", completed: true, completedAt: now },
        { key: "staff_added", label: "Staff Added", completed: hasStaff, completedAt: hasStaff ? now : null },
        { key: "students_imported", label: "Students Imported", completed: hasStudents, completedAt: hasStudents ? now : null },
        { key: "attendance_configured", label: "Attendance Configured", completed: hasClasses, completedAt: hasClasses ? now : null },
        { key: "compliance_uploaded", label: "Compliance Docs Uploaded", completed: hasCompliance, completedAt: hasCompliance ? now : null },
        { key: "first_activity", label: "First Activity Logged", completed: hasAttendance, completedAt: hasAttendance ? now : null },
      ]
    };
  }

  // ===== Franchise Owner Routes =====

  app.get("/api/franchise/status", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const enabled = await storage.isFranchiseEnabled(userId);
      res.json({ enabled });
    } catch (error) {
      res.json({ enabled: false });
    }
  });

  app.get("/api/franchise/branding", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      let group: FranchiseGroup | undefined;
      group = await storage.getFranchiseGroupByOwner(userId);
      if (!group) {
        const allGroups = await storage.getFranchiseGroups();
        for (const g of allGroups) {
          const members = await storage.getFranchiseMembers(g.id);
          if (members.some(m => m.schoolUserId === userId && m.status === 'active')) {
            group = g;
            break;
          }
        }
      }
      if (!group || (!group.platformName && !group.logoUrl && !group.primaryColor)) {
        return res.json({ branded: false });
      }
      res.json({
        branded: true,
        platformName: group.platformName,
        logoUrl: group.logoUrl,
        primaryColor: group.primaryColor || '#7c3aed',
        supportEmail: group.supportEmail,
        tagline: group.tagline,
      });
    } catch (error) {
      res.json({ branded: false });
    }
  });

  app.get("/api/franchise/dashboard", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const enabled = await storage.isFranchiseEnabled(userId);
      if (!enabled) return res.status(403).json({ message: "Franchise not enabled" });
      const group = await storage.getFranchiseGroupByOwner(userId);
      if (!group) return res.status(404).json({ message: "No franchise group found" });
      const members = await storage.getFranchiseMembers(group.id);
      const activeMembers = members.filter(m => m.status === 'active');
      const pendingMembers = members.filter(m => m.status === 'pending');
      const totalStudents = activeMembers.reduce((sum, m) => sum + (m.studentCount || 0), 0);
      const estimatedRevenue = activeMembers.length * (group.ownerShare || 5000);
      res.json({
        group: {
          id: group.id,
          name: group.name,
          ownerShare: group.ownerShare,
          isActive: group.isActive,
          platformName: group.platformName,
          logoUrl: group.logoUrl,
          primaryColor: group.primaryColor,
          tagline: group.tagline,
        },
        members,
        stats: {
          totalSchools: activeMembers.length,
          pendingInvites: pendingMembers.length,
          totalStudents,
          estimatedMonthlyRevenue: estimatedRevenue,
        }
      });
    } catch (error) {
      console.error("Failed to get franchise dashboard:", error);
      res.status(500).json({ message: "Failed to get franchise dashboard" });
    }
  });

  app.get("/api/franchise/members", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const enabled = await storage.isFranchiseEnabled(userId);
      if (!enabled) return res.status(403).json({ message: "Franchise not enabled" });
      const group = await storage.getFranchiseGroupByOwner(userId);
      if (!group) return res.status(404).json({ message: "No franchise group found" });
      const members = await storage.getFranchiseMembers(group.id);
      res.json(members);
    } catch (error) {
      console.error("Failed to get franchise members:", error);
      res.status(500).json({ message: "Failed to get franchise members" });
    }
  });

  

  app.patch("/api/franchise/members/:id/status", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const enabled = await storage.isFranchiseEnabled(userId);
      if (!enabled) return res.status(403).json({ message: "Franchise not enabled" });
      const group = await storage.getFranchiseGroupByOwner(userId);
      if (!group) return res.status(404).json({ message: "No franchise group found" });
      const existingMember = await storage.getFranchiseMember(req.params.id);
      if (!existingMember || existingMember.franchiseGroupId !== group.id) {
        return res.status(403).json({ message: "Member does not belong to your franchise group" });
      }
      const { status } = req.body;
      if (!['active', 'suspended', 'removed'].includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
      }
      const member = await storage.updateFranchiseMember(req.params.id, { status });
      res.json(member);
    } catch (error) {
      console.error("Failed to update member status:", error);
      res.status(500).json({ message: "Failed to update member status" });
    }
  });

  app.delete("/api/franchise/members/:id", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const enabled = await storage.isFranchiseEnabled(userId);
      if (!enabled) return res.status(403).json({ message: "Franchise not enabled" });
      const group = await storage.getFranchiseGroupByOwner(userId);
      if (!group) return res.status(404).json({ message: "No franchise group found" });
      const existingMember = await storage.getFranchiseMember(req.params.id);
      if (!existingMember || existingMember.franchiseGroupId !== group.id) {
        return res.status(403).json({ message: "Member does not belong to your franchise group" });
      }
      await storage.deleteFranchiseMember(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to delete franchise member:", error);
      res.status(500).json({ message: "Failed to delete franchise member" });
    }
  });

  app.post("/api/franchise/members/:id/release", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const enabled = await storage.isFranchiseEnabled(userId);
      if (!enabled) return res.status(403).json({ message: "Franchise not enabled" });
      const group = await storage.getFranchiseGroupByOwner(userId);
      if (!group) return res.status(404).json({ message: "No franchise group found" });
      const existingMember = await storage.getFranchiseMember(req.params.id);
      if (!existingMember || existingMember.franchiseGroupId !== group.id) {
        return res.status(403).json({ message: "Member does not belong to your franchise group" });
      }
      if (existingMember.schoolUserId) {
        await storage.updateTenantAccess(existingMember.schoolUserId, {
          accessMode: 'subscription',
          accessStatus: 'active',
        });
      }
      await storage.updateFranchiseMember(req.params.id, { status: 'removed' });
      await storage.deleteFranchiseMember(req.params.id);
      res.json({ success: true, message: "School released to independent. They retain their access and data." });
    } catch (error) {
      console.error("Failed to release franchise member:", error);
      res.status(500).json({ message: "Failed to release franchise member" });
    }
  });

  // ===== HQ Dashboard Routes =====

  const { getHqSummary, getSchoolLeaderboard, getNetworkTrends, getSchoolDetail, getComplianceOverview, generateAlerts } = await import("./hqDashboard");

  async function getHqContext(req: any) {
    const userId = getUserId(req);
    const enabled = await storage.isFranchiseEnabled(userId);
    if (!enabled) return null;
    const group = await storage.getFranchiseGroupByOwner(userId);
    if (!group) return null;
    const members = await storage.getFranchiseMembers(group.id);
    const activeMembers = members.filter(m => m.status === "active" && m.schoolUserId);
    const schoolUserIds = activeMembers.map(m => m.schoolUserId!);
    const schoolNames: Record<string, string> = {};
    for (const m of activeMembers) {
      if (m.schoolUserId) schoolNames[m.schoolUserId] = m.schoolName || m.inviteEmail;
    }
    return { group, schoolUserIds, schoolNames };
  }

  app.get("/api/hq/summary", protectedRoute, async (req, res) => {
    try {
      const ctx = await getHqContext(req);
      if (!ctx) return res.status(403).json({ message: "Franchise not enabled" });
      const summary = await getHqSummary(ctx.schoolUserIds);
      res.json(summary);
    } catch (error) {
      console.error("HQ summary error:", error);
      res.status(500).json({ message: "Failed to get HQ summary" });
    }
  });

  app.get("/api/hq/leaderboard", protectedRoute, async (req, res) => {
    try {
      const ctx = await getHqContext(req);
      if (!ctx) return res.status(403).json({ message: "Franchise not enabled" });
      const leaderboard = await getSchoolLeaderboard(ctx.schoolUserIds, ctx.schoolNames);
      res.json(leaderboard);
    } catch (error) {
      console.error("HQ leaderboard error:", error);
      res.status(500).json({ message: "Failed to get HQ leaderboard" });
    }
  });

  app.get("/api/hq/trends", protectedRoute, async (req, res) => {
    try {
      const ctx = await getHqContext(req);
      if (!ctx) return res.status(403).json({ message: "Franchise not enabled" });
      const trends = await getNetworkTrends(ctx.schoolUserIds);
      res.json(trends);
    } catch (error) {
      console.error("HQ trends error:", error);
      res.status(500).json({ message: "Failed to get HQ trends" });
    }
  });

  app.get("/api/hq/schools/:schoolUserId", protectedRoute, async (req, res) => {
    try {
      const ctx = await getHqContext(req);
      if (!ctx) return res.status(403).json({ message: "Franchise not enabled" });
      const { schoolUserId } = req.params;
      if (!ctx.schoolUserIds.includes(schoolUserId)) {
        return res.status(403).json({ message: "School not in your franchise group" });
      }
      const detail = await getSchoolDetail(schoolUserId, ctx.schoolNames[schoolUserId] || schoolUserId);
      res.json(detail);
    } catch (error) {
      console.error("HQ school detail error:", error);
      res.status(500).json({ message: "Failed to get school detail" });
    }
  });

  app.get("/api/hq/schools/:schoolUserId/students", protectedRoute, async (req, res) => {
    try {
      const ctx = await getHqContext(req);
      if (!ctx) return res.status(403).json({ message: "Franchise not enabled" });
      const { schoolUserId } = req.params;
      if (!ctx.schoolUserIds.includes(schoolUserId)) {
        return res.status(403).json({ message: "School not in your franchise group" });
      }
      const [studentList, allAttendance] = await Promise.all([
        storage.getStudents(schoolUserId),
        storage.getAttendanceRecords(schoolUserId),
      ]);
      const studentsWithRate = studentList.map(s => {
        const records = allAttendance.filter(a => a.studentId === s.id);
        const total = records.length;
        const present = records.filter(a => a.status === "present").length;
        const rate = total > 0 ? Math.round((present / total) * 100) : 0;
        const lastRecord = records.sort((a, b) => (b.date || "").localeCompare(a.date || ""))[0];
        return { ...s, attendanceRate: rate, lastAttendance: lastRecord?.date || null };
      });
      res.json(studentsWithRate);
    } catch (error) {
      console.error("HQ school students error:", error);
      res.status(500).json({ message: "Failed to get school students" });
    }
  });

  app.get("/api/hq/schools/:schoolUserId/students/:studentId", protectedRoute, async (req, res) => {
    try {
      const ctx = await getHqContext(req);
      if (!ctx) return res.status(403).json({ message: "Franchise not enabled" });
      const { schoolUserId, studentId } = req.params;
      if (!ctx.schoolUserIds.includes(schoolUserId)) {
        return res.status(403).json({ message: "School not in your franchise group" });
      }
      const student = await storage.getStudent(schoolUserId, studentId);
      if (!student) return res.status(404).json({ message: "Student not found" });
      const attendance = await storage.getAttendanceRecords(schoolUserId);
      const records = attendance.filter(a => a.studentId === studentId);
      const total = records.length;
      const present = records.filter(a => a.status === "present").length;
      const rate = total > 0 ? Math.round((present / total) * 100) : 0;
      const lastRecord = records.sort((a, b) => (b.date || "").localeCompare(a.date || ""))[0];
      const beltHistory = await storage.getBeltHistory(schoolUserId, studentId);
      res.json({ ...student, attendanceRate: rate, lastAttendance: lastRecord?.date || null, beltHistory });
    } catch (error) {
      console.error("HQ school student detail error:", error);
      res.status(500).json({ message: "Failed to get student detail" });
    }
  });

  app.get("/api/hq/compliance", protectedRoute, async (req, res) => {
    try {
      const ctx = await getHqContext(req);
      if (!ctx) return res.status(403).json({ message: "Franchise not enabled" });
      const items = await getComplianceOverview(ctx.schoolUserIds, ctx.schoolNames);
      res.json(items);
    } catch (error) {
      console.error("HQ compliance error:", error);
      res.status(500).json({ message: "Failed to get compliance overview" });
    }
  });

  app.get("/api/hq/compliance/export", protectedRoute, async (req, res) => {
    try {
      const ctx = await getHqContext(req);
      if (!ctx) return res.status(403).json({ message: "Franchise not enabled" });
      const items = await getComplianceOverview(ctx.schoolUserIds, ctx.schoolNames);
      const csv = ["School,Document,Category,Effective Date,Has Version"]
        .concat(items.map(i => `"${i.schoolName}","${i.title}","${i.category}","${i.effectiveDate || "N/A"}","${i.hasVersion ? "Yes" : "No"}"`))
        .join("\n");
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=hq-compliance.csv");
      res.send(csv);
    } catch (error) {
      console.error("HQ compliance export error:", error);
      res.status(500).json({ message: "Failed to export compliance" });
    }
  });

  app.post("/api/hq/compliance/create-document", protectedRoute, async (req, res) => {
    try {
      const ctx = await getHqContext(req);
      if (!ctx) return res.status(403).json({ message: "Franchise not enabled" });
      const { schoolUserId, title, description, objectPath, fileName, fileSize, versionLabel, effectiveDate } = req.body;
      if (!schoolUserId || !title || !objectPath || !fileName) {
        return res.status(400).json({ message: "Missing required fields: schoolUserId, title, objectPath, fileName" });
      }
      if (!ctx.schoolUserIds.includes(schoolUserId)) {
        return res.status(403).json({ message: "School not in your network" });
      }
      if (!objectPath.startsWith("/objects/")) {
        return res.status(400).json({ message: "Invalid file path" });
      }
      const allowedExtensions = [".pdf", ".doc", ".docx", ".xls", ".xlsx", ".png", ".jpg", ".jpeg"];
      const ext = fileName.toLowerCase().slice(fileName.lastIndexOf("."));
      if (!allowedExtensions.includes(ext)) {
        return res.status(400).json({ message: "File type not allowed" });
      }
      const doc = await storage.createVaultDocument(schoolUserId, {
        title,
        description: description || null,
        isRequired: 1,
        isPinned: 0,
        scope: "GLOBAL",
        isArchived: 0,
        sharedToPortal: 0,
        userId: schoolUserId,
      });
      const version = await storage.createVaultDocumentVersion(schoolUserId, {
        documentId: doc.id,
        objectPath,
        fileName,
        fileSize: fileSize || 0,
        versionLabel: versionLabel || "1.0",
        effectiveDate: effectiveDate || null,
        userId: schoolUserId,
        isCurrent: 1,
      });
      res.json({ document: doc, version });
    } catch (error) {
      console.error("HQ create compliance doc error:", error);
      res.status(500).json({ message: "Failed to create compliance document" });
    }
  });

  app.post("/api/hq/compliance/:docId/upload", protectedRoute, async (req, res) => {
    try {
      const ctx = await getHqContext(req);
      if (!ctx) return res.status(403).json({ message: "Franchise not enabled" });
      const { docId } = req.params;
      const { objectPath, fileName, fileSize, versionLabel, effectiveDate } = req.body;
      if (!objectPath || typeof objectPath !== "string" || !fileName || typeof fileName !== "string" || !versionLabel || typeof versionLabel !== "string") {
        return res.status(400).json({ message: "Missing required fields: objectPath, fileName, versionLabel" });
      }
      if (!objectPath.startsWith("/objects/")) {
        return res.status(400).json({ message: "Invalid file path" });
      }
      const allowedExtensions = [".pdf", ".doc", ".docx", ".xls", ".xlsx", ".png", ".jpg", ".jpeg"];
      const ext = fileName.toLowerCase().slice(fileName.lastIndexOf("."));
      if (!allowedExtensions.includes(ext)) {
        return res.status(400).json({ message: "File type not allowed" });
      }
      if (fileSize && (typeof fileSize !== "number" || fileSize > 50 * 1024 * 1024)) {
        return res.status(400).json({ message: "File too large (max 50MB)" });
      }
      const items = await getComplianceOverview(ctx.schoolUserIds, ctx.schoolNames);
      const targetDoc = items.find(i => i.id === docId);
      if (!targetDoc) return res.status(404).json({ message: "Document not found in your network" });
      if (!ctx.schoolUserIds.includes(targetDoc.schoolUserId)) {
        return res.status(403).json({ message: "School not in your network" });
      }
      const version = await storage.createVaultDocumentVersion(targetDoc.schoolUserId, {
        documentId: docId,
        objectPath,
        fileName,
        fileSize: fileSize || 0,
        versionLabel,
        effectiveDate: effectiveDate || null,
        userId: targetDoc.schoolUserId,
        isCurrent: 1,
      });
      res.json(version);
    } catch (error) {
      console.error("HQ compliance upload error:", error);
      res.status(500).json({ message: "Failed to upload compliance document" });
    }
  });

  app.get("/api/hq/alerts", protectedRoute, async (req, res) => {
    try {
      const ctx = await getHqContext(req);
      if (!ctx) return res.status(403).json({ message: "Franchise not enabled" });
      const refresh = req.query.refresh === "true";
      if (refresh) {
        await generateAlerts(ctx.group.id, ctx.schoolUserIds, ctx.schoolNames);
      }
      const allAlerts = await db.select().from(hqAlerts)
        .where(eq(hqAlerts.franchiseGroupId, ctx.group.id))
        .orderBy(sql`${hqAlerts.createdAt} DESC`);
      const severityFilter = req.query.severity as string;
      const filtered = severityFilter ? allAlerts.filter(a => a.severity === severityFilter) : allAlerts;
      res.json(filtered);
    } catch (error) {
      console.error("HQ alerts error:", error);
      res.status(500).json({ message: "Failed to get alerts" });
    }
  });

  app.patch("/api/hq/alerts/:id/resolve", protectedRoute, async (req, res) => {
    try {
      const ctx = await getHqContext(req);
      if (!ctx) return res.status(403).json({ message: "Franchise not enabled" });
      const [alert] = await db.select().from(hqAlerts).where(eq(hqAlerts.id, req.params.id));
      if (!alert || alert.franchiseGroupId !== ctx.group.id) {
        return res.status(404).json({ message: "Alert not found" });
      }
      await db.update(hqAlerts).set({ resolvedAt: new Date().toISOString() }).where(eq(hqAlerts.id, req.params.id));
      res.json({ success: true });
    } catch (error) {
      console.error("HQ resolve alert error:", error);
      res.status(500).json({ message: "Failed to resolve alert" });
    }
  });

  app.post("/api/hq/tasks", protectedRoute, async (req, res) => {
    try {
      const ctx = await getHqContext(req);
      if (!ctx) return res.status(403).json({ message: "Franchise not enabled" });
      const { schoolUserId, title, priority, assignedTo, dueDate } = req.body;
      if (!schoolUserId || !title) return res.status(400).json({ message: "schoolUserId and title are required" });
      if (!ctx.schoolUserIds.includes(schoolUserId)) {
        return res.status(403).json({ message: "School not in your franchise group" });
      }
      const [task] = await db.insert(hqTasks).values({
        franchiseGroupId: ctx.group.id,
        schoolUserId,
        title,
        priority: priority || "medium",
        assignedTo: assignedTo || null,
        dueDate: dueDate || null,
      }).returning();
      res.json(task);
    } catch (error) {
      console.error("HQ create task error:", error);
      res.status(500).json({ message: "Failed to create task" });
    }
  });

  app.get("/api/hq/tasks", protectedRoute, async (req, res) => {
    try {
      const ctx = await getHqContext(req);
      if (!ctx) return res.status(403).json({ message: "Franchise not enabled" });
      const allTasks = await db.select().from(hqTasks)
        .where(eq(hqTasks.franchiseGroupId, ctx.group.id))
        .orderBy(sql`${hqTasks.createdAt} DESC`);
      res.json(allTasks);
    } catch (error) {
      console.error("HQ tasks error:", error);
      res.status(500).json({ message: "Failed to get tasks" });
    }
  });

  app.patch("/api/hq/tasks/:id", protectedRoute, async (req, res) => {
    try {
      const ctx = await getHqContext(req);
      if (!ctx) return res.status(403).json({ message: "Franchise not enabled" });
      const [task] = await db.select().from(hqTasks).where(eq(hqTasks.id, req.params.id));
      if (!task || task.franchiseGroupId !== ctx.group.id) {
        return res.status(404).json({ message: "Task not found" });
      }
      const { title, priority, assignedTo, dueDate, status } = req.body;
      const [updated] = await db.update(hqTasks).set({
        ...(title !== undefined && { title }),
        ...(priority !== undefined && { priority }),
        ...(assignedTo !== undefined && { assignedTo }),
        ...(dueDate !== undefined && { dueDate }),
        ...(status !== undefined && { status }),
        updatedAt: new Date().toISOString(),
      }).where(eq(hqTasks.id, req.params.id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("HQ update task error:", error);
      res.status(500).json({ message: "Failed to update task" });
    }
  });

  // ===== Global App Settings Routes =====
  
  // Get plan settings for all authenticated users (for UI feature gating)
  app.get("/api/plan-settings", protectedRoute, async (req, res) => {
    try {
      const appSettings = await storage.getAppSettings();
      const userId = getUserId(req);
      const tenantSettings = await storage.getTenantSettings(userId);
      
      // Get user's assigned plan (default to starter for new school owners)
      const userPlanSlug = (tenantSettings?.plan as string) || "starter";
      
      // Import plan helpers
      const { getEffectivePlan, isPlanEnabled } = await import("@shared/planPermissions");
      
      // Calculate effective plan based on global settings
      const effectivePlanSlug = getEffectivePlan(appSettings, userPlanSlug as "starter" | "pro" | "elite");
      
      // Get features from database for the effective plan
      let planFeatures: string[] = [];
      const dbPlan = await storage.getSubscriptionPlanBySlug(effectivePlanSlug);
      if (dbPlan) {
        planFeatures = dbPlan.features;
      } else {
        // Fallback to hardcoded starter features if no DB plan exists
        planFeatures = ["attendance.log", "belt_history.view", "belt_history.edit", "dashboard.basic"];
      }
      
      res.json({
        ...(appSettings || { starterPlanEnabled: 1, proPlanEnabled: 1, elitePlanEnabled: 1 }),
        userPlan: userPlanSlug,
        effectivePlan: effectivePlanSlug,
        features: planFeatures,
      });
    } catch (error) {
      console.error("Error fetching plan settings:", error);
      res.status(500).json({ message: "Failed to fetch plan settings" });
    }
  });

  // Get current app settings (for plan availability) - admin only
  app.get("/api/admin/app-settings", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const settings = await storage.getAppSettings();
      res.json(settings || { starterPlanEnabled: 1, proPlanEnabled: 1, elitePlanEnabled: 1 });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch app settings" });
    }
  });

  // Update app settings (for plan availability)
  app.patch("/api/admin/app-settings", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const currentUser = req.user as any;
      const { starterPlanEnabled, proPlanEnabled, elitePlanEnabled } = req.body;
      
      const updateData: any = {};
      if (starterPlanEnabled !== undefined) updateData.starterPlanEnabled = starterPlanEnabled ? 1 : 0;
      if (proPlanEnabled !== undefined) updateData.proPlanEnabled = proPlanEnabled ? 1 : 0;
      if (elitePlanEnabled !== undefined) updateData.elitePlanEnabled = elitePlanEnabled ? 1 : 0;
      
      const updated = await storage.updateAppSettings(currentUser.id, updateData);
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update app settings" });
    }
  });

  // ===== Subscription Plans Management (Super Admin) =====
  
  // Get all subscription plans with their features
  app.get("/api/admin/subscription-plans", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const plans = await storage.getSubscriptionPlans();
      res.json(plans);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch subscription plans" });
    }
  });

  // Get single subscription plan
  app.get("/api/admin/subscription-plans/:id", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const plan = await storage.getSubscriptionPlan(req.params.id);
      if (!plan) {
        return res.status(404).json({ message: "Plan not found" });
      }
      res.json(plan);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch subscription plan" });
    }
  });

  // Create new subscription plan
  app.post("/api/admin/subscription-plans", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const currentUser = req.user as any;
      const { name, slug, description, badgeLabel, badgeColor, isActive, isDefault, sortOrder, features, paymentLink, monthlyPrice, annualPrice, billingPeriod, displayBenefits } = req.body;
      
      if (!name || !slug) {
        return res.status(400).json({ message: "Name and slug are required" });
      }
      
      const plan = await storage.createSubscriptionPlan({
        name,
        slug,
        description,
        badgeLabel,
        badgeColor,
        displayBenefits: displayBenefits || null,
        paymentLink: paymentLink || null,
        monthlyPrice: monthlyPrice || null,
        annualPrice: annualPrice || null,
        billingPeriod: billingPeriod || "monthly",
        isActive: isActive ? 1 : 0,
        isDefault: isDefault ? 1 : 0,
        sortOrder,
        createdBy: currentUser.id,
      });
      
      if (features && Array.isArray(features)) {
        await storage.setPlanFeatures(plan.id, features);
      }
      
      const fullPlan = await storage.getSubscriptionPlan(plan.id);
      res.json(fullPlan);
    } catch (error) {
      console.error("Error creating subscription plan:", error);
      res.status(500).json({ message: "Failed to create subscription plan" });
    }
  });

  // Update subscription plan
  app.patch("/api/admin/subscription-plans/:id", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const { name, slug, description, badgeLabel, badgeColor, isActive, isDefault, sortOrder, features, paymentLink, monthlyPrice, annualPrice, billingPeriod, displayBenefits } = req.body;
      
      const updateData: any = {};
      if (name !== undefined) updateData.name = name;
      if (slug !== undefined) updateData.slug = slug;
      if (description !== undefined) updateData.description = description;
      if (badgeLabel !== undefined) updateData.badgeLabel = badgeLabel;
      if (badgeColor !== undefined) updateData.badgeColor = badgeColor;
      if (isActive !== undefined) updateData.isActive = isActive ? 1 : 0;
      if (isDefault !== undefined) updateData.isDefault = isDefault ? 1 : 0;
      if (sortOrder !== undefined) updateData.sortOrder = sortOrder;
      if (paymentLink !== undefined) updateData.paymentLink = paymentLink;
      if (monthlyPrice !== undefined) updateData.monthlyPrice = monthlyPrice;
      if (annualPrice !== undefined) updateData.annualPrice = annualPrice;
      if (billingPeriod !== undefined) updateData.billingPeriod = billingPeriod;
      if (displayBenefits !== undefined) updateData.displayBenefits = displayBenefits;
      
      await storage.updateSubscriptionPlan(req.params.id, updateData);
      
      if (features !== undefined && Array.isArray(features)) {
        await storage.setPlanFeatures(req.params.id, features);
      }
      
      const fullPlan = await storage.getSubscriptionPlan(req.params.id);
      res.json(fullPlan);
    } catch (error) {
      console.error("Error updating subscription plan:", error);
      res.status(500).json({ message: "Failed to update subscription plan" });
    }
  });

  // Delete subscription plan
  app.delete("/api/admin/subscription-plans/:id", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      await storage.deleteSubscriptionPlan(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete subscription plan" });
    }
  });

  // Toggle feature for a plan
  app.patch("/api/admin/subscription-plans/:id/features/:featureKey", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const { isEnabled } = req.body;
      const result = await storage.setPlanFeature(req.params.id, req.params.featureKey, isEnabled);
      res.json(result);
    } catch (error) {
      res.status(500).json({ message: "Failed to toggle plan feature" });
    }
  });

  // ===== Features Catalog Management (Super Admin) =====
  
  // Get all features
  app.get("/api/admin/features-catalog", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const features = await storage.getFeaturesCatalog();
      res.json(features);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch features catalog" });
    }
  });

  // Create new feature
  app.post("/api/admin/features-catalog", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const { featureKey, label, description, category, sortOrder } = req.body;
      
      if (!featureKey || !label) {
        return res.status(400).json({ message: "Feature key and label are required" });
      }
      
      const feature = await storage.createFeatureCatalogItem({
        featureKey,
        label,
        description,
        category,
        sortOrder,
      });
      res.json(feature);
    } catch (error) {
      res.status(500).json({ message: "Failed to create feature" });
    }
  });

  // Update feature
  app.patch("/api/admin/features-catalog/:id", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const { featureKey, label, description, category, sortOrder } = req.body;
      
      const updateData: any = {};
      if (featureKey !== undefined) updateData.featureKey = featureKey;
      if (label !== undefined) updateData.label = label;
      if (description !== undefined) updateData.description = description;
      if (category !== undefined) updateData.category = category;
      if (sortOrder !== undefined) updateData.sortOrder = sortOrder;
      
      const feature = await storage.updateFeatureCatalogItem(req.params.id, updateData);
      res.json(feature);
    } catch (error) {
      res.status(500).json({ message: "Failed to update feature" });
    }
  });

  // Delete feature
  app.delete("/api/admin/features-catalog/:id", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      await storage.deleteFeatureCatalogItem(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete feature" });
    }
  });

  // Seed plans and features (one-time setup)
  app.post("/api/admin/seed-plans", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      await storage.seedPlansAndFeatures();
      const plans = await storage.getSubscriptionPlans();
      res.json({ success: true, plans });
    } catch (error) {
      console.error("Error seeding plans:", error);
      res.status(500).json({ message: "Failed to seed plans and features" });
    }
  });

  // Sync features catalog only (add new features without affecting existing plans)
  app.post("/api/admin/sync-features", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      await storage.syncFeaturesCatalog();
      const catalog = await storage.getFeaturesCatalog();
      res.json({ success: true, featureCount: catalog.length, catalog });
    } catch (error) {
      console.error("Error syncing features:", error);
      res.status(500).json({ message: "Failed to sync features catalog" });
    }
  });

  // ===== Database Backup Endpoints (Super Admin) =====
  
  // Trigger manual backup
  app.post("/api/admin/backup", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const { execSync } = await import('child_process');
      console.log('Manual backup triggered by super admin');
      
      execSync('npx tsx scripts/backup-database.ts', {
        stdio: 'inherit',
        env: process.env,
      });
      
      res.json({ success: true, message: 'Backup completed successfully' });
    } catch (error) {
      console.error('Manual backup failed:', error);
      res.status(500).json({ message: 'Backup failed' });
    }
  });

  // List available backups
  app.get("/api/admin/backups", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const { ObjectStorageService } = await import('./replit_integrations/object_storage/objectStorage');
      const objectStorage = new ObjectStorageService();
      const privateDir = objectStorage.getPrivateObjectDir();
      
      const bucketMatch = privateDir.match(/^\/([^/]+)\//);
      if (!bucketMatch) {
        return res.status(500).json({ message: 'Could not determine bucket ID' });
      }
      
      const { objectStorageClient } = await import('./replit_integrations/object_storage/objectStorage');
      const bucket = objectStorageClient.bucket(bucketMatch[1]);
      const [files] = await bucket.getFiles({ prefix: '.private/backups' });
      
      const backups = await Promise.all(files.map(async (file: any) => {
        const [metadata] = await file.getMetadata();
        return {
          name: file.name.split('/').pop(),
          path: file.name,
          size: metadata.size,
          createdAt: metadata.timeCreated,
        };
      }));
      
      backups.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      
      res.json(backups);
    } catch (error) {
      console.error('Failed to list backups:', error);
      res.status(500).json({ message: 'Failed to list backups' });
    }
  });

  // ===== Super Admin: School Features Management =====
  
  // Get all features for a specific school
  app.get("/api/super-admin/schools/:schoolId/features", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const schoolId = req.params.schoolId;
      const features = await storage.getSchoolFeatures(schoolId);
      res.json(features);
    } catch (error) {
      console.error("Error fetching school features:", error);
      res.status(500).json({ message: "Failed to fetch school features" });
    }
  });

  // Update a school feature toggle
  app.put("/api/super-admin/schools/:schoolId/features", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const schoolId = req.params.schoolId;
      const currentUser = req.user as any;
      const { feature_key, enabled } = req.body;
      
      if (!feature_key) {
        return res.status(400).json({ message: "feature_key is required" });
      }
      
      if (typeof enabled !== 'boolean') {
        return res.status(400).json({ message: "enabled must be a boolean" });
      }
      
      const updated = await storage.updateSchoolFeature(
        schoolId, 
        feature_key, 
        enabled, 
        currentUser?.claims?.sub || currentUser?.id
      );
      
      res.json(updated);
    } catch (error) {
      console.error("Error updating school feature:", error);
      res.status(500).json({ message: "Failed to update school feature" });
    }
  });

  // ===== Owner Operating System (OOS) Routes =====
  
  // Middleware to check if OOS is enabled for the tenant
  const requireOosEnabled = async (req: any, res: any, next: any) => {
    const userId = getUserId(req);
    const settings = await storage.getTenantSettings(userId);
    if (!settings || settings.oosEnabled !== 1) {
      return res.status(403).json({ message: "OOS is not enabled for this account" });
    }
    (req as any).oosSettings = settings;
    next();
  };

  // Get tenant OOS settings (for current user)
  app.get("/api/oos/settings", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      let settings = await storage.getTenantSettings(userId);
      if (!settings) {
        settings = await storage.createOrUpdateTenantSettings(userId, {});
      }
      res.json(settings);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch OOS settings" });
    }
  });

  // Admin: Get all tenant settings with OOS info
  app.get("/api/admin/oos/tenants", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const tenants = await storage.getAllTenants();
      const allSettings = await storage.getAllTenantSettings();
      
      const settingsMap = new Map(allSettings.map(s => [s.userId, s]));
      
      const tenantsWithOos = tenants.map(tenant => ({
        ...tenant,
        oosSettings: settingsMap.get(tenant.id) || null,
      }));
      
      res.json(tenantsWithOos);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch tenant OOS settings" });
    }
  });

  // Admin: Update tenant OOS settings
  app.patch("/api/admin/oos/tenants/:id", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const targetUserId = req.params.id;
      const currentUser = req.user as any;
      const { oosEnabled, oosLevel, oosThresholdProfile, oosDailyDigestEnabled } = req.body;
      
      const updateData: any = {};
      
      if (oosEnabled !== undefined) {
        updateData.oosEnabled = oosEnabled ? 1 : 0;
        if (oosEnabled) {
          updateData.oosEnabledAt = new Date().toISOString();
          updateData.oosEnabledBy = currentUser.id;
        }
      }
      if (oosLevel !== undefined) updateData.oosLevel = oosLevel;
      if (oosThresholdProfile !== undefined) updateData.oosThresholdProfile = oosThresholdProfile;
      if (oosDailyDigestEnabled !== undefined) updateData.oosDailyDigestEnabled = oosDailyDigestEnabled ? 1 : 0;
      
      const settings = await storage.updateTenantOosSettings(targetUserId, updateData);
      res.json(settings);
    } catch (error) {
      res.status(500).json({ message: "Failed to update tenant OOS settings" });
    }
  });

  // Admin: Engagement Scores for all schools
  app.get("/api/admin/engagement/scores", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const { getEngagementScore, getActivitySummary, getOnboardingCompletion, getLastKeyActionDate } = await import("./engagementScoring");
      const tenants = await storage.getAllTenants();
      const allSettings = await storage.getAllTenantSettings();
      const settingsMap = new Map(allSettings.map(s => [s.userId, s]));

      const results = await Promise.all(tenants.map(async (tenant) => {
        const engagement = await getEngagementScore(tenant.id, tenant.lastLoginAt);
        const activity = await getActivitySummary(tenant.id, 7);
        const onboarding = await getOnboardingCompletion(tenant.id);
        const lastKeyAction = await getLastKeyActionDate(tenant.id);
        const settings = settingsMap.get(tenant.id);

        const daysSinceLogin = tenant.lastLoginAt ? Math.max(0, Math.floor((Date.now() - new Date(tenant.lastLoginAt).getTime()) / 86400000)) : null;
        const daysSinceKeyAction = lastKeyAction ? Math.max(0, Math.floor((Date.now() - new Date(lastKeyAction).getTime()) / 86400000)) : null;

        return {
          schoolId: tenant.id,
          schoolName: tenant.schoolName || tenant.name || "Unnamed School",
          email: tenant.email,
          plan: settings?.plan || null,
          lastLoginAt: tenant.lastLoginAt,
          daysSinceLogin,
          daysSinceKeyAction,
          score: engagement.score,
          status: engagement.status,
          onboardingPct: onboarding.percentage,
          activitySummary: activity,
          topMissingStep: onboarding.missingSteps.length > 0 ? onboarding.missingSteps[0].label : null,
        };
      }));

      res.json(results);
    } catch (error) {
      console.error("Failed to fetch engagement scores:", error);
      res.status(500).json({ message: "Failed to fetch engagement scores" });
    }
  });

  // Admin: Engagement Detail for a single school
  app.get("/api/admin/engagement/:schoolId", protectedRoute, requireSuperadmin, async (req, res) => {
    try {
      const { getEngagementScore, getOnboardingCompletion, getActivitySummary, getEngagementHistory, getEventBreakdown, getSuggestedActions, getLastKeyActionDate } = await import("./engagementScoring");
      const schoolId = req.params.schoolId;
      const tenant = await storage.getTenantById(schoolId);
      if (!tenant) return res.status(404).json({ message: "School not found" });

      const engagement = await getEngagementScore(schoolId, tenant.lastLoginAt);
      const onboarding = await getOnboardingCompletion(schoolId);
      const activity = await getActivitySummary(schoolId, 14);
      const history = await getEngagementHistory(schoolId, 30);
      const eventBreakdown = await getEventBreakdown(schoolId, 14);
      const lastKeyAction = await getLastKeyActionDate(schoolId);

      const daysSinceLogin = tenant.lastLoginAt ? Math.max(0, Math.floor((Date.now() - new Date(tenant.lastLoginAt).getTime()) / 86400000)) : null;
      const daysSinceKeyAction = lastKeyAction ? Math.max(0, Math.floor((Date.now() - new Date(lastKeyAction).getTime()) / 86400000)) : null;

      const suggestedActions = getSuggestedActions(engagement, onboarding, activity, daysSinceLogin, daysSinceKeyAction);

      res.json({
        schoolId,
        schoolName: tenant.schoolName || tenant.name || "Unnamed School",
        score: engagement.score,
        status: engagement.status,
        factors: engagement.factors,
        daysSinceLogin,
        daysSinceKeyAction,
        onboarding: {
          completedSteps: onboarding.completedSteps,
          totalSteps: onboarding.totalSteps,
          percentage: onboarding.percentage,
          missingSteps: onboarding.missingSteps,
        },
        activitySummary: activity,
        history,
        eventBreakdown,
        suggestedActions,
      });
    } catch (error) {
      console.error("Failed to fetch engagement detail:", error);
      res.status(500).json({ message: "Failed to fetch engagement detail" });
    }
  });

  // OOS Insights
  app.get("/api/oos/insights", protectedRoute, requireOosEnabled, async (req, res) => {
    try {
      const userId = getUserId(req);
      const status = req.query.status as string | undefined;
      const insights = await storage.getOosInsights(userId, status);
      res.json(insights);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch insights" });
    }
  });

  app.post("/api/oos/insights/generate", protectedRoute, requireOosEnabled, async (req, res) => {
    try {
      const userId = getUserId(req);
      const settings = (req as any).oosSettings;
      const { generateAndSaveInsights } = await import("./oos/decision-engine");
      const insights = await generateAndSaveInsights(userId, settings.oosThresholdProfile || 'small');
      res.json(insights);
    } catch (error) {
      console.error("Failed to generate insights:", error);
      res.status(500).json({ message: "Failed to generate insights" });
    }
  });

  app.patch("/api/oos/insights/:id/snooze", protectedRoute, requireOosEnabled, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { snoozedUntil } = req.body;
      const defaultSnooze = new Date();
      defaultSnooze.setDate(defaultSnooze.getDate() + 7);
      const insight = await storage.snoozeOosInsight(
        userId, 
        req.params.id, 
        snoozedUntil || defaultSnooze.toISOString()
      );
      res.json(insight);
    } catch (error) {
      res.status(500).json({ message: "Failed to snooze insight" });
    }
  });

  app.patch("/api/oos/insights/:id/resolve", protectedRoute, requireOosEnabled, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { notes } = req.body;
      const insight = await storage.resolveOosInsight(userId, req.params.id, notes);
      res.json(insight);
    } catch (error) {
      res.status(500).json({ message: "Failed to resolve insight" });
    }
  });

  // OOS Tasks
  app.get("/api/oos/tasks", protectedRoute, requireOosEnabled, async (req, res) => {
    try {
      const userId = getUserId(req);
      const status = req.query.status as string | undefined;
      const tasks = await storage.getOosTasks(userId, status);
      res.json(tasks);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch tasks" });
    }
  });

  app.post("/api/oos/tasks", protectedRoute, requireOosEnabled, async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      
      const defaultDueDate = new Date();
      defaultDueDate.setDate(defaultDueDate.getDate() + 2);
      
      const task = await storage.createOosTask(userId, {
        ...body,
        dueDate: body.dueDate || defaultDueDate.toISOString().split('T')[0],
      });
      res.status(201).json(task);
    } catch (error) {
      res.status(500).json({ message: "Failed to create task" });
    }
  });

  app.patch("/api/oos/tasks/:id", protectedRoute, requireOosEnabled, async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const task = await storage.updateOosTask(userId, req.params.id, body);
      res.json(task);
    } catch (error) {
      res.status(500).json({ message: "Failed to update task" });
    }
  });

  app.patch("/api/oos/tasks/:id/complete", protectedRoute, requireOosEnabled, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { notes } = req.body;
      const task = await storage.completeOosTask(userId, req.params.id, notes);
      res.json(task);
    } catch (error) {
      res.status(500).json({ message: "Failed to complete task" });
    }
  });

  app.delete("/api/oos/tasks/:id", protectedRoute, requireOosEnabled, async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteOosTask(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete task" });
    }
  });

  // OOS Playbooks
  app.get("/api/oos/playbooks", protectedRoute, requireOosEnabled, async (req, res) => {
    try {
      const userId = getUserId(req);
      const playbooks = await storage.getOosPlaybooks(userId);
      res.json(playbooks);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch playbooks" });
    }
  });

  app.get("/api/oos/playbooks/:id", protectedRoute, requireOosEnabled, async (req, res) => {
    try {
      const playbook = await storage.getOosPlaybook(req.params.id);
      if (!playbook) {
        return res.status(404).json({ message: "Playbook not found" });
      }
      res.json(playbook);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch playbook" });
    }
  });

  // OOS Weekly Scorecard
  app.get("/api/oos/scorecard", protectedRoute, requireOosEnabled, async (req, res) => {
    try {
      const userId = getUserId(req);
      let scorecard = await storage.getLatestOosWeeklyScorecard(userId);
      
      if (!scorecard) {
        const { generateWeeklyScorecard } = await import("./oos/decision-engine");
        scorecard = await generateWeeklyScorecard(userId);
      }
      
      res.json(scorecard);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch scorecard" });
    }
  });

  app.post("/api/oos/scorecard/generate", protectedRoute, requireOosEnabled, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { generateWeeklyScorecard } = await import("./oos/decision-engine");
      const scorecard = await generateWeeklyScorecard(userId);
      res.json(scorecard);
    } catch (error) {
      res.status(500).json({ message: "Failed to generate scorecard" });
    }
  });

  // ===== Parent Portal Routes =====
  
  // Parents CRUD (for school owners/staff)
  app.get("/api/parents", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const parents = await storage.getParents(userId);
      // Don't send passwords to client
      const safeParents = parents.map(({ password, ...rest }) => rest);
      res.json(safeParents);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch parents" });
    }
  });

  app.get("/api/parents/:id", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const parent = await storage.getParent(userId, req.params.id);
      if (!parent) {
        return res.status(404).json({ message: "Parent not found" });
      }
      const { password, ...safeParent } = parent;
      res.json(safeParent);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch parent" });
    }
  });

  app.post("/api/parents", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      
      // Check if parent with this email already exists
      const existing = await storage.getParentByEmail(userId, body.email);
      if (existing) {
        return res.status(400).json({ message: "A parent with this email already exists" });
      }
      
      // Hash the password
      const hashedPassword = await bcrypt.hash(body.password, 10);
      const data = insertParentSchema.omit({ userId: true }).parse({ ...body, password: hashedPassword });
      
      const parent = await storage.createParent(userId, data);
      const { password, ...safeParent } = parent;
      res.status(201).json(safeParent);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid parent data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create parent" });
    }
  });

  app.patch("/api/parents/:id", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      
      // If password is being updated, hash it
      if (body.password) {
        body.password = await bcrypt.hash(body.password, 10);
      }
      
      const parent = await storage.updateParent(userId, req.params.id, body);
      const { password, ...safeParent } = parent;
      res.json(safeParent);
    } catch (error) {
      res.status(500).json({ message: "Failed to update parent" });
    }
  });

  app.delete("/api/parents/:id", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteParent(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete parent" });
    }
  });

  // Parent-Student linking
  app.get("/api/parents/:id/students", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const links = await storage.getParentStudents(userId, req.params.id);
      res.json(links);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch parent's students" });
    }
  });

  app.post("/api/parents/:id/students", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { studentId, relationship } = req.body;
      
      if (!studentId) {
        return res.status(400).json({ message: "studentId is required" });
      }
      
      const link = await storage.linkParentStudent(userId, {
        parentId: req.params.id,
        studentId,
        relationship: relationship || 'parent'
      });
      res.status(201).json(link);
    } catch (error) {
      res.status(500).json({ message: "Failed to link student to parent" });
    }
  });

  app.delete("/api/parents/:parentId/students/:studentId", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.unlinkParentStudent(userId, req.params.parentId, req.params.studentId);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to unlink student from parent" });
    }
  });

  // Get parents linked to a specific student
  app.get("/api/students/:id/parents", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const links = await storage.getStudentParents(userId, req.params.id);
      res.json(links);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch student's parents" });
    }
  });

  // ===== Announcements Routes =====
  
  app.get("/api/announcements", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const announcements = await storage.getAnnouncements(userId);
      res.json(announcements);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch announcements" });
    }
  });

  // Manual trigger to publish scheduled announcements
  app.post("/api/announcements/publish-scheduled", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      // Get all announcements to debug
      const allAnnouncements = await storage.getAnnouncements(userId);
      const now = new Date();
      
      const debugInfo = allAnnouncements.map(a => ({
        title: a.title,
        isPublished: a.isPublished,
        publishedAt: a.publishedAt,
        parsedDate: a.publishedAt ? new Date(a.publishedAt).toISOString() : null,
        isPastDue: a.publishedAt ? new Date(a.publishedAt) <= now : false,
        shouldPublish: a.isPublished === 0 && a.publishedAt && new Date(a.publishedAt) <= now
      }));
      
      console.log("Announcement debug info:", JSON.stringify(debugInfo, null, 2));
      console.log("Current time:", now.toISOString());
      
      const count = await storage.publishScheduledAnnouncements();
      res.json({ 
        message: `Published ${count} scheduled announcement(s)`, 
        count,
        debug: debugInfo,
        currentTime: now.toISOString()
      });
    } catch (error: any) {
      console.error("Error publishing scheduled announcements:", error);
      res.status(500).json({ message: "Failed to publish scheduled announcements", error: error?.message });
    }
  });

  app.get("/api/announcements/:id", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const announcement = await storage.getAnnouncement(userId, req.params.id);
      if (!announcement) {
        return res.status(404).json({ message: "Announcement not found" });
      }
      res.json(announcement);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch announcement" });
    }
  });

  app.post("/api/announcements", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertAnnouncementSchema.omit({ userId: true }).parse(body);
      const announcement = await storage.createAnnouncement(userId, data);
      try { await trackEvent(userId, userId, EVENT_TYPES.CREATE_ANNOUNCEMENT); } catch {}
      res.status(201).json(announcement);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid announcement data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create announcement" });
    }
  });

  app.patch("/api/announcements/:id", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const announcement = await storage.updateAnnouncement(userId, req.params.id, body);
      res.json(announcement);
    } catch (error) {
      res.status(500).json({ message: "Failed to update announcement" });
    }
  });

  app.delete("/api/announcements/:id", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteAnnouncement(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete announcement" });
    }
  });

  // ===== Parent External Links =====
  app.get("/api/parent-external-links", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const links = await storage.getParentExternalLinks(userId);
      res.json(links);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch parent external links" });
    }
  });

  app.post("/api/parent-external-links", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const link = await storage.createParentExternalLink(userId, body);
      res.status(201).json(link);
    } catch (error) {
      res.status(500).json({ message: "Failed to create parent external link" });
    }
  });

  app.patch("/api/parent-external-links/:id", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const link = await storage.updateParentExternalLink(userId, req.params.id, body);
      res.json(link);
    } catch (error) {
      res.status(500).json({ message: "Failed to update parent external link" });
    }
  });

  app.delete("/api/parent-external-links/:id", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteParentExternalLink(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete parent external link" });
    }
  });

  // ===== Parent Portal Authentication =====
  // Separate login endpoint for parents (different from staff/owner login)
  app.post("/api/parent-portal/login", async (req, res) => {
    try {
      const { email, schoolId } = req.body;
      
      if (!email || !schoolId) {
        return res.status(400).json({ message: "Email and schoolId are required" });
      }
      
      // Find parent by email and schoolId (userId)
      const parent = await storage.getParentByEmail(schoolId, email);
      
      if (!parent) {
        return res.status(401).json({ message: "Invalid email or school" });
      }
      
      const isValidPassword = await bcrypt.compare(req.body.password, parent.password);
      
      if (!isValidPassword) {
        return res.status(401).json({ message: "Invalid email or password" });
      }
      
      if (parent.status === 'inactive') {
        return res.status(403).json({ message: "Account is inactive" });
      }
      
      // Update last login
      await storage.updateParentLastLogin(schoolId, parent.id);
      
      // Get linked students
      const studentLinks = await storage.getParentStudents(schoolId, parent.id);
      const studentIds = studentLinks.map(link => link.studentId);
      
      // Return parent info and session token
      const { password, ...safeParent } = parent;
      res.json({
        parent: safeParent,
        studentIds,
        schoolId,
        token: Buffer.from(JSON.stringify({ parentId: parent.id, schoolId })).toString('base64')
      });
    } catch (error) {
      console.error("Parent login error:", error);
      res.status(500).json({ message: "Login failed" });
    }
  });

  // Parent portal middleware to verify parent token
  const verifyParentToken = async (req: any, res: any, next: any) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    
    try {
      const token = authHeader.split(' ')[1];
      const decoded = JSON.parse(Buffer.from(token, 'base64').toString());
      
      if (!decoded.parentId || !decoded.schoolId) {
        return res.status(401).json({ message: "Invalid token" });
      }
      
      const parent = await storage.getParent(decoded.schoolId, decoded.parentId);
      if (!parent || parent.status === 'inactive') {
        return res.status(401).json({ message: "Invalid or inactive account" });
      }
      
      req.parentUser = { ...parent, schoolId: decoded.schoolId };
      next();
    } catch (error) {
      return res.status(401).json({ message: "Invalid token" });
    }
  };

  // Parent portal - get my children's info
  app.get("/api/parent-portal/children", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      
      console.log("Parent portal children request:", { schoolId, parentId });
      
      // Get linked students
      const links = await storage.getParentStudents(schoolId, parentId);
      console.log("Found parent-student links:", links.length, JSON.stringify(links));
      const studentIds = links.map(l => l.studentId);
      
      // Fetch each student's data
      const studentData = await Promise.all(
        studentIds.map(async (studentId) => {
          const student = await storage.getStudent(schoolId, studentId);
          if (!student) return null;
          
          // Get attendance records
          const attendance = await storage.getAttendanceByStudent(schoolId, studentId);
          
          // Get student awards
          const awards = await storage.getStudentAwards(schoolId, studentId);
          
          // Get belt ranks for context
          const beltRanks = await storage.getBeltRanks(schoolId);
          
          return {
            student,
            attendance: attendance.slice(0, 50), // Last 50 attendance records
            awards: awards.slice(0, 20), // Last 20 awards
            beltRanks
          };
        })
      );
      
      res.json(studentData.filter(Boolean));
    } catch (error) {
      console.error("Error fetching children data:", error);
      res.status(500).json({ message: "Failed to fetch children data" });
    }
  });

  // Parent portal - get announcements
  app.get("/api/parent-portal/announcements", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId } = req.parentUser;
      const announcements = await storage.getPublishedAnnouncements(schoolId);
      
      // Filter by expiry date
      const now = new Date().toISOString();
      const activeAnnouncements = announcements.filter(a => {
        if (a.expiresAt && a.expiresAt < now) return false;
        if (a.publishedAt && a.publishedAt > now) return false;
        return true;
      });
      
      res.json(activeAnnouncements);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch announcements" });
    }
  });

  // Parent portal - get school profile
  app.get("/api/parent-portal/school", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId } = req.parentUser;
      const profile = await storage.getSchoolProfile(schoolId);
      res.json(profile);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch school info" });
    }
  });

  // Parent portal - get external links
  app.get("/api/parent-portal/links", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId } = req.parentUser;
      const links = await storage.getActiveParentExternalLinks(schoolId);
      res.json(links);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch external links" });
    }
  });

  // Parent portal - get training assignments for a student
  app.get("/api/parent-portal/training/:studentId", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      const { studentId } = req.params;
      
      // Verify parent has access to this student
      const links = await storage.getParentStudents(schoolId, parentId);
      const hasAccess = links.some(l => l.studentId === studentId);
      
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      // Get training assignments for this student
      const assignments = await storage.getStudentTrainingAssignments(schoolId, studentId);
      
      // Get training items for each assignment
      const trainingItems = await storage.getTrainingItems(schoolId);
      
      // Enrich assignments with training item details
      const enrichedAssignments = assignments.map(assignment => {
        const item = trainingItems.find(t => t.id === assignment.trainingItemId);
        return {
          ...assignment,
          trainingItem: item || null
        };
      });
      
      res.json(enrichedAssignments);
    } catch (error) {
      console.error("Error fetching training assignments:", error);
      res.status(500).json({ message: "Failed to fetch training assignments" });
    }
  });

  // Parent portal - mark training as viewed
  app.post("/api/parent-portal/training/:assignmentId/viewed", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      const { assignmentId } = req.params;
      
      // Get the assignment first
      const assignment = await storage.getTrainingAssignment(schoolId, assignmentId);
      if (!assignment) {
        return res.status(404).json({ message: "Assignment not found" });
      }
      
      // Verify parent has access to this student
      const links = await storage.getParentStudents(schoolId, parentId);
      const hasAccess = links.some(l => l.studentId === assignment.studentId);
      
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      // Only update if not already viewed or completed
      if (assignment.status === "assigned") {
        const updated = await storage.markTrainingViewed(schoolId, assignmentId);
        res.json(updated);
      } else {
        res.json(assignment);
      }
    } catch (error) {
      console.error("Error marking training viewed:", error);
      res.status(500).json({ message: "Failed to update training status" });
    }
  });

  // Parent portal - mark training as completed
  app.post("/api/parent-portal/training/:assignmentId/completed", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      const { assignmentId } = req.params;
      
      // Get the assignment first
      const assignment = await storage.getTrainingAssignment(schoolId, assignmentId);
      if (!assignment) {
        return res.status(404).json({ message: "Assignment not found" });
      }
      
      // Verify parent has access to this student
      const links = await storage.getParentStudents(schoolId, parentId);
      const hasAccess = links.some(l => l.studentId === assignment.studentId);
      
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const updated = await storage.markTrainingCompleted(schoolId, assignmentId);
      res.json(updated);
    } catch (error) {
      console.error("Error marking training completed:", error);
      res.status(500).json({ message: "Failed to update training status" });
    }
  });

  // Parent portal - get leadership documents for a student
  app.get("/api/parent-portal/documents/:studentId", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      const { studentId } = req.params;
      
      // Verify parent has access to this student
      const links = await storage.getParentStudents(schoolId, parentId);
      const hasAccess = links.some(l => l.studentId === studentId);
      
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      // Check if student is a leadership member (using getStudentLeadership which searches by studentId)
      const member = await storage.getStudentLeadership(schoolId, studentId);
      console.log("Leadership member check:", { schoolId, studentId, member: member ? { id: member.id, status: member.status } : null });
      
      if (!member || member.status !== 'active') {
        // Student is not a leadership member, return empty array
        console.log("Student is not an active leadership member");
        return res.json([]);
      }
      
      // Get leadership documents for this school
      const allDocuments = await storage.getLeadershipDocuments(schoolId);
      console.log("All documents for school:", allDocuments.length);
      
      // Filter by access level - leadership members can only see 'leadership' access level
      // (mentors and all_staff access levels are for staff members only)
      const accessibleDocs = allDocuments.filter(doc => doc.accessLevel === 'leadership');
      console.log("Documents with leadership access:", accessibleDocs.length);
      
      // Return all accessible documents (level filtering removed as leadershipMembers doesn't have levelId)
      res.json(accessibleDocs);
    } catch (error) {
      console.error("Error fetching leadership documents:", error);
      res.status(500).json({ message: "Failed to fetch leadership documents" });
    }
  });

  // Parent portal - download leadership document
  app.get("/api/parent-portal/documents/:studentId/:documentId/download", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      const { studentId, documentId } = req.params;
      
      // Verify parent has access to this student
      const links = await storage.getParentStudents(schoolId, parentId);
      const hasAccess = links.some(l => l.studentId === studentId);
      
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      // Check if student is a leadership member (using getStudentLeadership which searches by studentId)
      const member = await storage.getStudentLeadership(schoolId, studentId);
      if (!member || member.status !== 'active') {
        return res.status(403).json({ message: "Access denied - not a leadership member" });
      }
      
      // Get the document
      const doc = await storage.getLeadershipDocument(schoolId, documentId);
      if (!doc) {
        return res.status(404).json({ message: "Document not found" });
      }
      
      // Check access level - leadership members can only access 'leadership' level docs
      if (doc.accessLevel !== 'leadership') {
        return res.status(403).json({ message: "Access denied - insufficient access level" });
      }
      
      // Stream the file directly from object storage
      const { objectStorageClient, ObjectStorageService, ObjectNotFoundError } = await import('./replit_integrations/object_storage/objectStorage');
      const objectService = new ObjectStorageService();
      
      try {
        // Normalize the path to handle both new (/objects/...) and legacy (https://...) paths
        const normalizedPath = objectService.normalizeObjectEntityPath(doc.filePath);
        
        let file;
        if (normalizedPath.startsWith('/objects/')) {
          // New format - use getObjectEntityFile
          file = await objectService.getObjectEntityFile(normalizedPath);
        } else {
          // Legacy or direct path - access bucket directly
          const bucket = objectStorageClient.bucket(process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID!);
          const objectPath = normalizedPath.startsWith('/') ? normalizedPath.slice(1) : normalizedPath;
          file = bucket.file(objectPath);
          
          const [exists] = await file.exists();
          if (!exists) {
            throw new ObjectNotFoundError();
          }
        }
        
        // Set download headers
        res.setHeader('Content-Disposition', `attachment; filename="${doc.fileName}"`);
        
        // Stream the file to the response
        await objectService.downloadObject(file, res);
      } catch (err) {
        if (err instanceof ObjectNotFoundError) {
          return res.status(404).json({ message: "File not found in storage" });
        }
        throw err;
      }
    } catch (error) {
      console.error("Error downloading leadership document:", error);
      res.status(500).json({ message: "Failed to download document" });
    }
  });

  // Parent portal - get student uploads
  app.get("/api/parent-portal/uploads/:studentId", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      const { studentId } = req.params;
      
      console.log("Fetching uploads for student:", { schoolId, parentId, studentId });
      
      // Verify parent has access to this student
      const links = await storage.getParentStudents(schoolId, parentId);
      const hasAccess = links.some(l => l.studentId === studentId);
      
      if (!hasAccess) {
        console.log("Access denied for parent upload fetch");
        return res.status(403).json({ message: "Access denied" });
      }
      
      const uploads = await storage.getStudentUploads(schoolId, studentId);
      console.log("Found uploads:", uploads.length, "for student:", studentId);
      res.json(uploads);
    } catch (error: any) {
      console.error("Error fetching student uploads:", error);
      res.status(500).json({ message: "Failed to fetch uploads", error: error?.message || String(error) });
    }
  });

  // Parent portal - create student upload metadata
  app.post("/api/parent-portal/uploads/:studentId", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      const { studentId } = req.params;
      
      console.log("Creating student upload:", { schoolId, parentId, studentId, body: req.body });
      
      // Verify parent has access to this student
      const links = await storage.getParentStudents(schoolId, parentId);
      const hasAccess = links.some(l => l.studentId === studentId);
      
      if (!hasAccess) {
        console.log("Access denied for parent upload");
        return res.status(403).json({ message: "Access denied" });
      }
      
      const { title, description, category, fileName, filePath, fileSize, mimeType } = req.body;
      
      if (!title || !category || !fileName || !filePath) {
        console.log("Missing required fields:", { title, category, fileName, filePath });
        return res.status(400).json({ message: "Missing required fields" });
      }
      
      const upload = await storage.createStudentUpload(schoolId, {
        studentId,
        title,
        description: description || null,
        category,
        fileName,
        filePath,
        fileSize: fileSize || null,
        mimeType: mimeType || null,
        uploadedBy: parentId,
        uploadedByType: 'parent',
      });
      
      res.json(upload);
    } catch (error) {
      console.error("Error creating student upload:", error);
      res.status(500).json({ message: "Failed to create upload" });
    }
  });

  // Parent portal - delete student upload
  app.delete("/api/parent-portal/uploads/:studentId/:uploadId", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      const { studentId, uploadId } = req.params;
      
      // Verify parent has access to this student
      const links = await storage.getParentStudents(schoolId, parentId);
      const hasAccess = links.some(l => l.studentId === studentId);
      
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      // Verify the upload exists and belongs to this student
      const upload = await storage.getStudentUpload(schoolId, uploadId);
      if (!upload || upload.studentId !== studentId) {
        return res.status(404).json({ message: "Upload not found" });
      }
      
      // Delete from object storage
      try {
        const { objectStorageClient } = await import('./replit_integrations/object_storage/objectStorage');
        const bucket = objectStorageClient.bucket(process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID!);
        const file = bucket.file(upload.filePath);
        await file.delete();
      } catch (e) {
        console.error("Error deleting file from storage:", e);
      }
      
      await storage.deleteStudentUpload(schoolId, uploadId);
      res.json({ message: "Upload deleted" });
    } catch (error) {
      console.error("Error deleting student upload:", error);
      res.status(500).json({ message: "Failed to delete upload" });
    }
  });

  // Parent portal - get signed upload URL
  app.post("/api/parent-portal/uploads/:studentId/signed-url", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      const { studentId } = req.params;
      
      console.log("Getting signed upload URL:", { schoolId, parentId, studentId, body: req.body });
      
      // Verify parent has access to this student
      const links = await storage.getParentStudents(schoolId, parentId);
      const hasAccess = links.some(l => l.studentId === studentId);
      
      if (!hasAccess) {
        console.log("Access denied for signed URL");
        return res.status(403).json({ message: "Access denied" });
      }
      
      const { fileName, contentType } = req.body;
      
      if (!fileName || !contentType) {
        return res.status(400).json({ message: "fileName and contentType are required" });
      }
      
      // Use the ObjectStorageService to get a proper signed URL
      const { ObjectStorageService } = await import('./replit_integrations/object_storage/objectStorage');
      const objectStorage = new ObjectStorageService();
      const uploadURL = await objectStorage.getObjectEntityUploadURL();
      const objectPath = objectStorage.normalizeObjectEntityPath(uploadURL);
      
      res.json({ signedUrl: uploadURL, filePath: objectPath });
    } catch (error) {
      console.error("Error generating signed upload URL:", error);
      res.status(500).json({ message: "Failed to generate upload URL" });
    }
  });

  // Parent portal - download student upload
  app.get("/api/parent-portal/uploads/:studentId/:uploadId/download", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      const { studentId, uploadId } = req.params;
      
      // Verify parent has access to this student
      const links = await storage.getParentStudents(schoolId, parentId);
      const hasAccess = links.some(l => l.studentId === studentId);
      
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const upload = await storage.getStudentUpload(schoolId, uploadId);
      if (!upload || upload.studentId !== studentId) {
        return res.status(404).json({ message: "Upload not found" });
      }
      
      // Stream the file directly from object storage
      const { ObjectStorageService } = await import('./replit_integrations/object_storage/objectStorage');
      const objectService = new ObjectStorageService();
      
      try {
        // Get the file using the object entity path
        const file = await objectService.getObjectEntityFile(upload.filePath);
        
        // Set download headers
        res.setHeader('Content-Disposition', `attachment; filename="${upload.fileName}"`);
        
        // Stream the file to the response
        await objectService.downloadObject(file, res);
      } catch (fileError: any) {
        if (fileError.name === 'ObjectNotFoundError') {
          return res.status(404).json({ message: "File not found in storage" });
        }
        throw fileError;
      }
    } catch (error) {
      console.error("Error downloading upload:", error);
      res.status(500).json({ message: "Failed to download file" });
    }
  });

  // ==========================================
  // Parent Portal - Badges and Leaderboard (Gamification)
  // ==========================================

  // Get badges earned by a student
  app.get("/api/parent-portal/badges/:studentId", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      const { studentId } = req.params;
      
      // Verify parent has access to this student
      const links = await storage.getParentStudents(schoolId, parentId);
      const hasAccess = links.some(l => l.studentId === studentId);
      
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const studentBadgesList = await storage.getStudentBadges(schoolId, studentId);
      const allBadges = await storage.getBadges(schoolId);
      
      // Enrich student badges with full badge details
      const enrichedBadges = studentBadgesList.map(sb => {
        const badgeDetails = allBadges.find(b => b.id === sb.badgeId);
        return {
          ...sb,
          iconName: badgeDetails?.iconName || 'award',
          iconColor: badgeDetails?.iconColor || '#FFD700',
          badgeType: badgeDetails?.badgeType || 'achievement',
          description: badgeDetails?.description || '',
          pointsValue: badgeDetails?.pointsValue || 0,
        };
      });
      
      res.json(enrichedBadges);
    } catch (error) {
      console.error("Error fetching student badges:", error);
      res.status(500).json({ message: "Failed to fetch badges" });
    }
  });

  // Get all available badges for the school (so students can see what they can earn)
  app.get("/api/parent-portal/available-badges/:studentId", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      const { studentId } = req.params;
      
      // Verify parent has access to this student
      const links = await storage.getParentStudents(schoolId, parentId);
      const hasAccess = links.some(l => l.studentId === studentId);
      
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const allBadges = await storage.getBadges(schoolId);
      const studentBadgesList = await storage.getStudentBadges(schoolId, studentId);
      const earnedBadgeIds = studentBadgesList.map(sb => sb.badgeId);
      
      // Return all active badges with earned status
      const badgesWithStatus = allBadges
        .filter(b => b.isActive === 1)
        .map(badge => ({
          ...badge,
          earned: earnedBadgeIds.includes(badge.id),
          earnedAt: studentBadgesList.find(sb => sb.badgeId === badge.id)?.earnedAt,
        }));
      
      res.json(badgesWithStatus);
    } catch (error) {
      console.error("Error fetching available badges:", error);
      res.status(500).json({ message: "Failed to fetch available badges" });
    }
  });

  // Get leaderboard for the school
  app.get("/api/parent-portal/leaderboard/:studentId", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      const { studentId } = req.params;
      
      // Verify parent has access to this student
      const links = await storage.getParentStudents(schoolId, parentId);
      const hasAccess = links.some(l => l.studentId === studentId);
      
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const limit = parseInt(req.query.limit as string) || 20;
      // Get full leaderboard to find current student's rank
      const fullLeaderboard = await storage.getLeaderboard(schoolId, 1000);
      
      // Add ranks and find current student
      const rankedLeaderboard = fullLeaderboard.map((entry, index) => ({
        ...entry,
        rank: index + 1,
        isCurrentStudent: entry.studentId === studentId,
      }));
      
      // Get top entries
      let result = rankedLeaderboard.slice(0, limit);
      
      // If current student isn't in top results, add them at the end
      const currentStudentEntry = rankedLeaderboard.find(e => e.studentId === studentId);
      if (currentStudentEntry && !result.some(e => e.studentId === studentId)) {
        result.push(currentStudentEntry);
      }
      
      res.json(result);
    } catch (error) {
      console.error("Error fetching leaderboard:", error);
      res.status(500).json({ message: "Failed to fetch leaderboard" });
    }
  });

  app.get("/api/parent-portal/calendar", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId } = req.parentUser;
      const profile = await storage.getSchoolProfile(schoolId);
      const showClasses = profile?.calendarShowClasses !== false;
      const showGrading = profile?.calendarShowGradingSessions !== false;

      const result: { classes: any[]; gradingSessions: any[] } = { classes: [], gradingSessions: [] };

      if (showClasses) {
        result.classes = await storage.getClasses(schoolId);
      }
      if (showGrading) {
        const sessions = await storage.getGradingSessions(schoolId);
        result.gradingSessions = sessions.map(s => ({
          id: s.id,
          name: s.name,
          date: s.date,
          status: s.status,
        }));
      }

      res.json(result);
    } catch (error) {
      console.error("Error fetching parent portal calendar:", error);
      res.status(500).json({ message: "Failed to fetch calendar data" });
    }
  });

  app.post("/api/parent-portal/qr-checkin/:studentId", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      const { studentId } = req.params;
      const { token, type } = req.body;

      if (!token || !type) {
        return res.status(400).json({ message: "Token and type are required" });
      }

      const links = await storage.getParentStudents(schoolId, parentId);
      const hasAccess = links.some(l => l.studentId === studentId);
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied" });
      }

      const student = await storage.getStudent(schoolId, studentId);
      if (!student) {
        return res.status(404).json({ message: "Student not found" });
      }

      let classId: string;
      let className: string;
      let date: string;
      let instructor: string | null = null;

      if (type === "permanent") {
        const cls = await storage.getClassByPermanentQrToken(token);
        if (!cls) {
          return res.status(404).json({ message: "Invalid QR code" });
        }
        if (cls.userId !== schoolId) {
          return res.status(403).json({ message: "This QR code belongs to a different school" });
        }
        classId = cls.id;
        className = cls.name;
        date = new Date().toISOString().split('T')[0];
        instructor = cls.instructor;
      } else if (type === "session") {
        const session = await storage.getQrSessionByToken(token);
        if (!session) {
          return res.status(404).json({ message: "Invalid or expired QR code" });
        }
        if (session.userId !== schoolId) {
          return res.status(403).json({ message: "This QR code belongs to a different school" });
        }
        if (session.status !== "active") {
          return res.status(400).json({ message: "This QR code is no longer active" });
        }
        if (new Date(session.expiresAt) < new Date()) {
          return res.status(400).json({ message: "This QR code has expired" });
        }
        const cls = await storage.getClass(session.userId, session.classId);
        classId = session.classId;
        className = cls?.name || "Unknown Class";
        date = session.date;
        instructor = cls?.instructor || null;
      } else {
        return res.status(400).json({ message: "Invalid QR code type" });
      }

      const hasExisting = await storage.hasAttendanceRecord(schoolId, classId, studentId, date);
      if (hasExisting) {
        return res.status(400).json({ message: "Already checked in for this class today" });
      }

      await storage.createAttendance(schoolId, {
        studentId,
        classId,
        className,
        date,
        status: "present",
        instructor,
      });

      res.json({
        success: true,
        message: `${student.firstName} is checked in to ${className}!`,
        className,
      });
    } catch (error) {
      console.error("Portal QR check-in error:", error);
      res.status(500).json({ message: "Check-in failed. Please try again." });
    }
  });

  // ==========================================
  // Class Booking System - Parent Portal
  // ==========================================

  // Get eligible classes for a student to book
  app.get("/api/parent-portal/bookable-classes/:studentId", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      const { studentId } = req.params;
      const links = await storage.getParentStudents(schoolId, parentId);
      if (!links.some(l => l.studentId === studentId)) return res.status(403).json({ message: "Access denied" });
      
      const eligibleClassIds = await storage.getStudentEligibleClasses(schoolId, studentId);
      const allClasses = await storage.getClasses(schoolId);
      const allSettings = await storage.getAllClassBookingSettings(schoolId);
      const settingsMap = new Map(allSettings.map(s => [s.classId, s]));
      
      const bookableClasses = allClasses
        .filter(c => {
          const settings = settingsMap.get(c.id);
          if (!settings || settings.isEnabled !== 1) return false;
          if (eligibleClassIds.length === 0) return true;
          return eligibleClassIds.includes(c.id);
        })
        .map(c => ({
          ...c,
          bookingSettings: settingsMap.get(c.id),
        }));
      
      res.json(bookableClasses);
    } catch (error) {
      console.error("Error fetching bookable classes:", error);
      res.status(500).json({ message: "Failed to fetch bookable classes" });
    }
  });

  // Get upcoming sessions for a class (generates session instances for next N weeks)
  app.get("/api/parent-portal/class-sessions/:studentId/:classId", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      const { studentId, classId } = req.params;
      const links = await storage.getParentStudents(schoolId, parentId);
      if (!links.some(l => l.studentId === studentId)) return res.status(403).json({ message: "Access denied" });
      
      const cls = await storage.getClass(schoolId, classId);
      if (!cls) return res.status(404).json({ message: "Class not found" });
      
      const settings = await storage.getClassBookingSettings(schoolId, classId);
      const openDays = settings?.bookingOpenDaysAhead || 14;
      const closeMins = settings?.bookingCloseMinutesBefore || 60;
      
      const dayMap: Record<string, number> = { "Sunday": 0, "Monday": 1, "Tuesday": 2, "Wednesday": 3, "Thursday": 4, "Friday": 5, "Saturday": 6 };
      const dayNum = dayMap[cls.day];
      if (dayNum === undefined) return res.json([]);
      
      const [hours, minutes] = (cls.time || "09:00").split(":").map(Number);
      const durMins = cls.duration || 60;
      const endH = hours + Math.floor((minutes + durMins) / 60);
      const endM = (minutes + durMins) % 60;
      const endTime = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
      
      const now = new Date();
      const sessions = [];
      
      for (let w = 0; w < Math.ceil(openDays / 7) + 1; w++) {
        const sessionDate = new Date(now);
        sessionDate.setDate(now.getDate() + ((dayNum - now.getDay() + 7) % 7) + (w * 7));
        
        const daysAhead = Math.floor((sessionDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        if (daysAhead > openDays) continue;
        if (daysAhead < 0) continue;
        
        const sessionDateTime = new Date(sessionDate);
        sessionDateTime.setHours(hours, minutes, 0, 0);
        const minsUntilSession = (sessionDateTime.getTime() - now.getTime()) / (1000 * 60);
        if (minsUntilSession < closeMins) continue;
        
        const dateStr = sessionDate.toISOString().split('T')[0];
        const instance = await storage.getOrCreateSessionInstance(schoolId, classId, dateStr, cls.time, endTime);
        
        if (instance.status === 'open') {
          const bookedCount = await storage.getSessionBookingsCount(instance.id);
          const capacity = instance.capacityOverride || cls.capacity;
          const existingBookings = await storage.getSessionBookings(schoolId, instance.id);
          const studentBooked = existingBookings.some(b => b.studentId === studentId && b.status === 'booked');
          const waitlist = await storage.getSessionWaitlist(schoolId, instance.id);
          const studentWaitlisted = waitlist.some(w => w.studentId === studentId);
          
          sessions.push({
            ...instance,
            className: cls.name,
            instructor: cls.instructor,
            location: cls.location,
            level: cls.level,
            day: cls.day,
            capacity,
            bookedCount,
            spacesLeft: Math.max(0, capacity - bookedCount),
            isFull: bookedCount >= capacity,
            allowWaitlist: settings?.allowWaitlist === 1,
            studentBooked,
            studentWaitlisted,
            waitlistPosition: waitlist.find(w => w.studentId === studentId)?.position,
          });
        }
      }
      
      res.json(sessions);
    } catch (error) {
      console.error("Error fetching class sessions:", error);
      res.status(500).json({ message: "Failed to fetch class sessions" });
    }
  });

  // Create a booking
  app.post("/api/parent-portal/bookings/:studentId", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      const { studentId } = req.params;
      const { sessionInstanceId, answersJson, formVersionId } = req.body;
      
      const links = await storage.getParentStudents(schoolId, parentId);
      if (!links.some(l => l.studentId === studentId)) return res.status(403).json({ message: "Access denied" });
      if (!sessionInstanceId) return res.status(400).json({ message: "sessionInstanceId is required" });
      
      const instance = await storage.getSessionInstance(schoolId, sessionInstanceId);
      if (!instance || instance.status !== 'open') return res.status(400).json({ message: "Session not available" });
      
      const cls = await storage.getClass(schoolId, instance.classId);
      if (!cls) return res.status(404).json({ message: "Class not found" });
      
      // Check eligibility (if programmes are set up, enforce them; otherwise allow all)
      const eligible = await storage.getStudentEligibleClasses(schoolId, studentId);
      if (eligible.length > 0 && !eligible.includes(instance.classId)) return res.status(403).json({ message: "Student is not eligible for this class" });
      
      // Check duplicate
      const existingBookings = await storage.getSessionBookings(schoolId, sessionInstanceId);
      if (existingBookings.some(b => b.studentId === studentId && b.status === 'booked')) {
        return res.status(400).json({ message: "Already booked for this session" });
      }
      
      // Check capacity
      const bookedCount = await storage.getSessionBookingsCount(sessionInstanceId);
      const capacity = instance.capacityOverride || cls.capacity;
      if (bookedCount >= capacity) return res.status(400).json({ message: "Session is full" });
      
      // Check booking window
      const settings = await storage.getClassBookingSettings(schoolId, instance.classId);
      const closeMins = settings?.bookingCloseMinutesBefore || 60;
      const [hours, minutes] = (instance.startTime || "09:00").split(":").map(Number);
      const sessionDateTime = new Date(instance.sessionDate + 'T' + instance.startTime + ':00');
      const now = new Date();
      const minsUntil = (sessionDateTime.getTime() - now.getTime()) / (1000 * 60);
      if (minsUntil < closeMins) return res.status(400).json({ message: "Booking window has closed for this session" });
      
      // Check overlapping bookings
      const studentBookings = await storage.getStudentBookings(schoolId, studentId);
      for (const existing of studentBookings) {
        if (existing.status !== 'booked' || !existing.session) continue;
        if (existing.session.sessionDate !== instance.sessionDate) continue;
        const existStart = existing.session.startTime;
        const existEnd = existing.session.endTime;
        if (instance.startTime < existEnd && instance.endTime > existStart) {
          return res.status(400).json({ message: "This session overlaps with another booking" });
        }
      }
      
      let formResponseId = null;
      if (answersJson && formVersionId) {
        const response = await storage.createBookingFormResponse(schoolId, {
          bookingId: "pending",
          formVersionId,
          answersJson: typeof answersJson === 'string' ? answersJson : JSON.stringify(answersJson),
        });
        formResponseId = response.id;
      }
      
      const booking = await storage.createBooking(schoolId, {
        sessionInstanceId,
        studentId,
        status: "booked",
        source: "portal",
        formResponseId,
      });
      
      res.json(booking);
    } catch (error: any) {
      if (error.message?.includes('duplicate key')) {
        return res.status(400).json({ message: "Already booked for this session" });
      }
      console.error("Error creating booking:", error);
      res.status(500).json({ message: "Failed to create booking" });
    }
  });

  // Cancel a booking
  app.delete("/api/parent-portal/bookings/:studentId/:bookingId", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      const { studentId, bookingId } = req.params;
      
      const links = await storage.getParentStudents(schoolId, parentId);
      if (!links.some(l => l.studentId === studentId)) return res.status(403).json({ message: "Access denied" });
      
      const booking = await storage.getBooking(schoolId, bookingId);
      if (!booking || booking.studentId !== studentId) return res.status(404).json({ message: "Booking not found" });
      if (booking.status !== 'booked') return res.status(400).json({ message: "Booking cannot be cancelled" });
      
      const instance = await storage.getSessionInstance(schoolId, booking.sessionInstanceId);
      if (instance) {
        const settings = await storage.getClassBookingSettings(schoolId, instance.classId);
        const cancelMins = settings?.cancelCloseMinutesBefore || 120;
        const sessionDateTime = new Date(instance.sessionDate + 'T' + instance.startTime + ':00');
        const now = new Date();
        const minsUntil = (sessionDateTime.getTime() - now.getTime()) / (1000 * 60);
        if (minsUntil < cancelMins) return res.status(400).json({ message: "Cancellation window has closed" });
      }
      
      const cancelled = await storage.cancelBooking(schoolId, bookingId);
      
      // Auto-promote waitlist
      if (instance) {
        const cls = await storage.getClass(schoolId, instance.classId);
        if (cls) {
          const capacity = instance.capacityOverride || cls.capacity;
          await storage.autoPromoteWaitlist(schoolId, instance.id, capacity);
        }
      }
      
      res.json(cancelled);
    } catch (error) {
      console.error("Error cancelling booking:", error);
      res.status(500).json({ message: "Failed to cancel booking" });
    }
  });

  // Join waitlist
  app.post("/api/parent-portal/waitlist/:studentId", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      const { studentId } = req.params;
      const { sessionInstanceId, message } = req.body;
      
      const links = await storage.getParentStudents(schoolId, parentId);
      if (!links.some(l => l.studentId === studentId)) return res.status(403).json({ message: "Access denied" });
      if (!sessionInstanceId) return res.status(400).json({ message: "sessionInstanceId is required" });
      
      const instance = await storage.getSessionInstance(schoolId, sessionInstanceId);
      if (!instance) return res.status(404).json({ message: "Session not found" });
      
      const settings = await storage.getClassBookingSettings(schoolId, instance.classId);
      if (settings?.allowWaitlist !== 1) return res.status(400).json({ message: "Waitlist is not enabled for this class" });
      
      const position = await storage.getNextWaitlistPosition(sessionInstanceId);
      
      const entry = await storage.joinWaitlist(schoolId, {
        sessionInstanceId,
        studentId,
        position,
        status: "waiting",
        message: message || null,
      });
      
      res.json(entry);
    } catch (error: any) {
      if (error.message?.includes('duplicate key')) {
        return res.status(400).json({ message: "Already on waitlist for this session" });
      }
      console.error("Error joining waitlist:", error);
      res.status(500).json({ message: "Failed to join waitlist" });
    }
  });

  // Get student's bookings and waitlist entries
  app.get("/api/parent-portal/my-bookings/:studentId", verifyParentToken, async (req: any, res) => {
    try {
      const { schoolId, id: parentId } = req.parentUser;
      const { studentId } = req.params;
      
      const links = await storage.getParentStudents(schoolId, parentId);
      if (!links.some(l => l.studentId === studentId)) return res.status(403).json({ message: "Access denied" });
      
      const bookings = await storage.getStudentBookings(schoolId, studentId);
      const waitlist = await storage.getStudentWaitlistEntries(schoolId, studentId);
      
      // Enrich bookings with class info
      const allClasses = await storage.getClasses(schoolId);
      const classMap = new Map(allClasses.map(c => [c.id, c]));
      
      const enrichedBookings = bookings.map(b => {
        const cls = b.session ? classMap.get(b.session.classId) : null;
        return {
          ...b,
          className: cls?.name,
          instructor: cls?.instructor,
          location: cls?.location,
        };
      });
      
      const enrichedWaitlist = waitlist.map(w => {
        const cls = w.session ? classMap.get(w.session.classId) : null;
        return {
          ...w,
          className: cls?.name,
          instructor: cls?.instructor,
          location: cls?.location,
        };
      });
      
      res.json({ bookings: enrichedBookings, waitlist: enrichedWaitlist });
    } catch (error) {
      console.error("Error fetching student bookings:", error);
      res.status(500).json({ message: "Failed to fetch bookings" });
    }
  });

  // ==========================================
  // Class Booking System - Admin
  // ==========================================

  // Get/update booking settings for a class
  app.get("/api/class-booking-settings/:classId", protectedRoute, requirePermission("classes.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const settings = await storage.getClassBookingSettings(userId, req.params.classId);
      res.json(settings || null);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch booking settings" });
    }
  });

  app.put("/api/class-booking-settings/:classId", protectedRoute, requirePermission("classes.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { bookingOpenDaysAhead, bookingCloseMinutesBefore, cancelCloseMinutesBefore, allowWaitlist, defaultFormId, isEnabled } = req.body;
      const settings = await storage.upsertClassBookingSettings(userId, req.params.classId, {
        bookingOpenDaysAhead, bookingCloseMinutesBefore, cancelCloseMinutesBefore, allowWaitlist, defaultFormId, isEnabled,
      });
      res.json(settings);
    } catch (error) {
      res.status(500).json({ message: "Failed to update booking settings" });
    }
  });

  // Session roster (bookings + waitlist for a session)
  app.get("/api/session-roster/:sessionInstanceId", protectedRoute, requirePermission("classes.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { sessionInstanceId } = req.params;
      const instance = await storage.getSessionInstance(userId, sessionInstanceId);
      if (!instance) return res.status(404).json({ message: "Session not found" });
      
      const bookings = await storage.getSessionBookings(userId, sessionInstanceId);
      const waitlist = await storage.getSessionWaitlist(userId, sessionInstanceId);
      
      // Enrich with student info
      const allStudents = await storage.getStudents(userId);
      const studentMap = new Map(allStudents.map(s => [s.id, s]));
      
      const enrichedBookings = bookings.map(b => ({
        ...b,
        student: studentMap.get(b.studentId),
      }));
      
      const enrichedWaitlist = waitlist.map(w => ({
        ...w,
        student: studentMap.get(w.studentId),
      }));
      
      res.json({ session: instance, bookings: enrichedBookings, waitlist: enrichedWaitlist });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch roster" });
    }
  });

  // Generate sessions for a class (admin tool to see upcoming sessions)
  app.get("/api/class-sessions/:classId", protectedRoute, requirePermission("classes.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const cls = await storage.getClass(userId, req.params.classId);
      if (!cls) return res.status(404).json({ message: "Class not found" });
      
      const settings = await storage.getClassBookingSettings(userId, req.params.classId);
      const openDays = settings?.bookingOpenDaysAhead || 14;
      
      const dayMap: Record<string, number> = { "Sunday": 0, "Monday": 1, "Tuesday": 2, "Wednesday": 3, "Thursday": 4, "Friday": 5, "Saturday": 6 };
      const dayNum = dayMap[cls.day];
      if (dayNum === undefined) return res.json([]);
      
      const [hours, minutes] = (cls.time || "09:00").split(":").map(Number);
      const durMins = cls.duration || 60;
      const endH = hours + Math.floor((minutes + durMins) / 60);
      const endM = (minutes + durMins) % 60;
      const endTime = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
      
      const now = new Date();
      const sessions = [];
      
      for (let w = 0; w < Math.ceil(openDays / 7) + 1; w++) {
        const sessionDate = new Date(now);
        sessionDate.setDate(now.getDate() + ((dayNum - now.getDay() + 7) % 7) + (w * 7));
        if (sessionDate < new Date(now.getTime() - 24 * 60 * 60 * 1000)) continue;
        
        const dateStr = sessionDate.toISOString().split('T')[0];
        const instance = await storage.getOrCreateSessionInstance(userId, req.params.classId, dateStr, cls.time, endTime);
        const bookedCount = await storage.getSessionBookingsCount(instance.id);
        const waitlist = await storage.getSessionWaitlist(userId, instance.id);
        
        sessions.push({
          ...instance,
          className: cls.name,
          instructor: cls.instructor,
          location: cls.location,
          capacity: instance.capacityOverride || cls.capacity,
          bookedCount,
          waitlistCount: waitlist.length,
        });
      }
      
      res.json(sessions);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch sessions" });
    }
  });

  // Admin create booking for student
  app.post("/api/admin/bookings", protectedRoute, requirePermission("classes.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { sessionInstanceId, studentId } = req.body;
      if (!sessionInstanceId || !studentId) return res.status(400).json({ message: "sessionInstanceId and studentId required" });
      
      const booking = await storage.createBooking(userId, {
        sessionInstanceId, studentId, status: "booked", source: "admin",
      });
      res.json(booking);
    } catch (error: any) {
      if (error.message?.includes('duplicate key')) return res.status(400).json({ message: "Student already booked" });
      res.status(500).json({ message: "Failed to create booking" });
    }
  });

  // Admin cancel booking
  app.delete("/api/admin/bookings/:bookingId", protectedRoute, requirePermission("classes.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const cancelled = await storage.cancelBooking(userId, req.params.bookingId);
      
      // Auto-promote waitlist
      if (cancelled) {
        const instance = await storage.getSessionInstance(userId, cancelled.sessionInstanceId);
        if (instance) {
          const cls = await storage.getClass(userId, instance.classId);
          if (cls) {
            const capacity = instance.capacityOverride || cls.capacity;
            await storage.autoPromoteWaitlist(userId, instance.id, capacity);
          }
        }
      }
      
      res.json(cancelled);
    } catch (error) {
      res.status(500).json({ message: "Failed to cancel booking" });
    }
  });

  // Admin promote waitlist entry
  app.post("/api/admin/waitlist/:waitlistId/promote", protectedRoute, requirePermission("classes.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const result = await storage.promoteWaitlistEntry(userId, req.params.waitlistId);
      if (!result) return res.status(404).json({ message: "Waitlist entry not found or already promoted" });
      res.json(result);
    } catch (error) {
      res.status(500).json({ message: "Failed to promote waitlist entry" });
    }
  });

  // Admin remove waitlist entry
  app.delete("/api/admin/waitlist/:waitlistId", protectedRoute, requirePermission("classes.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.removeWaitlistEntry(userId, req.params.waitlistId);
      res.json({ message: "Removed from waitlist" });
    } catch (error) {
      res.status(500).json({ message: "Failed to remove from waitlist" });
    }
  });

  // ===== Booking Forms CRUD =====
  app.get("/api/booking-forms", protectedRoute, requirePermission("classes.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const forms = await storage.getBookingForms(userId);
      res.json(forms);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch forms" });
    }
  });

  app.post("/api/booking-forms", protectedRoute, requirePermission("classes.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { name, description } = req.body;
      if (!name) return res.status(400).json({ message: "Name is required" });
      const form = await storage.createBookingForm(userId, { name, description, isActive: 1 });
      res.json(form);
    } catch (error) {
      res.status(500).json({ message: "Failed to create form" });
    }
  });

  app.patch("/api/booking-forms/:formId", protectedRoute, requirePermission("classes.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const updated = await storage.updateBookingForm(userId, req.params.formId, req.body);
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update form" });
    }
  });

  app.get("/api/booking-forms/:formId/versions", protectedRoute, requirePermission("classes.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const versions = await storage.getBookingFormVersions(userId, req.params.formId);
      res.json(versions);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch form versions" });
    }
  });

  app.post("/api/booking-forms/:formId/versions", protectedRoute, requirePermission("classes.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { schemaJson } = req.body;
      if (!schemaJson) return res.status(400).json({ message: "schemaJson is required" });
      const version = await storage.createBookingFormVersion(userId, {
        formId: req.params.formId,
        schemaJson: typeof schemaJson === 'string' ? schemaJson : JSON.stringify(schemaJson),
      });
      res.json(version);
    } catch (error) {
      res.status(500).json({ message: "Failed to create form version" });
    }
  });

  // Get form response for a booking
  app.get("/api/booking-form-responses/:bookingId", protectedRoute, requirePermission("classes.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const response = await storage.getBookingFormResponseByBooking(userId, req.params.bookingId);
      res.json(response || null);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch form response" });
    }
  });

  // ==========================================
  // Gamification Badges Endpoints (Admin)
  // ==========================================

  // Get all badges
  app.get("/api/admin/badges", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const badgesList = await storage.getBadges(userId);
      res.json(badgesList);
    } catch (error) {
      console.error("Error fetching badges:", error);
      res.status(500).json({ message: "Failed to fetch badges" });
    }
  });

  // Get single badge
  app.get("/api/admin/badges/:id", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const badge = await storage.getBadge(userId, req.params.id);
      if (!badge) {
        return res.status(404).json({ message: "Badge not found" });
      }
      res.json(badge);
    } catch (error) {
      console.error("Error fetching badge:", error);
      res.status(500).json({ message: "Failed to fetch badge" });
    }
  });

  // Create badge
  app.post("/api/admin/badges", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { name, description, iconName, iconColor, badgeType, criteria, pointsValue, sortOrder, isActive } = req.body;
      
      if (!name || typeof name !== 'string') {
        return res.status(400).json({ message: "Badge name is required" });
      }
      
      const created = await storage.createBadge(userId, {
        name,
        description: description || null,
        iconName: iconName || 'award',
        iconColor: iconColor || '#FFD700',
        badgeType: badgeType || 'achievement',
        criteria: criteria || null,
        pointsValue: pointsValue || 10,
        sortOrder: sortOrder || 0,
        isActive: isActive ?? 1,
      });
      res.json(created);
    } catch (error) {
      console.error("Error creating badge:", error);
      res.status(500).json({ message: "Failed to create badge" });
    }
  });

  // Update badge
  app.patch("/api/admin/badges/:id", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { name, description, iconName, iconColor, badgeType, criteria, pointsValue, sortOrder, isActive } = req.body;
      
      const updated = await storage.updateBadge(userId, req.params.id, {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(iconName !== undefined && { iconName }),
        ...(iconColor !== undefined && { iconColor }),
        ...(badgeType !== undefined && { badgeType }),
        ...(criteria !== undefined && { criteria }),
        ...(pointsValue !== undefined && { pointsValue }),
        ...(sortOrder !== undefined && { sortOrder }),
        ...(isActive !== undefined && { isActive }),
      });
      res.json(updated);
    } catch (error) {
      console.error("Error updating badge:", error);
      res.status(500).json({ message: "Failed to update badge" });
    }
  });

  // Delete badge
  app.delete("/api/admin/badges/:id", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteBadge(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting badge:", error);
      res.status(500).json({ message: "Failed to delete badge" });
    }
  });

  // Award badge to student
  app.post("/api/admin/badges/:badgeId/award", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { badgeId } = req.params;
      const { studentId, note } = req.body;
      
      if (!studentId) {
        return res.status(400).json({ message: "Student ID is required" });
      }
      
      // Check badge exists
      const badge = await storage.getBadge(userId, badgeId);
      if (!badge) {
        return res.status(404).json({ message: "Badge not found" });
      }
      
      // Check if student already has this badge
      const existingBadges = await storage.getStudentBadges(userId, studentId);
      if (existingBadges.some(b => b.badgeId === badgeId)) {
        return res.status(400).json({ message: "Student already has this badge" });
      }
      
      const awarded = await storage.awardBadge(userId, {
        studentId,
        badgeId,
        badgeName: badge.name,
        earnedAt: new Date().toISOString(),
        note: note || null,
      });
      
      res.json(awarded);
    } catch (error) {
      console.error("Error awarding badge:", error);
      res.status(500).json({ message: "Failed to award badge" });
    }
  });

  // Get badges awarded to a student
  app.get("/api/admin/students/:studentId/badges", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { studentId } = req.params;
      
      const studentBadgesList = await storage.getStudentBadges(userId, studentId);
      const allBadges = await storage.getBadges(userId);
      
      // Join badge details
      const badgesWithDetails = studentBadgesList.map(sb => {
        const badge = allBadges.find(b => b.id === sb.badgeId);
        return {
          ...sb,
          badgeName: badge?.name || 'Unknown',
          badgeDescription: badge?.description,
          iconName: badge?.iconName || 'award',
          iconColor: badge?.iconColor || '#FFD700',
          pointsValue: badge?.pointsValue || 0,
        };
      });
      
      res.json(badgesWithDetails);
    } catch (error) {
      console.error("Error fetching student badges:", error);
      res.status(500).json({ message: "Failed to fetch student badges" });
    }
  });

  // Revoke badge from student
  app.delete("/api/admin/student-badges/:id", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteStudentBadge(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error revoking badge:", error);
      res.status(500).json({ message: "Failed to revoke badge" });
    }
  });

  // Get all awarded badges with student info (for badge management view)
  app.get("/api/admin/badges/:badgeId/awards", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { badgeId } = req.params;
      
      const allStudentBadges = await storage.getAllStudentBadges(userId);
      const badgeAwards = allStudentBadges.filter(sb => sb.badgeId === badgeId);
      
      // Get student details
      const studentsList = await storage.getStudents(userId);
      const awardsWithStudents = badgeAwards.map(award => {
        const student = studentsList.find(s => s.id === award.studentId);
        return {
          ...award,
          studentName: student ? `${student.firstName} ${student.lastName}` : 'Unknown',
          studentPhotoUrl: student?.photoUrl,
        };
      });
      
      res.json(awardsWithStudents);
    } catch (error) {
      console.error("Error fetching badge awards:", error);
      res.status(500).json({ message: "Failed to fetch badge awards" });
    }
  });

  // ==========================================
  // Task Stripe Types Endpoints
  // ==========================================

  // Get all task stripe types
  app.get("/api/task-stripe-types", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const stripeTypes = await storage.getTaskStripeTypes(userId);
      res.json(stripeTypes);
    } catch (error) {
      console.error("Error fetching task stripe types:", error);
      res.status(500).json({ message: "Failed to fetch task stripe types" });
    }
  });

  // Get single task stripe type
  app.get("/api/task-stripe-types/:id", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const stripeType = await storage.getTaskStripeType(userId, req.params.id);
      if (!stripeType) {
        return res.status(404).json({ message: "Task stripe type not found" });
      }
      res.json(stripeType);
    } catch (error) {
      console.error("Error fetching task stripe type:", error);
      res.status(500).json({ message: "Failed to fetch task stripe type" });
    }
  });

  // Create task stripe type
  app.post("/api/task-stripe-types", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { name, colour, category, description, displayOrder, isActive } = req.body;
      
      if (!name || typeof name !== 'string') {
        return res.status(400).json({ message: "Stripe name is required" });
      }
      if (!colour || typeof colour !== 'string') {
        return res.status(400).json({ message: "Stripe colour is required" });
      }
      if (!category || !['physical', 'life_skills'].includes(category)) {
        return res.status(400).json({ message: "Category must be 'physical' or 'life_skills'" });
      }
      
      const created = await storage.createTaskStripeType(userId, {
        name,
        colour,
        category,
        description: description || null,
        displayOrder: displayOrder || 0,
        isActive: isActive ?? 1,
      });
      res.json(created);
    } catch (error) {
      console.error("Error creating task stripe type:", error);
      res.status(500).json({ message: "Failed to create task stripe type" });
    }
  });

  // Update task stripe type
  app.patch("/api/task-stripe-types/:id", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { name, colour, category, description, displayOrder, isActive } = req.body;
      
      if (category && !['physical', 'life_skills'].includes(category)) {
        return res.status(400).json({ message: "Category must be 'physical' or 'life_skills'" });
      }
      
      const updated = await storage.updateTaskStripeType(userId, req.params.id, {
        ...(name !== undefined && { name }),
        ...(colour !== undefined && { colour }),
        ...(category !== undefined && { category }),
        ...(description !== undefined && { description }),
        ...(displayOrder !== undefined && { displayOrder }),
        ...(isActive !== undefined && { isActive }),
      });
      res.json(updated);
    } catch (error) {
      console.error("Error updating task stripe type:", error);
      res.status(500).json({ message: "Failed to update task stripe type" });
    }
  });

  // Delete task stripe type
  app.delete("/api/task-stripe-types/:id", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteTaskStripeType(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting task stripe type:", error);
      res.status(500).json({ message: "Failed to delete task stripe type" });
    }
  });

  // ==========================================
  // Student Task Stripes Endpoints
  // ==========================================

  // Award task stripe to student
  app.post("/api/students/:studentId/task-stripes", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { studentId } = req.params;
      const { stripeTypeId, notes } = req.body;
      
      if (!stripeTypeId) {
        return res.status(400).json({ message: "Stripe type ID is required" });
      }
      
      // Verify stripe type exists
      const stripeType = await storage.getTaskStripeType(userId, stripeTypeId);
      if (!stripeType) {
        return res.status(404).json({ message: "Task stripe type not found" });
      }
      
      // Verify student exists
      const student = await storage.getStudent(userId, studentId);
      if (!student) {
        return res.status(404).json({ message: "Student not found" });
      }
      
      const user = req.user as any;
      const awardedByUserId = user?.claims?.sub || userId;
      
      const awarded = await storage.awardTaskStripe(userId, {
        studentId,
        stripeTypeId,
        awardedByUserId,
        notes: notes || null,
      });
      
      res.json(awarded);
    } catch (error) {
      console.error("Error awarding task stripe:", error);
      res.status(500).json({ message: "Failed to award task stripe" });
    }
  });

  // Get task stripes for a student
  app.get("/api/students/:studentId/task-stripes", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { studentId } = req.params;
      
      const studentStripes = await storage.getStudentTaskStripes(userId, studentId);
      const allStripeTypes = await storage.getTaskStripeTypes(userId);
      
      // Join stripe type details
      const stripesWithDetails = studentStripes.map(ss => {
        const stripeType = allStripeTypes.find(st => st.id === ss.stripeTypeId);
        return {
          ...ss,
          stripeName: stripeType?.name || 'Unknown',
          stripeColour: stripeType?.colour || '#888888',
          stripeCategory: stripeType?.category || 'physical',
          stripeDescription: stripeType?.description,
        };
      });
      
      res.json(stripesWithDetails);
    } catch (error) {
      console.error("Error fetching student task stripes:", error);
      res.status(500).json({ message: "Failed to fetch student task stripes" });
    }
  });

  // Delete student task stripe (revoke)
  app.delete("/api/student-task-stripes/:id", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteStudentTaskStripe(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error revoking task stripe:", error);
      res.status(500).json({ message: "Failed to revoke task stripe" });
    }
  });

  // ==========================================
  // Grading Templates Endpoints
  // ==========================================

  app.get("/api/grading-templates", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const templates = await storage.getGradingTemplates(userId);
      res.json(templates);
    } catch (error) {
      console.error("Error fetching grading templates:", error);
      res.status(500).json({ message: "Failed to fetch grading templates" });
    }
  });

  app.get("/api/grading-templates/:id", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const template = await storage.getGradingTemplate(userId, req.params.id);
      if (!template) return res.status(404).json({ message: "Template not found" });
      res.json(template);
    } catch (error) {
      console.error("Error fetching grading template:", error);
      res.status(500).json({ message: "Failed to fetch grading template" });
    }
  });

  app.post("/api/grading-templates", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { name, styleId, beltSystemId, description, isActive, passRate } = req.body;
      if (!name || typeof name !== 'string') return res.status(400).json({ message: "Name is required" });
      const created = await storage.createGradingTemplate(userId, { name, styleId, beltSystemId, description, isActive, passRate });
      res.json(created);
    } catch (error) {
      console.error("Error creating grading template:", error);
      res.status(500).json({ message: "Failed to create grading template" });
    }
  });

  app.patch("/api/grading-templates/:id", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const updated = await storage.updateGradingTemplate(userId, req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating grading template:", error);
      res.status(500).json({ message: "Failed to update grading template" });
    }
  });

  app.delete("/api/grading-templates/:id", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteGradingTemplate(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting grading template:", error);
      res.status(500).json({ message: "Failed to delete grading template" });
    }
  });

  // Grading Template Criteria
  app.get("/api/grading-templates/:templateId/criteria", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const criteria = await storage.getGradingTemplateCriteria(userId, req.params.templateId);
      res.json(criteria);
    } catch (error) {
      console.error("Error fetching grading criteria:", error);
      res.status(500).json({ message: "Failed to fetch grading criteria" });
    }
  });

  app.post("/api/grading-templates/:templateId/criteria", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { name, description, scoringType, options, maxScore, passingScore, beltRankIds, sortOrder, isRequired } = req.body;
      if (!name || typeof name !== 'string') return res.status(400).json({ message: "Name is required" });
      const created = await storage.createGradingTemplateCriteria(userId, {
        templateId: req.params.templateId, name, description, scoringType, options, maxScore, passingScore, beltRankIds, sortOrder, isRequired,
      });
      res.json(created);
    } catch (error) {
      console.error("Error creating grading criteria:", error);
      res.status(500).json({ message: "Failed to create grading criteria" });
    }
  });

  app.patch("/api/grading-criteria/:id", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const updated = await storage.updateGradingTemplateCriteria(userId, req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating grading criteria:", error);
      res.status(500).json({ message: "Failed to update grading criteria" });
    }
  });

  app.delete("/api/grading-criteria/:id", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteGradingTemplateCriteria(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting grading criteria:", error);
      res.status(500).json({ message: "Failed to delete grading criteria" });
    }
  });

  // ==========================================
  // Grading Sessions Endpoints
  // ==========================================

  app.get("/api/grading-sessions", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const sessions = await storage.getGradingSessions(userId);
      res.json(sessions);
    } catch (error) {
      console.error("Error fetching grading sessions:", error);
      res.status(500).json({ message: "Failed to fetch grading sessions" });
    }
  });

  app.get("/api/grading-sessions/:id", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const session = await storage.getGradingSession(userId, req.params.id);
      if (!session) return res.status(404).json({ message: "Session not found" });
      res.json(session);
    } catch (error) {
      console.error("Error fetching grading session:", error);
      res.status(500).json({ message: "Failed to fetch grading session" });
    }
  });

  app.post("/api/grading-sessions", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { templateId, name, date, locationId, instructorId, styleId, beltSystemId, status, notes } = req.body;
      if (!templateId || !name || !date) return res.status(400).json({ message: "Template, name, and date are required" });
      const created = await storage.createGradingSession(userId, { templateId, name, date, locationId, instructorId, styleId, beltSystemId, status, notes });
      res.json(created);
    } catch (error) {
      console.error("Error creating grading session:", error);
      res.status(500).json({ message: "Failed to create grading session" });
    }
  });

  app.patch("/api/grading-sessions/:id", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const updated = await storage.updateGradingSession(userId, req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating grading session:", error);
      res.status(500).json({ message: "Failed to update grading session" });
    }
  });

  app.delete("/api/grading-sessions/:id", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteGradingSession(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting grading session:", error);
      res.status(500).json({ message: "Failed to delete grading session" });
    }
  });

  // Grading Session Students
  app.get("/api/grading-sessions/:sessionId/students", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const students = await storage.getGradingSessionStudents(userId, req.params.sessionId);
      res.json(students);
    } catch (error) {
      console.error("Error fetching grading session students:", error);
      res.status(500).json({ message: "Failed to fetch session students" });
    }
  });

  app.post("/api/grading-sessions/:sessionId/students", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { studentId, targetBeltId } = req.body;
      if (!studentId) return res.status(400).json({ message: "Student ID is required" });
      const created = await storage.addGradingSessionStudent(userId, { sessionId: req.params.sessionId, studentId, targetBeltId });
      res.json(created);
    } catch (error) {
      console.error("Error adding student to grading session:", error);
      res.status(500).json({ message: "Failed to add student to session" });
    }
  });

  app.post("/api/grading-sessions/:sessionId/students/batch", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { studentIds, targetBeltId } = req.body;
      if (!Array.isArray(studentIds) || studentIds.length === 0) {
        return res.status(400).json({ message: "Student IDs array is required" });
      }
      const results = [];
      for (const studentId of studentIds) {
        try {
          const created = await storage.addGradingSessionStudent(userId, { sessionId: req.params.sessionId, studentId, targetBeltId });
          results.push(created);
        } catch (e) {
          // Skip duplicates or errors for individual students
        }
      }
      res.json({ added: results.length, students: results });
    } catch (error) {
      console.error("Error batch adding students to grading session:", error);
      res.status(500).json({ message: "Failed to batch add students" });
    }
  });

  app.patch("/api/grading-session-students/:id", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const updated = await storage.updateGradingSessionStudent(userId, req.params.id, req.body);

      if (req.body.overallResult === "pass" && updated.targetBeltId && updated.studentId) {
        try {
          await storage.promoteStudentBelt(userId, updated.studentId, updated.targetBeltId);
        } catch (promoErr) {
          console.error("Auto-promote after grading pass failed:", promoErr);
        }
      }

      res.json(updated);
    } catch (error) {
      console.error("Error updating grading session student:", error);
      res.status(500).json({ message: "Failed to update session student" });
    }
  });

  app.delete("/api/grading-session-students/:id", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.removeGradingSessionStudent(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error removing student from grading session:", error);
      res.status(500).json({ message: "Failed to remove student from session" });
    }
  });

  // Grading Scores
  app.get("/api/grading-sessions/:sessionId/scores", protectedRoute, requirePermission("students.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const scores = await storage.getGradingScores(userId, req.params.sessionId);
      res.json(scores);
    } catch (error) {
      console.error("Error fetching grading scores:", error);
      res.status(500).json({ message: "Failed to fetch grading scores" });
    }
  });

  app.post("/api/grading-sessions/:sessionId/scores", protectedRoute, requirePermission("belt_ranks.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { sessionStudentId, criteriaId, score, numericScore, notes } = req.body;
      if (!sessionStudentId || !criteriaId) return res.status(400).json({ message: "Student and criteria are required" });
      const result = await storage.upsertGradingScore(userId, { sessionId: req.params.sessionId, sessionStudentId, criteriaId, score, numericScore, notes });
      res.json(result);
    } catch (error) {
      console.error("Error saving grading score:", error);
      res.status(500).json({ message: "Failed to save grading score" });
    }
  });

  // ==========================================
  // Leadership Levels Endpoints
  // ==========================================

  // Get all leadership levels
  app.get("/api/leadership/levels", protectedRoute, requireSchoolFeature("feature_leadership_module"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const levels = await storage.getLeadershipLevels(userId);
      res.json(levels);
    } catch (error) {
      console.error("Error fetching leadership levels:", error);
      res.status(500).json({ message: "Failed to fetch leadership levels" });
    }
  });

  // Create leadership level
  app.post("/api/leadership/levels", protectedRoute, requireSchoolFeature("feature_leadership_module"), requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { name, description, requirements, minMonths, colour, badgeLabel } = req.body;
      if (!name || typeof name !== 'string') {
        return res.status(400).json({ message: "Name is required" });
      }
      const parsedMinMonths = minMonths != null ? parseInt(String(minMonths)) : undefined;
      const created = await storage.createLeadershipLevel(userId, {
        name,
        description: description || undefined,
        requirements: requirements || undefined,
        minMonths: parsedMinMonths && !isNaN(parsedMinMonths) ? parsedMinMonths : undefined,
        colour: colour || undefined,
        badgeLabel: badgeLabel || undefined,
      });
      res.json(created);
    } catch (error) {
      console.error("Error creating leadership level:", error);
      res.status(500).json({ message: "Failed to create leadership level" });
    }
  });

  // Update leadership level
  app.patch("/api/leadership/levels/:id", protectedRoute, requireSchoolFeature("feature_leadership_module"), requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const { name, description, requirements, minMonths, colour, badgeLabel } = req.body;
      const parsedMinMonths = minMonths != null ? parseInt(String(minMonths)) : undefined;
      const updated = await storage.updateLeadershipLevel(userId, id, {
        name,
        description: description || undefined,
        requirements: requirements || undefined,
        minMonths: parsedMinMonths && !isNaN(parsedMinMonths) ? parsedMinMonths : undefined,
        colour: colour || undefined,
        badgeLabel: badgeLabel || undefined,
      });
      res.json(updated);
    } catch (error) {
      console.error("Error updating leadership level:", error);
      res.status(500).json({ message: "Failed to update leadership level" });
    }
  });

  // Archive leadership level
  app.post("/api/leadership/levels/:id/archive", protectedRoute, requireSchoolFeature("feature_leadership_module"), requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const archived = await storage.archiveLeadershipLevel(userId, id);
      res.json(archived);
    } catch (error) {
      console.error("Error archiving leadership level:", error);
      res.status(500).json({ message: "Failed to archive leadership level" });
    }
  });

  // Reorder leadership levels
  app.post("/api/leadership/levels/reorder", protectedRoute, requireSchoolFeature("feature_leadership_module"), requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { orderedIds } = req.body;
      if (!Array.isArray(orderedIds)) {
        return res.status(400).json({ message: "orderedIds must be an array" });
      }
      const reordered = await storage.reorderLeadershipLevels(userId, orderedIds);
      res.json(reordered);
    } catch (error) {
      console.error("Error reordering leadership levels:", error);
      res.status(500).json({ message: "Failed to reorder leadership levels" });
    }
  });

  // ==========================================
  // Student Leadership Endpoints
  // ==========================================

  // Get all leadership members
  app.get("/api/leadership/members", protectedRoute, requireSchoolFeature("feature_leadership_module"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const members = await storage.getLeadershipMembers(userId);
      res.json(members);
    } catch (error) {
      console.error("Error fetching leadership members:", error);
      res.status(500).json({ message: "Failed to fetch leadership members" });
    }
  });

  // Create a new leadership member (staff)
  app.post("/api/leadership/members", protectedRoute, requireSchoolFeature("feature_leadership_module"), requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { staffMemberId, title, mentorStaffId, notes } = req.body;
      
      if (!staffMemberId) {
        return res.status(400).json({ message: "Staff member ID is required" });
      }
      
      // Check if this staff member is already a leadership member
      const existing = await storage.getLeadershipMembers(userId);
      const alreadyMember = existing.find(m => m.staffMemberId === staffMemberId && m.status === "active");
      if (alreadyMember) {
        return res.status(400).json({ message: "This staff member is already in the leadership programme" });
      }
      
      const created = await storage.createLeadershipMember(userId, {
        memberType: "staff",
        staffMemberId,
        title: title || "Leader",
        status: "active",
        mentorStaffId: mentorStaffId || null,
        startDate: new Date().toISOString().split('T')[0],
        notes: notes || null,
        sortOrder: 0,
      });
      
      res.status(201).json(created);
    } catch (error) {
      console.error("Error creating leadership member:", error);
      res.status(500).json({ message: "Failed to create leadership member" });
    }
  });

  // Archive a leadership member
  app.post("/api/leadership/members/:id/archive", protectedRoute, requireSchoolFeature("feature_leadership_module"), requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      
      const member = await storage.getLeadershipMember(userId, id);
      if (!member) {
        return res.status(404).json({ message: "Leadership member not found" });
      }
      
      const updated = await storage.updateLeadershipMember(userId, id, { status: "archived" });
      res.json(updated);
    } catch (error) {
      console.error("Error archiving leadership member:", error);
      res.status(500).json({ message: "Failed to archive leadership member" });
    }
  });

  // Update leadership member mentor
  app.put("/api/leadership/members/:id/mentor", protectedRoute, requireSchoolFeature("feature_leadership_module"), requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const { mentorStaffId } = req.body;
      
      const member = await storage.getLeadershipMember(userId, id);
      if (!member) {
        return res.status(404).json({ message: "Leadership member not found" });
      }
      
      const updated = await storage.updateLeadershipMember(userId, id, { mentorStaffId: mentorStaffId || null });
      res.json(updated);
    } catch (error) {
      console.error("Error updating leadership member mentor:", error);
      res.status(500).json({ message: "Failed to update mentor" });
    }
  });

  // Leadership summary (counts for dashboard widget)
  app.get("/api/leadership/summary", protectedRoute, requireSchoolFeature("feature_leadership_module"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const members = await storage.getLeadershipMembers(userId);
      const activeMembers = members.filter(m => m.status === "active");
      const staffCount = activeMembers.filter(m => m.memberType === "staff").length;
      const studentCount = activeMembers.filter(m => m.memberType === "student").length;
      const uniqueTitles = new Set(activeMembers.map(m => m.title).filter(Boolean));
      res.json({
        totalActive: activeMembers.length,
        staffCount,
        studentCount,
        levelsCount: uniqueTitles.size,
      });
    } catch (error) {
      console.error("Error fetching leadership summary:", error);
      res.status(500).json({ message: "Failed to fetch leadership summary" });
    }
  });

  // Get student leadership status
  app.get("/api/students/:id/leadership", protectedRoute, requireSchoolFeature("feature_leadership_module"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const studentId = req.params.id;
      
      // Verify student exists and belongs to this tenant
      const student = await storage.getStudent(userId, studentId);
      if (!student) {
        return res.status(404).json({ message: "Student not found" });
      }
      
      const leadership = await storage.getStudentLeadership(userId, studentId);
      res.json(leadership || null);
    } catch (error) {
      console.error("Error fetching student leadership:", error);
      res.status(500).json({ message: "Failed to fetch leadership status" });
    }
  });

  // Enable student leadership
  app.post("/api/students/:id/leadership/enable", protectedRoute, requireSchoolFeature("feature_leadership_module"), requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const studentId = req.params.id;
      
      // Verify student exists
      const student = await storage.getStudent(userId, studentId);
      if (!student) {
        return res.status(404).json({ message: "Student not found" });
      }
      
      const { leadershipLevelId, mentorStaffId, startDate, notes } = req.body;
      
      // Check if leadership record already exists
      const existing = await storage.getStudentLeadership(userId, studentId);
      
      if (existing) {
        // Update existing record
        const updated = await storage.updateLeadershipMember(userId, existing.id, {
          status: 'active',
          title: leadershipLevelId || existing.title,
          mentorStaffId: mentorStaffId || existing.mentorStaffId,
          startDate: startDate || existing.startDate,
          notes: notes !== undefined ? notes : existing.notes,
        });
        return res.json(updated);
      }
      
      // Create new leadership record
      const created = await storage.createLeadershipMember(userId, {
        memberType: 'student',
        studentId,
        title: leadershipLevelId || 'Leader',
        status: 'active',
        mentorStaffId: mentorStaffId || null,
        startDate: startDate || new Date().toISOString().split('T')[0],
        notes: notes || null,
        sortOrder: 0,
      });
      
      res.status(201).json(created);
    } catch (error) {
      console.error("Error enabling student leadership:", error);
      res.status(500).json({ message: "Failed to enable leadership" });
    }
  });

  // Disable (archive) student leadership
  app.post("/api/students/:id/leadership/disable", protectedRoute, requireSchoolFeature("feature_leadership_module"), requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const studentId = req.params.id;
      
      // Verify student exists
      const student = await storage.getStudent(userId, studentId);
      if (!student) {
        return res.status(404).json({ message: "Student not found" });
      }
      
      const archived = await storage.archiveStudentLeadership(userId, studentId);
      
      if (!archived) {
        return res.status(404).json({ message: "No active leadership record found" });
      }
      
      res.json(archived);
    } catch (error) {
      console.error("Error disabling student leadership:", error);
      res.status(500).json({ message: "Failed to disable leadership" });
    }
  });

  // ==========================================
  // Training Items (Content Library) Endpoints
  // ==========================================

  // Get all training items
  app.get("/api/training-items", protectedRoute, requireSchoolFeature("feature_student_training_inbox"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const includeArchived = req.query.includeArchived === 'true';
      const items = await storage.getTrainingItems(userId, !includeArchived);
      res.json(items);
    } catch (error) {
      console.error("Error fetching training items:", error);
      res.status(500).json({ message: "Failed to fetch training items" });
    }
  });

  // Create training item
  app.post("/api/training-items", protectedRoute, requireSchoolFeature("feature_student_training_inbox"), requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const createdByUserId = user?.claims?.sub || userId;
      
      const { title, description, contentType, contentUrl, contentText } = req.body;
      
      if (!title) {
        return res.status(400).json({ message: "Title is required" });
      }
      
      const item = await storage.createTrainingItem(userId, {
        title,
        description: description || null,
        contentType: contentType || 'link',
        contentUrl: contentUrl || null,
        contentText: contentText || null,
        createdByUserId,
        isActive: 1,
      });
      
      res.status(201).json(item);
    } catch (error) {
      console.error("Error creating training item:", error);
      res.status(500).json({ message: "Failed to create training item" });
    }
  });

  // Update training item
  app.put("/api/training-items/:id", protectedRoute, requireSchoolFeature("feature_student_training_inbox"), requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const itemId = req.params.id;
      
      // Verify item exists
      const existing = await storage.getTrainingItem(userId, itemId);
      if (!existing) {
        return res.status(404).json({ message: "Training item not found" });
      }
      
      const { title, description, contentType, contentUrl, contentText } = req.body;
      
      const updated = await storage.updateTrainingItem(userId, itemId, {
        title: title !== undefined ? title : existing.title,
        description: description !== undefined ? description : existing.description,
        contentType: contentType !== undefined ? contentType : existing.contentType,
        contentUrl: contentUrl !== undefined ? contentUrl : existing.contentUrl,
        contentText: contentText !== undefined ? contentText : existing.contentText,
      });
      
      res.json(updated);
    } catch (error) {
      console.error("Error updating training item:", error);
      res.status(500).json({ message: "Failed to update training item" });
    }
  });

  // Archive training item (soft delete)
  app.post("/api/training-items/:id/archive", protectedRoute, requireSchoolFeature("feature_student_training_inbox"), requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const itemId = req.params.id;
      
      // Verify item exists
      const existing = await storage.getTrainingItem(userId, itemId);
      if (!existing) {
        return res.status(404).json({ message: "Training item not found" });
      }
      
      const archived = await storage.archiveTrainingItem(userId, itemId);
      res.json(archived);
    } catch (error) {
      console.error("Error archiving training item:", error);
      res.status(500).json({ message: "Failed to archive training item" });
    }
  });

  // ==========================================
  // Leadership Documents Endpoints
  // ==========================================

  // Get all leadership documents
  app.get("/api/leadership-documents", protectedRoute, requireSchoolFeature("feature_leadership_module"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const levelId = req.query.levelId as string | undefined;
      const documents = await storage.getLeadershipDocuments(userId, levelId);
      res.json(documents);
    } catch (error) {
      console.error("Error fetching leadership documents:", error);
      res.status(500).json({ message: "Failed to fetch documents" });
    }
  });

  // Get single leadership document
  app.get("/api/leadership-documents/:id", protectedRoute, requireSchoolFeature("feature_leadership_module"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const doc = await storage.getLeadershipDocument(userId, req.params.id);
      if (!doc) {
        return res.status(404).json({ message: "Document not found" });
      }
      res.json(doc);
    } catch (error) {
      console.error("Error fetching leadership document:", error);
      res.status(500).json({ message: "Failed to fetch document" });
    }
  });

  // Request upload URL for leadership document
  app.post("/api/leadership-documents/upload-url", protectedRoute, requireSchoolFeature("feature_leadership_module"), requirePermission("students.manage"), async (req, res) => {
    try {
      const { fileName, contentType, fileSize } = req.body;
      if (!fileName || !contentType) {
        return res.status(400).json({ message: "Missing required fields: fileName, contentType" });
      }

      const { ObjectStorageService } = await import('./replit_integrations/object_storage/objectStorage');
      const objectStorage = new ObjectStorageService();
      const uploadURL = await objectStorage.getObjectEntityUploadURL();
      const objectPath = objectStorage.normalizeObjectEntityPath(uploadURL);

      res.json({
        uploadURL,
        objectPath,
        metadata: { fileName, contentType, fileSize },
      });
    } catch (error) {
      console.error("Error generating upload URL:", error);
      res.status(500).json({ message: "Failed to generate upload URL" });
    }
  });

  // Create leadership document (after file upload)
  app.post("/api/leadership-documents", protectedRoute, requireSchoolFeature("feature_leadership_module"), requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const uploadedByUserId = user?.claims?.sub || userId;
      const body = sanitizeBody(req.body);
      
      const { title, description, fileType, fileName, filePath, fileSize, mimeType, levelId, accessLevel } = body;
      
      if (!title || !fileType || !fileName || !filePath) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      const doc = await storage.createLeadershipDocument(userId, {
        title,
        description: description || null,
        fileType,
        fileName,
        filePath,
        fileSize: fileSize || null,
        mimeType: mimeType || null,
        levelId: levelId || null,
        accessLevel: accessLevel || 'leadership',
        uploadedByUserId,
      });
      
      res.status(201).json(doc);
    } catch (error) {
      console.error("Error creating leadership document:", error);
      res.status(500).json({ message: "Failed to create document" });
    }
  });

  // Update leadership document
  app.patch("/api/leadership-documents/:id", protectedRoute, requireSchoolFeature("feature_leadership_module"), requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      
      const existing = await storage.getLeadershipDocument(userId, req.params.id);
      if (!existing) {
        return res.status(404).json({ message: "Document not found" });
      }

      const doc = await storage.updateLeadershipDocument(userId, req.params.id, body);
      res.json(doc);
    } catch (error) {
      console.error("Error updating leadership document:", error);
      res.status(500).json({ message: "Failed to update document" });
    }
  });

  // Delete leadership document (soft delete)
  app.delete("/api/leadership-documents/:id", protectedRoute, requireSchoolFeature("feature_leadership_module"), requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      
      const existing = await storage.getLeadershipDocument(userId, req.params.id);
      if (!existing) {
        return res.status(404).json({ message: "Document not found" });
      }

      await storage.deleteLeadershipDocument(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting leadership document:", error);
      res.status(500).json({ message: "Failed to delete document" });
    }
  });

  // Serve leadership document (with access control)
  app.get("/api/leadership-documents/:id/download", protectedRoute, requireSchoolFeature("feature_leadership_module"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const doc = await storage.getLeadershipDocument(userId, req.params.id);
      
      if (!doc) {
        return res.status(404).json({ message: "Document not found" });
      }

      const { ObjectStorageService } = await import('./replit_integrations/object_storage/objectStorage');
      const objectStorage = new ObjectStorageService();
      const objectFile = await objectStorage.getObjectEntityFile(doc.filePath);
      await objectStorage.downloadObject(objectFile, res);
    } catch (error) {
      console.error("Error downloading leadership document:", error);
      res.status(500).json({ message: "Failed to download document" });
    }
  });

  // ==========================================
  // Training Assignments Endpoints
  // ==========================================

  // Get student's training assignments (staff view)
  app.get("/api/students/:id/training", protectedRoute, requireSchoolFeature("feature_student_training_inbox"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const studentId = req.params.id;
      
      // Verify student exists
      const student = await storage.getStudent(userId, studentId);
      if (!student) {
        return res.status(404).json({ message: "Student not found" });
      }
      
      const assignments = await storage.getStudentTrainingAssignments(userId, studentId);
      res.json(assignments);
    } catch (error) {
      console.error("Error fetching student training:", error);
      res.status(500).json({ message: "Failed to fetch training assignments" });
    }
  });

  // Assign training to student
  app.post("/api/students/:id/training/assign", protectedRoute, requireSchoolFeature("feature_student_training_inbox"), requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const studentId = req.params.id;
      const user = req.user as any;
      const assignedByUserId = user?.claims?.sub || userId;
      
      // Verify student exists
      const student = await storage.getStudent(userId, studentId);
      if (!student) {
        return res.status(404).json({ message: "Student not found" });
      }
      
      const { trainingItemId, customTitle, customMessage, dueDate } = req.body;
      
      // If trainingItemId provided, verify it exists
      if (trainingItemId) {
        const item = await storage.getTrainingItem(userId, trainingItemId);
        if (!item) {
          return res.status(404).json({ message: "Training item not found" });
        }
      }
      
      // Must have either trainingItemId or customTitle
      if (!trainingItemId && !customTitle) {
        return res.status(400).json({ message: "Either training item or custom title required" });
      }
      
      const assignment = await storage.createTrainingAssignment(userId, {
        studentId,
        trainingItemId: trainingItemId || null,
        customTitle: customTitle || null,
        customMessage: customMessage || null,
        dueDate: dueDate || null,
        status: 'assigned',
        assignedByUserId,
      });
      
      res.status(201).json(assignment);
    } catch (error) {
      console.error("Error assigning training:", error);
      res.status(500).json({ message: "Failed to assign training" });
    }
  });

  // ==========================================
  // Student Self-Access Endpoints (/api/me/training)
  // ==========================================

  // Get logged-in student's training assignments
  app.get("/api/me/training", protectedRoute, requireSchoolFeature("feature_student_training_inbox"), async (req, res) => {
    try {
      const user = req.user as any;
      const userClaimsSub = user?.claims?.sub;
      
      // Find the student record linked to this user
      // This requires the student to have a linkedUserId matching the logged-in user
      const userId = getUserId(req);
      const allStudents = await storage.getStudents(userId);
      const myStudent = allStudents.find((s: any) => s.linkedUserId === userClaimsSub);
      
      if (!myStudent) {
        return res.status(403).json({ message: "No student profile linked to this account" });
      }
      
      const assignments = await storage.getStudentTrainingAssignments(userId, myStudent.id);
      res.json(assignments);
    } catch (error) {
      console.error("Error fetching my training:", error);
      res.status(500).json({ message: "Failed to fetch training assignments" });
    }
  });

  // Mark training as viewed
  app.post("/api/me/training/:assignmentId/viewed", protectedRoute, requireSchoolFeature("feature_student_training_inbox"), async (req, res) => {
    try {
      const user = req.user as any;
      const userClaimsSub = user?.claims?.sub;
      const assignmentId = req.params.assignmentId;
      
      const userId = getUserId(req);
      const allStudents = await storage.getStudents(userId);
      const myStudent = allStudents.find((s: any) => s.linkedUserId === userClaimsSub);
      
      if (!myStudent) {
        return res.status(403).json({ message: "No student profile linked to this account" });
      }
      
      // Verify assignment belongs to this student
      const assignment = await storage.getTrainingAssignment(userId, assignmentId);
      if (!assignment || assignment.studentId !== myStudent.id) {
        return res.status(404).json({ message: "Training assignment not found" });
      }
      
      const updated = await storage.markTrainingViewed(userId, assignmentId);
      res.json(updated);
    } catch (error) {
      console.error("Error marking training viewed:", error);
      res.status(500).json({ message: "Failed to mark training as viewed" });
    }
  });

  // Mark training as completed
  app.post("/api/me/training/:assignmentId/completed", protectedRoute, requireSchoolFeature("feature_student_training_inbox"), async (req, res) => {
    try {
      const user = req.user as any;
      const userClaimsSub = user?.claims?.sub;
      const assignmentId = req.params.assignmentId;
      
      const userId = getUserId(req);
      const allStudents = await storage.getStudents(userId);
      const myStudent = allStudents.find((s: any) => s.linkedUserId === userClaimsSub);
      
      if (!myStudent) {
        return res.status(403).json({ message: "No student profile linked to this account" });
      }
      
      // Verify assignment belongs to this student
      const assignment = await storage.getTrainingAssignment(userId, assignmentId);
      if (!assignment || assignment.studentId !== myStudent.id) {
        return res.status(404).json({ message: "Training assignment not found" });
      }
      
      const updated = await storage.markTrainingCompleted(userId, assignmentId);
      res.json(updated);
    } catch (error) {
      console.error("Error marking training completed:", error);
      res.status(500).json({ message: "Failed to mark training as completed" });
    }
  });

  // ==========================================
  // Staff Assessment System (Owner Dashboard)
  // ==========================================

  // Assessment Templates
  app.get("/api/assessment-templates", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const templates = await storage.getAssessmentTemplates(userId);
      res.json(templates);
    } catch (error) {
      console.error("Error fetching assessment templates:", error);
      res.status(500).json({ message: "Failed to fetch assessment templates" });
    }
  });

  app.get("/api/assessment-templates/:id", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const template = await storage.getAssessmentTemplate(userId, req.params.id);
      if (!template) {
        return res.status(404).json({ message: "Assessment template not found" });
      }
      res.json(template);
    } catch (error) {
      console.error("Error fetching assessment template:", error);
      res.status(500).json({ message: "Failed to fetch assessment template" });
    }
  });

  app.post("/api/assessment-templates", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertAssessmentTemplateSchema.omit({ userId: true }).parse(body);
      const template = await storage.createAssessmentTemplate(userId, data);
      res.status(201).json(template);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid template data", errors: error.errors });
      }
      console.error("Error creating assessment template:", error);
      res.status(500).json({ message: "Failed to create assessment template" });
    }
  });

  app.patch("/api/assessment-templates/:id", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertAssessmentTemplateSchema.omit({ userId: true }).partial().parse(body);
      const template = await storage.updateAssessmentTemplate(userId, req.params.id, data);
      res.json(template);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid template data", errors: error.errors });
      }
      console.error("Error updating assessment template:", error);
      res.status(500).json({ message: "Failed to update assessment template" });
    }
  });

  app.delete("/api/assessment-templates/:id", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteAssessmentTemplate(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting assessment template:", error);
      res.status(500).json({ message: "Failed to delete assessment template" });
    }
  });

  // Assessment Categories
  app.get("/api/assessment-templates/:templateId/categories", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const categories = await storage.getAssessmentCategories(userId, req.params.templateId);
      res.json(categories);
    } catch (error) {
      console.error("Error fetching assessment categories:", error);
      res.status(500).json({ message: "Failed to fetch assessment categories" });
    }
  });

  app.post("/api/assessment-templates/:templateId/categories", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertAssessmentCategorySchema.omit({ userId: true, templateId: true }).parse(body);
      const category = await storage.createAssessmentCategory(userId, { ...data, templateId: req.params.templateId });
      res.status(201).json(category);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid category data", errors: error.errors });
      }
      console.error("Error creating assessment category:", error);
      res.status(500).json({ message: "Failed to create assessment category" });
    }
  });

  app.patch("/api/assessment-categories/:id", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertAssessmentCategorySchema.omit({ userId: true, templateId: true }).partial().parse(body);
      const category = await storage.updateAssessmentCategory(userId, req.params.id, data);
      res.json(category);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid category data", errors: error.errors });
      }
      console.error("Error updating assessment category:", error);
      res.status(500).json({ message: "Failed to update assessment category" });
    }
  });

  app.delete("/api/assessment-categories/:id", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteAssessmentCategory(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting assessment category:", error);
      res.status(500).json({ message: "Failed to delete assessment category" });
    }
  });

  // Assessment Questions
  app.get("/api/assessment-categories/:categoryId/questions", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const questions = await storage.getAssessmentQuestions(userId, req.params.categoryId);
      res.json(questions);
    } catch (error) {
      console.error("Error fetching assessment questions:", error);
      res.status(500).json({ message: "Failed to fetch assessment questions" });
    }
  });

  app.get("/api/assessment-templates/:templateId/questions", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const questions = await storage.getAssessmentQuestionsByTemplate(userId, req.params.templateId);
      res.json(questions);
    } catch (error) {
      console.error("Error fetching assessment questions:", error);
      res.status(500).json({ message: "Failed to fetch assessment questions" });
    }
  });

  app.post("/api/assessment-categories/:categoryId/questions", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertAssessmentQuestionSchema.omit({ userId: true, categoryId: true }).parse(body);
      const question = await storage.createAssessmentQuestion(userId, { ...data, categoryId: req.params.categoryId });
      res.status(201).json(question);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid question data", errors: error.errors });
      }
      console.error("Error creating assessment question:", error);
      res.status(500).json({ message: "Failed to create assessment question" });
    }
  });

  app.patch("/api/assessment-questions/:id", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertAssessmentQuestionSchema.omit({ userId: true, categoryId: true }).partial().parse(body);
      const question = await storage.updateAssessmentQuestion(userId, req.params.id, data);
      res.json(question);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid question data", errors: error.errors });
      }
      console.error("Error updating assessment question:", error);
      res.status(500).json({ message: "Failed to update assessment question" });
    }
  });

  app.delete("/api/assessment-questions/:id", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteAssessmentQuestion(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting assessment question:", error);
      res.status(500).json({ message: "Failed to delete assessment question" });
    }
  });

  // Assessment Instances
  app.get("/api/assessment-instances", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { staffMemberId, status } = req.query;
      const instances = await storage.getAssessmentInstances(
        userId,
        staffMemberId as string | undefined,
        status as string | undefined
      );
      res.json(instances);
    } catch (error) {
      console.error("Error fetching assessment instances:", error);
      res.status(500).json({ message: "Failed to fetch assessment instances" });
    }
  });

  app.get("/api/assessment-instances/:id", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const instance = await storage.getAssessmentInstance(userId, req.params.id);
      if (!instance) {
        return res.status(404).json({ message: "Assessment instance not found" });
      }
      res.json(instance);
    } catch (error) {
      console.error("Error fetching assessment instance:", error);
      res.status(500).json({ message: "Failed to fetch assessment instance" });
    }
  });

  app.post("/api/assessment-instances", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertAssessmentInstanceSchema.omit({ userId: true }).parse(body);
      const instance = await storage.createAssessmentInstance(userId, data);
      res.status(201).json(instance);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid assessment data", errors: error.errors });
      }
      console.error("Error creating assessment instance:", error);
      res.status(500).json({ message: "Failed to create assessment instance" });
    }
  });

  app.patch("/api/assessment-instances/:id", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertAssessmentInstanceSchema.omit({ userId: true, templateId: true, staffMemberId: true }).partial().parse(body);
      const instance = await storage.updateAssessmentInstance(userId, req.params.id, data);
      res.json(instance);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid assessment data", errors: error.errors });
      }
      console.error("Error updating assessment instance:", error);
      res.status(500).json({ message: "Failed to update assessment instance" });
    }
  });

  app.post("/api/assessment-instances/:id/complete", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { overallScore, notes } = req.body;
      const instance = await storage.completeAssessment(userId, req.params.id, overallScore, notes);
      res.json(instance);
    } catch (error) {
      console.error("Error completing assessment:", error);
      res.status(500).json({ message: "Failed to complete assessment" });
    }
  });

  app.post("/api/assessment-instances/:id/acknowledge", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const instance = await storage.acknowledgeAssessment(userId, req.params.id);
      res.json(instance);
    } catch (error) {
      console.error("Error acknowledging assessment:", error);
      res.status(500).json({ message: "Failed to acknowledge assessment" });
    }
  });

  app.delete("/api/assessment-instances/:id", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteAssessmentInstance(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting assessment instance:", error);
      res.status(500).json({ message: "Failed to delete assessment instance" });
    }
  });

  // Assessment Responses
  app.get("/api/assessment-instances/:instanceId/responses", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const responses = await storage.getAssessmentResponses(userId, req.params.instanceId);
      res.json(responses);
    } catch (error) {
      console.error("Error fetching assessment responses:", error);
      res.status(500).json({ message: "Failed to fetch assessment responses" });
    }
  });

  app.post("/api/assessment-instances/:instanceId/responses", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertAssessmentResponseSchema.omit({ userId: true, instanceId: true }).parse(body);
      const response = await storage.createAssessmentResponse(userId, { ...data, instanceId: req.params.instanceId });
      res.status(201).json(response);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid response data", errors: error.errors });
      }
      console.error("Error creating assessment response:", error);
      res.status(500).json({ message: "Failed to create assessment response" });
    }
  });

  app.post("/api/assessment-instances/:instanceId/responses/batch", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { responses } = req.body;
      if (!Array.isArray(responses)) {
        return res.status(400).json({ message: "Responses must be an array" });
      }
      const responseSchema = insertAssessmentResponseSchema.omit({ userId: true, instanceId: true });
      const validatedResponses = responses.map((r: any) => {
        const sanitized = sanitizeBody(r);
        const validated = responseSchema.parse(sanitized);
        return { ...validated, instanceId: req.params.instanceId };
      });
      const created = await storage.createAssessmentResponsesBatch(userId, validatedResponses);
      res.status(201).json(created);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid response data", errors: error.errors });
      }
      console.error("Error creating assessment responses:", error);
      res.status(500).json({ message: "Failed to create assessment responses" });
    }
  });

  app.patch("/api/assessment-responses/:id", protectedRoute, requirePermission("oos.full"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertAssessmentResponseSchema.omit({ userId: true, instanceId: true, questionId: true }).partial().parse(body);
      const response = await storage.updateAssessmentResponse(userId, req.params.id, data);
      res.json(response);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid response data", errors: error.errors });
      }
      console.error("Error updating assessment response:", error);
      res.status(500).json({ message: "Failed to update assessment response" });
    }
  });

  // =====================
  // INSTRUCTOR PORTAL API
  // =====================

  // Instructor portal - login
  app.post("/api/instructor-portal/login", async (req, res) => {
    try {
      const { email, schoolId, password } = req.body;
      
      if (!email || !schoolId || !password) {
        return res.status(400).json({ message: "Email, password, and schoolId are required" });
      }
      
      // Find instructor by email and schoolId (userId)
      const instructor = await storage.getInstructorByEmail(schoolId, email);
      
      if (!instructor) {
        return res.status(401).json({ message: "Invalid email or school" });
      }
      
      const isValidPassword = await bcrypt.compare(password, instructor.password);
      
      if (!isValidPassword) {
        return res.status(401).json({ message: "Invalid email or password" });
      }
      
      if (!instructor.isActive) {
        return res.status(403).json({ message: "Account is inactive" });
      }
      
      // Update last login
      await storage.updateInstructor(schoolId, instructor.id, { 
        lastLoginAt: new Date().toISOString() 
      });
      
      // Return instructor info and session token
      const { password: _, ...safeInstructor } = instructor;
      res.json({
        instructor: safeInstructor,
        schoolId,
        token: signInstructorToken({ instructorId: instructor.id, schoolId })
      });
    } catch (error) {
      console.error("Instructor login error:", error);
      res.status(500).json({ message: "Login failed" });
    }
  });

  // Instructor portal middleware to verify instructor token
  const verifyInstructorToken = async (req: any, res: any, next: any) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    
    try {
      const token = authHeader.substring(7);
      const decoded = JSON.parse(Buffer.from(token, 'base64').toString());
      const { instructorId, schoolId } = decoded;
      
      if (!instructorId || !schoolId) {
        return res.status(401).json({ message: "Invalid token" });
      }
      
      const instructor = await storage.getInstructor(schoolId, instructorId);
      if (!instructor || !instructor.isActive) {
        return res.status(401).json({ message: "Invalid or inactive account" });
      }
      
      req.instructorUser = { ...instructor, schoolId };
      next();
    } catch (error) {
      return res.status(401).json({ message: "Invalid token" });
    }
  };

  // Instructor portal - get profile
  app.get("/api/instructor-portal/profile", verifyInstructorToken, async (req: any, res) => {
    try {
      const { password: _, ...safeInstructor } = req.instructorUser;
      res.json(safeInstructor);
    } catch (error) {
      console.error("Error fetching instructor profile:", error);
      res.status(500).json({ message: "Failed to fetch profile" });
    }
  });

  // Instructor portal - update password
  app.patch("/api/instructor-portal/password", verifyInstructorToken, async (req: any, res) => {
    try {
      const { schoolId, id } = req.instructorUser;
      const { currentPassword, newPassword } = req.body;
      
      if (!currentPassword || !newPassword) {
        return res.status(400).json({ message: "Current and new password required" });
      }
      
      const instructor = await storage.getInstructor(schoolId, id);
      if (!instructor) {
        return res.status(404).json({ message: "Instructor not found" });
      }
      
      const isValid = await bcrypt.compare(currentPassword, instructor.password);
      if (!isValid) {
        return res.status(400).json({ message: "Current password is incorrect" });
      }
      
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await storage.updateInstructor(schoolId, id, { password: hashedPassword });
      
      res.json({ message: "Password updated successfully" });
    } catch (error) {
      console.error("Error updating instructor password:", error);
      res.status(500).json({ message: "Failed to update password" });
    }
  });

  // Instructor portal - get class plans
  app.get("/api/instructor-portal/class-plans", verifyInstructorToken, async (req: any, res) => {
    try {
      const { schoolId, id: instructorId } = req.instructorUser;
      const plans = await storage.getClassPlansForInstructor(schoolId, instructorId);
      res.json(plans);
    } catch (error) {
      console.error("Error fetching class plans:", error);
      res.status(500).json({ message: "Failed to fetch class plans" });
    }
  });

  // Instructor portal - get single class plan
  app.get("/api/instructor-portal/class-plans/:planId", verifyInstructorToken, async (req: any, res) => {
    try {
      const { schoolId, id: instructorId } = req.instructorUser;
      const { planId } = req.params;
      
      const plan = await storage.getClassPlan(schoolId, planId);
      if (!plan) {
        return res.status(404).json({ message: "Class plan not found" });
      }
      
      // Check if instructor has access to this plan
      if (plan.targetInstructors && plan.targetInstructors.length > 0) {
        if (!plan.targetInstructors.includes(instructorId)) {
          return res.status(403).json({ message: "Access denied" });
        }
      }
      
      res.json(plan);
    } catch (error) {
      console.error("Error fetching class plan:", error);
      res.status(500).json({ message: "Failed to fetch class plan" });
    }
  });

  // Instructor portal - get messages
  app.get("/api/instructor-portal/messages", verifyInstructorToken, async (req: any, res) => {
    try {
      const { schoolId, id: instructorId } = req.instructorUser;
      const messages = await storage.getInstructorMessagesForInstructor(schoolId, instructorId);
      
      // Filter out expired messages
      const now = new Date();
      const activeMessages = messages.filter(msg => {
        if (!msg.expiresAt) return true;
        return new Date(msg.expiresAt) > now;
      });
      
      res.json(activeMessages);
    } catch (error) {
      console.error("Error fetching instructor messages:", error);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  // Instructor portal - mark message as read
  app.post("/api/instructor-portal/messages/:messageId/read", verifyInstructorToken, async (req: any, res) => {
    try {
      const { schoolId, id: instructorId } = req.instructorUser;
      const { messageId } = req.params;
      
      const message = await storage.getInstructorMessages(schoolId);
      const targetMessage = message.find(m => m.id === messageId);
      
      if (!targetMessage) {
        return res.status(404).json({ message: "Message not found" });
      }
      
      // Add instructorId to readBy array if not already present
      const readBy = targetMessage.readBy || [];
      if (!readBy.includes(instructorId)) {
        readBy.push(instructorId);
        await storage.updateInstructorMessage(schoolId, messageId, { readBy });
      }
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error marking message as read:", error);
      res.status(500).json({ message: "Failed to mark message as read" });
    }
  });

  // Instructor portal - get school info (limited)
  app.get("/api/instructor-portal/school", verifyInstructorToken, async (req: any, res) => {
    try {
      const { schoolId } = req.instructorUser;
      const profile = await storage.getSchoolProfile(schoolId);
      
      if (!profile) {
        return res.json({ name: "Your School" });
      }
      
      // Return limited school info
      res.json({
        name: profile.schoolName || "Your School",
        logoUrl: profile.logoUrl
      });
    } catch (error) {
      console.error("Error fetching school info:", error);
      res.status(500).json({ message: "Failed to fetch school info" });
    }
  });

  // Instructor portal - get vault documents shared to portal
  app.get("/api/instructor-portal/vault/documents", verifyInstructorToken, async (req: any, res) => {
    try {
      const { schoolId } = req.instructorUser;
      const allDocs = await storage.getVaultDocuments(schoolId);
      const sharedDocs = allDocs.filter(d => d.sharedToPortal === 1 && d.isArchived === 0);
      const categories = await storage.getVaultCategories(schoolId);

      const docsWithVersions = await Promise.all(sharedDocs.map(async (doc) => {
        const versions = await storage.getVaultDocumentVersions(schoolId, doc.id);
        const raw = versions.find(v => v.isCurrent === 1) || versions[0];
        const currentVersion = raw ? { id: raw.id, versionLabel: raw.versionLabel, fileName: raw.fileName, fileSize: raw.fileSize, uploadedAt: raw.uploadedAt } : null;
        const category = categories.find(c => c.id === doc.categoryId);
        return { id: doc.id, title: doc.title, description: doc.description, categoryName: category?.name || null, isPinned: doc.isPinned, isRequired: doc.isRequired, currentVersion };
      }));

      res.json(docsWithVersions);
    } catch (error) {
      console.error("Error fetching instructor portal vault documents:", error);
      res.status(500).json({ message: "Failed to fetch documents" });
    }
  });

  // Instructor portal - download vault document version
  app.get("/api/instructor-portal/vault/download/:versionId", verifyInstructorToken, async (req: any, res) => {
    try {
      const { schoolId } = req.instructorUser;
      const { versionId } = req.params;
      const allDocs = await storage.getVaultDocuments(schoolId);
      const sharedDocs = allDocs.filter(d => d.sharedToPortal === 1 && d.isArchived === 0);
      let targetVersion = null;
      for (const doc of sharedDocs) {
        const versions = await storage.getVaultDocumentVersions(schoolId, doc.id);
        const found = versions.find(v => v.id === versionId);
        if (found) { targetVersion = found; break; }
      }
      if (!targetVersion) return res.status(404).json({ message: "Version not found" });
      res.redirect(targetVersion.objectPath);
    } catch (error) {
      console.error("Error downloading instructor portal vault document:", error);
      res.status(500).json({ message: "Failed to download document" });
    }
  });

  // Instructor portal - acknowledge vault document
  app.post("/api/instructor-portal/vault/acknowledge", verifyInstructorToken, async (req: any, res) => {
    try {
      const { schoolId, email, name } = req.instructorUser;
      const { documentId, versionId: rawVersionId } = req.body;
      if (!documentId || typeof documentId !== 'string') {
        return res.status(400).json({ message: "documentId is required" });
      }
      const doc = await storage.getVaultDocument(schoolId, documentId);
      if (!doc || doc.sharedToPortal !== 1 || doc.isArchived === 1) {
        return res.status(404).json({ message: "Document not found" });
      }
      const versions = await storage.getVaultDocumentVersions(schoolId, documentId);
      let resolvedVersionId = rawVersionId;
      if (resolvedVersionId && typeof resolvedVersionId === 'string') {
        const versionBelongs = versions.some(v => v.id === resolvedVersionId);
        if (!versionBelongs) {
          return res.status(400).json({ message: "Version does not belong to this document" });
        }
      } else {
        const current = versions.find(v => v.isCurrent === 1) || versions[0];
        resolvedVersionId = current?.id || `doc-${documentId}`;
      }
      const instructorId = req.instructorUser.id;
      let staffId = instructorId;
      try {
        const staffMembers = await storage.getStaffMembers(schoolId);
        const instructorsList = await storage.getInstructors(schoolId);
        const instructor = instructorsList.find(i => i.id === instructorId);
        if (instructor?.linkedStaffId) {
          staffId = instructor.linkedStaffId;
        } else {
          const matchedStaff = staffMembers.find(s => s.email === email);
          if (matchedStaff) staffId = matchedStaff.id;
        }
      } catch {}
      const ack = await storage.createVaultAcknowledgement(schoolId, {
        documentId,
        versionId: resolvedVersionId,
        staffId,
      });
      res.status(201).json(ack);
    } catch (error) {
      console.error("Error acknowledging instructor portal vault document:", error);
      res.status(500).json({ message: "Failed to acknowledge document" });
    }
  });

  // Instructor portal - get my acknowledgements
  app.get("/api/instructor-portal/vault/acknowledgements", verifyInstructorToken, async (req: any, res) => {
    try {
      const { schoolId, email } = req.instructorUser;
      const allAcks = await storage.getVaultAcknowledgements(schoolId);
      const myAcks = allAcks.filter(a => a.staffEmail === email);
      res.json(myAcks);
    } catch (error) {
      console.error("Error fetching instructor portal vault acknowledgements:", error);
      res.status(500).json({ message: "Failed to fetch acknowledgements" });
    }
  });

  // =====================
  // INSTRUCTOR APP API (new mobile-first instructor app)
  // =====================

  const INSTRUCTOR_TOKEN_SECRET = process.env.SESSION_SECRET || process.env.REPL_ID || 'budo-instructor-secret';

  function signInstructorToken(payload: { instructorId: string; schoolId: string }): string {
    const data = Buffer.from(JSON.stringify(payload)).toString('base64');
    const sig = crypto.createHmac('sha256', INSTRUCTOR_TOKEN_SECRET).update(data).digest('base64url');
    return `${data}.${sig}`;
  }

  function verifyInstructorTokenSignature(token: string): { instructorId: string; schoolId: string } | null {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [data, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', INSTRUCTOR_TOKEN_SECRET).update(data).digest('base64url');
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
    try {
      return JSON.parse(Buffer.from(data, 'base64').toString());
    } catch {
      return null;
    }
  }

  const verifyInstructorAppToken = async (req: any, res: any, next: any) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    try {
      const token = authHeader.substring(7);
      const decoded = verifyInstructorTokenSignature(token);
      if (!decoded || !decoded.instructorId || !decoded.schoolId) {
        return res.status(401).json({ message: "Invalid token" });
      }
      const instructor = await storage.getInstructor(decoded.schoolId, decoded.instructorId);
      if (!instructor || !instructor.isActive) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      req.instructorUser = { ...instructor, schoolId: decoded.schoolId };
      next();
    } catch {
      return res.status(401).json({ message: "Invalid token" });
    }
  };

  app.post("/api/instructor-app/login", async (req, res) => {
    try {
      const { email, password, schoolSlug } = req.body;
      if (!email || !password || !schoolSlug) {
        return res.status(400).json({ message: "Email, password, and school are required" });
      }
      const [profile] = await db.select().from(schoolProfile).where(eq(schoolProfile.slug, schoolSlug.toLowerCase()));
      if (!profile) {
        return res.status(404).json({ message: "School not found" });
      }
      const instructor = await storage.getInstructorByEmail(profile.userId, email);
      if (!instructor) {
        return res.status(401).json({ message: "Invalid email or password" });
      }
      const isValid = await bcrypt.compare(password, instructor.password);
      if (!isValid) {
        return res.status(401).json({ message: "Invalid email or password" });
      }
      if (!instructor.isActive) {
        return res.status(403).json({ message: "Account is inactive" });
      }
      await storage.updateInstructor(profile.userId, instructor.id, { lastLoginAt: new Date().toISOString() });
      const { password: _, ...safe } = instructor;
      res.json({
        instructor: safe,
        schoolId: profile.userId,
        token: signInstructorToken({ instructorId: instructor.id, schoolId: profile.userId }),
      });
    } catch (error) {
      console.error("Instructor app login error:", error);
      res.status(500).json({ message: "Login failed" });
    }
  });

  app.get("/api/instructor-app/invite/:token/validate", async (req, res) => {
    try {
      const { token } = req.params;
      const [invite] = await db.select().from(instructorAppInvites).where(eq(instructorAppInvites.token, token));
      if (!invite) {
        return res.status(404).json({ message: "Invite not found" });
      }
      if (invite.status !== "pending") {
        return res.status(400).json({ message: "This invite has already been used" });
      }
      if (new Date(invite.expiresAt) < new Date()) {
        return res.status(400).json({ message: "This invite has expired" });
      }
      const [profile] = await db.select().from(schoolProfile).where(eq(schoolProfile.userId, invite.userId));
      res.json({
        email: invite.email,
        firstName: invite.firstName,
        lastName: invite.lastName,
        role: invite.role,
        schoolName: profile?.schoolName || "School",
        schoolSlug: profile?.slug,
        logoUrl: profile?.logoUrl,
        primaryColor: profile?.primaryColor,
      });
    } catch (error) {
      console.error("Invite validation error:", error);
      res.status(500).json({ message: "Failed to validate invite" });
    }
  });

  app.post("/api/instructor-app/invite/:token/accept", async (req, res) => {
    try {
      const { token } = req.params;
      const { password } = req.body;
      if (!password || password.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }
      const [invite] = await db.select().from(instructorAppInvites).where(eq(instructorAppInvites.token, token));
      if (!invite || invite.status !== "pending") {
        return res.status(400).json({ message: "Invalid or used invite" });
      }
      if (new Date(invite.expiresAt) < new Date()) {
        return res.status(400).json({ message: "Invite has expired" });
      }
      const hashedPassword = await bcrypt.hash(password, 10);
      let instructor = await storage.getInstructorByEmail(invite.userId, invite.email);
      if (instructor) {
        await storage.updateInstructor(invite.userId, instructor.id, { password: hashedPassword, isActive: 1 });
      } else {
        instructor = await storage.createInstructor(invite.userId, {
          userId: invite.userId,
          email: invite.email,
          password: hashedPassword,
          firstName: invite.firstName || "",
          lastName: invite.lastName || "",
          isActive: 1,
          linkedStaffId: invite.staffMemberId || undefined,
        });
      }
      await db.update(instructorAppInvites).set({
        status: "accepted",
        acceptedAt: new Date().toISOString(),
        instructorId: instructor.id,
      }).where(eq(instructorAppInvites.id, invite.id));
      const [profile] = await db.select().from(schoolProfile).where(eq(schoolProfile.userId, invite.userId));
      res.json({ success: true, schoolSlug: profile?.slug });
    } catch (error) {
      console.error("Invite accept error:", error);
      res.status(500).json({ message: "Failed to accept invite" });
    }
  });

  app.get("/api/instructor-app/dashboard", verifyInstructorAppToken, async (req: any, res) => {
    try {
      const { schoolId } = req.instructorUser;
      const profile = await storage.getSchoolProfile(schoolId);
      const allClasses = await storage.getClasses(schoolId);
      const today = new Date();
      const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      const todayName = dayNames[today.getDay()];
      const todaysClasses = allClasses.filter(c => c.day === todayName);
      const announcements = await storage.getAnnouncements(schoolId);
      const activeAnnouncements = announcements.filter(a => a.status === "published").slice(0, 5);
      const { password: _, ...safeInstructor } = req.instructorUser;
      res.json({
        instructor: safeInstructor,
        school: { name: profile?.schoolName, logoUrl: profile?.logoUrl, primaryColor: profile?.primaryColor, secondaryColor: profile?.secondaryColor },
        todaysClasses: todaysClasses.map(c => ({ id: c.id, name: c.name, time: c.time, day: c.day, duration: c.duration, location: c.location, level: c.level, enrolled: c.enrolled, capacity: c.capacity, classType: c.classType })),
        announcements: activeAnnouncements.map(a => ({ id: a.id, title: a.title, content: a.content, createdAt: a.createdAt })),
      });
    } catch (error) {
      console.error("Instructor dashboard error:", error);
      res.status(500).json({ message: "Failed to load dashboard" });
    }
  });

  app.get("/api/instructor-app/classes/today", verifyInstructorAppToken, async (req: any, res) => {
    try {
      const { schoolId } = req.instructorUser;
      const allClasses = await storage.getClasses(schoolId);
      const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      const todayName = dayNames[new Date().getDay()];
      const todaysClasses = allClasses.filter(c => c.day === todayName);
      res.json(todaysClasses);
    } catch (error) {
      res.status(500).json({ message: "Failed to load classes" });
    }
  });

  app.get("/api/instructor-app/classes/:id/register", verifyInstructorAppToken, async (req: any, res) => {
    try {
      const { schoolId } = req.instructorUser;
      const cls = await storage.getClass(schoolId, req.params.id);
      if (!cls) return res.status(404).json({ message: "Class not found" });
      const allStudents = await storage.getStudents(schoolId);
      const enrolled = allStudents.filter(s => cls.studentIds?.includes(s.id));
      const todayStr = new Date().toISOString().split("T")[0];
      const allAttendance = await storage.getAttendanceRecords(schoolId);
      const todayAttendance = allAttendance.filter(a => a.classId === cls.id && a.date === todayStr);
      res.json({
        class: { id: cls.id, name: cls.name, time: cls.time, day: cls.day, location: cls.location },
        students: enrolled.map(s => {
          const record = todayAttendance.find(a => a.studentId === s.id);
          return { id: s.id, firstName: s.firstName, lastName: s.lastName, rank: s.rank, beltColor: s.beltColor, status: record?.status || null };
        }),
      });
    } catch (error) {
      console.error("Register load error:", error);
      res.status(500).json({ message: "Failed to load register" });
    }
  });

  app.post("/api/instructor-app/classes/:id/attendance", verifyInstructorAppToken, async (req: any, res) => {
    try {
      const { schoolId } = req.instructorUser;
      const { records } = req.body;
      if (!Array.isArray(records)) return res.status(400).json({ message: "records array required" });
      const cls = await storage.getClass(schoolId, req.params.id);
      if (!cls) return res.status(404).json({ message: "Class not found" });
      const todayStr = new Date().toISOString().split("T")[0];
      for (const r of records) {
        if (!r.studentId || !r.status) continue;
        const existing = (await storage.getAttendanceRecords(schoolId)).find(
          a => a.classId === cls.id && a.studentId === r.studentId && a.date === todayStr
        );
        if (existing) {
          await storage.updateAttendanceRecord(schoolId, existing.id, { status: r.status });
        } else {
          await storage.createAttendanceRecord(schoolId, {
            studentId: r.studentId,
            classId: cls.id,
            date: todayStr,
            status: r.status,
            markedBy: `instructor:${req.instructorUser.id}`,
          });
        }
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Attendance save error:", error);
      res.status(500).json({ message: "Failed to save attendance" });
    }
  });

  app.get("/api/instructor-app/award-types", verifyInstructorAppToken, async (req: any, res) => {
    try {
      const { schoolId } = req.instructorUser;
      const awardTypes = await storage.getAwardTypes(schoolId);
      res.json(awardTypes.filter((t: any) => t.isActive === 1));
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch award types" });
    }
  });

  app.post("/api/instructor-app/students/:studentId/awards", verifyInstructorAppToken, async (req: any, res) => {
    try {
      const { schoolId } = req.instructorUser;
      const { awardTypeId } = req.body;
      if (!awardTypeId) {
        return res.status(400).json({ message: "awardTypeId is required" });
      }
      const student = await storage.getStudent(schoolId, req.params.studentId);
      if (!student) {
        return res.status(404).json({ message: "Student not found" });
      }
      const awardType = await storage.getAwardType(schoolId, awardTypeId);
      if (!awardType) {
        return res.status(404).json({ message: "Award type not found" });
      }
      if (awardType.isActive !== 1) {
        return res.status(400).json({ message: "Award type is not active" });
      }
      const data = {
        studentId: req.params.studentId,
        awardTypeId: awardType.id,
        awardTypeName: awardType.name,
        pointsAwarded: awardType.pointValue,
        awardedAt: new Date().toISOString(),
        note: `Awarded by instructor via Instructor App`,
      };
      const award = await storage.createStudentAward(schoolId, data);
      res.status(201).json(award);
    } catch (error) {
      console.error("Instructor app award error:", error);
      res.status(500).json({ message: "Failed to award points" });
    }
  });

  app.get("/api/instructor-app/students", verifyInstructorAppToken, async (req: any, res) => {
    try {
      const { schoolId } = req.instructorUser;
      const allStudents = await storage.getStudents(schoolId);
      const q = (req.query.q as string || "").toLowerCase();
      const filtered = q ? allStudents.filter(s =>
        s.firstName.toLowerCase().includes(q) || s.lastName.toLowerCase().includes(q) || (s.email && s.email.toLowerCase().includes(q))
      ) : allStudents;
      res.json(filtered.slice(0, 50).map(s => ({
        id: s.id, firstName: s.firstName, lastName: s.lastName, email: s.email, rank: s.rank, beltColor: s.beltColor, status: s.status, phone: s.phone,
      })));
    } catch (error) {
      res.status(500).json({ message: "Failed to load students" });
    }
  });

  app.get("/api/instructor-app/lesson-plans", verifyInstructorAppToken, async (req: any, res) => {
    try {
      const { schoolId, id: instructorId } = req.instructorUser;
      const plans = await storage.getClassPlansForInstructor(schoolId, instructorId);
      res.json(plans.map(p => ({
        id: p.id, title: p.title, description: p.description, content: p.content, sections: p.sections, category: p.category, targetInstructors: p.targetInstructors, fileName: p.fileName, filePath: p.filePath ? true : false, createdAt: p.createdAt, pushedAt: p.pushedAt,
      })));
    } catch (error) {
      res.status(500).json({ message: "Failed to load lesson plans" });
    }
  });

  app.get("/api/instructor-app/lesson-plans/:planId/download", verifyInstructorAppToken, async (req: any, res) => {
    try {
      const { schoolId, id: instructorId } = req.instructorUser;
      const { planId } = req.params;
      const plan = await storage.getClassPlan(schoolId, planId);
      if (!plan) return res.status(404).json({ message: "Class plan not found" });
      if (plan.targetInstructors && plan.targetInstructors.length > 0) {
        if (!plan.targetInstructors.includes(instructorId)) {
          return res.status(403).json({ message: "Access denied" });
        }
      }
      if (!plan.filePath) return res.status(404).json({ message: "No file attached to this plan" });
      const { ObjectStorageService, ObjectNotFoundError, objectStorageClient } = await import("./replit_integrations/object_storage/objectStorage");
      const objectStorageService = new ObjectStorageService();
      let objectFile;
      if (plan.filePath.startsWith("/objects/")) {
        objectFile = await objectStorageService.getObjectEntityFile(plan.filePath);
      } else if (plan.filePath.startsWith("/")) {
        const parts = plan.filePath.slice(1).split("/");
        const bucketName = parts[0];
        const objectName = parts.slice(1).join("/");
        const bucket = objectStorageClient.bucket(bucketName);
        objectFile = bucket.file(objectName);
        const [exists] = await objectFile.exists();
        if (!exists) throw new ObjectNotFoundError();
      } else {
        throw new Error("Invalid file path format");
      }
      res.setHeader('Content-Disposition', `inline; filename="${plan.fileName || 'class-plan.pdf'}"`);
      res.setHeader('Content-Type', plan.mimeType || 'application/pdf');
      await objectStorageService.downloadObject(objectFile, res);
    } catch (error: any) {
      console.error("Error downloading class plan file:", error);
      if (error?.name === "ObjectNotFoundError") return res.status(404).json({ message: "File not found" });
      res.status(500).json({ message: "Failed to download file" });
    }
  });

  app.get("/api/instructor-app/announcements", verifyInstructorAppToken, async (req: any, res) => {
    try {
      const { schoolId } = req.instructorUser;
      const announcements = await storage.getAnnouncements(schoolId);
      res.json(announcements.filter(a => a.status === "published").slice(0, 20).map(a => ({
        id: a.id, title: a.title, content: a.content, createdAt: a.createdAt,
      })));
    } catch (error) {
      res.status(500).json({ message: "Failed to load announcements" });
    }
  });

  app.get("/api/instructor-app/messages", verifyInstructorAppToken, async (req: any, res) => {
    try {
      const { schoolId, id: instructorId } = req.instructorUser;
      const now = new Date();
      const msgs = await storage.getInstructorMessagesForInstructor(schoolId, instructorId);
      const active = msgs.filter(m => {
        if (!m.publishedAt) return false;
        if (m.expiresAt && new Date(m.expiresAt) < now) return false;
        return true;
      });
      res.json(active.map(m => ({
        id: m.id,
        title: m.title,
        content: m.content,
        priority: m.priority,
        createdAt: m.publishedAt || m.createdAt,
        isRead: m.readBy?.includes(instructorId) || false,
      })));
    } catch (error) {
      console.error("Instructor app messages error:", error);
      res.status(500).json({ message: "Failed to load messages" });
    }
  });

  app.post("/api/instructor-app/messages/:messageId/read", verifyInstructorAppToken, async (req: any, res) => {
    try {
      const { schoolId, id: instructorId } = req.instructorUser;
      const { messageId } = req.params;
      const msgs = await storage.getInstructorMessages(schoolId);
      const msg = msgs.find(m => m.id === messageId);
      if (!msg) return res.status(404).json({ message: "Message not found" });
      const readBy = msg.readBy || [];
      if (!readBy.includes(instructorId)) {
        await storage.updateInstructorMessage(schoolId, messageId, { readBy: [...readBy, instructorId] } as any);
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Mark message read error:", error);
      res.status(500).json({ message: "Failed to mark message as read" });
    }
  });

  app.post("/api/admin/instructor-app/invite", protectedRoute, requirePermission("staff.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { email, firstName, lastName, role, staffMemberId } = req.body;
      if (!email) return res.status(400).json({ message: "Email is required" });
      const profile = await storage.getSchoolProfile(userId);
      if (!profile?.slug) return res.status(400).json({ message: "School slug not configured" });
      const token = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      const [invite] = await db.insert(instructorAppInvites).values({
        userId,
        staffMemberId: staffMemberId || null,
        email,
        firstName: firstName || null,
        lastName: lastName || null,
        role: role || "instructor",
        token,
        status: "pending",
        expiresAt,
      }).returning();
      const inviteUrl = `${req.protocol}://${req.get("host")}/${profile.slug}/instructor/invite/${token}`;
      let emailSent = false;
      try {
        await sendStaffCredentialsEmail(
          email,
          firstName || "Instructor",
          `Your invite link: ${inviteUrl}`,
          inviteUrl,
          profile.smtpEmail ? { smtpEmail: profile.smtpEmail, smtpPassword: profile.smtpPassword || "" } : null
        );
        emailSent = true;
      } catch (e) {
        console.error("Failed to send instructor invite email:", e);
      }
      res.json({ invite, inviteUrl, emailSent, token });
    } catch (error) {
      console.error("Error creating instructor invite:", error);
      res.status(500).json({ message: "Failed to create invite" });
    }
  });

  app.get("/api/admin/instructor-app/invites", protectedRoute, requirePermission("staff.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const invites = await db.select().from(instructorAppInvites).where(eq(instructorAppInvites.userId, userId)).orderBy(descOrder(instructorAppInvites.createdAt));
      res.json(invites);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch invites" });
    }
  });

  app.post("/api/admin/instructor-app/invites/:id/revoke", protectedRoute, requirePermission("staff.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await db.update(instructorAppInvites).set({ status: "revoked" }).where(and(eq(instructorAppInvites.id, req.params.id), eq(instructorAppInvites.userId, userId)));
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to revoke invite" });
    }
  });

  app.post("/api/admin/instructor-app/invites/:id/resend", protectedRoute, requirePermission("staff.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const [invite] = await db.select().from(instructorAppInvites).where(and(eq(instructorAppInvites.id, req.params.id), eq(instructorAppInvites.userId, userId)));
      if (!invite) return res.status(404).json({ message: "Invite not found" });
      if (invite.status === "accepted") return res.status(400).json({ message: "Cannot resend an accepted invite" });
      const newToken = crypto.randomBytes(32).toString("hex");
      const newExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      await db.update(instructorAppInvites).set({ token: newToken, expiresAt: newExpiry, status: "pending" }).where(eq(instructorAppInvites.id, invite.id));
      const profile = await storage.getSchoolProfile(userId);
      const inviteUrl = `${req.protocol}://${req.get("host")}/${profile?.slug}/instructor/invite/${newToken}`;
      let emailSent = false;
      try {
        await sendStaffCredentialsEmail(
          invite.email,
          invite.firstName || "Instructor",
          `Your invite link: ${inviteUrl}`,
          inviteUrl,
          profile?.smtpEmail ? { smtpEmail: profile.smtpEmail, smtpPassword: profile.smtpPassword || "" } : null
        );
        emailSent = true;
      } catch (e) {
        console.error("Failed to resend instructor invite email:", e);
      }
      res.json({ success: true, inviteUrl, emailSent, token: newToken });
    } catch (error) {
      console.error("Error resending invite:", error);
      res.status(500).json({ message: "Failed to resend invite" });
    }
  });

  // =====================
  // ADMIN INSTRUCTOR MANAGEMENT API
  // (Elite plan only - instructor_portal feature)
  // =====================

  // Get all instructors (admin)
  app.get("/api/instructors", protectedRoute, requirePermission("staff.manage"), requirePlanFeature("instructor_portal"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const instructorsList = await storage.getInstructors(userId);
      const allInvites = await db.select().from(instructorAppInvites)
        .where(eq(instructorAppInvites.userId, userId))
        .orderBy(descOrder(instructorAppInvites.createdAt));
      const invitesByInstructor = new Map<string, typeof allInvites[0]>();
      for (const inv of allInvites) {
        if (inv.instructorId && !invitesByInstructor.has(inv.instructorId)) {
          invitesByInstructor.set(inv.instructorId, inv);
        }
      }
      const safeInstructors = instructorsList.map(({ password, ...rest }) => {
        const latestInvite = invitesByInstructor.get(rest.id);
        let appStatus = "not_enabled";
        if (latestInvite) {
          if (latestInvite.status === "accepted") appStatus = "active";
          else if (latestInvite.status === "revoked") appStatus = "revoked";
          else if (latestInvite.expiresAt && new Date(latestInvite.expiresAt) < new Date()) appStatus = "expired";
          else appStatus = "invite_pending";
        }
        return { ...rest, appStatus, appRole: latestInvite?.role || null };
      });
      res.json(safeInstructors);
    } catch (error) {
      console.error("Error fetching instructors:", error);
      res.status(500).json({ message: "Failed to fetch instructors" });
    }
  });

  // Create instructor (admin)
  app.post("/api/instructors", protectedRoute, requirePermission("staff.manage"), requirePlanFeature("instructor_portal"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      
      const { email, firstName, lastName, password, phone, bio, specialties, linkedStaffId } = body;
      
      if (!email || !password || !firstName || !lastName) {
        return res.status(400).json({ message: "Email, password, first name, and last name are required" });
      }
      
      // Check if email already exists
      const existing = await storage.getInstructorByEmail(userId, email);
      if (existing) {
        return res.status(400).json({ message: "An instructor with this email already exists" });
      }
      
      const hashedPassword = await bcrypt.hash(password, 10);
      
      const created = await storage.createInstructor(userId, {
        email,
        password: hashedPassword,
        firstName,
        lastName,
        phone: phone || null,
        bio: bio || null,
        specialties: specialties || [],
        linkedStaffId: linkedStaffId || null,
        isActive: 1
      });
      
      const { password: _, ...safeInstructor } = created;
      res.status(201).json(safeInstructor);
    } catch (error) {
      console.error("Error creating instructor:", error);
      res.status(500).json({ message: "Failed to create instructor" });
    }
  });

  // Update instructor (admin)
  app.patch("/api/instructors/:id", protectedRoute, requirePermission("staff.manage"), requirePlanFeature("instructor_portal"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const body = sanitizeBody(req.body);
      
      // If password is being updated, hash it
      if (body.password) {
        body.password = await bcrypt.hash(body.password, 10);
      }
      
      const updated = await storage.updateInstructor(userId, id, body);
      const { password: _, ...safeInstructor } = updated;
      res.json(safeInstructor);
    } catch (error) {
      console.error("Error updating instructor:", error);
      res.status(500).json({ message: "Failed to update instructor" });
    }
  });

  // Delete instructor (admin)
  app.delete("/api/instructors/:id", protectedRoute, requirePermission("staff.manage"), requirePlanFeature("instructor_portal"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      await storage.deleteInstructor(userId, id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting instructor:", error);
      res.status(500).json({ message: "Failed to delete instructor" });
    }
  });

  const VALID_APP_ROLES = ["assistant_instructor", "instructor", "senior_instructor", "head_instructor", "admin_staff"];

  // Per-instructor app access status
  app.get("/api/admin/instructors/:id/app-access-status", protectedRoute, requirePermission("staff.manage"), requirePlanFeature("instructor_portal"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const instructor = await storage.getInstructor(userId, req.params.id);
      if (!instructor) return res.status(404).json({ message: "Instructor not found" });
      const invites = await db.select().from(instructorAppInvites)
        .where(and(eq(instructorAppInvites.userId, userId), eq(instructorAppInvites.instructorId, req.params.id)))
        .orderBy(descOrder(instructorAppInvites.createdAt));
      const latestInvite = invites[0] || null;
      let appStatus = "not_enabled";
      if (latestInvite) {
        if (latestInvite.status === "accepted") appStatus = "active";
        else if (latestInvite.status === "revoked") appStatus = "revoked";
        else if (latestInvite.expiresAt && new Date(latestInvite.expiresAt) < new Date()) appStatus = "expired";
        else appStatus = "invite_pending";
      }
      res.json({
        appStatus,
        role: latestInvite?.role || "instructor",
        email: instructor.email,
        lastInviteSentAt: latestInvite?.createdAt || null,
        lastLoginAt: instructor.lastLoginAt || null,
        inviteStatus: latestInvite?.status || null,
        inviteId: latestInvite?.id || null,
      });
    } catch (error) {
      console.error("Error fetching instructor app status:", error);
      res.status(500).json({ message: "Failed to fetch app access status" });
    }
  });

  // Enable app access & send invite for a specific instructor
  app.post("/api/admin/instructors/:id/send-invite", protectedRoute, requirePermission("staff.manage"), requirePlanFeature("instructor_portal"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const instructor = await storage.getInstructor(userId, req.params.id);
      if (!instructor) return res.status(404).json({ message: "Instructor not found" });
      const profile = await storage.getSchoolProfile(userId);
      if (!profile?.slug) return res.status(400).json({ message: "School slug not configured. Set it up in Settings first." });
      const { role } = req.body;
      const validRole = VALID_APP_ROLES.includes(role) ? role : "instructor";
      const token = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      if (instructor.isActive === 0) {
        await storage.updateInstructor(userId, instructor.id, { isActive: 1 });
      }
      const [invite] = await db.insert(instructorAppInvites).values({
        userId,
        instructorId: instructor.id,
        email: instructor.email,
        firstName: instructor.firstName || null,
        lastName: instructor.lastName || null,
        role: validRole,
        token,
        status: "pending",
        expiresAt,
      }).returning();
      const inviteUrl = `${req.protocol}://${req.get("host")}/${profile.slug}/instructor/invite/${token}`;
      let emailSent = false;
      try {
        await sendStaffCredentialsEmail(
          instructor.email,
          instructor.firstName || "Instructor",
          `Your instructor app invite link: ${inviteUrl}`,
          inviteUrl,
          profile.smtpEmail ? { smtpEmail: profile.smtpEmail, smtpPassword: profile.smtpPassword || "" } : null
        );
        emailSent = true;
      } catch (e) {
        console.error("Failed to send instructor invite email:", e);
      }
      res.json({ invite, inviteUrl, emailSent, token });
    } catch (error) {
      console.error("Error sending instructor invite:", error);
      res.status(500).json({ message: "Failed to send invite" });
    }
  });

  // Resend invite for a specific instructor
  app.post("/api/admin/instructors/:id/resend-invite", protectedRoute, requirePermission("staff.manage"), requirePlanFeature("instructor_portal"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const instructor = await storage.getInstructor(userId, req.params.id);
      if (!instructor) return res.status(404).json({ message: "Instructor not found" });
      const [existingInvite] = await db.select().from(instructorAppInvites)
        .where(and(eq(instructorAppInvites.userId, userId), eq(instructorAppInvites.instructorId, req.params.id)))
        .orderBy(descOrder(instructorAppInvites.createdAt))
        .limit(1);
      if (existingInvite && existingInvite.status === "accepted") {
        return res.status(400).json({ message: "This instructor has already accepted their invite" });
      }
      const profile = await storage.getSchoolProfile(userId);
      if (!profile?.slug) return res.status(400).json({ message: "School slug not configured" });
      const newToken = crypto.randomBytes(32).toString("hex");
      const newExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      if (existingInvite) {
        await db.update(instructorAppInvites).set({ token: newToken, expiresAt: newExpiry, status: "pending" }).where(eq(instructorAppInvites.id, existingInvite.id));
      } else {
        await db.insert(instructorAppInvites).values({
          userId,
          instructorId: instructor.id,
          email: instructor.email,
          firstName: instructor.firstName || null,
          lastName: instructor.lastName || null,
          role: "instructor",
          token: newToken,
          status: "pending",
          expiresAt: newExpiry,
        });
      }
      const inviteUrl = `${req.protocol}://${req.get("host")}/${profile.slug}/instructor/invite/${newToken}`;
      let emailSent = false;
      try {
        await sendStaffCredentialsEmail(
          instructor.email,
          instructor.firstName || "Instructor",
          `Your instructor app invite link: ${inviteUrl}`,
          inviteUrl,
          profile.smtpEmail ? { smtpEmail: profile.smtpEmail, smtpPassword: profile.smtpPassword || "" } : null
        );
        emailSent = true;
      } catch (e) {
        console.error("Failed to resend instructor invite email:", e);
      }
      res.json({ success: true, inviteUrl, emailSent, token: newToken });
    } catch (error) {
      console.error("Error resending instructor invite:", error);
      res.status(500).json({ message: "Failed to resend invite" });
    }
  });

  // Get invite link for a specific instructor (generates one if needed)
  app.get("/api/admin/instructors/:id/invite-link", protectedRoute, requirePermission("staff.manage"), requirePlanFeature("instructor_portal"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const instructor = await storage.getInstructor(userId, req.params.id);
      if (!instructor) return res.status(404).json({ message: "Instructor not found" });
      const profile = await storage.getSchoolProfile(userId);
      if (!profile?.slug) return res.status(400).json({ message: "School slug not configured" });
      const [existingInvite] = await db.select().from(instructorAppInvites)
        .where(and(
          eq(instructorAppInvites.userId, userId),
          eq(instructorAppInvites.instructorId, req.params.id),
          eq(instructorAppInvites.status, "pending"),
        ))
        .orderBy(descOrder(instructorAppInvites.createdAt))
        .limit(1);
      if (existingInvite && existingInvite.expiresAt && new Date(existingInvite.expiresAt) > new Date()) {
        const inviteUrl = `${req.protocol}://${req.get("host")}/${profile.slug}/instructor/invite/${existingInvite.token}`;
        return res.json({ inviteUrl, token: existingInvite.token });
      }
      const token = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      await db.insert(instructorAppInvites).values({
        userId,
        instructorId: instructor.id,
        email: instructor.email,
        firstName: instructor.firstName || null,
        lastName: instructor.lastName || null,
        role: "instructor",
        token,
        status: "pending",
        expiresAt,
      });
      const inviteUrl = `${req.protocol}://${req.get("host")}/${profile.slug}/instructor/invite/${token}`;
      res.json({ inviteUrl, token });
    } catch (error) {
      console.error("Error getting instructor invite link:", error);
      res.status(500).json({ message: "Failed to get invite link" });
    }
  });

  // Revoke instructor app access
  app.post("/api/admin/instructors/:id/revoke-app-access", protectedRoute, requirePermission("staff.manage"), requirePlanFeature("instructor_portal"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const instructor = await storage.getInstructor(userId, req.params.id);
      if (!instructor) return res.status(404).json({ message: "Instructor not found" });
      await db.update(instructorAppInvites)
        .set({ status: "revoked" })
        .where(and(
          eq(instructorAppInvites.userId, userId),
          eq(instructorAppInvites.instructorId, req.params.id),
        ));
      await storage.updateInstructor(userId, req.params.id, { isActive: 0 });
      res.json({ success: true });
    } catch (error) {
      console.error("Error revoking instructor app access:", error);
      res.status(500).json({ message: "Failed to revoke app access" });
    }
  });

  // Get all class plans (admin)
  app.get("/api/class-plans", protectedRoute, requirePermission("classes.manage"), requirePlanFeature("instructor_portal"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const plans = await storage.getClassPlans(userId);
      res.json(plans);
    } catch (error) {
      console.error("Error fetching class plans:", error);
      res.status(500).json({ message: "Failed to fetch class plans" });
    }
  });

  // Get single class plan (admin)
  app.get("/api/class-plans/:id", protectedRoute, requirePermission("classes.view"), requirePlanFeature("instructor_portal"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const plan = await storage.getClassPlan(userId, id);
      if (!plan) {
        return res.status(404).json({ message: "Class plan not found" });
      }
      res.json(plan);
    } catch (error) {
      console.error("Error fetching class plan:", error);
      res.status(500).json({ message: "Failed to fetch class plan" });
    }
  });

  // Create class plan (admin)
  app.post("/api/class-plans", protectedRoute, requirePermission("classes.manage"), requirePlanFeature("instructor_portal"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      
      const created = await storage.createClassPlan(userId, body);
      res.status(201).json(created);
    } catch (error) {
      console.error("Error creating class plan:", error);
      res.status(500).json({ message: "Failed to create class plan" });
    }
  });

  // Update class plan (admin)
  app.patch("/api/class-plans/:id", protectedRoute, requirePermission("classes.manage"), requirePlanFeature("instructor_portal"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const body = sanitizeBody(req.body);
      
      const updated = await storage.updateClassPlan(userId, id, body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating class plan:", error);
      res.status(500).json({ message: "Failed to update class plan" });
    }
  });

  // Delete class plan (admin)
  app.delete("/api/class-plans/:id", protectedRoute, requirePermission("classes.manage"), requirePlanFeature("instructor_portal"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      await storage.deleteClassPlan(userId, id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting class plan:", error);
      res.status(500).json({ message: "Failed to delete class plan" });
    }
  });

  app.post("/api/class-plans/:id/push", protectedRoute, requirePermission("classes.manage"), requirePlanFeature("instructor_portal"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const actorId = (req.user as any)?.id || userId;
      const { id } = req.params;
      const plan = await storage.getClassPlan(userId, id);
      if (!plan) return res.status(404).json({ message: "Plan not found" });
      if (!plan.isPublished) return res.status(400).json({ message: "Only published plans can be pushed to the instructor app" });
      const updated = await storage.updateClassPlan(userId, id, { pushedAt: new Date().toISOString(), pushedBy: actorId } as any);
      res.json({ success: true, pushedAt: updated.pushedAt });
    } catch (error) {
      console.error("Error pushing class plan:", error);
      res.status(500).json({ message: "Failed to push class plan" });
    }
  });

  // Request upload URL for class plan PDF
  app.post("/api/class-plans/upload-url", protectedRoute, requirePermission("classes.manage"), requirePlanFeature("instructor_portal"), async (req, res) => {
    try {
      const { name, size, contentType } = req.body;
      
      if (!name) {
        return res.status(400).json({ error: "Missing required field: name" });
      }

      const { ObjectStorageService } = await import("./replit_integrations/object_storage/objectStorage");
      const objectStorageService = new ObjectStorageService();
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);

      res.json({
        uploadURL,
        objectPath,
        metadata: { name, size, contentType },
      });
    } catch (error) {
      console.error("Error generating upload URL:", error);
      res.status(500).json({ error: "Failed to generate upload URL" });
    }
  });

  // Serve class plan files (instructor portal)
  app.get("/api/instructor-portal/class-plans/:planId/download", verifyInstructorToken, async (req: any, res) => {
    try {
      const { schoolId, id: instructorId } = req.instructorUser;
      const { planId } = req.params;
      
      const plan = await storage.getClassPlan(schoolId, planId);
      if (!plan) {
        return res.status(404).json({ message: "Class plan not found" });
      }
      
      if (plan.targetInstructors && plan.targetInstructors.length > 0) {
        if (!plan.targetInstructors.includes(instructorId)) {
          return res.status(403).json({ message: "Access denied" });
        }
      }
      
      if (!plan.filePath) {
        return res.status(404).json({ message: "No file attached to this plan" });
      }

      const { ObjectStorageService, ObjectNotFoundError, objectStorageClient } = await import("./replit_integrations/object_storage/objectStorage");
      const objectStorageService = new ObjectStorageService();
      
      let objectFile;
      
      // Handle different path formats
      if (plan.filePath.startsWith("/objects/")) {
        // Standard entity path format
        objectFile = await objectStorageService.getObjectEntityFile(plan.filePath);
      } else if (plan.filePath.startsWith("/")) {
        // Direct bucket path (e.g., /bucket-name/path/to/file)
        const parts = plan.filePath.slice(1).split("/");
        const bucketName = parts[0];
        const objectName = parts.slice(1).join("/");
        const bucket = objectStorageClient.bucket(bucketName);
        objectFile = bucket.file(objectName);
        const [exists] = await objectFile.exists();
        if (!exists) {
          throw new ObjectNotFoundError();
        }
      } else {
        throw new Error("Invalid file path format");
      }
      
      res.setHeader('Content-Disposition', `attachment; filename="${plan.fileName || 'class-plan.pdf'}"`);
      res.setHeader('Content-Type', plan.mimeType || 'application/pdf');
      await objectStorageService.downloadObject(objectFile, res);
    } catch (error: any) {
      console.error("Error downloading class plan file:", error);
      if (error?.name === "ObjectNotFoundError") {
        return res.status(404).json({ message: "File not found" });
      }
      res.status(500).json({ message: "Failed to download file" });
    }
  });

  // Get all instructor messages (admin)
  app.get("/api/instructor-messages", protectedRoute, requirePermission("staff.manage"), requirePlanFeature("instructor_portal"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const messages = await storage.getInstructorMessages(userId);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching instructor messages:", error);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  // Create instructor message (admin)
  app.post("/api/instructor-messages", protectedRoute, requirePermission("staff.manage"), requirePlanFeature("instructor_portal"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      
      const created = await storage.createInstructorMessage(userId, body);
      res.status(201).json(created);
    } catch (error) {
      console.error("Error creating instructor message:", error);
      res.status(500).json({ message: "Failed to create message" });
    }
  });

  // Update instructor message (admin)
  app.patch("/api/instructor-messages/:id", protectedRoute, requirePermission("staff.manage"), requirePlanFeature("instructor_portal"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const body = sanitizeBody(req.body);
      
      const updated = await storage.updateInstructorMessage(userId, id, body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating instructor message:", error);
      res.status(500).json({ message: "Failed to update message" });
    }
  });

  // Delete instructor message (admin)
  app.delete("/api/instructor-messages/:id", protectedRoute, requirePermission("staff.manage"), requirePlanFeature("instructor_portal"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      await storage.deleteInstructorMessage(userId, id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting instructor message:", error);
      res.status(500).json({ message: "Failed to delete message" });
    }
  });

  // ==========================================
  // PROSPECTS MANAGEMENT SYSTEM
  // ==========================================

  // Pipeline Stages
  app.get("/api/pipeline-stages", protectedRoute, requirePermission("prospects.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      let stages = await storage.getPipelineStages(userId);
      if (stages.length === 0) {
        stages = await storage.seedDefaultPipelineStages(userId);
      }
      res.json(stages);
    } catch (error) {
      console.error("Error fetching pipeline stages:", error);
      res.status(500).json({ message: "Failed to fetch pipeline stages" });
    }
  });

  app.post("/api/pipeline-stages", protectedRoute, requirePermission("prospects.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const created = await storage.createPipelineStage(userId, body);
      res.status(201).json(created);
    } catch (error) {
      console.error("Error creating pipeline stage:", error);
      res.status(500).json({ message: "Failed to create pipeline stage" });
    }
  });

  app.patch("/api/pipeline-stages/:id", protectedRoute, requirePermission("prospects.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const body = sanitizeBody(req.body);
      const updated = await storage.updatePipelineStage(userId, id, body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating pipeline stage:", error);
      res.status(500).json({ message: "Failed to update pipeline stage" });
    }
  });

  app.delete("/api/pipeline-stages/:id", protectedRoute, requirePermission("prospects.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      await storage.deletePipelineStage(userId, id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting pipeline stage:", error);
      res.status(500).json({ message: "Failed to delete pipeline stage" });
    }
  });

  // Trial Types
  app.get("/api/trial-types", protectedRoute, requirePermission("prospects.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      let types = await storage.getTrialTypes(userId);
      if (types.length === 0) {
        types = await storage.seedDefaultTrialTypes(userId);
      }
      res.json(types);
    } catch (error) {
      console.error("Error fetching trial types:", error);
      res.status(500).json({ message: "Failed to fetch trial types" });
    }
  });

  app.post("/api/trial-types", protectedRoute, requirePermission("prospects.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const created = await storage.createTrialType(userId, body);
      res.status(201).json(created);
    } catch (error) {
      console.error("Error creating trial type:", error);
      res.status(500).json({ message: "Failed to create trial type" });
    }
  });

  app.patch("/api/trial-types/:id", protectedRoute, requirePermission("prospects.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const body = sanitizeBody(req.body);
      const updated = await storage.updateTrialType(userId, id, body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating trial type:", error);
      res.status(500).json({ message: "Failed to update trial type" });
    }
  });

  app.delete("/api/trial-types/:id", protectedRoute, requirePermission("prospects.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      await storage.deleteTrialType(userId, id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting trial type:", error);
      res.status(500).json({ message: "Failed to delete trial type" });
    }
  });

  // Prospects
  app.get("/api/prospects", protectedRoute, requirePermission("prospects.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const prospectsList = await storage.getProspects(userId);
      res.json(prospectsList);
    } catch (error) {
      console.error("Error fetching prospects:", error);
      res.status(500).json({ message: "Failed to fetch prospects" });
    }
  });

  app.get("/api/prospects/:id", protectedRoute, requirePermission("prospects.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const prospect = await storage.getProspect(userId, id);
      if (!prospect) {
        return res.status(404).json({ message: "Prospect not found" });
      }
      res.json(prospect);
    } catch (error) {
      console.error("Error fetching prospect:", error);
      res.status(500).json({ message: "Failed to fetch prospect" });
    }
  });

  app.post("/api/prospects", protectedRoute, requirePermission("prospects.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const created = await storage.createProspect(userId, body);
      res.status(201).json(created);
    } catch (error) {
      console.error("Error creating prospect:", error);
      res.status(500).json({ message: "Failed to create prospect" });
    }
  });

  app.patch("/api/prospects/:id", protectedRoute, requirePermission("prospects.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const body = sanitizeBody(req.body);
      const updated = await storage.updateProspect(userId, id, body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating prospect:", error);
      res.status(500).json({ message: "Failed to update prospect" });
    }
  });

  app.delete("/api/prospects/:id", protectedRoute, requirePermission("prospects.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      await storage.deleteProspect(userId, id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting prospect:", error);
      res.status(500).json({ message: "Failed to delete prospect" });
    }
  });

  app.post("/api/prospects/bulk-delete", protectedRoute, requirePermission("prospects.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { ids } = req.body;
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ message: "No prospect IDs provided" });
      }
      const result = await db.delete(prospectsTable)
        .where(and(eq(prospectsTable.userId, userId), inArray(prospectsTable.id, ids)));
      res.json({ deleted: ids.length });
    } catch (error) {
      console.error("Error bulk deleting prospects:", error);
      res.status(500).json({ message: "Failed to delete prospects" });
    }
  });

  app.delete("/api/prospects/by-source/:source", protectedRoute, requirePermission("prospects.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { source } = req.params;
      const validSources = ["GO_HIGH_LEVEL", "GHL_APPOINTMENT", "BUDO_PULSE"];
      if (!validSources.includes(source)) {
        return res.status(400).json({ message: "Invalid source" });
      }
      const result = await db.delete(prospectsTable)
        .where(and(eq(prospectsTable.userId, userId), eq(prospectsTable.leadSource, source)));
      res.json({ message: `Deleted all prospects from ${source}` });
    } catch (error) {
      console.error("Error deleting prospects by source:", error);
      res.status(500).json({ message: "Failed to delete prospects" });
    }
  });

  // Trial Bookings
  app.get("/api/trial-bookings", protectedRoute, requirePermission("prospects.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const bookings = await storage.getTrialBookings(userId);
      res.json(bookings);
    } catch (error) {
      console.error("Error fetching trial bookings:", error);
      res.status(500).json({ message: "Failed to fetch trial bookings" });
    }
  });

  app.get("/api/trial-bookings/prospect/:prospectId", protectedRoute, requirePermission("prospects.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { prospectId } = req.params;
      const bookings = await storage.getTrialBookingsByProspect(userId, prospectId);
      res.json(bookings);
    } catch (error) {
      console.error("Error fetching trial bookings for prospect:", error);
      res.status(500).json({ message: "Failed to fetch trial bookings" });
    }
  });

  app.get("/api/trial-bookings/class/:classId", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { classId } = req.params;
      const allBookings = await storage.getTrialBookings(userId);
      const filtered = allBookings.filter(tb => tb.classId === classId && tb.status === "BOOKED");
      const result = [];
      for (const tb of filtered) {
        const prospect = await storage.getProspect(userId, tb.prospectId);
        if (prospect) {
          result.push({ ...tb, prospect });
        }
      }
      res.json(result);
    } catch (error) {
      console.error("Error fetching trial bookings for class:", error);
      res.status(500).json({ message: "Failed to fetch trial bookings" });
    }
  });

  app.get("/api/trial-bookings/class/:classId/date/:date", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { classId, date } = req.params;
      const allBookings = await storage.getTrialBookings(userId);
      const filtered = allBookings.filter(tb => tb.classId === classId && tb.startAt === date && tb.status === "BOOKED");
      const result = [];
      for (const tb of filtered) {
        const prospect = await storage.getProspect(userId, tb.prospectId);
        if (prospect) {
          result.push({ ...tb, prospect });
        }
      }
      res.json(result);
    } catch (error) {
      console.error("Error fetching trial bookings for class:", error);
      res.status(500).json({ message: "Failed to fetch trial bookings" });
    }
  });

  app.post("/api/trial-bookings", protectedRoute, requirePermission("prospects.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const trialTypesList = await storage.getTrialTypes(userId);
      const trialType = trialTypesList.find(t => t.id === body.trialTypeId);
      if (trialType) {
        if (trialType.trialKind === "PAID") {
          body.paidStatus = "UNPAID";
          body.amountPaid = trialType.price || null;
          body.paymentLink = trialType.paymentLink || null;
        } else {
          body.paidStatus = "NOT_REQUIRED";
        }
      }
      const created = await storage.createTrialBooking(userId, body);
      await storage.updateProspect(userId, body.prospectId, { stage: "TRIAL_BOOKED" });
      res.status(201).json(created);
    } catch (error) {
      console.error("Error creating trial booking:", error);
      res.status(500).json({ message: "Failed to create trial booking" });
    }
  });

  app.patch("/api/trial-bookings/:id", protectedRoute, requirePermission("prospects.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const body = sanitizeBody(req.body);
      const updated = await storage.updateTrialBooking(userId, id, body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating trial booking:", error);
      res.status(500).json({ message: "Failed to update trial booking" });
    }
  });

  app.delete("/api/trial-bookings/:id", protectedRoute, requirePermission("prospects.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      await storage.deleteTrialBooking(userId, id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting trial booking:", error);
      res.status(500).json({ message: "Failed to delete trial booking" });
    }
  });

  // Prospect Outcomes
  app.get("/api/prospect-outcomes/:prospectId", protectedRoute, requirePermission("prospects.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { prospectId } = req.params;
      const outcomes = await storage.getProspectOutcomes(userId, prospectId);
      res.json(outcomes);
    } catch (error) {
      console.error("Error fetching prospect outcomes:", error);
      res.status(500).json({ message: "Failed to fetch prospect outcomes" });
    }
  });

  app.post("/api/prospect-outcomes", protectedRoute, requirePermission("prospects.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const created = await storage.createProspectOutcome(userId, body);
      res.status(201).json(created);
    } catch (error) {
      console.error("Error creating prospect outcome:", error);
      res.status(500).json({ message: "Failed to create prospect outcome" });
    }
  });

  // Convert Prospect to Student
  app.post("/api/prospects/:id/convert", protectedRoute, requirePermission("prospects.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const body = sanitizeBody(req.body);
      const student = await storage.convertProspectToStudent(userId, id, body);
      res.status(201).json(student);
    } catch (error) {
      console.error("Error converting prospect to student:", error);
      res.status(500).json({ message: "Failed to convert prospect" });
    }
  });

  // Convert Student to Prospect
  app.post("/api/students/:id/convert-to-prospect", protectedRoute, requirePermission("prospects.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const body = sanitizeBody(req.body);
      const prospect = await storage.convertStudentToProspect(userId, id, body);
      res.status(201).json(prospect);
    } catch (error: any) {
      console.error("Error converting student to prospect:", error);
      if (error.message === "Student not found") {
        return res.status(404).json({ message: "Student not found" });
      }
      res.status(500).json({ message: "Failed to convert student to prospect" });
    }
  });

  // Prospect KPIs
  app.get("/api/prospects-kpis", protectedRoute, requirePermission("prospects.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const [allProspects, allBookings] = await Promise.all([
        storage.getProspects(userId),
        storage.getTrialBookings(userId),
      ]);

      const now = new Date();
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();

      const activeProspects = allProspects.filter(p => p.status === "ACTIVE");
      const recentProspects = allProspects.filter(p => p.createdAt && p.createdAt >= thirtyDaysAgo);
      const recentBookings = allBookings.filter(b => b.createdAt && b.createdAt >= thirtyDaysAgo);
      const attended = allBookings.filter(b => b.status === "ATTENDED");
      const recentAttended = recentBookings.filter(b => b.status === "ATTENDED");
      const converted = allProspects.filter(p => p.status === "CONVERTED");
      const recentConverted = recentProspects.filter(p => p.status === "CONVERTED");
      const lost = allProspects.filter(p => p.stage === "LOST");

      const showRate = recentBookings.length > 0 ? Math.round((recentAttended.length / recentBookings.length) * 100) : 0;
      const joinRate = recentProspects.length > 0 ? Math.round((recentConverted.length / recentProspects.length) * 100) : 0;

      const stageBreakdown: Record<string, number> = {};
      for (const p of activeProspects) {
        stageBreakdown[p.stage] = (stageBreakdown[p.stage] || 0) + 1;
      }

      const sourceBreakdown: Record<string, number> = {};
      for (const p of allProspects) {
        const src = p.leadSource || "Unknown";
        sourceBreakdown[src] = (sourceBreakdown[src] || 0) + 1;
      }

      res.json({
        totalActive: activeProspects.length,
        newLeadsLast30: recentProspects.length,
        trialsBookedLast30: recentBookings.length,
        trialsAttendedLast30: recentAttended.length,
        showRate,
        joinRate,
        totalConverted: converted.length,
        totalLost: lost.length,
        stageBreakdown,
        sourceBreakdown,
      });
    } catch (error) {
      console.error("Error computing prospect KPIs:", error);
      res.status(500).json({ message: "Failed to compute KPIs" });
    }
  });

  // ========== Cash Payments ==========
  app.get("/api/cash-payments", protectedRoute, requirePermission("finance.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const payments = await storage.getCashPayments(userId);
      res.json(payments);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load cash payments" });
    }
  });

  app.post("/api/cash-payments", protectedRoute, requirePermission("finance.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { studentIds, studentId, amountCents, dueDate, notes } = req.body;
      if (!amountCents || amountCents <= 0) return res.status(400).json({ message: "Amount must be greater than zero" });
      if (!dueDate) return res.status(400).json({ message: "Due date is required" });
      const ids: string[] = Array.isArray(studentIds) ? studentIds : (studentId ? [studentId] : []);
      if (ids.length === 0) return res.status(400).json({ message: "At least one student is required" });
      const created = await storage.bulkCreateCashPayments(userId, ids, amountCents, dueDate, notes);
      res.status(201).json({ created: created.length, payments: created });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to create cash payment" });
    }
  });

  app.patch("/api/cash-payments/:id", protectedRoute, requirePermission("finance.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const updated = await storage.updateCashPayment(userId, req.params.id, req.body);
      if (!updated) return res.status(404).json({ message: "Not found" });
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to update cash payment" });
    }
  });

  app.delete("/api/cash-payments/:id", protectedRoute, requirePermission("finance.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteCashPayment(userId, req.params.id);
      res.status(204).send();
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to delete cash payment" });
    }
  });

  app.post("/api/cash-payments/bulk-mark-paid", protectedRoute, requirePermission("finance.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { ids, paidDate } = req.body;
      if (!Array.isArray(ids) || ids.length === 0) return res.status(400).json({ message: "No payments selected" });
      const date = paidDate || new Date().toISOString().split("T")[0];
      const updated = await storage.bulkMarkCashPaymentsPaid(userId, ids, date);
      res.json({ updated });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to mark payments paid" });
    }
  });

  app.post("/api/cash-payments/bulk-delete", protectedRoute, requirePermission("finance.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { ids } = req.body;
      if (!Array.isArray(ids) || ids.length === 0) return res.status(400).json({ message: "No payments selected" });
      const deleted = await storage.bulkDeleteCashPayments(userId, ids);
      res.json({ deleted });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to delete payments" });
    }
  });

  // ========== Finance Module ==========

  // Finance Categories
  app.get("/api/finance/categories", protectedRoute, requirePermission("finance.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      let categories = await storage.getFinanceCategories(userId);
      if (categories.length === 0) {
        categories = await storage.seedDefaultFinanceCategories(userId);
      }
      res.json(categories);
    } catch (error) {
      console.error("Error fetching finance categories:", error);
      res.status(500).json({ message: "Failed to fetch finance categories" });
    }
  });

  app.post("/api/finance/categories", protectedRoute, requirePermission("finance.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const created = await storage.createFinanceCategory(userId, body);
      res.status(201).json(created);
    } catch (error) {
      console.error("Error creating finance category:", error);
      res.status(500).json({ message: "Failed to create finance category" });
    }
  });

  app.patch("/api/finance/categories/:id", protectedRoute, requirePermission("finance.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const body = sanitizeBody(req.body);
      const updated = await storage.updateFinanceCategory(userId, id, body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating finance category:", error);
      res.status(500).json({ message: "Failed to update finance category" });
    }
  });

  app.delete("/api/finance/categories/:id", protectedRoute, requirePermission("finance.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      await storage.deleteFinanceCategory(userId, id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting finance category:", error);
      res.status(500).json({ message: "Failed to delete finance category" });
    }
  });

  // Finance Transactions
  app.get("/api/finance/transactions", protectedRoute, requirePermission("finance.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { type, categoryId, locationId, startDate, endDate } = req.query;
      const filters: any = {};
      if (type) filters.type = type as string;
      if (categoryId) filters.categoryId = categoryId as string;
      if (locationId) filters.locationId = locationId as string;
      if (startDate) filters.startDate = startDate as string;
      if (endDate) filters.endDate = endDate as string;
      const transactions = await storage.getFinanceTransactions(userId, filters);
      res.json(transactions);
    } catch (error) {
      console.error("Error fetching finance transactions:", error);
      res.status(500).json({ message: "Failed to fetch finance transactions" });
    }
  });

  app.get("/api/finance/transactions/:id", protectedRoute, requirePermission("finance.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const txn = await storage.getFinanceTransaction(userId, id);
      if (!txn) return res.status(404).json({ message: "Transaction not found" });
      res.json(txn);
    } catch (error) {
      console.error("Error fetching finance transaction:", error);
      res.status(500).json({ message: "Failed to fetch finance transaction" });
    }
  });

  app.post("/api/finance/transactions", protectedRoute, requirePermission("finance.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      if (!body.provider) {
        body.mappingStatus = "MAPPED";
        body.mappingReason = "Manual entry";
      }
      const created = await storage.createFinanceTransaction(userId, body);
      res.status(201).json(created);
    } catch (error) {
      console.error("Error creating finance transaction:", error);
      res.status(500).json({ message: "Failed to create finance transaction" });
    }
  });

  app.patch("/api/finance/transactions/:id", protectedRoute, requirePermission("finance.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const body = sanitizeBody(req.body);
      const updated = await storage.updateFinanceTransaction(userId, id, body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating finance transaction:", error);
      res.status(500).json({ message: "Failed to update finance transaction" });
    }
  });

  app.delete("/api/finance/transactions/:id", protectedRoute, requirePermission("finance.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      await storage.deleteFinanceTransaction(userId, id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting finance transaction:", error);
      res.status(500).json({ message: "Failed to delete finance transaction" });
    }
  });

  // Finance Recurring Rules
  app.get("/api/finance/recurring", protectedRoute, requirePermission("finance.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const rules = await storage.getFinanceRecurringRules(userId);
      res.json(rules);
    } catch (error) {
      console.error("Error fetching recurring rules:", error);
      res.status(500).json({ message: "Failed to fetch recurring rules" });
    }
  });

  app.post("/api/finance/recurring", protectedRoute, requirePermission("finance.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const created = await storage.createFinanceRecurringRule(userId, body);
      res.status(201).json(created);
    } catch (error) {
      console.error("Error creating recurring rule:", error);
      res.status(500).json({ message: "Failed to create recurring rule" });
    }
  });

  app.patch("/api/finance/recurring/:id", protectedRoute, requirePermission("finance.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const body = sanitizeBody(req.body);
      const updated = await storage.updateFinanceRecurringRule(userId, id, body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating recurring rule:", error);
      res.status(500).json({ message: "Failed to update recurring rule" });
    }
  });

  app.delete("/api/finance/recurring/:id", protectedRoute, requirePermission("finance.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      await storage.deleteFinanceRecurringRule(userId, id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting recurring rule:", error);
      res.status(500).json({ message: "Failed to delete recurring rule" });
    }
  });

  // Finance Dashboard Summary
  app.get("/api/finance/dashboard", protectedRoute, requirePermission("finance.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { startDate, endDate, locationId } = req.query;
      const now = new Date();
      const monthStart = startDate as string || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
      const monthEnd = endDate as string || now.toISOString().split('T')[0];

      const filters: any = { startDate: monthStart, endDate: monthEnd };
      if (locationId) filters.locationId = locationId as string;

      const transactions = await storage.getFinanceTransactions(userId, filters);
      const categories = await storage.getFinanceCategories(userId);
      const categoryNameMap: Record<string, string> = {};
      for (const cat of categories) {
        categoryNameMap[cat.id] = cat.name;
      }
      
      let totalIncome = 0;
      let totalExpenses = 0;
      const categoryTotals: Record<string, { type: string; total: number }> = {};

      for (const txn of transactions) {
        if (txn.type === 'income') {
          totalIncome += txn.amountCents;
        } else {
          totalExpenses += txn.amountCents;
        }
        const catName = categoryNameMap[txn.categoryId] || txn.categoryId;
        if (!categoryTotals[catName]) {
          categoryTotals[catName] = { type: txn.type, total: 0 };
        }
        categoryTotals[catName].total += txn.amountCents;
      }

      res.json({
        totalIncome,
        totalExpenses,
        netProfit: totalIncome - totalExpenses,
        transactionCount: transactions.length,
        categoryBreakdown: categoryTotals,
        period: { startDate: monthStart, endDate: monthEnd },
      });
    } catch (error) {
      console.error("Error computing finance dashboard:", error);
      res.status(500).json({ message: "Failed to compute finance dashboard" });
    }
  });

  // Finance CSV Export
  app.get("/api/finance/export-csv", protectedRoute, requirePermission("finance.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { startDate, endDate, locationId } = req.query;
      const filters: any = {};
      if (startDate) filters.startDate = startDate as string;
      if (endDate) filters.endDate = endDate as string;
      if (locationId) filters.locationId = locationId as string;

      const transactions = await storage.getFinanceTransactions(userId, filters);
      const categories = await storage.getFinanceCategories(userId);
      const categoryNameMap: Record<string, string> = {};
      for (const cat of categories) {
        categoryNameMap[cat.id] = cat.name;
      }

      const header = "Date,Type,Category,Description,Vendor,Amount (£),Receipt/Reference,Notes,Location";
      const rows = transactions.map(tx => {
        const cat = categoryNameMap[tx.categoryId] || "";
        const amount = (tx.amountCents / 100).toFixed(2);
        const escapeCsv = (val: string) => {
          if (val.includes(",") || val.includes('"') || val.includes("\n")) {
            return `"${val.replace(/"/g, '""')}"`;
          }
          return val;
        };
        return [
          tx.date,
          tx.type === "income" ? "Income" : "Expense",
          escapeCsv(cat),
          escapeCsv(tx.description),
          escapeCsv(tx.vendor || ""),
          tx.type === "expense" ? `-${amount}` : amount,
          escapeCsv(tx.receiptRef || ""),
          escapeCsv(tx.notes || ""),
          escapeCsv(tx.locationId || ""),
        ].join(",");
      });

      const csv = [header, ...rows].join("\n");
      const filename = `finance-export-${startDate || "all"}-to-${endDate || "all"}.csv`;
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.send(csv);
    } catch (error) {
      console.error("Error exporting finance CSV:", error);
      res.status(500).json({ message: "Failed to export CSV" });
    }
  });

  // Finance Tax Year Summary
  app.get("/api/finance/tax-summary", protectedRoute, requirePermission("finance.view"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { startDate: qStart, endDate: qEnd } = req.query;
      const startDate = qStart as string;
      const endDate = qEnd as string;
      if (!startDate || !endDate) {
        return res.status(400).json({ message: "startDate and endDate are required" });
      }

      const transactions = await storage.getFinanceTransactions(userId, { startDate, endDate });
      const categories = await storage.getFinanceCategories(userId);
      const categoryNameMap: Record<string, string> = {};
      const categoryTypeMap: Record<string, string> = {};
      for (const cat of categories) {
        categoryNameMap[cat.id] = cat.name;
        categoryTypeMap[cat.id] = cat.type;
      }

      let totalIncome = 0;
      let totalExpenses = 0;
      const incomeByCategory: Record<string, number> = {};
      const expensesByCategory: Record<string, number> = {};
      const monthlyBreakdown: Record<string, { income: number; expenses: number }> = {};

      for (const tx of transactions) {
        const catName = categoryNameMap[tx.categoryId] || "Uncategorised";
        const monthKey = tx.date.substring(0, 7);
        if (!monthlyBreakdown[monthKey]) {
          monthlyBreakdown[monthKey] = { income: 0, expenses: 0 };
        }

        if (tx.type === "income") {
          totalIncome += tx.amountCents;
          incomeByCategory[catName] = (incomeByCategory[catName] || 0) + tx.amountCents;
          monthlyBreakdown[monthKey].income += tx.amountCents;
        } else {
          totalExpenses += tx.amountCents;
          expensesByCategory[catName] = (expensesByCategory[catName] || 0) + tx.amountCents;
          monthlyBreakdown[monthKey].expenses += tx.amountCents;
        }
      }

      const sortedMonths = Object.keys(monthlyBreakdown).sort();
      const monthlyData = sortedMonths.map(month => ({
        month,
        label: new Date(month + "-01").toLocaleDateString("en-GB", { month: "short", year: "numeric" }),
        ...monthlyBreakdown[month],
        net: monthlyBreakdown[month].income - monthlyBreakdown[month].expenses,
      }));

      res.json({
        taxYear: `${startDate} to ${endDate}`,
        period: { startDate, endDate },
        totalIncome,
        totalExpenses,
        netProfit: totalIncome - totalExpenses,
        transactionCount: transactions.length,
        incomeByCategory,
        expensesByCategory,
        monthlyBreakdown: monthlyData,
      });
    } catch (error) {
      console.error("Error computing tax summary:", error);
      res.status(500).json({ message: "Failed to compute tax summary" });
    }
  });

  // GoCardless Sync - Pull payments into finance transactions
  app.post("/api/finance/gocardless-sync", protectedRoute, requirePermission("finance.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const integration = await storage.getIntegration(userId, "gocardless");
      if (!integration || !integration.isConfigured || !integration.apiKey) {
        return res.status(400).json({ message: "GoCardless is not configured. Please set up your GoCardless integration in Settings first." });
      }
      if (!integration.isEnabled) {
        return res.status(400).json({ message: "GoCardless integration is disabled. Please enable it in Settings." });
      }

      const { startDate, endDate } = req.body;

      type GCPayment = {
        id: string;
        amount: number;
        charge_date: string;
        description: string | null;
        status: string;
        reference: string | null;
        currency: string;
      };

      const allPayments: GCPayment[] = [];
      let cursor: string | null = null;
      const gcHeaders = {
        "Authorization": `Bearer ${integration.apiKey}`,
        "GoCardless-Version": "2015-07-06",
        "Content-Type": "application/json",
      };

      // Paginate through GoCardless results
      do {
        const params: Record<string, string> = { limit: "500" };
        if (startDate) params["charge_date[gte]"] = startDate;
        if (endDate) params["charge_date[lte]"] = endDate;
        if (cursor) params["after"] = cursor;

        const queryString = new URLSearchParams(params).toString();
        const gcRes = await fetch(`https://api.gocardless.com/payments?${queryString}`, { headers: gcHeaders });

        if (!gcRes.ok) {
          const errBody = await gcRes.text();
          console.error("GoCardless API error:", gcRes.status, errBody);
          return res.status(502).json({ message: "Failed to fetch payments from GoCardless. Please check your access token." });
        }

        const gcData = await gcRes.json() as {
          payments: GCPayment[];
          meta: { cursors: { after: string | null }; limit: number };
        };

        allPayments.push(...gcData.payments);
        cursor = gcData.meta?.cursors?.after || null;
      } while (cursor);

      const validStatuses = ["confirmed", "paid_out"];
      const payments = allPayments.filter(p => validStatuses.includes(p.status));

      // Find or create a "GoCardless Payments" category
      const categories = await storage.getFinanceCategories(userId);
      let gcCategory = categories.find(c => c.name === "GoCardless Payments" && c.type === "income");
      if (!gcCategory) {
        gcCategory = await storage.createFinanceCategory(userId, {
          name: "GoCardless Payments",
          type: "income",
          isDefault: 0,
          isArchived: 0,
        });
      }

      // Get ALL existing transactions to avoid duplicates globally (not just within date range)
      const existingTxns = await storage.getFinanceTransactions(userId, {});
      const existingRefs = new Set(existingTxns.filter(t => t.notes && t.notes.startsWith("gc:")).map(t => t.notes));

      let synced = 0;
      let skipped = 0;
      for (const payment of payments) {
        const refKey = `gc:${payment.id}`;
        if (existingRefs.has(refKey)) {
          skipped++;
          continue;
        }
        await storage.createFinanceTransaction(userId, {
          type: "income",
          categoryId: gcCategory.id,
          date: payment.charge_date,
          amountCents: payment.amount,
          description: payment.description || payment.reference || "GoCardless Payment",
          vendor: "GoCardless",
          notes: refKey,
          locationId: null,
          isRecurringInstance: 0,
          recurringRuleId: null,
        });
        synced++;
      }

      res.json({
        message: `Synced ${synced} payment(s) from GoCardless. ${skipped} already existed.`,
        synced,
        skipped,
        total: payments.length,
      });
    } catch (error) {
      console.error("GoCardless sync error:", error);
      res.status(500).json({ message: "Failed to sync GoCardless payments" });
    }
  });

  // Stripe Sync - Pull payments into finance transactions
  app.post("/api/finance/stripe-sync", protectedRoute, requirePermission("finance.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const integration = await storage.getIntegration(userId, "stripe");
      if (!integration || !integration.isConfigured || !integration.secretKey) {
        return res.status(400).json({ message: "Stripe is not configured. Please set up your Stripe integration in Settings first." });
      }
      if (!integration.isEnabled) {
        return res.status(400).json({ message: "Stripe integration is disabled. Please enable it in Settings." });
      }

      const { startDate, endDate } = req.body;

      type StripeCharge = {
        id: string;
        amount: number;
        currency: string;
        created: number;
        description: string | null;
        status: string;
        paid: boolean;
        customer: string | null;
        metadata: Record<string, string>;
      };

      const allCharges: StripeCharge[] = [];
      let startingAfter: string | null = null;
      const stripeHeaders = {
        "Authorization": `Bearer ${integration.secretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      };

      // Build date range filters (Stripe uses Unix timestamps)
      const createdGte = startDate ? Math.floor(new Date(startDate).getTime() / 1000) : undefined;
      const createdLte = endDate ? Math.floor(new Date(endDate + "T23:59:59").getTime() / 1000) : undefined;

      // Paginate through Stripe results
      do {
        const params = new URLSearchParams({ limit: "100" });
        if (createdGte) params.set("created[gte]", String(createdGte));
        if (createdLte) params.set("created[lte]", String(createdLte));
        if (startingAfter) params.set("starting_after", startingAfter);

        const stripeRes = await fetch(`https://api.stripe.com/v1/charges?${params.toString()}`, { headers: stripeHeaders });

        if (!stripeRes.ok) {
          const errBody = await stripeRes.text();
          console.error("Stripe API error:", stripeRes.status, errBody);
          return res.status(502).json({ message: "Failed to fetch charges from Stripe. Please check your secret key." });
        }

        const stripeData = await stripeRes.json() as {
          data: StripeCharge[];
          has_more: boolean;
        };

        allCharges.push(...stripeData.data);
        if (stripeData.has_more && stripeData.data.length > 0) {
          startingAfter = stripeData.data[stripeData.data.length - 1].id;
        } else {
          startingAfter = null;
        }
      } while (startingAfter);

      // Only keep succeeded charges
      const charges = allCharges.filter(c => c.status === "succeeded" && c.paid);

      // Find or create a "Stripe Payments" category
      const categories = await storage.getFinanceCategories(userId);
      let stripeCategory = categories.find(c => c.name === "Stripe Payments" && c.type === "income");
      if (!stripeCategory) {
        stripeCategory = await storage.createFinanceCategory(userId, {
          name: "Stripe Payments",
          type: "income",
          isDefault: 0,
          isArchived: 0,
        });
      }

      // Get ALL existing transactions to avoid duplicates globally
      const existingTxns = await storage.getFinanceTransactions(userId, {});
      const existingRefs = new Set(existingTxns.filter(t => t.notes && t.notes.startsWith("stripe:")).map(t => t.notes));

      let synced = 0;
      let skipped = 0;
      for (const charge of charges) {
        const refKey = `stripe:${charge.id}`;
        if (existingRefs.has(refKey)) {
          skipped++;
          continue;
        }
        // Convert Unix timestamp to ISO date string
        const chargeDate = new Date(charge.created * 1000).toISOString().split("T")[0];
        await storage.createFinanceTransaction(userId, {
          type: "income",
          categoryId: stripeCategory.id,
          date: chargeDate,
          amountCents: charge.amount,
          description: charge.description || "Stripe Payment",
          vendor: "Stripe",
          notes: refKey,
          locationId: null,
          isRecurringInstance: 0,
          recurringRuleId: null,
        });
        synced++;
      }

      res.json({
        message: `Synced ${synced} payment(s) from Stripe. ${skipped} already existed.`,
        synced,
        skipped,
        total: charges.length,
      });
    } catch (error) {
      console.error("Stripe sync error:", error);
      res.status(500).json({ message: "Failed to sync Stripe payments" });
    }
  });

  // SumUp Sync - Pull transactions into finance
  app.post("/api/finance/sumup-sync", protectedRoute, requirePermission("finance.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const integration = await storage.getIntegration(userId, "sumup");
      if (!integration || !integration.isConfigured || !integration.apiKey) {
        return res.status(400).json({ message: "SumUp is not configured. Please set up your SumUp integration in Settings first." });
      }
      if (!integration.isEnabled) {
        return res.status(400).json({ message: "SumUp integration is disabled. Please enable it in Settings." });
      }

      const { startDate, endDate } = req.body;

      type SumUpTransaction = {
        id: string;
        transaction_code: string;
        amount: number;
        currency: string;
        timestamp: string;
        status: string;
        type: string;
        product_summary?: string;
        payment_type?: string;
      };

      const allTransactions: SumUpTransaction[] = [];
      const sumupHeaders = {
        "Authorization": `Bearer ${integration.apiKey}`,
        "Content-Type": "application/json",
      };

      // Fetch transaction history from SumUp
      let hasMore = true;
      let offset = 0;
      const limit = 100;

      while (hasMore) {
        const params: Record<string, string> = {
          limit: String(limit),
          offset: String(offset),
          order: "descending",
          statuses: "SUCCESSFUL",
        };
        if (startDate) params["oldest_time"] = new Date(startDate).toISOString();
        if (endDate) params["newest_time"] = new Date(endDate + "T23:59:59").toISOString();

        const queryString = new URLSearchParams(params).toString();
        const sumupRes = await fetch(`https://api.sumup.com/v0.1/me/transactions/history?${queryString}`, {
          headers: sumupHeaders,
        });

        if (!sumupRes.ok) {
          const errBody = await sumupRes.text();
          console.error("SumUp API error:", sumupRes.status, errBody);
          return res.status(502).json({ message: "Failed to fetch transactions from SumUp. Please check your API key." });
        }

        const sumupData = await sumupRes.json();
        const items = sumupData.items || sumupData || [];

        if (Array.isArray(items)) {
          allTransactions.push(...items);
          if (items.length < limit) {
            hasMore = false;
          } else {
            offset += limit;
          }
        } else {
          hasMore = false;
        }

        if (allTransactions.length > 5000) hasMore = false;
      }

      // Filter successful transactions
      const transactions = allTransactions.filter(t => t.status === "SUCCESSFUL");

      // Find or create a "SumUp Payments" category
      const categories = await storage.getFinanceCategories(userId);
      let sumupCategory = categories.find(c => c.name === "SumUp Payments" && c.type === "income");
      if (!sumupCategory) {
        sumupCategory = await storage.createFinanceCategory(userId, {
          name: "SumUp Payments",
          type: "income",
          isDefault: 0,
          isArchived: 0,
        });
      }

      // Get existing transactions to avoid duplicates
      const existingTxns = await storage.getFinanceTransactions(userId, {});
      const existingRefs = new Set(existingTxns.filter(t => t.notes && t.notes.startsWith("sumup:")).map(t => t.notes));

      let synced = 0;
      let skipped = 0;
      for (const txn of transactions) {
        const refKey = `sumup:${txn.transaction_code || txn.id}`;
        if (existingRefs.has(refKey)) {
          skipped++;
          continue;
        }

        const txDate = txn.timestamp ? txn.timestamp.split("T")[0] : new Date().toISOString().split("T")[0];
        const amountCents = Math.round(txn.amount * 100);

        await storage.createFinanceTransaction(userId, {
          type: "income",
          categoryId: sumupCategory.id,
          date: txDate,
          amountCents: amountCents,
          description: txn.product_summary || txn.payment_type || "SumUp Payment",
          vendor: "SumUp",
          notes: refKey,
          locationId: null,
          isRecurringInstance: 0,
          recurringRuleId: null,
        });
        synced++;
      }

      res.json({
        message: `Synced ${synced} payment(s) from SumUp. ${skipped} already existed.`,
        synced,
        skipped,
        total: transactions.length,
      });
    } catch (error) {
      console.error("SumUp sync error:", error);
      res.status(500).json({ message: "Failed to sync SumUp payments" });
    }
  });

  // ─── Finance Provider Connections + Subscriptions + MRR ───

  app.get("/api/finance/provider-connections", protectedRoute, requirePermission("finance.view"), async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const { getProviderConnections } = await import("./financeSync");
      const connections = await getProviderConnections(userId);
      res.json(connections);
    } catch (error) {
      console.error("Get provider connections error:", error);
      res.status(500).json({ message: "Failed to get provider connections" });
    }
  });

  app.post("/api/finance/provider-connections/:provider/sync", protectedRoute, requirePermission("finance.manage"), async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const { provider } = req.params;
      const { syncProviderForSchool } = await import("./financeSync");
      const result = await syncProviderForSchool(userId, provider);
      if (result.error) {
        return res.status(400).json({ message: result.error });
      }
      res.json({
        message: `Synced ${result.synced} transaction(s) from ${provider}. ${result.skipped} already existed.${result.subscriptionsSynced ? ` ${result.subscriptionsSynced} subscription(s) updated.` : ""}`,
        ...result,
      });
    } catch (error: any) {
      console.error(`Sync ${req.params.provider} error:`, error);
      res.status(500).json({ message: `Failed to sync ${req.params.provider}` });
    }
  });

  app.post("/api/finance/gocardless/backfill-students", protectedRoute, requirePermission("finance.manage"), async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const { backfillGoCardlessStudentMapping } = await import("./financeSync");
      const result = await backfillGoCardlessStudentMapping(userId);
      if (result.error) return res.status(400).json({ message: result.error });
      res.json({
        message: `Updated ${result.updated} payment(s) with customer info. Mapped ${result.mapped} payment(s) to students.`,
        ...result,
      });
    } catch (error: any) {
      console.error("GoCardless backfill error:", error);
      res.status(500).json({ message: error?.message || "Failed to backfill GoCardless mapping" });
    }
  });

  app.get("/api/finance/subscriptions", protectedRoute, requirePermission("finance.view"), async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const { status, needsMapping } = req.query;
      const { getSubscriptionsForSchool } = await import("./financeSync");
      const subs = await getSubscriptionsForSchool(userId, {
        status: status as string | undefined,
        needsMapping: needsMapping === "true",
      });
      res.json(subs);
    } catch (error) {
      console.error("Get subscriptions error:", error);
      res.status(500).json({ message: "Failed to get subscriptions" });
    }
  });

  app.patch("/api/finance/subscriptions/:id/map", protectedRoute, requirePermission("finance.manage"), async (req: any, res) => {
    try {
      const { id } = req.params;
      const { studentId } = req.body;
      if (!studentId) return res.status(400).json({ message: "Student ID is required" });
      const { mapSubscriptionToStudent } = await import("./financeSync");
      await mapSubscriptionToStudent(id, studentId);
      res.json({ message: "Subscription mapped to student" });
    } catch (error) {
      console.error("Map subscription error:", error);
      res.status(500).json({ message: "Failed to map subscription" });
    }
  });

  app.get("/api/finance/mrr", protectedRoute, requirePermission("finance.view"), async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const { computeMRR } = await import("./financeSync");
      const mrr = await computeMRR(userId);
      res.json(mrr);
    } catch (error) {
      console.error("Get MRR error:", error);
      res.status(500).json({ message: "Failed to compute MRR" });
    }
  });

  app.get("/api/finance/elite-bi", protectedRoute, requirePermission("finance.view"), requirePlanFeature("elite_bi"), async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const { getCachedOrComputeMetrics } = await import("./eliteFinanceMetrics");
      const metrics = await getCachedOrComputeMetrics(userId);
      res.json(metrics);
    } catch (error) {
      console.error("Elite BI metrics error:", error);
      res.status(500).json({ message: "Failed to compute elite business intelligence metrics" });
    }
  });

  // ─── Student Mapping for Finance Transactions ───

  app.get("/api/finance/unmapped", protectedRoute, requirePermission("finance.view"), async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const { getUnmappedTransactions } = await import("./studentMapping");
      const txns = await getUnmappedTransactions(userId);
      res.json(txns);
    } catch (error) {
      console.error("Get unmapped transactions error:", error);
      res.status(500).json({ message: "Failed to get unmapped transactions" });
    }
  });

  app.get("/api/finance/unmapped-count", protectedRoute, requirePermission("finance.view"), async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const { getUnmappedCount } = await import("./studentMapping");
      const count = await getUnmappedCount(userId);
      res.json({ count });
    } catch (error) {
      console.error("Get unmapped count error:", error);
      res.status(500).json({ message: "Failed to get unmapped count" });
    }
  });

  app.get("/api/finance/transactions/:id/suggestions", protectedRoute, requirePermission("finance.view"), async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const { suggestStudentsForTransaction } = await import("./studentMapping");
      const suggestions = await suggestStudentsForTransaction(userId, req.params.id);
      res.json(suggestions);
    } catch (error) {
      console.error("Get suggestions error:", error);
      res.status(500).json({ message: "Failed to get suggestions" });
    }
  });

  app.post("/api/finance/transactions/:id/map", protectedRoute, requirePermission("finance.manage"), async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const { studentId } = req.body;
      if (!studentId) return res.status(400).json({ message: "studentId is required" });

      const txnId = req.params.id;
      const [txn] = await db.select().from(financeTransactions)
        .where(and(eq(financeTransactions.id, txnId), eq(financeTransactions.userId, userId)))
        .limit(1);

      if (!txn) return res.status(404).json({ message: "Transaction not found" });

      const [student] = await db.select().from(students)
        .where(and(eq(students.id, studentId), eq(students.userId, userId)))
        .limit(1);

      if (!student) return res.status(404).json({ message: "Student not found" });

      const { markTransactionMapped, backfillStudentBillingInfo } = await import("./studentMapping");

      await markTransactionMapped(txnId, studentId, "Manually mapped by admin");

      await backfillStudentBillingInfo(studentId, {
        stripeCustomerId: txn.providerCustomerId,
        stripeSubscriptionId: txn.providerSubscriptionId,
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Map transaction error:", error);
      res.status(500).json({ message: "Failed to map transaction" });
    }
  });

  // ─── Transaction Categorisation + Revenue at Risk ───

  app.patch("/api/finance/transactions/:id/category", protectedRoute, requirePermission("finance.manage"), async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const { category } = req.body;
      if (!category) return res.status(400).json({ message: "category is required" });

      const { setManualCategory } = await import("./transactionCategorizer");
      await setManualCategory(userId, req.params.id, category);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Set category error:", error);
      res.status(500).json({ message: error.message || "Failed to set category" });
    }
  });

  app.get("/api/finance/uncategorised-count", protectedRoute, requirePermission("finance.view"), async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const { getUncategorisedCount } = await import("./transactionCategorizer");
      const count = await getUncategorisedCount(userId);
      res.json({ count });
    } catch (error) {
      console.error("Uncategorised count error:", error);
      res.status(500).json({ message: "Failed to get uncategorised count" });
    }
  });

  app.get("/api/finance/revenue-at-risk", protectedRoute, requirePermission("finance.view"), requirePlanFeature("elite_bi"), async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const { calculateRevenueAtRiskV1 } = await import("./transactionCategorizer");
      const result = await calculateRevenueAtRiskV1(userId);
      res.json(result);
    } catch (error) {
      console.error("Revenue at risk error:", error);
      res.status(500).json({ message: "Failed to calculate revenue at risk" });
    }
  });

  app.post("/api/finance/track-locked-feature", protectedRoute, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const { featureName } = req.body;
      if (!featureName) return res.status(400).json({ message: "featureName required" });
      const { trackEvent } = await import("./trackEvent");
      await trackEvent(userId, userId, "VIEW_LOCKED_ELITE_FEATURE", { feature_name: featureName });
      res.json({ tracked: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to track" });
    }
  });

  app.post("/api/finance/backfill-categories", protectedRoute, requirePermission("finance.manage"), async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const { backfillCategories } = await import("./transactionCategorizer");
      const count = await backfillCategories(userId);
      res.json({ categorized: count });
    } catch (error) {
      console.error("Backfill error:", error);
      res.status(500).json({ message: "Failed to backfill categories" });
    }
  });

  app.get("/api/finance/category-labels", protectedRoute, requirePermission("finance.view"), async (_req: any, res) => {
    try {
      const { CATEGORY_LABELS } = await import("./transactionCategorizer");
      res.json(CATEGORY_LABELS);
    } catch (error) {
      res.status(500).json({ message: "Failed to get category labels" });
    }
  });

  // ─── Budo Pulse Integration Settings ───

  app.get("/api/integrations/budo-pulse", protectedRoute, requirePermission("finance.view"), async (req: any, res) => {
    try {
      const userId = req.user.id;
      const [integration] = await db.select().from(budoPulseIntegrations)
        .where(eq(budoPulseIntegrations.userId, userId)).limit(1);
      res.json(integration || null);
    } catch (error) {
      res.status(500).json({ message: "Failed to get Budo Pulse settings" });
    }
  });

  app.put("/api/integrations/budo-pulse", protectedRoute, requirePermission("finance.manage"), async (req: any, res) => {
    try {
      const userId = req.user.id;
      const data = req.body;
      const [existing] = await db.select().from(budoPulseIntegrations)
        .where(eq(budoPulseIntegrations.userId, userId)).limit(1);

      if (existing) {
        const [updated] = await db.update(budoPulseIntegrations).set({
          enabled: data.enabled ? 1 : 0,
          ghlLocationId: data.ghlLocationId || null,
          ghlApiKeyRef: data.ghlApiKeyRef || null,
          webhookUrlPaymentFailed: data.webhookUrlPaymentFailed || null,
          webhookUrlPaymentFailedEscalation: data.webhookUrlPaymentFailedEscalation || null,
          webhookUrlPaymentRecovered: data.webhookUrlPaymentRecovered || null,
          quietHoursStart: data.quietHoursStart || null,
          quietHoursEnd: data.quietHoursEnd || null,
          updatedAt: new Date().toISOString(),
        }).where(eq(budoPulseIntegrations.id, existing.id)).returning();
        res.json(updated);
      } else {
        const [created] = await db.insert(budoPulseIntegrations).values({
          userId,
          enabled: data.enabled ? 1 : 0,
          ghlLocationId: data.ghlLocationId || null,
          ghlApiKeyRef: data.ghlApiKeyRef || null,
          webhookUrlPaymentFailed: data.webhookUrlPaymentFailed || null,
          webhookUrlPaymentFailedEscalation: data.webhookUrlPaymentFailedEscalation || null,
          webhookUrlPaymentRecovered: data.webhookUrlPaymentRecovered || null,
          quietHoursStart: data.quietHoursStart || null,
          quietHoursEnd: data.quietHoursEnd || null,
        }).returning();
        res.json(created);
      }
    } catch (error) {
      res.status(500).json({ message: "Failed to save Budo Pulse settings" });
    }
  });

  app.post("/api/integrations/budo-pulse/test", protectedRoute, requirePermission("finance.manage"), async (req: any, res) => {
    try {
      const userId = req.user.id;
      const [integration] = await db.select().from(budoPulseIntegrations)
        .where(and(eq(budoPulseIntegrations.userId, userId), eq(budoPulseIntegrations.enabled, 1))).limit(1);

      if (!integration || !integration.webhookUrlPaymentFailed) {
        return res.status(400).json({ message: "No webhook URL configured" });
      }

      const testPayload = {
        eventType: "test",
        eventKey: "test:" + Date.now(),
        timestamp: new Date().toISOString(),
        data: { message: "Test event from Budo Attendance", schoolId: userId },
      };

      const response = await fetch(integration.webhookUrlPaymentFailed, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(testPayload),
      });

      res.json({ success: response.ok, status: response.status });
    } catch (error: any) {
      res.status(500).json({ message: "Test failed: " + (error.message || "Unknown error") });
    }
  });

  // ─── Automation Outbox ───

  app.get("/api/automation/outbox", protectedRoute, requirePermission("finance.view"), async (req: any, res) => {
    try {
      const { getOutboxEvents } = await import("./automationOutbox");
      const events = await getOutboxEvents(req.user.id, req.query.status as string || undefined, 50);
      res.json(events);
    } catch (error) {
      res.status(500).json({ message: "Failed to get outbox events" });
    }
  });

  app.get("/api/automation/outbox/failures", protectedRoute, requirePermission("finance.view"), async (req: any, res) => {
    try {
      const { getOutboxFailures } = await import("./automationOutbox");
      const failures = await getOutboxFailures(100);
      res.json(failures);
    } catch (error) {
      res.status(500).json({ message: "Failed to get outbox failures" });
    }
  });

  app.get("/api/automation/outbox/transaction/:transactionId", protectedRoute, async (req: any, res) => {
    try {
      const { getOutboxStatusForTransaction } = await import("./automationOutbox");
      const status = await getOutboxStatusForTransaction(req.params.transactionId);
      res.json({ status });
    } catch (error) {
      res.status(500).json({ message: "Failed to get outbox status" });
    }
  });

  // ─── GHL Appointment Webhook (Inbound) ───

  app.post("/api/integrations/ghl/appointment-event", async (req, res) => {
    try {
      const { validateWebhookSecret, processAppointmentEvent, logWebhookEvent } = await import("./ghlAppointmentWebhook");

      const secret = req.headers["x-ap-secret"] as string;
      const payload = req.body;

      if (!payload || !payload.location_id || !payload.appointment_id || !payload.event) {
        return res.status(400).json({ message: "Missing required fields: event, location_id, appointment_id" });
      }

      const validation = await validateWebhookSecret(payload.location_id, secret || "");
      if (!validation.valid || !validation.userId) {
        await logWebhookEvent(null, payload.event, payload.appointment_id, payload, "ERROR", validation.reason || "Validation failed");
        return res.status(401).json({ message: validation.reason || "Unauthorized" });
      }

      const result = await processAppointmentEvent(validation.userId, payload);
      await logWebhookEvent(validation.userId, payload.event, payload.appointment_id, payload, "OK");

      res.json({ success: true, ...result });
    } catch (error: any) {
      console.error("[ghl-webhook] Error processing appointment event:", error);
      try {
        const { logWebhookEvent } = await import("./ghlAppointmentWebhook");
        await logWebhookEvent(null, req.body?.event, req.body?.appointment_id, req.body, "ERROR", error.message);
      } catch (_) {}
      res.status(500).json({ message: "Internal error processing webhook" });
    }
  });

  // ─── GHL New Student Webhook (Inbound, tag-based) ───

  app.post("/api/integrations/ghl/new-student", async (req, res) => {
    try {
      const { validateWebhookSecret, resolveSchoolByLocationId, processNewStudentEvent, logWebhookEvent, parseContactTags, parseConfiguredTags } = await import("./ghlAppointmentWebhook");

      const secret = req.headers["x-ap-secret"] as string;
      const payload = req.body;

      if (!payload || !payload.location_id || !payload.contact_id) {
        return res.status(400).json({ message: "Missing required fields: location_id, contact_id" });
      }

      const validation = await validateWebhookSecret(payload.location_id, secret || "");
      if (!validation.valid || !validation.userId) {
        await logWebhookEvent(null, "new_student", payload.contact_id, payload, "ERROR", validation.reason || "Validation failed");
        return res.status(401).json({ message: validation.reason || "Unauthorized" });
      }

      // Tag gate: only create students for contacts carrying one of the
      // configured student tags. If no tags are configured, reject so the
      // school explicitly opts in via Settings > Integrations.
      const integration = await resolveSchoolByLocationId(payload.location_id);
      const configuredTags = parseConfiguredTags((integration as any)?.studentSyncTags);
      if (configuredTags.length === 0) {
        await logWebhookEvent(validation.userId, "new_student", payload.contact_id, payload, "ERROR", "No student tags configured — set them in Settings > Integrations");
        return res.status(400).json({ message: "No student tags configured. Add at least one tag in Settings > Integrations > GoHighLevel." });
      }

      const contactTags = parseContactTags(payload.tags).map((t) => t.toLowerCase());
      const matchedTag = configuredTags.find((t) => contactTags.includes(t.toLowerCase()));
      if (!matchedTag) {
        await logWebhookEvent(validation.userId, "new_student", payload.contact_id, payload, "OK", undefined);
        return res.json({ success: true, action: "skipped_no_tag", message: `Contact tags [${contactTags.join(", ")}] do not include any configured student tag [${configuredTags.join(", ")}]` });
      }

      const result = await processNewStudentEvent(validation.userId, payload);
      await logWebhookEvent(validation.userId, "new_student", payload.contact_id, payload, "OK");

      res.json({ success: true, matchedTag, ...result });
    } catch (error: any) {
      console.error("[ghl-webhook] Error processing new student event:", error);
      try {
        const { logWebhookEvent } = await import("./ghlAppointmentWebhook");
        await logWebhookEvent(null, "new_student", req.body?.contact_id, req.body, "ERROR", error.message);
      } catch (_) {}
      res.status(500).json({ message: "Internal error processing webhook" });
    }
  });

  // GHL Integration Settings (CRUD)
  app.get("/api/integrations/ghl", protectedRoute, requirePermission("prospects.view"), async (req: any, res) => {
    try {
      const [integration] = await db
        .select()
        .from(ghlIntegrations)
        .where(eq(ghlIntegrations.userId, req.user.id))
        .limit(1);
      res.json(integration || null);
    } catch (error) {
      res.status(500).json({ message: "Failed to get GHL integration settings" });
    }
  });

  app.put("/api/integrations/ghl", protectedRoute, requirePermission("prospects.manage"), async (req: any, res) => {
    try {
      const userId = req.user.id;
      const { ghlLocationId, inboundWebhookSecret, isEnabled, studentSyncTags } = req.body;
      // Only touch studentSyncTags when the field is explicitly provided,
      // so older clients that omit it don't wipe the configured tags
      const tagsProvided = studentSyncTags !== undefined;
      const cleanedStudentTags = typeof studentSyncTags === "string"
        ? studentSyncTags.split(",").map((t: string) => t.trim()).filter(Boolean).join(", ") || null
        : null;

      const [existing] = await db
        .select()
        .from(ghlIntegrations)
        .where(eq(ghlIntegrations.userId, userId))
        .limit(1);

      if (existing) {
        const [updated] = await db
          .update(ghlIntegrations)
          .set({ ghlLocationId, inboundWebhookSecret, isEnabled: isEnabled ? 1 : 0, ...(tagsProvided ? { studentSyncTags: cleanedStudentTags } : {}), updatedAt: new Date().toISOString() })
          .where(eq(ghlIntegrations.id, existing.id))
          .returning();
        res.json(updated);
      } else {
        const [created] = await db
          .insert(ghlIntegrations)
          .values({ userId, ghlLocationId, inboundWebhookSecret, isEnabled: isEnabled ? 1 : 0, ...(tagsProvided ? { studentSyncTags: cleanedStudentTags } : {}) })
          .returning();
        res.json(created);
      }
    } catch (error) {
      res.status(500).json({ message: "Failed to update GHL integration" });
    }
  });

  app.post("/api/integrations/ghl/test-webhook", protectedRoute, requirePermission("prospects.manage"), async (req: any, res) => {
    try {
      const [integration] = await db
        .select()
        .from(ghlIntegrations)
        .where(eq(ghlIntegrations.userId, req.user.id))
        .limit(1);

      if (!integration || !integration.inboundWebhookSecret) {
        return res.status(400).json({ message: "No webhook secret configured" });
      }

      res.json({
        success: true,
        webhookUrl: `/api/integrations/ghl/appointment-event`,
        secret: integration.inboundWebhookSecret,
        samplePayload: {
          event: "appointment_booked",
          location_id: integration.ghlLocationId || "YOUR_GHL_LOCATION_ID",
          contact_id: "test_contact_123",
          appointment_id: "test_appointment_123",
          calendar_id: "cal_123",
          calendar_name: "Trial Class",
          start_time: new Date().toISOString(),
          end_time: new Date(Date.now() + 3600000).toISOString(),
          first_name: "Test",
          last_name: "Prospect",
          email: "test@example.com",
          phone: "07700900000",
        },
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to generate test payload" });
    }
  });

  // GHL Calendar-Programme Mapping
  app.get("/api/integrations/ghl/calendar-map", protectedRoute, requirePermission("prospects.view"), async (req: any, res) => {
    try {
      const mappings = await db
        .select()
        .from(ghlCalendarProgrammeMap)
        .where(eq(ghlCalendarProgrammeMap.userId, req.user.id));
      res.json(mappings);
    } catch (error) {
      res.status(500).json({ message: "Failed to get calendar mappings" });
    }
  });

  app.post("/api/integrations/ghl/calendar-map", protectedRoute, requirePermission("prospects.manage"), async (req: any, res) => {
    try {
      const { ghlCalendarId, ghlCalendarName, programmeName } = req.body;
      if (!programmeName) return res.status(400).json({ message: "Programme name is required" });

      const [created] = await db
        .insert(ghlCalendarProgrammeMap)
        .values({ userId: req.user.id, ghlCalendarId, ghlCalendarName, programmeName })
        .returning();
      res.json(created);
    } catch (error) {
      res.status(500).json({ message: "Failed to create calendar mapping" });
    }
  });

  app.delete("/api/integrations/ghl/calendar-map/:id", protectedRoute, requirePermission("prospects.manage"), async (req: any, res) => {
    try {
      await db.delete(ghlCalendarProgrammeMap).where(
        and(eq(ghlCalendarProgrammeMap.id, req.params.id), eq(ghlCalendarProgrammeMap.userId, req.user.id))
      );
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete calendar mapping" });
    }
  });

  // Webhook Event Logs
  app.get("/api/integrations/ghl/webhook-logs", protectedRoute, requirePermission("prospects.view"), async (req: any, res) => {
    try {
      const logs = await db
        .select()
        .from(webhookEventLogs)
        .where(eq(webhookEventLogs.userId, req.user.id))
        .orderBy(sql`${webhookEventLogs.receivedAt} DESC`)
        .limit(50);
      res.json(logs);
    } catch (error) {
      res.status(500).json({ message: "Failed to get webhook logs" });
    }
  });

  // ─── Stripe Webhook ───

  app.post("/api/webhooks/stripe", async (req, res) => {
    try {
      const sig = req.headers["stripe-signature"] as string;
      if (!sig) return res.status(400).json({ message: "Missing signature" });

      const rawBody = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
      const event = JSON.parse(rawBody);

      if (!event || !event.type || !event.data?.object) {
        return res.status(400).json({ message: "Invalid event" });
      }

      const integrations = await db.select().from(integrationSettings)
        .where(eq(integrationSettings.provider, "stripe"));

      if (integrations.length === 0) return res.status(200).json({ received: true });

      const { upsertSubscription } = await import("./financeSync");
      const { tryAutoMapNewTransaction } = await import("./studentMapping");
      const { categorizeAndSave } = await import("./transactionCategorizer");
      const obj = event.data.object;

      for (const integration of integrations) {
        const userId = integration.userId;

        if (event.type === "charge.succeeded" || event.type === "charge.failed" || event.type === "charge.refunded") {
          const provTxnId = `stripe:${obj.id}`;
          const [existing] = await db.select().from(financeTransactions)
            .where(eq(financeTransactions.providerTransactionId, provTxnId)).limit(1);

          if (!existing) {
            const categories = await storage.getFinanceCategories(userId);
            let cat = categories.find(c => c.name === "Stripe Payments" && c.type === "income");
            if (!cat) cat = await storage.createFinanceCategory(userId, { name: "Stripe Payments", type: "income", isDefault: 0, isArchived: 0 });

            const chargeDate = new Date(obj.created * 1000).toISOString().split("T")[0];
            const status = event.type === "charge.succeeded" ? "succeeded" : event.type === "charge.refunded" ? "refunded" : "failed";

            const txn = await storage.createFinanceTransaction(userId, {
              type: "income", categoryId: cat.id, date: chargeDate,
              amountCents: obj.amount, description: obj.description || "Stripe Payment",
              vendor: "Stripe", notes: provTxnId, provider: "stripe",
              providerTransactionId: provTxnId, status,
              currency: (obj.currency || "gbp").toUpperCase(),
              locationId: null, isRecurringInstance: 0, recurringRuleId: null,
              providerCustomerId: obj.customer || null,
              providerSubscriptionId: null,
            });

            if (txn) {
              try {
                const custEmail = obj.billing_details?.email || obj.receipt_email || null;
                const custPhone = obj.billing_details?.phone || null;
                await tryAutoMapNewTransaction(userId, txn.id, obj.customer || null, null, custEmail, custPhone);
              } catch (e) {
                console.error("[webhook] Auto-map error:", e);
              }
              try { await categorizeAndSave(userId, txn.id); } catch (e) { console.error("[webhook] Categorize error:", e); }
              try {
                const { onTransactionCreated, onPaymentRecovered } = await import("./automationOutbox");
                const [freshTxn] = await db.select().from(financeTransactions).where(eq(financeTransactions.id, txn.id)).limit(1);
                if (freshTxn) {
                  await onTransactionCreated(userId, freshTxn);
                  if (freshTxn.status === "succeeded") await onPaymentRecovered(userId, freshTxn);
                }
              } catch (e) { console.error("[webhook] Outbox hook error:", e); }
            }
          } else if (event.type === "charge.refunded") {
            await db.update(financeTransactions)
              .set({ status: "refunded", updatedAt: new Date().toISOString() })
              .where(eq(financeTransactions.id, existing.id));
          }
        }

        if (event.type.startsWith("customer.subscription.")) {
          const sub = obj;
          const item = sub.items?.data?.[0];
          const intervalMap: Record<string, string> = { day: "daily", week: "weekly", month: "monthly", year: "yearly" };

          await upsertSubscription(userId, {
            provider: "stripe",
            providerSubscriptionId: sub.id,
            providerCustomerId: sub.customer,
            status: sub.status === "active" ? "active" : sub.status === "canceled" ? "cancelled" : sub.status === "past_due" ? "past_due" : sub.status,
            amountCents: item?.price?.unit_amount || 0,
            currency: (item?.price?.currency || "gbp").toUpperCase(),
            interval: intervalMap[item?.price?.recurring?.interval] || "monthly",
            nextBillingDate: sub.current_period_end ? new Date(sub.current_period_end * 1000).toISOString().split("T")[0] : null,
            startDate: new Date(sub.start_date * 1000).toISOString().split("T")[0],
            cancelledAt: sub.canceled_at ? new Date(sub.canceled_at * 1000).toISOString().split("T")[0] : null,
          });
        }
      }

      res.status(200).json({ received: true });
    } catch (error) {
      console.error("Stripe webhook error:", error);
      res.status(200).json({ received: true });
    }
  });

  // ─── GoCardless Webhook ───

  app.post("/api/webhooks/gocardless", async (req, res) => {
    try {
      const rawBody = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
      const payload = JSON.parse(rawBody);

      if (!payload || !payload.events) {
        return res.status(400).json({ message: "Invalid payload" });
      }

      const integrations = await db.select().from(integrationSettings)
        .where(eq(integrationSettings.provider, "gocardless"));

      if (integrations.length === 0) return res.status(200).json({ received: true });

      const { upsertSubscription } = await import("./financeSync");

      for (const event of payload.events) {
        for (const integration of integrations) {
          const userId = integration.userId;

          if (event.resource_type === "payments") {
            const payment = event.links?.payment;
            if (!payment) continue;

            const provTxnId = `gc:${payment}`;
            const [existing] = await db.select().from(financeTransactions)
              .where(eq(financeTransactions.providerTransactionId, provTxnId)).limit(1);

            if (!existing && (event.action === "confirmed" || event.action === "paid_out")) {
              const categories = await storage.getFinanceCategories(userId);
              let cat = categories.find(c => c.name === "GoCardless Payments" && c.type === "income");
              if (!cat) cat = await storage.createFinanceCategory(userId, { name: "GoCardless Payments", type: "income", isDefault: 0, isArchived: 0 });

              const date = new Date().toISOString().split("T")[0];
              await storage.createFinanceTransaction(userId, {
                type: "income", categoryId: cat.id, date,
                amountCents: 0, description: "GoCardless Payment (webhook)",
                vendor: "GoCardless", notes: provTxnId, provider: "gocardless",
                providerTransactionId: provTxnId, status: "succeeded",
                currency: "GBP", locationId: null, isRecurringInstance: 0, recurringRuleId: null,
              });
            } else if (event.action === "failed" && existing) {
              await db.update(financeTransactions)
                .set({ status: "failed", updatedAt: new Date().toISOString() })
                .where(eq(financeTransactions.id, existing.id));
              try {
                const { onTransactionCreated } = await import("./automationOutbox");
                const [updatedTxn] = await db.select().from(financeTransactions).where(eq(financeTransactions.id, existing.id)).limit(1);
                if (updatedTxn) await onTransactionCreated(userId, updatedTxn);
              } catch (e) { console.error("[webhook] GC outbox hook error:", e); }
            } else if (event.action === "confirmed" && existing && existing.status === "failed") {
              try {
                const { onPaymentRecovered } = await import("./automationOutbox");
                await onPaymentRecovered(userId, existing);
              } catch (e) { console.error("[webhook] GC recovery hook error:", e); }
            }
          }

          if (event.resource_type === "subscriptions") {
            const subId = event.links?.subscription;
            if (!subId) continue;

            const gcHeaders = {
              "Authorization": `Bearer ${integration.apiKey}`,
              "GoCardless-Version": "2015-07-06",
              "Content-Type": "application/json",
            };

            try {
              const subRes = await fetch(`https://api.gocardless.com/subscriptions/${subId}`, { headers: gcHeaders });
              if (subRes.ok) {
                const { subscriptions: sub } = await subRes.json() as any;
                const intervalMap: Record<string, string> = { weekly: "weekly", monthly: "monthly", yearly: "yearly" };

                await upsertSubscription(userId, {
                  provider: "gocardless",
                  providerSubscriptionId: sub.id,
                  providerCustomerId: sub.links?.customer || null,
                  status: sub.status === "active" ? "active" : sub.status === "cancelled" ? "cancelled" : sub.status,
                  amountCents: sub.amount,
                  currency: (sub.currency || "GBP").toUpperCase(),
                  interval: intervalMap[sub.interval_unit] || "monthly",
                  nextBillingDate: sub.upcoming_payments?.[0]?.charge_date || null,
                  startDate: sub.start_date,
                  cancelledAt: sub.status === "cancelled" ? sub.end_date : null,
                });
              }
            } catch (e) {
              console.error("[webhook] Failed to fetch GC subscription details:", e);
            }
          }
        }
      }

      res.status(200).json({ received: true });
    } catch (error) {
      console.error("GoCardless webhook error:", error);
      res.status(200).json({ received: true });
    }
  });

  // Calendar Events CRUD
  app.get("/api/calendar-events", protectedRoute, requirePermission("classes.view"), async (req: any, res) => {
    try {
      const userId = req.user.id;
      const events = await storage.getCalendarEvents(userId);
      res.json(events);
    } catch (error) {
      console.error("Error fetching calendar events:", error);
      res.status(500).json({ message: "Failed to fetch calendar events" });
    }
  });

  app.post("/api/calendar-events", protectedRoute, requirePermission("classes.manage"), async (req: any, res) => {
    try {
      const userId = req.user.id;
      const data = insertCalendarEventSchema.omit({ userId: true }).parse(req.body);
      const event = await storage.createCalendarEvent(userId, data);
      res.status(201).json(event);
    } catch (error) {
      console.error("Error creating calendar event:", error);
      res.status(500).json({ message: "Failed to create calendar event" });
    }
  });

  app.put("/api/calendar-events/:id", protectedRoute, requirePermission("classes.manage"), async (req: any, res) => {
    try {
      const userId = req.user.id;
      const { id } = req.params;
      const data = insertCalendarEventSchema.omit({ userId: true }).partial().parse(req.body);
      const event = await storage.updateCalendarEvent(userId, id, data);
      if (!event) return res.status(404).json({ message: "Event not found" });
      res.json(event);
    } catch (error) {
      console.error("Error updating calendar event:", error);
      res.status(500).json({ message: "Failed to update calendar event" });
    }
  });

  app.delete("/api/calendar-events/:id", protectedRoute, requirePermission("classes.manage"), async (req: any, res) => {
    try {
      const userId = req.user.id;
      const { id } = req.params;
      await storage.deleteCalendarEvent(userId, id);
      res.json({ message: "Event deleted" });
    } catch (error) {
      console.error("Error deleting calendar event:", error);
      res.status(500).json({ message: "Failed to delete calendar event" });
    }
  });

  // Class Log Templates (Admin/Owner)
  app.get("/api/class-log-templates", protectedRoute, async (req: any, res) => {
    try {
      const userId = req.user.ownerId || req.user.id;
      const templates = await storage.getClassLogTemplates(userId);
      res.json(templates);
    } catch (error) {
      console.error("Error fetching class log templates:", error);
      res.status(500).json({ message: "Failed to fetch templates" });
    }
  });

  app.post("/api/class-log-templates", protectedRoute, async (req: any, res) => {
    try {
      const userId = req.user.ownerId || req.user.id;
      const template = await storage.createClassLogTemplate(userId, req.body);
      res.json(template);
    } catch (error) {
      console.error("Error creating class log template:", error);
      res.status(500).json({ message: "Failed to create template" });
    }
  });

  app.patch("/api/class-log-templates/:id", protectedRoute, async (req: any, res) => {
    try {
      const userId = req.user.ownerId || req.user.id;
      const template = await storage.updateClassLogTemplate(userId, req.params.id, req.body);
      res.json(template);
    } catch (error) {
      console.error("Error updating class log template:", error);
      res.status(500).json({ message: "Failed to update template" });
    }
  });

  app.delete("/api/class-log-templates/:id", protectedRoute, async (req: any, res) => {
    try {
      const userId = req.user.ownerId || req.user.id;
      await storage.deleteClassLogTemplate(userId, req.params.id);
      res.json({ message: "Template deleted" });
    } catch (error) {
      console.error("Error deleting class log template:", error);
      res.status(500).json({ message: "Failed to delete template" });
    }
  });

  app.get("/api/class-log-templates/:id/fields", protectedRoute, async (req: any, res) => {
    try {
      const fields = await storage.getClassLogTemplateFields(req.params.id);
      res.json(fields);
    } catch (error) {
      console.error("Error fetching template fields:", error);
      res.status(500).json({ message: "Failed to fetch fields" });
    }
  });

  app.post("/api/class-log-templates/:id/fields", protectedRoute, async (req: any, res) => {
    try {
      const field = await storage.createClassLogTemplateField({ ...req.body, templateId: req.params.id });
      res.json(field);
    } catch (error) {
      console.error("Error creating template field:", error);
      res.status(500).json({ message: "Failed to create field" });
    }
  });

  app.patch("/api/class-log-template-fields/:id", protectedRoute, async (req: any, res) => {
    try {
      const field = await storage.updateClassLogTemplateField(req.params.id, req.body);
      res.json(field);
    } catch (error) {
      console.error("Error updating template field:", error);
      res.status(500).json({ message: "Failed to update field" });
    }
  });

  app.delete("/api/class-log-template-fields/:id", protectedRoute, async (req: any, res) => {
    try {
      await storage.deleteClassLogTemplateField(req.params.id);
      res.json({ message: "Field deleted" });
    } catch (error) {
      console.error("Error deleting template field:", error);
      res.status(500).json({ message: "Failed to delete field" });
    }
  });

  // Class Log Entries (Admin/Owner)
  app.get("/api/class-log-entries", protectedRoute, async (req: any, res) => {
    try {
      const userId = req.user.ownerId || req.user.id;
      const { classId, sessionDate } = req.query;
      const entries = await storage.getClassLogEntries(userId, classId as string, sessionDate as string);
      res.json(entries);
    } catch (error) {
      console.error("Error fetching class log entries:", error);
      res.status(500).json({ message: "Failed to fetch entries" });
    }
  });

  app.post("/api/class-log-entries", protectedRoute, async (req: any, res) => {
    try {
      const userId = req.user.ownerId || req.user.id;
      const entry = await storage.createClassLogEntry({
        ...req.body,
        userId,
        instructorName: req.user.firstName ? `${req.user.firstName} ${req.user.lastName || ''}`.trim() : req.user.email,
      });
      res.json(entry);
    } catch (error) {
      console.error("Error creating class log entry:", error);
      res.status(500).json({ message: "Failed to create entry" });
    }
  });

  // Instructor Portal - Class Log
  app.get("/api/instructor-portal/class-log-template", verifyInstructorToken, async (req: any, res) => {
    try {
      const schoolId = req.instructorUser.schoolId;
      const templates = await storage.getClassLogTemplates(schoolId);
      const activeTemplate = templates.find((t: any) => t.isActive === 1);
      if (!activeTemplate) {
        return res.json({ template: null, fields: [] });
      }
      const fields = await storage.getClassLogTemplateFields(activeTemplate.id);
      res.json({ template: activeTemplate, fields });
    } catch (error) {
      console.error("Error fetching class log template:", error);
      res.status(500).json({ message: "Failed to fetch template" });
    }
  });

  app.get("/api/instructor-portal/classes", verifyInstructorToken, async (req: any, res) => {
    try {
      const schoolId = req.instructorUser.schoolId;
      const classes = await storage.getClasses(schoolId);
      res.json(classes);
    } catch (error) {
      console.error("Error fetching classes:", error);
      res.status(500).json({ message: "Failed to fetch classes" });
    }
  });

  app.post("/api/instructor-portal/class-log-entries", verifyInstructorToken, async (req: any, res) => {
    try {
      const schoolId = req.instructorUser.schoolId;
      const instructorId = req.instructorUser.id;
      const instructorName = req.instructorUser.name;
      const entry = await storage.createClassLogEntry({
        ...req.body,
        userId: schoolId,
        instructorId,
        instructorName,
      });
      res.json(entry);
    } catch (error) {
      console.error("Error creating class log entry:", error);
      res.status(500).json({ message: "Failed to create entry" });
    }
  });

  app.get("/api/instructor-portal/class-log-entries", verifyInstructorToken, async (req: any, res) => {
    try {
      const schoolId = req.instructorUser.schoolId;
      const { classId, sessionDate } = req.query;
      const entries = await storage.getClassLogEntries(schoolId, classId as string, sessionDate as string);
      const myEntries = entries.filter((e: any) => e.instructorId === req.instructorUser.id);
      res.json(myEntries);
    } catch (error) {
      console.error("Error fetching class log entries:", error);
      res.status(500).json({ message: "Failed to fetch entries" });
    }
  });

  // ============ TIMESHEETS ============

  // Admin routes
  app.get("/api/timesheets", protectedRoute, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const sheets = await storage.getTimesheets(userId);
      res.json(sheets);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch timesheets" });
    }
  });

  app.post("/api/timesheets", protectedRoute, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const sheet = await storage.createTimesheet(userId, req.body);
      res.json(sheet);
    } catch (error) {
      res.status(500).json({ message: "Failed to create timesheet" });
    }
  });

  app.get("/api/timesheets/:id", protectedRoute, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const sheet = await storage.getTimesheet(userId, req.params.id);
      if (!sheet) return res.status(404).json({ message: "Not found" });
      res.json(sheet);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch timesheet" });
    }
  });

  app.patch("/api/timesheets/:id", protectedRoute, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const sheet = await storage.updateTimesheet(userId, req.params.id, req.body);
      res.json(sheet);
    } catch (error) {
      res.status(500).json({ message: "Failed to update timesheet" });
    }
  });

  app.delete("/api/timesheets/:id", protectedRoute, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteTimesheet(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete timesheet" });
    }
  });

  app.post("/api/timesheets/:id/publish", protectedRoute, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const sheet = await storage.updateTimesheet(userId, req.params.id, { 
        status: 'published', 
        publishedAt: new Date().toISOString() 
      });
      res.json(sheet);
    } catch (error) {
      res.status(500).json({ message: "Failed to publish timesheet" });
    }
  });

  app.post("/api/timesheets/:id/unpublish", protectedRoute, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const sheet = await storage.updateTimesheet(userId, req.params.id, { 
        status: 'draft', 
        publishedAt: null 
      });
      res.json(sheet);
    } catch (error) {
      res.status(500).json({ message: "Failed to unpublish timesheet" });
    }
  });

  // Timesheet entries (admin)
  app.get("/api/timesheets/:id/entries", protectedRoute, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const entries = await storage.getTimesheetEntries(userId, req.params.id);
      res.json(entries);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch entries" });
    }
  });

  app.post("/api/timesheets/:id/entries", protectedRoute, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const { instructorId, date } = req.body;
      if (instructorId && date) {
        const existing = await storage.getTimesheetEntriesByInstructor(userId, req.params.id, instructorId);
        const duplicate = existing.find(e => e.date === date);
        if (duplicate) {
          const updated = await storage.updateTimesheetEntry(userId, duplicate.id, { ...req.body, timesheetId: req.params.id });
          return res.json(updated);
        }
      }
      const entry = await storage.createTimesheetEntry(userId, { ...req.body, timesheetId: req.params.id });
      res.json(entry);
    } catch (error) {
      res.status(500).json({ message: "Failed to create entry" });
    }
  });

  app.patch("/api/timesheet-entries/:id", protectedRoute, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const entry = await storage.updateTimesheetEntry(userId, req.params.id, req.body);
      res.json(entry);
    } catch (error) {
      res.status(500).json({ message: "Failed to update entry" });
    }
  });

  app.post("/api/timesheet-entries/:id/approve", protectedRoute, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const entry = await storage.getTimesheetEntry(userId, req.params.id);
      if (!entry) return res.status(404).json({ message: "Entry not found" });
      const updated = await storage.updateTimesheetEntry(userId, req.params.id, { status: "approved" });

      if (updated.hourlyRatePence && updated.hourlyRatePence > 0) {
        const [sh, sm] = updated.startTime.split(':').map(Number);
        const [eh, em] = updated.endTime.split(':').map(Number);
        const totalMins = (eh * 60 + em) - (sh * 60 + sm) - (updated.breakMinutes || 0);
        const hours = Math.max(0, totalMins / 60);
        const amountCents = Math.round(hours * updated.hourlyRatePence);

        const categories = await storage.getFinanceCategories(userId);
        let category = categories.find(c => c.name === "Instructor Wages" && c.type === "expense");
        if (!category) {
          category = await storage.createFinanceCategory(userId, { type: "expense", name: "Instructor Wages", isDefault: 0, isArchived: 0 });
        }

        const instructors = await storage.getInstructors(userId);
        const instructor = instructors.find(i => i.id === updated.instructorId);
        const instructorName = instructor ? `${instructor.firstName || ''} ${instructor.lastName || ''}`.trim() || instructor.email : 'Instructor';

        await storage.createFinanceTransaction(userId, {
          type: "expense",
          categoryId: category.id,
          date: updated.date,
          amountCents,
          description: `${instructorName} - ${updated.date} (${hours.toFixed(1)}h @ £${(updated.hourlyRatePence / 100).toFixed(2)}/hr)`,
          vendor: instructorName,
          notes: `timesheet_entry:${updated.id}`,
          locationId: null,
          receiptRef: null,
          isRecurringInstance: 0,
          recurringRuleId: null,
        });
      }

      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to approve entry" });
    }
  });

  app.post("/api/timesheet-entries/:id/deny", protectedRoute, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const entry = await storage.getTimesheetEntry(userId, req.params.id);
      if (!entry) return res.status(404).json({ message: "Entry not found" });
      const updated = await storage.updateTimesheetEntry(userId, req.params.id, { status: "denied" });
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to deny entry" });
    }
  });

  app.delete("/api/timesheet-entries/:id", protectedRoute, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteTimesheetEntry(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete entry" });
    }
  });

  // Instructor Portal - Timesheets (published only)
  app.get("/api/instructor-portal/locations", verifyInstructorToken, async (req: any, res) => {
    try {
      const schoolId = req.instructorUser.schoolId;
      const locs = await storage.getLocations(schoolId);
      res.json(locs);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch locations" });
    }
  });

  app.get("/api/instructor-portal/timesheets", verifyInstructorToken, async (req: any, res) => {
    try {
      const schoolId = req.instructorUser.schoolId;
      const instructorId = req.instructorUser.id;
      const sheets = await storage.getTimesheetsByInstructor(schoolId, instructorId);
      res.json(sheets);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch timesheets" });
    }
  });

  app.get("/api/instructor-portal/timesheets/:id/entries", verifyInstructorToken, async (req: any, res) => {
    try {
      const schoolId = req.instructorUser.schoolId;
      const instructorId = req.instructorUser.id;
      const entries = await storage.getTimesheetEntriesByInstructor(schoolId, req.params.id, instructorId);
      res.json(entries);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch entries" });
    }
  });

  app.post("/api/instructor-portal/timesheets/:id/entries", verifyInstructorToken, async (req: any, res) => {
    try {
      const schoolId = req.instructorUser.schoolId;
      const instructorId = req.instructorUser.id;
      const timesheetId = req.params.id;
      const sheet = await storage.getTimesheet(schoolId, timesheetId);
      if (!sheet) return res.status(404).json({ message: "Timesheet not found" });
      if (sheet.status !== 'published') return res.status(400).json({ message: "Timesheet is not published" });
      const { date, startTime, endTime, breakMinutes, role, location, notes } = req.body;
      if (!date || !startTime || !endTime) return res.status(400).json({ message: "Date, start time and end time are required" });
      const existing = await storage.getTimesheetEntriesByInstructor(schoolId, timesheetId, instructorId);
      const duplicate = existing.find(e => e.date === date);
      if (duplicate) {
        const updated = await storage.updateTimesheetEntry(schoolId, duplicate.id, {
          startTime, endTime, breakMinutes: breakMinutes || 0,
          role: role || null, location: location || null, notes: notes || null,
        });
        return res.json(updated);
      }
      const entry = await storage.createTimesheetEntry(schoolId, {
        timesheetId,
        instructorId,
        date,
        startTime,
        endTime,
        breakMinutes: breakMinutes || 0,
        role: role || null,
        location: location || null,
        notes: notes || null,
      });
      res.json(entry);
    } catch (error) {
      res.status(500).json({ message: "Failed to add hours" });
    }
  });

  app.post("/api/instructor-portal/timesheet-entries/:id/submit", verifyInstructorToken, async (req: any, res) => {
    try {
      const schoolId = req.instructorUser.schoolId;
      const instructorId = req.instructorUser.id;
      const entry = await storage.getTimesheetEntry(schoolId, req.params.id);
      if (!entry) return res.status(404).json({ message: "Entry not found" });
      if (entry.instructorId !== instructorId) return res.status(403).json({ message: "Not your entry" });
      if (entry.status !== 'pending') return res.status(400).json({ message: "Entry has already been submitted" });
      const updated = await storage.updateTimesheetEntry(schoolId, req.params.id, { status: "submitted" });
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to submit entry" });
    }
  });

  app.delete("/api/instructor-portal/timesheet-entries/:id", verifyInstructorToken, async (req: any, res) => {
    try {
      const schoolId = req.instructorUser.schoolId;
      const instructorId = req.instructorUser.id;
      const entry = await storage.getTimesheetEntry(schoolId, req.params.id);
      if (!entry) return res.status(404).json({ message: "Entry not found" });
      if (entry.instructorId !== instructorId) return res.status(403).json({ message: "Not your entry" });
      if (entry.status === 'approved') return res.status(400).json({ message: "Cannot delete approved entry" });
      await storage.deleteTimesheetEntry(schoolId, req.params.id);
      res.json({ message: "Deleted" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete entry" });
    }
  });

  // ===== School Forms (Owner) =====
  app.get("/api/school-forms", protectedRoute, async (req: any, res) => {
    try {
      const userId = req.user?.userId || req.user?.id;
      const forms = await storage.getSchoolForms(userId);
      const formsWithCounts = await Promise.all(forms.map(async (form) => {
        const submissions = await storage.getSchoolFormSubmissions(userId, form.id);
        const fields = await storage.getSchoolFormFields(userId, form.id);
        return { ...form, submissionCount: submissions.length, fieldCount: fields.length };
      }));
      res.json(formsWithCounts);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch forms" });
    }
  });

  app.post("/api/school-forms", protectedRoute, async (req: any, res) => {
    try {
      const userId = req.user?.userId || req.user?.id;
      const { title, description } = req.body;
      if (!title || typeof title !== 'string' || !title.trim()) return res.status(400).json({ message: "Title is required" });
      const form = await storage.createSchoolForm(userId, { title: title.trim(), description: description || null });
      res.json(form);
    } catch (error) {
      res.status(500).json({ message: "Failed to create form" });
    }
  });

  app.get("/api/school-forms/:id", protectedRoute, async (req: any, res) => {
    try {
      const userId = req.user?.userId || req.user?.id;
      const form = await storage.getSchoolForm(userId, req.params.id);
      if (!form) return res.status(404).json({ message: "Form not found" });
      const fields = await storage.getSchoolFormFields(userId, form.id);
      res.json({ ...form, fields });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch form" });
    }
  });

  app.patch("/api/school-forms/:id", protectedRoute, async (req: any, res) => {
    try {
      const userId = req.user?.userId || req.user?.id;
      const allowedFields = ['title', 'description', 'status'];
      const validStatuses = ['draft', 'active', 'archived'];
      if (req.body.status && !validStatuses.includes(req.body.status)) return res.status(400).json({ message: "Invalid status" });
      const updateData: any = {};
      for (const key of allowedFields) {
        if (req.body[key] !== undefined) updateData[key] = req.body[key];
      }
      const form = await storage.updateSchoolForm(userId, req.params.id, updateData);
      res.json(form);
    } catch (error) {
      res.status(500).json({ message: "Failed to update form" });
    }
  });

  app.delete("/api/school-forms/:id", protectedRoute, async (req: any, res) => {
    try {
      const userId = req.user?.userId || req.user?.id;
      await storage.deleteSchoolForm(userId, req.params.id);
      res.json({ message: "Deleted" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete form" });
    }
  });

  app.get("/api/school-forms/:id/fields", protectedRoute, async (req: any, res) => {
    try {
      const userId = req.user?.userId || req.user?.id;
      const fields = await storage.getSchoolFormFields(userId, req.params.id);
      res.json(fields);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch fields" });
    }
  });

  app.post("/api/school-forms/:id/fields", protectedRoute, async (req: any, res) => {
    try {
      const userId = req.user?.userId || req.user?.id;
      const { label, fieldType, options, required, sortOrder, imageUrl, description: fieldDesc } = req.body;
      if (!label || typeof label !== 'string') return res.status(400).json({ message: "Label is required" });
      const validTypes = ['text', 'textarea', 'number', 'select', 'radio', 'checkbox', 'date', 'section', 'image', 'table'];
      if (fieldType && !validTypes.includes(fieldType)) return res.status(400).json({ message: "Invalid field type" });
      const field = await storage.createSchoolFormField(userId, { formId: req.params.id, label, fieldType: fieldType || 'text', options: options || null, required: required || 0, sortOrder: sortOrder || 0, imageUrl: imageUrl || null, description: fieldDesc || null });
      res.json(field);
    } catch (error) {
      res.status(500).json({ message: "Failed to create field" });
    }
  });

  app.patch("/api/school-forms/:id/fields/:fieldId", protectedRoute, async (req: any, res) => {
    try {
      const userId = req.user?.userId || req.user?.id;
      const allowedKeys = ['label', 'fieldType', 'options', 'required', 'sortOrder', 'imageUrl', 'description'];
      const safeData: Record<string, any> = {};
      for (const key of allowedKeys) {
        if (req.body[key] !== undefined) safeData[key] = req.body[key];
      }
      const field = await storage.updateSchoolFormField(userId, req.params.fieldId, safeData);
      res.json(field);
    } catch (error) {
      res.status(500).json({ message: "Failed to update field" });
    }
  });

  app.delete("/api/school-forms/:id/fields/:fieldId", protectedRoute, async (req: any, res) => {
    try {
      const userId = req.user?.userId || req.user?.id;
      await storage.deleteSchoolFormField(userId, req.params.fieldId);
      res.json({ message: "Deleted" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete field" });
    }
  });

  app.get("/api/school-forms/:id/submissions", protectedRoute, async (req: any, res) => {
    try {
      const userId = req.user?.userId || req.user?.id;
      const submissions = await storage.getSchoolFormSubmissions(userId, req.params.id);
      res.json(submissions);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch submissions" });
    }
  });

  app.patch("/api/school-forms/submissions/:id/status", protectedRoute, async (req: any, res) => {
    try {
      const userId = req.user?.userId || req.user?.id;
      const validStatuses = ['pending', 'reviewed'];
      if (!req.body.status || !validStatuses.includes(req.body.status)) return res.status(400).json({ message: "Invalid status" });
      const sub = await storage.updateSchoolFormSubmissionStatus(userId, req.params.id, req.body.status);
      res.json(sub);
    } catch (error) {
      res.status(500).json({ message: "Failed to update submission status" });
    }
  });

  // ===== Instructor Portal - Forms =====
  app.get("/api/instructor-portal/forms", verifyInstructorToken, async (req: any, res) => {
    try {
      const { schoolId, id: instructorId } = req.instructorUser;
      const allForms = await storage.getSchoolForms(schoolId);
      const activeForms = allForms.filter(f => f.status === 'active');
      const formsWithSubmissions = await Promise.all(activeForms.map(async (form) => {
        const fields = await storage.getSchoolFormFields(schoolId, form.id);
        const allSubmissions = await storage.getSchoolFormSubmissions(schoolId, form.id);
        const mySubmissions = allSubmissions.filter(s => s.submittedByUserId === instructorId);
        return { ...form, fieldCount: fields.length, mySubmissionCount: mySubmissions.length };
      }));
      res.json(formsWithSubmissions);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch forms" });
    }
  });

  app.get("/api/instructor-portal/forms/:id", verifyInstructorToken, async (req: any, res) => {
    try {
      const { schoolId } = req.instructorUser;
      const form = await storage.getSchoolForm(schoolId, req.params.id);
      if (!form || form.status !== 'active') return res.status(404).json({ message: "Form not found" });
      const fields = await storage.getSchoolFormFields(schoolId, form.id);
      res.json({ ...form, fields });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch form" });
    }
  });

  app.post("/api/instructor-portal/forms/:id/submit", verifyInstructorToken, async (req: any, res) => {
    try {
      const instructor = req.instructorUser;
      const schoolId = instructor.schoolId;
      const instructorId = instructor.id;
      const instructorName = `${instructor.firstName || ''} ${instructor.lastName || ''}`.trim() || instructor.email || 'Instructor';
      const form = await storage.getSchoolForm(schoolId, req.params.id);
      if (!form || form.status !== 'active') return res.status(404).json({ message: "Form not found" });
      if (!req.body.answers || typeof req.body.answers !== 'object') return res.status(400).json({ message: "Answers are required" });
      const submission = await storage.createSchoolFormSubmission({
        formId: form.id,
        userId: schoolId,
        submittedByUserId: instructorId,
        submittedByName: instructorName,
        answersJson: JSON.stringify(req.body.answers),
        status: 'pending',
      });
      res.json(submission);
    } catch (error) {
      res.status(500).json({ message: "Failed to submit form" });
    }
  });

  // ─── App Invite Management (for school owners) ───
  app.get("/api/app-invites", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const invites = await db.select().from(appInvites)
        .where(eq(appInvites.userId, userId))
        .orderBy(descOrder(appInvites.createdAt));
      res.json(invites);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch invites" });
    }
  });

  app.post("/api/app-invites", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { email, firstName, lastName, role, studentId } = req.body;
      if (!email) return res.status(400).json({ message: "Email is required" });
      const [existing] = await db.select().from(appInvites)
        .where(and(
          eq(appInvites.userId, userId),
          eq(appInvites.email, email.toLowerCase()),
          eq(appInvites.status, "pending")
        ));
      if (existing) {
        return res.status(400).json({ message: "An active invite already exists for this email" });
      }
      const token = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);
      const [profile] = await db.select().from(schoolProfile).where(eq(schoolProfile.userId, userId));
      if (!profile?.slug) {
        return res.status(400).json({ message: "Please set up your Student App URL slug in Settings before sending invites" });
      }

      const [invite] = await db.insert(appInvites).values({
        userId,
        email: email.toLowerCase(),
        firstName: firstName || "",
        lastName: lastName || "",
        role: role || "student",
        studentId: studentId || null,
        token,
        status: "pending",
        expiresAt: expiresAt.toISOString(),
      }).returning();

      const appUrl = process.env.REPLIT_DEPLOYMENT_URL || `${req.protocol}://${req.get("host")}`;
      const inviteUrl = `${appUrl}/${profile.slug}/invite/${token}`;
      const emailSent = await sendAppInviteEmail(
        email.toLowerCase(),
        firstName || "",
        profile.schoolName || "Our School",
        inviteUrl,
        { smtpEmail: profile.smtpEmail || '', smtpPassword: profile.smtpPassword || '' }
      );
      if (!emailSent) {
        console.warn("Invite created but email failed to send for:", email);
      }

      res.status(201).json({ ...invite, emailSent, inviteUrl });
    } catch (error) {
      console.error("Error creating invite:", error);
      res.status(500).json({ message: "Failed to create invite" });
    }
  });

  app.post("/api/app-invites/:id/resend", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const [invite] = await db.select().from(appInvites)
        .where(and(eq(appInvites.id, id), eq(appInvites.userId, userId)));
      if (!invite) return res.status(404).json({ message: "Invite not found" });
      const newToken = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);
      await db.update(appInvites).set({
        token: newToken,
        status: "pending",
        expiresAt: expiresAt.toISOString(),
        acceptedAt: null,
      }).where(eq(appInvites.id, id));
      const [updated] = await db.select().from(appInvites).where(eq(appInvites.id, id));

      let emailSent = false;
      const [profile] = await db.select().from(schoolProfile).where(eq(schoolProfile.userId, userId));
      if (profile?.slug && updated) {
        const appUrl = process.env.REPLIT_DEPLOYMENT_URL || `${req.protocol}://${req.get("host")}`;
        const inviteUrl = `${appUrl}/${profile.slug}/invite/${newToken}`;
        emailSent = await sendAppInviteEmail(
          invite.email,
          invite.firstName || "",
          profile.schoolName || "Our School",
          inviteUrl,
          { smtpEmail: profile.smtpEmail || '', smtpPassword: profile.smtpPassword || '' }
        );
        if (!emailSent) {
          console.warn("Invite resend email failed for:", invite.email);
        }
      }

      res.json({ ...updated, emailSent });
    } catch (error) {
      res.status(500).json({ message: "Failed to resend invite" });
    }
  });

  app.delete("/api/app-invites/:id", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const [invite] = await db.select().from(appInvites)
        .where(and(eq(appInvites.id, id), eq(appInvites.userId, userId)));
      if (!invite) return res.status(404).json({ message: "Invite not found" });
      await db.update(appInvites).set({ status: "revoked" }).where(eq(appInvites.id, id));
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to revoke invite" });
    }
  });

  app.post("/api/students/:id/send-app-link", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const [student] = await db.select().from(students).where(and(eq(students.id, id), eq(students.userId, userId)));
      if (!student) return res.status(404).json({ message: "Student not found" });
      if (!student.email) return res.status(400).json({ message: "Student doesn't have an email address" });
      const [profile] = await db.select().from(schoolProfile).where(eq(schoolProfile.userId, userId));
      if (!profile?.slug) return res.status(400).json({ message: "Please set up your Student App URL slug in Settings first" });
      const baseUrl = process.env.REPLIT_DEPLOYMENT_URL || `${req.protocol}://${req.get("host")}`;
      const appUrl = `${baseUrl}/${profile.slug}`;
      const emailSent = await sendAppLinkEmail(
        student.email,
        student.firstName || "",
        profile.schoolName || "Our School",
        appUrl,
        { smtpEmail: profile.smtpEmail || '', smtpPassword: profile.smtpPassword || '' }
      );
      if (!emailSent) {
        console.warn("App link email failed for:", student.email);
      }
      res.json({ emailSent, appUrl });
    } catch (error) {
      console.error("Error sending app link:", error);
      res.status(500).json({ message: "Failed to send app link" });
    }
  });

  app.post("/api/students/bulk-send-app-link", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { studentIds } = req.body;
      if (!Array.isArray(studentIds) || studentIds.length === 0) {
        return res.status(400).json({ message: "No students selected" });
      }
      const uniqueIds = Array.from(new Set(studentIds)).slice(0, 500);
      const [profile] = await db.select().from(schoolProfile).where(eq(schoolProfile.userId, userId));
      if (!profile?.slug) {
        return res.status(400).json({ message: "Please set up your Student App URL slug first" });
      }
      const baseUrl = process.env.REPLIT_DEPLOYMENT_URL || `${req.protocol}://${req.get("host")}`;
      const appUrl = `${baseUrl}/${profile.slug}`;
      const smtpConfig = { smtpEmail: profile.smtpEmail || '', smtpPassword: profile.smtpPassword || '' };

      const targets = await db.select().from(students)
        .where(and(eq(students.userId, userId), inArray(students.id, uniqueIds)));

      let sent = 0;
      let failed = 0;
      let skippedNoEmail = 0;
      const failedNames: string[] = [];

      for (const s of targets) {
        if (!s.email) { skippedNoEmail++; continue; }
        try {
          const ok = await sendAppLinkEmail(
            s.email,
            s.firstName || "",
            profile.schoolName || "Our School",
            appUrl,
            smtpConfig,
          );
          if (ok) { sent++; } else { failed++; failedNames.push(`${s.firstName} ${s.lastName}`); }
        } catch (e) {
          failed++;
          failedNames.push(`${s.firstName} ${s.lastName}`);
        }
      }
      res.json({ sent, failed, skippedNoEmail, total: targets.length, failedNames });
    } catch (error) {
      console.error("Bulk send app link error:", error);
      res.status(500).json({ message: "Failed to send app links" });
    }
  });

  app.post("/api/students/email-bulk", protectedRoute, requirePermission("students.manage"), async (req, res) => {
    try {
      const userId = getUserId(req);
      const { studentIds, subject, message } = req.body;
      if (!Array.isArray(studentIds) || studentIds.length === 0) {
        return res.status(400).json({ message: "No students selected" });
      }
      if (!subject || typeof subject !== "string" || !subject.trim()) {
        return res.status(400).json({ message: "Subject is required" });
      }
      if (!message || typeof message !== "string" || !message.trim()) {
        return res.status(400).json({ message: "Message is required" });
      }
      const uniqueIds = Array.from(new Set(studentIds)).slice(0, 500);
      const [profile] = await db.select().from(schoolProfile).where(eq(schoolProfile.userId, userId));
      const smtpConfig = { smtpEmail: profile?.smtpEmail || '', smtpPassword: profile?.smtpPassword || '' };
      const schoolName = profile?.schoolName || "Our School";

      const targets = await db.select().from(students)
        .where(and(eq(students.userId, userId), inArray(students.id, uniqueIds)));

      let sent = 0;
      let failed = 0;
      let skippedNoEmail = 0;
      const failedNames: string[] = [];

      for (const s of targets) {
        const recipient = s.email || s.billingEmail || s.secondaryEmail;
        if (!recipient) { skippedNoEmail++; continue; }
        try {
          const ok = await sendCustomEmail(
            recipient,
            s.firstName || null,
            schoolName,
            subject.trim(),
            message,
            smtpConfig,
          );
          if (ok) { sent++; } else { failed++; failedNames.push(`${s.firstName} ${s.lastName}`); }
        } catch (e) {
          failed++;
          failedNames.push(`${s.firstName} ${s.lastName}`);
        }
      }
      res.json({ sent, failed, skippedNoEmail, total: targets.length, failedNames });
    } catch (error) {
      console.error("Bulk email error:", error);
      res.status(500).json({ message: "Failed to send emails" });
    }
  });

  app.post("/api/test-smtp", protectedRoute, requirePermission("settings.manage"), async (req, res) => {
    try {
      const { smtpEmail, smtpPassword } = req.body;
      if (!smtpEmail || !smtpPassword) {
        return res.status(400).json({ message: "Gmail address and app password are required" });
      }
      const nodemailer = await import("nodemailer");
      const transport = nodemailer.default.createTransport({
        service: 'gmail',
        auth: { user: smtpEmail, pass: smtpPassword },
      });
      await transport.sendMail({
        from: smtpEmail,
        to: smtpEmail,
        subject: "Budo Attendance - Email Test",
        html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #DC2626;">Email Test Successful!</h1>
          <p>Your Gmail is correctly configured for Budo Attendance. Invite emails will now be sent from this address.</p>
          <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;" />
          <p style="color: #999; font-size: 12px;">This is a test message from Budo Attendance.</p>
        </div>`,
      });
      res.json({ success: true });
    } catch (error: any) {
      console.error("SMTP test failed:", error?.message);
      res.status(400).json({ message: error?.message?.includes("Invalid login") ? "Invalid Gmail credentials. Make sure you're using an App Password, not your regular Gmail password." : `Failed to send: ${error?.message}` });
    }
  });

  // ===== Student Pulse AI =====
  // Helper: get or create AI settings row for tenant
  async function getOrCreateAiSettings(ownerUserId: string) {
    const [existing] = await db.select().from(aiSettings).where(eq(aiSettings.userId, ownerUserId));
    if (existing) return existing;
    const [created] = await db.insert(aiSettings).values({ userId: ownerUserId, mode: "off" }).returning();
    return created;
  }

  app.get("/api/ai-pulse/settings", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const settings = await getOrCreateAiSettings(ownerUserId);
      res.json(settings);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load AI settings" });
    }
  });

  app.patch("/api/ai-pulse/settings", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const body = req.body || {};
      const allowedModes = ["off", "watch", "suggest"];
      const allowedSafety = ["conservative", "balanced", "proactive"];
      const before = await getOrCreateAiSettings(ownerUserId);
      const update: any = { updatedAt: new Date().toISOString() };
      const changes: string[] = [];

      if (body.mode !== undefined) {
        if (!allowedModes.includes(body.mode)) return res.status(400).json({ message: "Invalid mode" });
        if (body.mode !== before.mode) changes.push(`Mode changed from ${String(before.mode).toUpperCase()} to ${String(body.mode).toUpperCase()}`);
        update.mode = body.mode;
      }
      if (body.safetyLevel !== undefined) {
        if (!allowedSafety.includes(body.safetyLevel)) return res.status(400).json({ message: "Invalid safetyLevel" });
        if (body.safetyLevel !== (before as any).safetyLevel) changes.push(`Safety level changed from ${(before as any).safetyLevel} to ${body.safetyLevel}`);
        update.safetyLevel = body.safetyLevel;
      }
      if (body.messageTone !== undefined) {
        if (!VALID_MESSAGE_TONES.includes(body.messageTone)) return res.status(400).json({ message: "Invalid messageTone" });
        if (body.messageTone !== (before as any).messageTone) changes.push(`Message tone changed from ${(before as any).messageTone || "—"} to ${body.messageTone}`);
        update.messageTone = body.messageTone;
      }

      const boolKeys = [
        "allowSmsActions", "allowEmailActions", "allowTaskActions", "allowPipelineActions",
        "allowInternalTaskSuggestions", "allowInstructorNotificationSuggestions",
        "allowSmsSuggestions", "allowEmailSuggestions", "allowPipelineTagSuggestions",
        "allowUpgradeSuggestions", "allowPaymentRiskSuggestions",
        "allowGradingReadinessSuggestions", "allowCelebrationSuggestions",
        "dryRunEnabled",
        "allowLiveWebhookSending",
      ];
      for (const key of boolKeys) {
        if (body[key] !== undefined) {
          const next = body[key] ? 1 : 0;
          if ((before as any)[key] !== next) changes.push(`${key}: ${(before as any)[key]} → ${next}`);
          update[key] = next;
        }
      }
      const numKeys = [
        "attendanceRiskThreshold", "missedClassThreshold", "gradingReadinessThreshold",
        "upgradeOpportunityThreshold", "paymentRiskThreshold", "celebrationThreshold",
        "parentEngagementThreshold",
      ];
      for (const key of numKeys) {
        if (body[key] !== undefined) {
          const v = parseInt(body[key], 10);
          if (isNaN(v) || v < 0 || v > 100) return res.status(400).json({ message: `${key} must be 0-100` });
          if ((before as any)[key] !== v) changes.push(`${key}: ${(before as any)[key]} → ${v}`);
          update[key] = v;
        }
      }

      const [updated] = await db.update(aiSettings).set(update).where(eq(aiSettings.userId, ownerUserId)).returning();
      if (changes.length > 0) {
        await db.insert(aiActivityLog).values({
          userId: ownerUserId,
          action: "settings_updated",
          details: `AI settings updated. ${changes.join(". ")}.`,
          createdBy: user?.id || null,
        });
        if (update.mode) {
          await db.insert(aiActivityLog).values({
            userId: ownerUserId,
            action: "mode_changed",
            details: `Mode set to ${update.mode}`,
            createdBy: user?.id || null,
          });
        }
      }
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to update AI settings" });
    }
  });

  // POST /api/ai-pulse/dry-run — preview what a scan would do without writing anything
  app.post("/api/ai-pulse/dry-run", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const settings = await getOrCreateAiSettings(ownerUserId);
      if (settings.mode === "off") {
        return res.status(403).json({ message: "AI is OFF. Switch to Watch or Suggest mode to preview." });
      }
      const summary = await runScanForOwner(ownerUserId, { dryRun: true });
      res.json(summary);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Dry run failed" });
    }
  });

  app.post("/api/ai-pulse/scan", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const settings = await getOrCreateAiSettings(ownerUserId);
      if (settings.mode === "off") {
        return res.status(400).json({ message: "AI is currently OFF. Switch to Watch or Suggest mode to run a scan." });
      }
      const result = await runScanForOwner(ownerUserId);
      await db.update(aiSettings).set({ lastScanAt: new Date().toISOString() }).where(eq(aiSettings.userId, ownerUserId));
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        action: "scan_run",
        details: `Scanned ${result.scanned} students, created ${result.createdInsightIds.length} new insight(s) from ${result.hits} potential hit(s).`,
        createdBy: user?.id || null,
      });
      res.json(result);
    } catch (e: any) {
      console.error("AI scan failed:", e);
      res.status(500).json({ message: e?.message || "Failed to run AI scan" });
    }
  });

  app.get("/api/ai-pulse/insights", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const { status, insightType, priority, minConfidence, maxConfidence, programmeId, sinceDate } = req.query as Record<string, string>;
      const conditions: any[] = [eq(aiStudentInsights.userId, ownerUserId)];
      if (status && ["new", "approved", "ignored", "completed"].includes(status)) {
        conditions.push(eq(aiStudentInsights.status, status));
      }
      if (insightType) conditions.push(eq(aiStudentInsights.insightType, insightType));
      if (priority && ["low", "medium", "high", "urgent"].includes(priority)) {
        conditions.push(eq(aiStudentInsights.priority, priority));
      }
      const minC = parseInt(minConfidence || "", 10);
      const maxC = parseInt(maxConfidence || "", 10);
      if (!isNaN(minC)) conditions.push(sql`${aiStudentInsights.confidenceScore} >= ${minC}`);
      if (!isNaN(maxC)) conditions.push(sql`${aiStudentInsights.confidenceScore} <= ${maxC}`);
      if (sinceDate) conditions.push(sql`${aiStudentInsights.createdAt} >= ${sinceDate}`);

      let rows = await db
        .select({
          insight: aiStudentInsights,
          studentFirstName: students.firstName,
          studentLastName: students.lastName,
        })
        .from(aiStudentInsights)
        .leftJoin(students, eq(students.id, aiStudentInsights.studentId))
        .where(and(...conditions))
        .orderBy(descOrder(aiStudentInsights.createdAt));

      // Programme filter (post-query, requires join)
      if (programmeId) {
        const studentIdsInProgramme = await db
          .select({ studentId: studentProgrammes.studentId })
          .from(studentProgrammes)
          .where(and(eq(studentProgrammes.userId, ownerUserId), eq(studentProgrammes.programmeId, programmeId)));
        const idSet = new Set(studentIdsInProgramme.map((s) => s.studentId));
        rows = rows.filter((r) => idSet.has(r.insight.studentId));
      }

      res.json(rows.map((r) => ({
        ...r.insight,
        studentName: `${r.studentFirstName || ""} ${r.studentLastName || ""}`.trim() || "Unknown student",
      })));
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load insights" });
    }
  });

  // GET /api/ai-pulse/insights/:id/detail — full detail view
  app.get("/api/ai-pulse/insights/:id/detail", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const [insight] = await db
        .select()
        .from(aiStudentInsights)
        .where(and(eq(aiStudentInsights.id, req.params.id), eq(aiStudentInsights.userId, ownerUserId)));
      if (!insight) return res.status(404).json({ message: "Insight not found" });

      const [student] = await db.select().from(students).where(and(eq(students.id, insight.studentId), eq(students.userId, ownerUserId)));
      if (!student) return res.status(404).json({ message: "Student not found" });

      const [belt] = student.currentBeltId
        ? await db.select().from(beltRanks).where(and(eq(beltRanks.id, student.currentBeltId), eq(beltRanks.userId, ownerUserId)))
        : [null as any];

      const enrolledProgrammes = await db
        .select({
          id: programmes.id,
          name: programmes.name,
        })
        .from(studentProgrammes)
        .innerJoin(programmes, eq(programmes.id, studentProgrammes.programmeId))
        .where(and(eq(studentProgrammes.userId, ownerUserId), eq(studentProgrammes.studentId, insight.studentId)));

      const recentAttendance = await db
        .select()
        .from(attendanceRecords)
        .where(and(eq(attendanceRecords.userId, ownerUserId), eq(attendanceRecords.studentId, insight.studentId)))
        .orderBy(descOrder(attendanceRecords.date))
        .limit(20);
      const lastPresent = recentAttendance.find((r) => r.status === "present");
      const presentCount30d = recentAttendance.filter((r) => {
        if (r.status !== "present") return false;
        const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 30);
        return new Date(r.date) >= cutoff;
      }).length;

      const [suggestion] = await db
        .select()
        .from(aiActionSuggestions)
        .where(and(eq(aiActionSuggestions.insightId, insight.id), eq(aiActionSuggestions.userId, ownerUserId)))
        .orderBy(descOrder(aiActionSuggestions.createdAt))
        .limit(1);

      const tasks = await db
        .select()
        .from(studentTasks)
        .where(and(eq(studentTasks.userId, ownerUserId), eq(studentTasks.insightId, insight.id)))
        .orderBy(descOrder(studentTasks.createdAt));

      res.json({
        insight,
        student: {
          id: student.id,
          firstName: student.firstName,
          lastName: student.lastName,
          status: student.status,
          attendanceRate: student.attendanceRate,
          lastPromotedAt: student.lastPromotedAt,
        },
        belt: belt ? { id: belt.id, name: belt.name, color: (belt as any).color } : null,
        programmes: enrolledProgrammes,
        lastAttendanceDate: lastPresent?.date || null,
        attendanceLast30Days: presentCount30d,
        recentAttendance: recentAttendance.slice(0, 10),
        suggestion: suggestion || null,
        tasks,
      });
    } catch (e: any) {
      console.error("AI insight detail failed:", e);
      res.status(500).json({ message: e?.message || "Failed to load insight detail" });
    }
  });

  // POST /api/ai-pulse/insights/:id/approve — only allowed in SUGGEST mode
  app.post("/api/ai-pulse/insights/:id/approve", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const settings = await getOrCreateAiSettings(ownerUserId);
      if (settings.mode !== "suggest") {
        return res.status(403).json({ message: "Approve actions are only allowed in SUGGEST mode." });
      }
      const [insight] = await db.select().from(aiStudentInsights)
        .where(and(eq(aiStudentInsights.id, req.params.id), eq(aiStudentInsights.userId, ownerUserId)));
      if (!insight) return res.status(404).json({ message: "Insight not found" });

      // Update insight status to approved
      const [updatedInsight] = await db.update(aiStudentInsights)
        .set({ status: "approved", updatedAt: new Date().toISOString() })
        .where(and(eq(aiStudentInsights.id, insight.id), eq(aiStudentInsights.userId, ownerUserId)))
        .returning();

      // Update suggestion approval_status
      const [suggestion] = await db.select().from(aiActionSuggestions)
        .where(and(eq(aiActionSuggestions.insightId, insight.id), eq(aiActionSuggestions.userId, ownerUserId)));
      if (suggestion) {
        await db.update(aiActionSuggestions)
          .set({
            approvalStatus: "approved",
            approvedBy: user?.id,
            approvedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          })
          .where(and(eq(aiActionSuggestions.id, suggestion.id), eq(aiActionSuggestions.userId, ownerUserId)));
      }

      // If action_type is create_task or notify_instructor, create an internal task
      let createdTaskId: string | null = null;
      if (suggestion && (suggestion.actionType === "create_task" || suggestion.actionType === "notify_instructor")) {
        const [stu] = await db.select().from(students).where(and(eq(students.id, insight.studentId), eq(students.userId, ownerUserId)));
        const tpl = getAiTemplate(insight.insightType, {
          studentName: stu ? `${stu.firstName} ${stu.lastName}` : "the student",
          parentName: "there",
        });
        const [task] = await db.insert(studentTasks).values({
          userId: ownerUserId,
          studentId: insight.studentId,
          insightId: insight.id,
          title: tpl.taskTitle || `Follow up: ${insight.title}`,
          description: tpl.taskDescription || insight.recommendedAction,
          priority: tpl.taskPriority || insight.priority,
          status: "open",
          createdBy: user?.id || null,
        }).returning();
        createdTaskId = task.id;
        await db.insert(aiActivityLog).values({
          userId: ownerUserId,
          studentId: insight.studentId,
          insightId: insight.id,
          action: "task_created",
          details: `Task "${task.title}" created (${task.priority})`,
          createdBy: user?.id || null,
        });
      }

      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        studentId: insight.studentId,
        insightId: insight.id,
        action: "insight_approved",
        details: suggestion ? `Approved suggestion (${suggestion.actionType})` : "Insight approved",
        createdBy: user?.id || null,
      });

      // Phase 5: Prepare a draft automation event (no live external send).
      let automationEventId: string | null = null;
      try {
        const draft = await createDraftAutomationEvent({
          schoolId: ownerUserId,
          insight: updatedInsight,
          suggestion: suggestion || null,
          eventType: insight.insightType,
          createdBy: user?.id || null,
        });
        automationEventId = draft.id;
      } catch (err: any) {
        console.error("Failed to prepare automation event:", err?.message);
      }

      res.json({ insight: updatedInsight, taskId: createdTaskId, automationEventId });
    } catch (e: any) {
      console.error("AI approve failed:", e);
      res.status(500).json({ message: e?.message || "Failed to approve insight" });
    }
  });

  // POST /api/ai-pulse/insights/:id/edit — edit suggested message / note / action_type
  app.post("/api/ai-pulse/insights/:id/edit", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const settings = await getOrCreateAiSettings(ownerUserId);
      if (settings.mode === "off") {
        return res.status(403).json({ message: "Edit actions are not available when AI is OFF." });
      }
      const { suggestedMessage, internalNote, actionType } = req.body || {};
      const validActionTypes = ["create_task", "send_sms", "send_email", "apply_tag", "move_pipeline", "notify_instructor"];
      if (actionType && !validActionTypes.includes(actionType)) {
        return res.status(400).json({ message: "Invalid actionType" });
      }
      const [insight] = await db.select().from(aiStudentInsights)
        .where(and(eq(aiStudentInsights.id, req.params.id), eq(aiStudentInsights.userId, ownerUserId)));
      if (!insight) return res.status(404).json({ message: "Insight not found" });
      const [suggestion] = await db.select().from(aiActionSuggestions)
        .where(and(eq(aiActionSuggestions.insightId, insight.id), eq(aiActionSuggestions.userId, ownerUserId)));
      if (!suggestion) return res.status(404).json({ message: "No suggestion exists for this insight" });
      const update: any = { approvalStatus: "edited", updatedAt: new Date().toISOString() };
      if (suggestedMessage !== undefined) update.suggestedMessage = suggestedMessage;
      if (internalNote !== undefined) update.internalNote = internalNote;
      if (actionType !== undefined) update.actionType = actionType;
      const [updated] = await db.update(aiActionSuggestions).set(update)
        .where(and(eq(aiActionSuggestions.id, suggestion.id), eq(aiActionSuggestions.userId, ownerUserId)))
        .returning();
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        studentId: insight.studentId,
        insightId: insight.id,
        action: "suggestion_edited",
        details: `Suggestion edited (action_type: ${updated.actionType})`,
        createdBy: user?.id || null,
      });
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to edit suggestion" });
    }
  });

  // POST /api/ai-pulse/insights/:id/ignore — with optional reason
  app.post("/api/ai-pulse/insights/:id/ignore", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const { reason } = req.body || {};
      const [insight] = await db.select().from(aiStudentInsights)
        .where(and(eq(aiStudentInsights.id, req.params.id), eq(aiStudentInsights.userId, ownerUserId)));
      if (!insight) return res.status(404).json({ message: "Insight not found" });

      const [updated] = await db.update(aiStudentInsights)
        .set({ status: "ignored", ignoreReason: reason || null, updatedAt: new Date().toISOString() })
        .where(and(eq(aiStudentInsights.id, insight.id), eq(aiStudentInsights.userId, ownerUserId)))
        .returning();
      // Update suggestion if any
      await db.update(aiActionSuggestions)
        .set({ approvalStatus: "rejected", updatedAt: new Date().toISOString() })
        .where(and(eq(aiActionSuggestions.insightId, insight.id), eq(aiActionSuggestions.userId, ownerUserId)));

      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        studentId: insight.studentId,
        insightId: insight.id,
        action: "insight_ignored",
        details: reason ? `Ignored — reason: ${reason}` : "Ignored",
        createdBy: user?.id || null,
      });
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to ignore insight" });
    }
  });

  // POST /api/ai-pulse/insights/:id/complete
  app.post("/api/ai-pulse/insights/:id/complete", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const [insight] = await db.select().from(aiStudentInsights)
        .where(and(eq(aiStudentInsights.id, req.params.id), eq(aiStudentInsights.userId, ownerUserId)));
      if (!insight) return res.status(404).json({ message: "Insight not found" });
      const [updated] = await db.update(aiStudentInsights)
        .set({ status: "completed", updatedAt: new Date().toISOString() })
        .where(and(eq(aiStudentInsights.id, insight.id), eq(aiStudentInsights.userId, ownerUserId)))
        .returning();
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        studentId: insight.studentId,
        insightId: insight.id,
        action: "insight_completed",
        details: "Marked complete",
        createdBy: user?.id || null,
      });
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to complete insight" });
    }
  });

  // GET /api/ai-pulse/students/:studentId/timeline — Phase 10 unified timeline
  app.get("/api/ai-pulse/students/:studentId/timeline", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      // Tenant scoping for staff: resolve owner via owner_id when current user isn't the owner
      const effectiveOwnerId = user?.ownerId || ownerUserId;
      const [stu] = await db.select().from(students).where(and(eq(students.id, req.params.studentId), eq(students.userId, effectiveOwnerId)));
      if (!stu) return res.status(404).json({ message: "Student not found" });
      const settings = await getOrCreateAiSettings(effectiveOwnerId);
      const { eventType, priority, fromDate, toDate, visibility } = req.query as Record<string, string>;
      const items = await getStudentTimeline({
        ownerUserId: effectiveOwnerId,
        studentId: req.params.studentId,
        role: user?.role,
        mode: (settings.mode as any) || "off",
        filters: { eventType, priority, fromDate, toDate, visibility: visibility as any },
        limit: 300,
      });
      res.json({ items, mode: settings.mode, role: user?.role });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load timeline" });
    }
  });

  // GET /api/student-tasks
  app.get("/api/student-tasks", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const { status, studentId } = req.query as Record<string, string>;
      const conditions: any[] = [eq(studentTasks.userId, ownerUserId)];
      if (status && ["open", "in_progress", "completed"].includes(status)) {
        conditions.push(eq(studentTasks.status, status));
      }
      if (studentId) conditions.push(eq(studentTasks.studentId, studentId));
      const rows = await db
        .select({
          task: studentTasks,
          studentFirstName: students.firstName,
          studentLastName: students.lastName,
        })
        .from(studentTasks)
        .leftJoin(students, eq(students.id, studentTasks.studentId))
        .where(and(...conditions))
        .orderBy(descOrder(studentTasks.createdAt));
      res.json(rows.map((r) => ({
        ...r.task,
        studentName: `${r.studentFirstName || ""} ${r.studentLastName || ""}`.trim() || "Unknown student",
      })));
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load tasks" });
    }
  });

  // PATCH /api/student-tasks/:id
  app.patch("/api/student-tasks/:id", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const { status, title, description, assignedTo, priority, dueDate } = req.body || {};
      if (status && !["open", "in_progress", "completed"].includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
      }
      const [existing] = await db.select().from(studentTasks)
        .where(and(eq(studentTasks.id, req.params.id), eq(studentTasks.userId, ownerUserId)));
      if (!existing) return res.status(404).json({ message: "Task not found" });
      const update: any = { updatedAt: new Date().toISOString() };
      if (status !== undefined) update.status = status;
      if (title !== undefined) update.title = title;
      if (description !== undefined) update.description = description;
      if (assignedTo !== undefined) update.assignedTo = assignedTo;
      if (priority !== undefined) update.priority = priority;
      if (dueDate !== undefined) update.dueDate = dueDate;
      const [updated] = await db.update(studentTasks).set(update)
        .where(and(eq(studentTasks.id, existing.id), eq(studentTasks.userId, ownerUserId)))
        .returning();
      if (status && status !== existing.status) {
        await db.insert(aiActivityLog).values({
          userId: ownerUserId,
          studentId: existing.studentId,
          insightId: existing.insightId,
          action: status === "completed" ? "task_completed" : "task_updated",
          details: `Task "${existing.title}" → ${status}`,
          createdBy: user?.id || null,
        });
      }
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to update task" });
    }
  });

  app.patch("/api/ai-pulse/insights/:id", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const { status } = req.body || {};
      if (!["new", "approved", "ignored", "completed"].includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
      }
      const [existing] = await db.select().from(aiStudentInsights).where(and(eq(aiStudentInsights.id, req.params.id), eq(aiStudentInsights.userId, ownerUserId)));
      if (!existing) return res.status(404).json({ message: "Insight not found" });
      const [updated] = await db.update(aiStudentInsights).set({ status, updatedAt: new Date().toISOString() }).where(and(eq(aiStudentInsights.id, req.params.id), eq(aiStudentInsights.userId, ownerUserId))).returning();
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        studentId: existing.studentId,
        insightId: existing.id,
        action: `insight_${status}`,
        details: `Status changed from ${existing.status} → ${status}`,
        createdBy: user?.id || null,
      });
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to update insight" });
    }
  });

  app.get("/api/ai-pulse/dashboard", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const settings = await getOrCreateAiSettings(ownerUserId);
      const all = await db
        .select()
        .from(aiStudentInsights)
        .where(and(eq(aiStudentInsights.userId, ownerUserId), sql`${aiStudentInsights.status} IN ('new','approved')`));
      const totalActive = all.length;
      const highPriority = all.filter((i) => i.priority === "high" || i.priority === "urgent").length;
      const studentsAtRisk = new Set(all.filter((i) => i.insightType === "attendance_risk" || i.insightType === "missed_class_warning").map((i) => i.studentId)).size;
      const upgradeOpportunities = all.filter((i) => i.insightType === "upgrade_opportunity").length;
      const celebrationMoments = all.filter((i) => i.insightType === "celebration_moment").length;
      const gradingReady = all.filter((i) => i.insightType === "grading_ready").length;
      // Phase 5: automation queue counts
      const automationRows = await db.select({
        status: aiAutomationEvents.status,
      }).from(aiAutomationEvents).where(eq(aiAutomationEvents.schoolId, ownerUserId));
      const draftAutomationCount = automationRows.filter((r) => r.status === "draft").length;
      const failedTestEventCount = automationRows.filter((r) => r.status === "failed").length;

      // Phase 7 — workflow mapping summary
      const mappingRows = await db.select().from(aiWorkflowMappings).where(eq(aiWorkflowMappings.schoolId, ownerUserId));
      const activeMappings = mappingRows.filter((m) => m.isEnabled === 1).length;
      const disabledMappings = mappingRows.filter((m) => m.isEnabled === 0).length;
      const automationFullRows = await db.select({ mappingStatus: aiAutomationEvents.mappingStatus, status: aiAutomationEvents.status })
        .from(aiAutomationEvents).where(eq(aiAutomationEvents.schoolId, ownerUserId));
      const eventsBelowConfidence = automationFullRows.filter((r) => r.mappingStatus === "below_confidence_threshold").length;
      const eventsNoMapping = automationFullRows.filter((r) => r.mappingStatus === "not_configured" && r.status !== "cancelled").length;

      // Phase 8 — message workflow summary
      const suggestionRows = await db.select({ messageStatus: aiActionSuggestions.messageStatus })
        .from(aiActionSuggestions).where(eq(aiActionSuggestions.userId, ownerUserId));
      const messagesAwaitingApproval = suggestionRows.filter((r) => r.messageStatus === "draft" || r.messageStatus === "edited").length;
      const messagesApproved = suggestionRows.filter((r) => r.messageStatus === "approved").length;

      res.json({
        mode: settings.mode,
        lastScanAt: settings.lastScanAt,
        totalActive,
        highPriority,
        studentsAtRisk,
        upgradeOpportunities,
        celebrationMoments,
        gradingReady,
        draftAutomationCount,
        failedTestEventCount,
        activeMappings,
        disabledMappings,
        eventsBelowConfidence,
        eventsNoMapping,
        messagesAwaitingApproval,
        messagesApproved,
      });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load dashboard" });
    }
  });

  // ===== Phase 5: External Automation Connections =====
  function serializeConnection(c: any) {
    return {
      id: c.id,
      providerName: c.providerName,
      connectionName: c.connectionName,
      webhookUrl: c.webhookUrl,
      apiKeyMasked: maskApiKey(c.apiKeyEncrypted),
      hasApiKey: !!c.apiKeyEncrypted,
      isEnabled: c.isEnabled === 1,
      testMode: c.testMode === 1,
      lastTestedAt: c.lastTestedAt,
      lastTestStatus: c.lastTestStatus,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    };
  }

  app.get("/api/ai-pulse/connections", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const rows = await db.select().from(aiExternalConnections)
        .where(eq(aiExternalConnections.schoolId, ownerUserId))
        .orderBy(descOrder(aiExternalConnections.createdAt));
      res.json(rows.map(serializeConnection));
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load connections" });
    }
  });

  app.post("/api/ai-pulse/connections", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const { providerName, connectionName, webhookUrl, apiKey, isEnabled, testMode } = req.body || {};
      const allowedProviders = ["budo_pulse", "ghl", "webhook", "zapier", "make"];
      if (!allowedProviders.includes(providerName)) return res.status(400).json({ message: "Invalid providerName" });
      if (!connectionName) return res.status(400).json({ message: "connectionName required" });
      const [created] = await db.insert(aiExternalConnections).values({
        schoolId: ownerUserId,
        providerName,
        connectionName: String(connectionName).slice(0, 200),
        webhookUrl: webhookUrl || null,
        apiKeyEncrypted: apiKey ? encryptApiKey(String(apiKey)) : null,
        isEnabled: isEnabled ? 1 : 0,
        testMode: testMode === false ? 0 : 1,
      }).returning();
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        action: "connection_created",
        details: `External connection "${created.connectionName}" (${providerName}) created.`,
        createdBy: user?.id || null,
      });
      res.json(serializeConnection(created));
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to create connection" });
    }
  });

  app.patch("/api/ai-pulse/connections/:id", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const [existing] = await db.select().from(aiExternalConnections)
        .where(and(eq(aiExternalConnections.id, req.params.id), eq(aiExternalConnections.schoolId, ownerUserId)));
      if (!existing) return res.status(404).json({ message: "Connection not found" });
      const body = req.body || {};
      const update: any = { updatedAt: new Date().toISOString() };
      const changes: string[] = [];
      if (body.connectionName !== undefined) { update.connectionName = String(body.connectionName).slice(0, 200); changes.push("name"); }
      if (body.webhookUrl !== undefined) { update.webhookUrl = body.webhookUrl || null; changes.push("webhookUrl"); }
      if (body.apiKey !== undefined && body.apiKey) { update.apiKeyEncrypted = encryptApiKey(String(body.apiKey)); changes.push("apiKey"); }
      if (body.isEnabled !== undefined) { update.isEnabled = body.isEnabled ? 1 : 0; changes.push(`isEnabled=${update.isEnabled}`); }
      if (body.testMode !== undefined) { update.testMode = body.testMode ? 1 : 0; changes.push(`testMode=${update.testMode}`); }
      const [updated] = await db.update(aiExternalConnections).set(update)
        .where(and(eq(aiExternalConnections.id, existing.id), eq(aiExternalConnections.schoolId, ownerUserId))).returning();
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        action: "connection_updated",
        details: `Connection "${updated.connectionName}" updated (${changes.join(", ") || "no changes"}).`,
        createdBy: user?.id || null,
      });
      res.json(serializeConnection(updated));
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to update connection" });
    }
  });

  app.delete("/api/ai-pulse/connections/:id", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const [existing] = await db.select().from(aiExternalConnections)
        .where(and(eq(aiExternalConnections.id, req.params.id), eq(aiExternalConnections.schoolId, ownerUserId)));
      if (!existing) return res.status(404).json({ message: "Connection not found" });
      await db.delete(aiExternalConnections)
        .where(and(eq(aiExternalConnections.id, existing.id), eq(aiExternalConnections.schoolId, ownerUserId)));
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        action: "connection_deleted",
        details: `Connection "${existing.connectionName}" (${existing.providerName}) deleted.`,
        createdBy: user?.id || null,
      });
      res.json({ ok: true });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to delete connection" });
    }
  });

  // POST /api/ai-pulse/connections/:id/test — creates a test event with sample payload (NEVER sends live)
  app.post("/api/ai-pulse/connections/:id/test", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const [conn] = await db.select().from(aiExternalConnections)
        .where(and(eq(aiExternalConnections.id, req.params.id), eq(aiExternalConnections.schoolId, ownerUserId)));
      if (!conn) return res.status(404).json({ message: "Connection not found" });

      const payload = await buildEventPayload({ schoolId: ownerUserId, isSampleTest: true });
      let status: "test_sent" | "failed" = "test_sent";
      let errorMessage: string | null = null;
      // Hard safety: never make a real HTTP call in this phase. test_mode is informational only.
      try {
        if (!conn.webhookUrl && conn.providerName !== "budo_pulse" && conn.providerName !== "ghl") {
          throw new Error("No webhook URL configured");
        }
      } catch (e: any) {
        status = "failed";
        errorMessage = e?.message || "Test failed";
      }

      const [event] = await db.insert(aiAutomationEvents).values({
        schoolId: ownerUserId,
        eventType: "test_event",
        providerName: conn.providerName,
        payloadJson: JSON.stringify(payload),
        status,
        errorMessage,
      }).returning();

      await db.update(aiExternalConnections)
        .set({ lastTestedAt: new Date().toISOString(), lastTestStatus: status, updatedAt: new Date().toISOString() })
        .where(and(eq(aiExternalConnections.id, conn.id), eq(aiExternalConnections.schoolId, ownerUserId)));

      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        action: "connection_test",
        details: `Test event for "${conn.connectionName}" (${conn.providerName}): ${status}${errorMessage ? ` — ${errorMessage}` : ""}. Test mode: ${conn.testMode === 1 ? "ON" : "OFF"}. (No live external call was made.)`,
        createdBy: user?.id || null,
      });

      res.json({ event: { ...event, payload }, status });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Test failed" });
    }
  });

  // ===== Phase 5: Automation Queue =====
  app.get("/api/ai-pulse/automation-events", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const { status, providerName } = req.query as Record<string, string>;
      const conditions: any[] = [eq(aiAutomationEvents.schoolId, ownerUserId)];
      const { eventType, fromDate, toDate } = req.query as Record<string, string>;
      if (status && ["draft", "queued", "ready_to_send", "test_sent", "sent", "failed", "live_failed", "cancelled"].includes(status)) {
        conditions.push(eq(aiAutomationEvents.status, status));
      }
      if (providerName) conditions.push(eq(aiAutomationEvents.providerName, providerName));
      if (eventType) conditions.push(eq(aiAutomationEvents.eventType, eventType));
      if (fromDate) conditions.push(sql`${aiAutomationEvents.createdAt} >= ${fromDate}`);
      if (toDate) conditions.push(sql`${aiAutomationEvents.createdAt} <= ${toDate}`);
      const rows = await db.select({
        event: aiAutomationEvents,
        studentFirstName: students.firstName,
        studentLastName: students.lastName,
        confidenceScore: aiStudentInsights.confidenceScore,
      }).from(aiAutomationEvents)
        .leftJoin(students, and(eq(students.id, aiAutomationEvents.studentId), eq(students.userId, ownerUserId)))
        .leftJoin(aiStudentInsights, and(eq(aiStudentInsights.id, aiAutomationEvents.insightId), eq(aiStudentInsights.userId, ownerUserId)))
        .where(and(...conditions))
        .orderBy(descOrder(aiAutomationEvents.createdAt));
      res.json(rows.map((r) => {
        const { webhookUrlOverride, ...safeEvent } = r.event as any;
        return {
          ...safeEvent,
          webhookUrlOverrideMasked: maskWebhookUrl(webhookUrlOverride),
          hasWebhookUrlOverride: !!webhookUrlOverride,
          studentName: r.studentFirstName ? `${r.studentFirstName} ${r.studentLastName}` : null,
          confidenceScore: r.confidenceScore ?? null,
        };
      }));
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load automation events" });
    }
  });

  app.get("/api/ai-pulse/automation-events/:id", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const [event] = await db.select().from(aiAutomationEvents)
        .where(and(eq(aiAutomationEvents.id, req.params.id), eq(aiAutomationEvents.schoolId, ownerUserId)));
      if (!event) return res.status(404).json({ message: "Event not found" });
      let payload: any = null;
      try { payload = JSON.parse(event.payloadJson); } catch { payload = { raw: event.payloadJson }; }
      const { webhookUrlOverride, ...safeEvent } = event as any;
      res.json({
        ...safeEvent,
        webhookUrlOverrideMasked: maskWebhookUrl(webhookUrlOverride),
        hasWebhookUrlOverride: !!webhookUrlOverride,
        payload,
      });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load event" });
    }
  });

  // POST /api/ai-pulse/automation-events/:id/mark-ready — draft → ready_to_send
  app.post("/api/ai-pulse/automation-events/:id/mark-ready", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const settings = await getOrCreateAiSettings(ownerUserId);
      if (settings.mode !== "suggest") return res.status(403).json({ message: "Only available in SUGGEST mode." });

      const [event] = await db.select().from(aiAutomationEvents)
        .where(and(eq(aiAutomationEvents.id, req.params.id), eq(aiAutomationEvents.schoolId, ownerUserId)));
      if (!event) return res.status(404).json({ message: "Event not found" });
      if (event.status !== "draft") return res.status(400).json({ message: `Cannot mark ${event.status} event as ready.` });

      // Require enabled connection with test_mode = false
      const enabledConns = await db.select().from(aiExternalConnections)
        .where(and(eq(aiExternalConnections.schoolId, ownerUserId), eq(aiExternalConnections.isEnabled, 1)));
      const liveConn = enabledConns.find((c) => c.providerName === event.providerName && c.testMode === 0)
        || enabledConns.find((c) => c.testMode === 0);
      if (!liveConn) return res.status(400).json({ message: "An enabled live connection (test_mode OFF) is required." });

      // Require approved suggestion (strict: must exist and be approved)
      if (!event.actionSuggestionId) {
        return res.status(400).json({ message: "This event has no linked action suggestion to approve." });
      }
      const [sugg] = await db.select().from(aiActionSuggestions)
        .where(and(eq(aiActionSuggestions.id, event.actionSuggestionId), eq(aiActionSuggestions.userId, ownerUserId)));
      if (!sugg || sugg.approvalStatus !== "approved") {
        return res.status(400).json({ message: "Related action must be approved first." });
      }

      const [updated] = await db.update(aiAutomationEvents)
        .set({ status: "ready_to_send", updatedAt: new Date().toISOString() })
        .where(and(eq(aiAutomationEvents.id, event.id), eq(aiAutomationEvents.schoolId, ownerUserId)))
        .returning();
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        studentId: event.studentId,
        insightId: event.insightId,
        action: "automation_event_marked_ready",
        details: `Automation event marked ready to send (${event.eventType} → ${event.providerName}).`,
        createdBy: user?.id || null,
      });
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to mark ready" });
    }
  });

  // Internal helper for sending live webhooks (used by send-live + retry)
  async function sendLiveWebhookForEvent(opts: {
    ownerUserId: string;
    user: any;
    eventId: string;
    isRetry: boolean;
  }): Promise<{ status: number; body: any }> {
    const { ownerUserId, user, eventId, isRetry } = opts;
    const settings = await getOrCreateAiSettings(ownerUserId);
    if (settings.mode !== "suggest") return { status: 403, body: { message: "Only available in SUGGEST mode." } };
    if (settings.allowLiveWebhookSending !== 1) {
      return { status: 403, body: { message: "Live webhook sending is disabled in AI Settings." } };
    }

    const [event] = await db.select().from(aiAutomationEvents)
      .where(and(eq(aiAutomationEvents.id, eventId), eq(aiAutomationEvents.schoolId, ownerUserId)));
    if (!event) return { status: 404, body: { message: "Event not found" } };

    // Duplicate-send protection
    if (event.status === "sent") {
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        studentId: event.studentId,
        insightId: event.insightId,
        action: "automation_send_blocked",
        details: `Blocked duplicate send attempt for already-sent event (${event.eventType} → ${event.providerName}).`,
        createdBy: user?.id || null,
      });
      return { status: 409, body: { message: "This event has already been sent and cannot be sent again." } };
    }

    if (isRetry) {
      if (event.status !== "live_failed") return { status: 400, body: { message: "Retry is only available for live_failed events." } };
    } else {
      // ready_to_send (manual approval) OR queued (auto-ready) can both be sent live
      if (event.status !== "ready_to_send" && event.status !== "queued") {
        return { status: 400, body: { message: `Cannot send event in status "${event.status}".` } };
      }
    }

    // Phase 7 — block if confidence is below mapping minimum
    if (event.mappingStatus === "below_confidence_threshold") {
      return { status: 400, body: { message: "This event is below the minimum confidence level for this workflow." } };
    }
    // Phase 7 — block if mapping is disabled
    if (event.mappingStatus === "disabled") {
      return { status: 400, body: { message: "The workflow mapping for this event type is disabled." } };
    }

    // Find live connection
    const enabledConns = await db.select().from(aiExternalConnections)
      .where(and(eq(aiExternalConnections.schoolId, ownerUserId), eq(aiExternalConnections.isEnabled, 1)));
    const conn = enabledConns.find((c) => c.providerName === event.providerName && c.testMode === 0)
      || enabledConns.find((c) => c.testMode === 0);
    if (!conn) return { status: 400, body: { message: "No enabled live connection (test_mode OFF) for this event." } };
    // Phase 7 — webhook URL override from mapping takes precedence
    const targetUrl = event.webhookUrlOverride || conn.webhookUrl;
    if (!targetUrl) return { status: 400, body: { message: "Connection has no webhook URL configured." } };

    // Approval check (strict: must have linked, approved suggestion)
    if (!event.actionSuggestionId) {
      return { status: 400, body: { message: "This event has no linked action suggestion to approve." } };
    }
    const [sugg] = await db.select().from(aiActionSuggestions)
      .where(and(eq(aiActionSuggestions.id, event.actionSuggestionId), eq(aiActionSuggestions.userId, ownerUserId)));
    if (!sugg || sugg.approvalStatus !== "approved") {
      return { status: 400, body: { message: "Related action must be approved first." } };
    }

    // Build provider-specific payload
    let rawPayload: Record<string, any> = {};
    try { rawPayload = JSON.parse(event.payloadJson); } catch { rawPayload = {}; }
    const formatted = formatPayloadForProvider(conn.providerName, rawPayload);

    // Auth header
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    const apiKey = decryptApiKey(conn.apiKeyEncrypted);
    if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;

    let success = false;
    let responseStatus: number | null = null;
    let responseBody: string | null = null;
    let errorMessage: string | null = null;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      const resp = await fetch(targetUrl, {
        method: "POST",
        headers,
        body: JSON.stringify(formatted),
        signal: controller.signal,
      });
      clearTimeout(timer);
      responseStatus = resp.status;
      try {
        const text = await resp.text();
        responseBody = text.slice(0, 4000);
      } catch { responseBody = null; }
      success = resp.ok;
      if (!success) errorMessage = `HTTP ${resp.status}`;
    } catch (e: any) {
      errorMessage = e?.message || "Network error";
    }

    const newStatus = success ? "sent" : "live_failed";
    const [updated] = await db.update(aiAutomationEvents)
      .set({ status: newStatus, errorMessage, updatedAt: new Date().toISOString() })
      .where(and(eq(aiAutomationEvents.id, event.id), eq(aiAutomationEvents.schoolId, ownerUserId)))
      .returning();

    await db.insert(aiWebhookLogs).values({
      schoolId: ownerUserId,
      automationEventId: event.id,
      providerName: conn.providerName,
      webhookUrlMasked: maskWebhookUrl(targetUrl),
      requestPayload: JSON.stringify(formatted).slice(0, 8000),
      responseStatus: responseStatus ?? undefined,
      responseBody,
      success: success ? 1 : 0,
      errorMessage,
      sentBy: user?.id || null,
      sentAt: new Date().toISOString(),
    });

    await db.insert(aiActivityLog).values({
      userId: ownerUserId,
      studentId: event.studentId,
      insightId: event.insightId,
      action: success ? (isRetry ? "automation_retry_sent" : "automation_sent_live") : (isRetry ? "automation_retry_failed" : "automation_send_failed"),
      details: success
        ? `Webhook ${isRetry ? "retry " : ""}sent successfully to ${conn.providerName} (${maskWebhookUrl(targetUrl)})${responseStatus ? ` — HTTP ${responseStatus}` : ""}.`
        : `Webhook ${isRetry ? "retry " : ""}failed for ${conn.providerName}: ${errorMessage}`,
      createdBy: user?.id || null,
    });

    return { status: 200, body: { event: updated, success, responseStatus, errorMessage } };
  }

  app.post("/api/ai-pulse/automation-events/:id/send-live", protectedRoute, async (req, res) => {
    const result = await sendLiveWebhookForEvent({
      ownerUserId: getUserId(req),
      user: req.user as any,
      eventId: req.params.id,
      isRetry: false,
    });
    res.status(result.status).json(result.body);
  });

  app.post("/api/ai-pulse/automation-events/:id/retry", protectedRoute, async (req, res) => {
    const result = await sendLiveWebhookForEvent({
      ownerUserId: getUserId(req),
      user: req.user as any,
      eventId: req.params.id,
      isRetry: true,
    });
    res.status(result.status).json(result.body);
  });

  // GET /api/ai-pulse/webhook-logs?eventId=...
  app.get("/api/ai-pulse/webhook-logs", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const { eventId } = req.query as Record<string, string>;
      const conditions: any[] = [eq(aiWebhookLogs.schoolId, ownerUserId)];
      if (eventId) conditions.push(eq(aiWebhookLogs.automationEventId, eventId));
      const rows = await db.select().from(aiWebhookLogs)
        .where(and(...conditions))
        .orderBy(descOrder(aiWebhookLogs.sentAt));
      // Never return secrets — webhookUrlMasked already masked, no api keys stored here
      res.json(rows);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load webhook logs" });
    }
  });

  // ===== Phase 7: Workflow Mappings =====
  const VALID_PROVIDERS_PHASE7 = ["budo_pulse", "ghl", "make", "zapier", "webhook"];
  const VALID_EVENT_TYPES_PHASE7 = [
    "missed_class_warning", "attendance_risk", "grading_ready", "upgrade_opportunity",
    "celebration_moment", "payment_risk", "parent_engagement_needed",
  ];

  app.get("/api/ai-pulse/workflow-mappings", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const rows = await db.select().from(aiWorkflowMappings)
        .where(eq(aiWorkflowMappings.schoolId, ownerUserId))
        .orderBy(descOrder(aiWorkflowMappings.createdAt));
      // Mask webhook URL overrides — full URL never returned in list view
      res.json(rows.map((r) => {
        const { webhookUrlOverride, ...safe } = r as any;
        return {
          ...safe,
          webhookUrlOverrideMasked: maskWebhookUrl(webhookUrlOverride),
          hasWebhookUrlOverride: !!webhookUrlOverride,
        };
      }));
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load workflow mappings" });
    }
  });

  // GET single mapping — returns full webhookUrlOverride (owner-only, used to populate edit form)
  app.get("/api/ai-pulse/workflow-mappings/:id", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const [row] = await db.select().from(aiWorkflowMappings)
        .where(and(eq(aiWorkflowMappings.id, req.params.id), eq(aiWorkflowMappings.schoolId, ownerUserId)));
      if (!row) return res.status(404).json({ message: "Mapping not found" });
      res.json(row);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load mapping" });
    }
  });

  app.post("/api/ai-pulse/workflow-mappings", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const b = req.body || {};
      if (!VALID_PROVIDERS_PHASE7.includes(b.providerName)) return res.status(400).json({ message: "Invalid providerName" });
      if (!VALID_EVENT_TYPES_PHASE7.includes(b.eventType)) return res.status(400).json({ message: "Invalid eventType" });
      if (!b.workflowName || typeof b.workflowName !== "string") return res.status(400).json({ message: "workflowName is required" });
      let minConf = 70;
      if (b.minimumConfidenceScore !== undefined && b.minimumConfidenceScore !== null) {
        const v = Number(b.minimumConfidenceScore);
        if (!Number.isFinite(v) || v < 0 || v > 100) return res.status(400).json({ message: "minimumConfidenceScore must be 0-100" });
        minConf = Math.floor(v);
      }
      const [row] = await db.insert(aiWorkflowMappings).values({
        schoolId: ownerUserId,
        providerName: b.providerName,
        eventType: b.eventType,
        workflowName: b.workflowName.trim(),
        workflowKey: b.workflowKey?.trim() || null,
        webhookUrlOverride: b.webhookUrlOverride?.trim() || null,
        isEnabled: b.isEnabled === false || b.isEnabled === 0 ? 0 : 1,
        requiresManualApproval: b.requiresManualApproval === false || b.requiresManualApproval === 0 ? 0 : 1,
        minimumConfidenceScore: minConf,
      }).returning();
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        action: "workflow_mapping_created",
        details: `Workflow mapping created: ${row.eventType} → ${row.providerName}/${row.workflowName} (manual=${row.requiresManualApproval}, minConf=${row.minimumConfidenceScore})`,
        createdBy: user?.id || null,
      });
      res.json(row);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to create workflow mapping" });
    }
  });

  app.patch("/api/ai-pulse/workflow-mappings/:id", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const [existing] = await db.select().from(aiWorkflowMappings)
        .where(and(eq(aiWorkflowMappings.id, req.params.id), eq(aiWorkflowMappings.schoolId, ownerUserId)));
      if (!existing) return res.status(404).json({ message: "Mapping not found" });
      const b = req.body || {};
      const update: any = { updatedAt: new Date().toISOString() };
      if (b.providerName !== undefined) {
        if (!VALID_PROVIDERS_PHASE7.includes(b.providerName)) return res.status(400).json({ message: "Invalid providerName" });
        update.providerName = b.providerName;
      }
      if (b.eventType !== undefined) {
        if (!VALID_EVENT_TYPES_PHASE7.includes(b.eventType)) return res.status(400).json({ message: "Invalid eventType" });
        update.eventType = b.eventType;
      }
      if (b.workflowName !== undefined) {
        if (!b.workflowName) return res.status(400).json({ message: "workflowName is required" });
        update.workflowName = String(b.workflowName).trim();
      }
      if (b.workflowKey !== undefined) update.workflowKey = b.workflowKey?.trim() || null;
      if (b.webhookUrlOverride !== undefined) update.webhookUrlOverride = b.webhookUrlOverride?.trim() || null;
      if (b.isEnabled !== undefined) update.isEnabled = b.isEnabled ? 1 : 0;
      if (b.requiresManualApproval !== undefined) update.requiresManualApproval = b.requiresManualApproval ? 1 : 0;
      if (b.minimumConfidenceScore !== undefined) {
        const v = Number(b.minimumConfidenceScore);
        if (!Number.isFinite(v) || v < 0 || v > 100) return res.status(400).json({ message: "minimumConfidenceScore must be 0-100" });
        update.minimumConfidenceScore = Math.floor(v);
      }
      const [row] = await db.update(aiWorkflowMappings).set(update)
        .where(and(eq(aiWorkflowMappings.id, existing.id), eq(aiWorkflowMappings.schoolId, ownerUserId)))
        .returning();
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        action: "workflow_mapping_updated",
        details: `Workflow mapping updated: ${row.eventType} → ${row.providerName}/${row.workflowName} (enabled=${row.isEnabled}, manual=${row.requiresManualApproval}, minConf=${row.minimumConfidenceScore})`,
        createdBy: user?.id || null,
      });
      res.json(row);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to update workflow mapping" });
    }
  });

  app.delete("/api/ai-pulse/workflow-mappings/:id", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const [existing] = await db.select().from(aiWorkflowMappings)
        .where(and(eq(aiWorkflowMappings.id, req.params.id), eq(aiWorkflowMappings.schoolId, ownerUserId)));
      if (!existing) return res.status(404).json({ message: "Mapping not found" });
      await db.delete(aiWorkflowMappings)
        .where(and(eq(aiWorkflowMappings.id, existing.id), eq(aiWorkflowMappings.schoolId, ownerUserId)));
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        action: "workflow_mapping_deleted",
        details: `Workflow mapping deleted: ${existing.eventType} → ${existing.providerName}/${existing.workflowName}`,
        createdBy: user?.id || null,
      });
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to delete workflow mapping" });
    }
  });

  // POST /api/ai-pulse/workflow-mappings/:id/test — create a sample test event using this mapping
  app.post("/api/ai-pulse/workflow-mappings/:id/test", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const [mapping] = await db.select().from(aiWorkflowMappings)
        .where(and(eq(aiWorkflowMappings.id, req.params.id), eq(aiWorkflowMappings.schoolId, ownerUserId)));
      if (!mapping) return res.status(404).json({ message: "Mapping not found" });

      const payload = await buildEventPayload({
        schoolId: ownerUserId,
        isSampleTest: true,
        workflow: { name: mapping.workflowName, key: mapping.workflowKey || null, mapping_id: mapping.id },
      });
      const [event] = await db.insert(aiAutomationEvents).values({
        schoolId: ownerUserId,
        eventType: mapping.eventType,
        providerName: mapping.providerName,
        payloadJson: JSON.stringify(payload),
        status: "test_sent",
        workflowMappingId: mapping.id,
        workflowName: mapping.workflowName,
        workflowKey: mapping.workflowKey || null,
        webhookUrlOverride: mapping.webhookUrlOverride || null,
        mappingStatus: "mapped",
      }).returning();
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        action: "workflow_mapping_tested",
        details: `Test event created for mapping ${mapping.eventType} → ${mapping.providerName}/${mapping.workflowName}. (No live external call was made.)`,
        createdBy: user?.id || null,
      });
      res.json({ event: { ...event, payload }, mapping });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to test mapping" });
    }
  });

  app.post("/api/ai-pulse/automation-events/:id/cancel", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const [event] = await db.select().from(aiAutomationEvents)
        .where(and(eq(aiAutomationEvents.id, req.params.id), eq(aiAutomationEvents.schoolId, ownerUserId)));
      if (!event) return res.status(404).json({ message: "Event not found" });
      if (event.status === "cancelled") return res.json({ ...event, status: "cancelled" });
      const [updated] = await db.update(aiAutomationEvents)
        .set({ status: "cancelled", updatedAt: new Date().toISOString() })
        .where(and(eq(aiAutomationEvents.id, event.id), eq(aiAutomationEvents.schoolId, ownerUserId)))
        .returning();
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        studentId: event.studentId,
        insightId: event.insightId,
        action: "automation_event_cancelled",
        details: `Cancelled automation event (${event.eventType} → ${event.providerName}).`,
        createdBy: user?.id || null,
      });
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to cancel event" });
    }
  });

  // ===== Scoring =====
  app.post("/api/ai-pulse/scores/recalculate", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const settings = await getOrCreateAiSettings(ownerUserId);
      if (settings.mode === "off") {
        return res.status(403).json({ message: "AI is OFF. Switch to Watch or Suggest mode to calculate scores." });
      }
      const { studentId } = req.body || {};
      if (studentId) {
        const result = await calculateScoreForStudent(ownerUserId, String(studentId));
        if (!result) return res.status(404).json({ message: "Student not found" });
        return res.json({ scanned: 1, scores: result });
      }
      const summary = await calculateScoresForOwner(ownerUserId);
      res.json(summary);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to recalculate scores" });
    }
  });

  app.get("/api/ai-pulse/scores", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const { riskLevel, sortBy } = req.query as { riskLevel?: string; sortBy?: string };
      const conditions: any[] = [eq(aiStudentScores.userId, ownerUserId)];
      if (riskLevel && ["green", "amber", "red"].includes(riskLevel)) {
        conditions.push(eq(aiStudentScores.riskLevel, riskLevel));
      }
      const rows = await db
        .select({
          id: aiStudentScores.id,
          studentId: aiStudentScores.studentId,
          studentName: sql<string>`concat(${students.firstName}, ' ', ${students.lastName})`,
          retentionRiskScore: aiStudentScores.retentionRiskScore,
          momentumScore: aiStudentScores.momentumScore,
          upgradeOpportunityScore: aiStudentScores.upgradeOpportunityScore,
          engagementScore: aiStudentScores.engagementScore,
          riskLevel: aiStudentScores.riskLevel,
          summary: aiStudentScores.summary,
          calculatedAt: aiStudentScores.calculatedAt,
        })
        .from(aiStudentScores)
        .innerJoin(students, and(eq(students.id, aiStudentScores.studentId), eq(students.userId, ownerUserId)))
        .where(and(...conditions))
        .orderBy(descOrder(aiStudentScores.retentionRiskScore));

      let result = rows;
      if (sortBy === "momentum") result = [...rows].sort((a, b) => b.momentumScore - a.momentumScore);
      else if (sortBy === "upgrade") result = [...rows].sort((a, b) => b.upgradeOpportunityScore - a.upgradeOpportunityScore);
      else if (sortBy === "engagement") result = [...rows].sort((a, b) => b.engagementScore - a.engagementScore);
      res.json(result);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load scores" });
    }
  });

  app.get("/api/ai-pulse/scores/summary", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const rows = await db
        .select({
          id: aiStudentScores.id,
          studentId: aiStudentScores.studentId,
          studentName: sql<string>`concat(${students.firstName}, ' ', ${students.lastName})`,
          retentionRiskScore: aiStudentScores.retentionRiskScore,
          momentumScore: aiStudentScores.momentumScore,
          upgradeOpportunityScore: aiStudentScores.upgradeOpportunityScore,
          engagementScore: aiStudentScores.engagementScore,
          riskLevel: aiStudentScores.riskLevel,
        })
        .from(aiStudentScores)
        .innerJoin(students, and(eq(students.id, aiStudentScores.studentId), eq(students.userId, ownerUserId)));

      const red = rows.filter((r) => r.riskLevel === "red").length;
      const amber = rows.filter((r) => r.riskLevel === "amber").length;
      const green = rows.filter((r) => r.riskLevel === "green").length;
      const topUpgrade = [...rows].sort((a, b) => b.upgradeOpportunityScore - a.upgradeOpportunityScore).slice(0, 5);
      const topMomentum = [...rows].sort((a, b) => b.momentumScore - a.momentumScore).slice(0, 5);
      res.json({ totalScored: rows.length, red, amber, green, topUpgrade, topMomentum });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load score summary" });
    }
  });

  app.get("/api/ai-pulse/scores/:studentId", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const { studentId } = req.params;
      const [score] = await db
        .select()
        .from(aiStudentScores)
        .where(and(eq(aiStudentScores.userId, ownerUserId), eq(aiStudentScores.studentId, studentId)));
      if (!score) return res.status(404).json({ message: "No score yet for this student. Recalculate to generate one." });
      const [student] = await db
        .select()
        .from(students)
        .where(and(eq(students.id, studentId), eq(students.userId, ownerUserId)));
      if (!student) return res.status(404).json({ message: "Student not found" });
      const since30 = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
      const recent = await db
        .select()
        .from(attendanceRecords)
        .where(and(
          eq(attendanceRecords.userId, ownerUserId),
          eq(attendanceRecords.studentId, studentId),
          gte(attendanceRecords.date, since30),
        ));
      const present = recent.filter((r) => r.status === "present");
      const insights = await db
        .select()
        .from(aiStudentInsights)
        .where(and(
          eq(aiStudentInsights.userId, ownerUserId),
          eq(aiStudentInsights.studentId, studentId),
          sql`${aiStudentInsights.status} IN ('new','approved')`,
        ));

      let recommendedAction = "Keep monitoring — no urgent action required.";
      if (score.riskLevel === "red") recommendedAction = "Reach out to the family this week — high churn risk.";
      else if (score.riskLevel === "amber") recommendedAction = "Friendly check-in — student is showing early warning signs.";
      else if (score.upgradeOpportunityScore >= 50) recommendedAction = "Strong upgrade candidate — invite to next programme.";
      else if (score.momentumScore >= 60) recommendedAction = "Celebrate this student — they're on a great streak.";

      res.json({
        score,
        student: { id: student.id, firstName: student.firstName, lastName: student.lastName, status: student.status },
        attendanceLast30Days: present.length,
        recentAttendance: recent.slice(0, 10).map((r) => ({ date: r.date, status: r.status })),
        recommendedAction,
        relatedInsights: insights,
      });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load score detail" });
    }
  });

  app.get("/api/ai-pulse/activity-log", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const limit = Math.min(parseInt((req.query.limit as string) || "100", 10), 500);
      const rows = await db
        .select()
        .from(aiActivityLog)
        .where(eq(aiActivityLog.userId, ownerUserId))
        .orderBy(descOrder(aiActivityLog.createdAt))
        .limit(limit);
      res.json(rows);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load activity log" });
    }
  });

  app.get("/api/ai-pulse/suggestions", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const { messageStatus, messageChannel, messageTone, insightType } = req.query as Record<string, string | undefined>;
      const conditions = [eq(aiActionSuggestions.userId, ownerUserId)];
      if (messageStatus) conditions.push(eq(aiActionSuggestions.messageStatus, messageStatus));
      if (messageChannel) conditions.push(eq(aiActionSuggestions.messageChannel, messageChannel));
      if (messageTone) conditions.push(eq(aiActionSuggestions.messageTone, messageTone));
      let rows = await db.select({
        sugg: aiActionSuggestions,
        studentFirstName: students.firstName,
        studentLastName: students.lastName,
        insightType: aiStudentInsights.insightType,
      })
        .from(aiActionSuggestions)
        .leftJoin(students, and(eq(students.id, aiActionSuggestions.studentId), eq(students.userId, ownerUserId)))
        .leftJoin(aiStudentInsights, and(eq(aiStudentInsights.id, aiActionSuggestions.insightId), eq(aiStudentInsights.userId, ownerUserId)))
        .where(and(...conditions))
        .orderBy(descOrder(aiActionSuggestions.createdAt));
      if (insightType) rows = rows.filter((r) => r.insightType === insightType);
      // Owner-only fields (e.g. messageExplanation) are stripped for non-owner roles
      const isOwner = (req.user as any)?.role === "owner";
      res.json(rows.map((r) => ({
        ...r.sugg,
        messageExplanation: isOwner ? r.sugg.messageExplanation : null,
        studentName: r.studentFirstName ? `${r.studentFirstName} ${r.studentLastName}` : null,
        insightType: r.insightType,
      })));
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load suggestions" });
    }
  });

  // ===== Phase 8: AI Message Generation =====
  async function loadSuggestionWithInsight(ownerUserId: string, suggestionId: string) {
    const [sugg] = await db.select().from(aiActionSuggestions)
      .where(and(eq(aiActionSuggestions.id, suggestionId), eq(aiActionSuggestions.userId, ownerUserId)));
    if (!sugg) return null;
    const [insight] = await db.select().from(aiStudentInsights)
      .where(and(eq(aiStudentInsights.id, sugg.insightId), eq(aiStudentInsights.userId, ownerUserId)));
    return { sugg, insight: insight || null };
  }

  async function nextVersionNumber(ownerUserId: string, suggestionId: string): Promise<number> {
    const existing = await db.select().from(aiMessageVersions)
      .where(and(eq(aiMessageVersions.schoolId, ownerUserId), eq(aiMessageVersions.actionSuggestionId, suggestionId)));
    return (existing.length ? Math.max(...existing.map((v) => v.versionNumber)) : 0) + 1;
  }

  // POST /api/ai-pulse/suggestions/:id/generate-message — first generation
  app.post("/api/ai-pulse/suggestions/:id/generate-message", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const found = await loadSuggestionWithInsight(ownerUserId, req.params.id);
      if (!found || !found.insight) return res.status(404).json({ message: "Suggestion or insight not found" });
      const { channel, tone } = req.body || {};
      if (channel && !VALID_MESSAGE_CHANNELS.includes(channel)) return res.status(400).json({ message: "Invalid channel" });
      if (tone && !VALID_MESSAGE_TONES.includes(tone)) return res.status(400).json({ message: "Invalid tone" });

      const result = await generateMessageForSuggestion({
        ownerUserId,
        insight: found.insight,
        channel: channel as MessageChannel | undefined,
        toneOverride: tone as MessageTone | undefined,
      });

      const versionNumber = await nextVersionNumber(ownerUserId, found.sugg.id);
      const [updated] = await db.update(aiActionSuggestions).set({
        aiGeneratedMessage: result.body,
        finalMessage: result.body,
        editedMessage: null,
        messageChannel: result.channel,
        messageTone: result.tone,
        messageStatus: "draft",
        messageExplanation: result.explanation,
        messageGenerator: result.generator,
        updatedAt: new Date().toISOString(),
      }).where(and(eq(aiActionSuggestions.id, found.sugg.id), eq(aiActionSuggestions.userId, ownerUserId))).returning();

      await db.insert(aiMessageVersions).values({
        schoolId: ownerUserId,
        studentId: found.sugg.studentId,
        actionSuggestionId: found.sugg.id,
        insightId: found.sugg.insightId,
        messageChannel: result.channel,
        messageTone: result.tone,
        messageBody: result.body,
        messageExplanation: result.explanation,
        versionNumber,
        generatedBy: "ai",
        generator: result.generator,
        createdBy: user?.id || null,
      });
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        studentId: found.sugg.studentId,
        insightId: found.sugg.insightId,
        action: "message_generated",
        details: `Message generated (${result.channel}/${result.tone}, generator=${result.generator}) v${versionNumber}`,
        createdBy: user?.id || null,
      });
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to generate message" });
    }
  });

  // POST /api/ai-pulse/suggestions/:id/regenerate-message — keeps prior version
  app.post("/api/ai-pulse/suggestions/:id/regenerate-message", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const found = await loadSuggestionWithInsight(ownerUserId, req.params.id);
      if (!found || !found.insight) return res.status(404).json({ message: "Suggestion or insight not found" });
      const { channel, tone } = req.body || {};
      if (channel && !VALID_MESSAGE_CHANNELS.includes(channel)) return res.status(400).json({ message: "Invalid channel" });
      if (tone && !VALID_MESSAGE_TONES.includes(tone)) return res.status(400).json({ message: "Invalid tone" });

      // Snapshot the current effective body before overwrite, so no edit is lost.
      // Only snapshot if there is a current body AND no version row already records it.
      const existingVersions = await db.select().from(aiMessageVersions)
        .where(and(eq(aiMessageVersions.schoolId, ownerUserId), eq(aiMessageVersions.actionSuggestionId, found.sugg.id)));
      const currentBody = (found.sugg.finalMessage || found.sugg.editedMessage || found.sugg.aiGeneratedMessage || "").trim();
      const alreadySnapshotted = existingVersions.some((v) => (v.messageBody || "").trim() === currentBody);
      let snapshotVersion = existingVersions.length;
      if (currentBody && !alreadySnapshotted) {
        snapshotVersion = (existingVersions.length ? Math.max(...existingVersions.map((v) => v.versionNumber)) : 0) + 1;
        await db.insert(aiMessageVersions).values({
          schoolId: ownerUserId,
          studentId: found.sugg.studentId,
          actionSuggestionId: found.sugg.id,
          insightId: found.sugg.insightId,
          messageChannel: found.sugg.messageChannel,
          messageTone: found.sugg.messageTone,
          messageBody: currentBody,
          messageExplanation: found.sugg.messageExplanation,
          versionNumber: snapshotVersion,
          generatedBy: found.sugg.messageStatus === "edited" ? "owner" : "ai",
          generator: found.sugg.messageGenerator || null,
          createdBy: user?.id || null,
        });
      }

      const result = await generateMessageForSuggestion({
        ownerUserId,
        insight: found.insight,
        channel: (channel as MessageChannel | undefined) || (found.sugg.messageChannel as MessageChannel | undefined),
        toneOverride: (tone as MessageTone | undefined) || (found.sugg.messageTone as MessageTone | undefined),
      });

      const versionNumber = await nextVersionNumber(ownerUserId, found.sugg.id);
      const [updated] = await db.update(aiActionSuggestions).set({
        aiGeneratedMessage: result.body,
        finalMessage: result.body,
        editedMessage: null,
        messageChannel: result.channel,
        messageTone: result.tone,
        messageStatus: "draft",
        messageExplanation: result.explanation,
        messageGenerator: result.generator,
        updatedAt: new Date().toISOString(),
      }).where(and(eq(aiActionSuggestions.id, found.sugg.id), eq(aiActionSuggestions.userId, ownerUserId))).returning();

      await db.insert(aiMessageVersions).values({
        schoolId: ownerUserId,
        studentId: found.sugg.studentId,
        actionSuggestionId: found.sugg.id,
        insightId: found.sugg.insightId,
        messageChannel: result.channel,
        messageTone: result.tone,
        messageBody: result.body,
        messageExplanation: result.explanation,
        versionNumber,
        generatedBy: "ai",
        generator: result.generator,
        createdBy: user?.id || null,
      });
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        studentId: found.sugg.studentId,
        insightId: found.sugg.insightId,
        action: "message_regenerated",
        details: `Message regenerated (${result.channel}/${result.tone}, generator=${result.generator}) v${versionNumber}`,
        createdBy: user?.id || null,
      });
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to regenerate message" });
    }
  });

  // POST /api/ai-pulse/suggestions/:id/edit-message — owner-edited message body
  app.post("/api/ai-pulse/suggestions/:id/edit-message", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const found = await loadSuggestionWithInsight(ownerUserId, req.params.id);
      if (!found) return res.status(404).json({ message: "Suggestion not found" });
      const { editedMessage } = req.body || {};
      if (typeof editedMessage !== "string" || !editedMessage.trim()) {
        return res.status(400).json({ message: "editedMessage is required" });
      }
      const versionNumber = await nextVersionNumber(ownerUserId, found.sugg.id);
      const [updated] = await db.update(aiActionSuggestions).set({
        editedMessage,
        finalMessage: editedMessage,
        messageStatus: "edited",
        updatedAt: new Date().toISOString(),
      }).where(and(eq(aiActionSuggestions.id, found.sugg.id), eq(aiActionSuggestions.userId, ownerUserId))).returning();

      await db.insert(aiMessageVersions).values({
        schoolId: ownerUserId,
        studentId: found.sugg.studentId,
        actionSuggestionId: found.sugg.id,
        insightId: found.sugg.insightId,
        messageChannel: found.sugg.messageChannel,
        messageTone: found.sugg.messageTone,
        messageBody: editedMessage,
        messageExplanation: found.sugg.messageExplanation,
        versionNumber,
        generatedBy: "owner",
        generator: null,
        createdBy: user?.id || null,
      });
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        studentId: found.sugg.studentId,
        insightId: found.sugg.insightId,
        action: "message_edited",
        details: `Message edited by owner v${versionNumber}`,
        createdBy: user?.id || null,
      });
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to edit message" });
    }
  });

  // POST /api/ai-pulse/suggestions/:id/approve-message
  app.post("/api/ai-pulse/suggestions/:id/approve-message", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const found = await loadSuggestionWithInsight(ownerUserId, req.params.id);
      if (!found) return res.status(404).json({ message: "Suggestion not found" });
      if (!found.sugg.finalMessage || !found.sugg.finalMessage.trim()) {
        return res.status(400).json({ message: "Cannot approve — no message to approve. Generate one first." });
      }
      const [updated] = await db.update(aiActionSuggestions).set({
        messageStatus: "approved",
        approvalStatus: "approved",
        approvedBy: user?.id,
        approvedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }).where(and(eq(aiActionSuggestions.id, found.sugg.id), eq(aiActionSuggestions.userId, ownerUserId))).returning();
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        studentId: found.sugg.studentId,
        insightId: found.sugg.insightId,
        action: "message_approved",
        details: `Message approved (${found.sugg.messageChannel || "n/a"}). Not auto-sent — owner must dispatch externally.`,
        createdBy: user?.id || null,
      });
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to approve message" });
    }
  });

  // POST /api/ai-pulse/suggestions/:id/reject-message
  app.post("/api/ai-pulse/suggestions/:id/reject-message", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const found = await loadSuggestionWithInsight(ownerUserId, req.params.id);
      if (!found) return res.status(404).json({ message: "Suggestion not found" });
      const [updated] = await db.update(aiActionSuggestions).set({
        messageStatus: "rejected",
        approvalStatus: "rejected",
        updatedAt: new Date().toISOString(),
      }).where(and(eq(aiActionSuggestions.id, found.sugg.id), eq(aiActionSuggestions.userId, ownerUserId))).returning();
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        studentId: found.sugg.studentId,
        insightId: found.sugg.insightId,
        action: "message_rejected",
        details: `Message rejected by owner.`,
        createdBy: user?.id || null,
      });
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to reject message" });
    }
  });

  // GET /api/ai-pulse/suggestions/:id/message-versions — full version history
  app.get("/api/ai-pulse/suggestions/:id/message-versions", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const found = await loadSuggestionWithInsight(ownerUserId, req.params.id);
      if (!found) return res.status(404).json({ message: "Suggestion not found" });
      const versions = await db.select().from(aiMessageVersions)
        .where(and(eq(aiMessageVersions.schoolId, ownerUserId), eq(aiMessageVersions.actionSuggestionId, req.params.id)))
        .orderBy(descOrder(aiMessageVersions.versionNumber));
      // Owner-only fields stripped for non-owners
      const isOwner = (req.user as any)?.role === "owner";
      res.json(versions.map((v) => ({ ...v, messageExplanation: isOwner ? v.messageExplanation : null })));
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load versions" });
    }
  });

  // POST /api/ai-pulse/students/:studentId/timeline/notes — manual note
  app.post("/api/ai-pulse/students/:studentId/timeline/notes", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const effectiveOwnerId = user?.ownerId || ownerUserId;
      const [stu] = await db.select().from(students).where(and(eq(students.id, req.params.studentId), eq(students.userId, effectiveOwnerId)));
      if (!stu) return res.status(404).json({ message: "Student not found" });
      const { title, body, visibility, priority } = req.body || {};
      if (!title || typeof title !== "string" || !title.trim()) {
        return res.status(400).json({ message: "Title is required" });
      }
      const validVis = ["owner", "instructor", "admin"];
      const vis = validVis.includes(visibility) ? visibility : "admin";
      const validPri = ["low", "medium", "high", "urgent"];
      const pri = validPri.includes(priority) ? priority : "medium";
      // Instructors cannot create owner-only notes
      const role = String(user?.role || "").toLowerCase();
      if (role !== "owner" && role !== "superadmin" && role !== "admin" && role !== "manager" && vis === "owner") {
        return res.status(403).json({ message: "Instructors cannot create owner-only notes." });
      }
      const row = await addManualTimelineNote({
        ownerUserId: effectiveOwnerId,
        studentId: req.params.studentId,
        title: title.trim(),
        body: body?.trim() || null,
        visibility: vis as any,
        priority: pri as any,
        createdBy: user?.id || null,
      });
      res.json(row);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to add note" });
    }
  });

  // GET /api/ai-pulse/students/:studentId/pulse-summary — summary card data
  app.get("/api/ai-pulse/students/:studentId/pulse-summary", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const effectiveOwnerId = user?.ownerId || ownerUserId;
      const [stu] = await db.select().from(students).where(and(eq(students.id, req.params.studentId), eq(students.userId, effectiveOwnerId)));
      if (!stu) return res.status(404).json({ message: "Student not found" });
      const settings = await getOrCreateAiSettings(effectiveOwnerId);

      const [score] = await db.select().from(aiStudentScores)
        .where(and(eq(aiStudentScores.userId, effectiveOwnerId), eq(aiStudentScores.studentId, req.params.studentId)));

      const [lastInsight] = await db.select().from(aiStudentInsights)
        .where(and(eq(aiStudentInsights.userId, effectiveOwnerId), eq(aiStudentInsights.studentId, req.params.studentId)))
        .orderBy(descOrder(aiStudentInsights.createdAt))
        .limit(1);

      let lastAction: any = null;
      if (lastInsight) {
        const [sugg] = await db.select().from(aiActionSuggestions)
          .where(and(eq(aiActionSuggestions.userId, effectiveOwnerId), eq(aiActionSuggestions.insightId, lastInsight.id)))
          .orderBy(descOrder(aiActionSuggestions.createdAt))
          .limit(1);
        if (sugg) lastAction = { id: sugg.id, actionType: sugg.actionType, status: sugg.approvalStatus, message: sugg.suggestedMessage };
      }

      const [lastAttendance] = await db.select({ date: attendanceRecords.date, status: attendanceRecords.status })
        .from(attendanceRecords)
        .where(and(eq(attendanceRecords.userId, effectiveOwnerId), eq(attendanceRecords.studentId, req.params.studentId), eq(attendanceRecords.status, "present")))
        .orderBy(descOrder(attendanceRecords.date))
        .limit(1);

      const role = String(user?.role || "").toLowerCase();
      const isOwnerLike = role === "owner" || role === "superadmin" || role === "admin" || role === "manager";

      res.json({
        mode: settings.mode,
        role: user?.role,
        score: score ? {
          retentionRiskScore: score.retentionRiskScore,
          riskLevel: score.riskLevel,
          momentumScore: score.momentumScore,
          // Hide upgrade opportunity from instructors
          upgradeOpportunityScore: isOwnerLike ? score.upgradeOpportunityScore : null,
          engagementScore: score.engagementScore,
          summary: score.summary,
          calculatedAt: score.calculatedAt,
        } : null,
        lastInsight: lastInsight ? {
          id: lastInsight.id,
          title: lastInsight.title,
          insightType: lastInsight.insightType,
          priority: lastInsight.priority,
          createdAt: lastInsight.createdAt,
        } : null,
        lastRecommendedAction: isOwnerLike ? lastAction : null,
        lastAttendanceDate: lastAttendance?.date || null,
        currentAiStatus: settings.mode,
      });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load summary" });
    }
  });

  // ===== Phase 9: AI Daily Briefing =====

  function todayDate(): string { return new Date().toISOString().slice(0, 10); }

  function serializeBriefing(b: any) {
    if (!b) return null;
    return {
      ...b,
      topPriorities: parseBriefingPriorities(b),
      recommendedActions: parseBriefingActions(b),
    };
  }

  // POST /api/ai-pulse/daily-briefing/generate — generates today's briefing
  app.post("/api/ai-pulse/daily-briefing/generate", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const settings = await getOrCreateAiSettings(ownerUserId);
      if (settings.mode === "off") {
        return res.status(400).json({
          message: "Student Pulse AI is currently turned off. Turn on Watch or Suggest mode to generate a briefing.",
          mode: "off",
        });
      }
      // If not OFF, refresh latest scores so the briefing reflects current state
      try {
        const scoring = await import("./aiScoring");
        if (typeof scoring.calculateScoresForOwner === "function") {
          await scoring.calculateScoresForOwner(ownerUserId);
        }
      } catch {
        // scoring is best-effort — never fail the briefing
      }
      const result = await generateDailyBriefing({ ownerUserId, generatedBy: user?.id || null });
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        action: "daily_briefing_generated",
        details: `Daily briefing generated (mode=${settings.mode}, generator=${result.briefing.summaryGenerator}, students=${result.briefing.totalStudentsChecked}).`,
        createdBy: user?.id || null,
      });
      res.json(serializeBriefing(result.briefing));
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to generate briefing" });
    }
  });

  // GET /api/ai-pulse/daily-briefing/today — today's briefing if it exists
  app.get("/api/ai-pulse/daily-briefing/today", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const [briefing] = await db.select().from(aiDailyBriefings)
        .where(and(eq(aiDailyBriefings.schoolId, ownerUserId), eq(aiDailyBriefings.briefingDate, todayDate())));
      res.json(serializeBriefing(briefing));
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load briefing" });
    }
  });

  // GET /api/ai-pulse/daily-briefing/history — list briefings (most recent first)
  app.get("/api/ai-pulse/daily-briefing/history", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const limit = Math.min(parseInt((req.query.limit as string) || "30", 10) || 30, 100);
      const rows = await db.select().from(aiDailyBriefings)
        .where(eq(aiDailyBriefings.schoolId, ownerUserId))
        .orderBy(descOrder(aiDailyBriefings.briefingDate))
        .limit(limit);
      res.json(rows.map(serializeBriefing));
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load briefing history" });
    }
  });

  // GET /api/ai-pulse/daily-briefing/:id — single briefing (tenant-scoped)
  app.get("/api/ai-pulse/daily-briefing/:id", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const [briefing] = await db.select().from(aiDailyBriefings)
        .where(and(eq(aiDailyBriefings.id, req.params.id), eq(aiDailyBriefings.schoolId, ownerUserId)));
      if (!briefing) return res.status(404).json({ message: "Briefing not found" });
      res.json(serializeBriefing(briefing));
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load briefing" });
    }
  });

  // ===================================================================
  // Phase 11 — AI Outcome Tracking & Learning
  // ===================================================================

  app.post("/api/ai-pulse/outcomes/evaluate", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const settings = await getOrCreateAiSettings(ownerUserId);
      if (settings.mode === "off") {
        return res.status(400).json({
          message: "Student Pulse AI is currently turned off. Turn on Watch or Suggest mode to evaluate outcomes.",
          mode: "off",
        });
      }
      const measuredBy = (user?.role === "instructor" ? "instructor" : (user?.role === "owner" || user?.role === "superadmin" ? "owner" : "system")) as "system" | "owner" | "instructor";
      const result = await evaluateOutcomesForOwner({ ownerUserId, mode: settings.mode as any, measuredBy });
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        action: "outcomes_evaluated",
        details: `Evaluated outcomes (mode=${settings.mode}, created=${result.created}).`,
        createdBy: user?.id || null,
      });
      res.json({ ...result, mode: settings.mode });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to evaluate outcomes" });
    }
  });

  app.get("/api/ai-pulse/outcomes", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const { outcomeType, insightType, actionType, messageTone, studentId, limit } = req.query as any;
      const conditions: any[] = [eq(aiOutcomeTracking.schoolId, ownerUserId)];
      if (outcomeType) conditions.push(eq(aiOutcomeTracking.outcomeType, outcomeType));
      if (insightType) conditions.push(eq(aiOutcomeTracking.insightType, insightType));
      if (actionType) conditions.push(eq(aiOutcomeTracking.actionType, actionType));
      if (messageTone) conditions.push(eq(aiOutcomeTracking.messageTone, messageTone));
      if (studentId) conditions.push(eq(aiOutcomeTracking.studentId, studentId));
      const lim = Math.min(parseInt(limit || "200", 10) || 200, 500);
      const rows = await db.select().from(aiOutcomeTracking)
        .where(and(...conditions))
        .orderBy(descOrder(aiOutcomeTracking.createdAt))
        .limit(lim);
      res.json(rows);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load outcomes" });
    }
  });

  app.get("/api/ai-pulse/outcomes/dashboard", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const settings = await getOrCreateAiSettings(ownerUserId);
      const dashboard = await getOutcomeDashboard(ownerUserId);
      if (settings.mode === "watch") {
        return res.json({
          mode: settings.mode,
          ...dashboard,
          byMessageTone: [],
          byActionType: [],
          mostEffectiveTone: null,
          mostEffectiveAction: null,
          highestPerformingWorkflow: null,
        });
      }
      res.json({ mode: settings.mode, ...dashboard });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load outcome dashboard" });
    }
  });

  app.get("/api/ai-pulse/outcomes/recommendation-performance", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const settings = await getOrCreateAiSettings(ownerUserId);
      if (settings.mode === "watch") {
        return res.json({ mode: settings.mode, items: [] });
      }
      const rows = await db.select().from(aiLearningMetrics).where(eq(aiLearningMetrics.schoolId, ownerUserId));
      const items = rows.map((r) => ({
        eventType: r.eventType,
        actionType: r.actionType,
        messageTone: r.messageTone,
        totalAttempts: r.totalAttempts,
        successfulOutcomes: r.successfulOutcomes,
        failedOutcomes: r.failedOutcomes,
        averageOutcomeScore: r.averageOutcomeScore,
        successRate: r.totalAttempts > 0 ? Math.round((r.successfulOutcomes / r.totalAttempts) * 100) : 0,
        lastCalculatedAt: r.lastCalculatedAt,
      })).sort((a, b) => b.successRate - a.successRate);
      res.json({ mode: settings.mode, items });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load recommendation performance" });
    }
  });

  app.get("/api/ai-pulse/outcomes/school-insights", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const settings = await getOrCreateAiSettings(ownerUserId);
      if (settings.mode === "off") {
        return res.json({ mode: "off", observations: ["Student Pulse AI is currently off. Turn on Watch or Suggest mode to start collecting observations."] });
      }
      if (settings.mode === "watch") {
        return res.json({ mode: "watch", observations: ["Watch mode is on — outcomes are being tracked. Switch to Suggest mode to see intervention performance observations."] });
      }
      const observations = await generateSchoolInsights(ownerUserId);
      res.json({ mode: settings.mode, observations });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to generate observations" });
    }
  });

  // ===================================================================
  // Phase 12 — Instructor Command Centre
  // ===================================================================

  app.get("/api/ai-pulse/instructor/command-centre", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const ownerUserId = user?.ownerId || userId;
      const settings = await getOrCreateAiSettings(ownerUserId);
      const data = await buildCommandCentre({
        ownerUserId,
        mode: settings.mode as any,
        filters: {
          classId: req.query.classId as string,
          date: req.query.date as string,
          programmeId: req.query.programmeId as string,
          ageGroup: req.query.ageGroup as string,
          beltId: req.query.beltId as string,
          priority: req.query.priority as string,
          badge: req.query.badge as string,
        },
      });
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load command centre" });
    }
  });

  app.get("/api/ai-pulse/instructor/notes", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const ownerUserId = user?.ownerId || userId;
      const role = String(user?.role || "").toLowerCase();
      const conds: any[] = [eq(aiInstructorNotes.schoolId, ownerUserId)];
      if (req.query.studentId) conds.push(eq(aiInstructorNotes.studentId, req.query.studentId as string));
      if (req.query.noteType) conds.push(eq(aiInstructorNotes.noteType, req.query.noteType as string));
      // Instructors only see instructor-visible notes; owners/admins see everything
      if (role !== "owner" && role !== "superadmin" && role !== "admin" && role !== "manager") {
        conds.push(eq(aiInstructorNotes.visibility, "instructor"));
      }
      const rows = await db.select().from(aiInstructorNotes)
        .where(and(...conds))
        .orderBy(descOrder(aiInstructorNotes.createdAt))
        .limit(200);
      res.json(rows);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load notes" });
    }
  });

  app.post("/api/ai-pulse/instructor/notes", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const ownerUserId = user?.ownerId || userId;
      const role = String(user?.role || "").toLowerCase();
      const isInstructorRole = !(role === "owner" || role === "superadmin" || role === "admin" || role === "manager");

      const { studentId, noteType, noteBody, relatedInsightId, relatedTaskId, visibility } = req.body || {};
      if (!studentId || !noteType) return res.status(400).json({ message: "studentId and noteType are required" });
      const validTypes = ["encouragement", "attendance_follow_up", "skill_review", "confidence_progress", "behaviour_note", "owner_review_needed", "check_in", "post_class"];
      if (!validTypes.includes(noteType)) return res.status(400).json({ message: "Invalid noteType" });

      // Tenant check on student
      const [stu] = await db.select().from(students).where(and(eq(students.id, studentId), eq(students.userId, ownerUserId)));
      if (!stu) return res.status(404).json({ message: "Student not found" });

      // owner_review_needed → always escalates to owner visibility
      let finalVisibility: "instructor" | "owner" = visibility === "owner" ? "owner" : "instructor";
      if (noteType === "owner_review_needed") finalVisibility = "owner";
      // Instructors cannot create owner-visibility notes (other than the explicit escalation flow above)
      if (isInstructorRole && finalVisibility === "owner" && noteType !== "owner_review_needed") {
        finalVisibility = "instructor";
      }

      const [row] = await db.insert(aiInstructorNotes).values({
        schoolId: ownerUserId,
        studentId,
        instructorId: user?.id || userId,
        noteType,
        noteBody: noteBody || null,
        visibility: finalVisibility,
        relatedInsightId: relatedInsightId || null,
        relatedTaskId: relatedTaskId || null,
      }).returning();

      // Mirror into activity log + timeline
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        studentId,
        insightId: relatedInsightId || null,
        action: "instructor_note_added",
        details: `${noteType.replace(/_/g, " ")}${noteBody ? ` — ${String(noteBody).slice(0, 200)}` : ""}`,
        createdBy: user?.id || null,
      });
      await db.insert(aiStudentTimelineEvents).values({
        schoolId: ownerUserId,
        studentId,
        eventType: "instructor_note",
        eventTitle: noteType === "owner_review_needed" ? "Instructor flagged for owner review" : `Instructor note: ${noteType.replace(/_/g, " ")}`,
        eventDescription: noteBody || null,
        relatedInsightId: relatedInsightId || null,
        relatedTaskId: relatedTaskId || null,
        priority: noteType === "owner_review_needed" ? "high" : "medium",
        visibility: finalVisibility,
        source: "manual",
        createdBy: user?.id || null,
        eventDate: new Date().toISOString(),
      });

      res.json(row);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to create note" });
    }
  });

  app.post("/api/ai-pulse/instructor/tasks/:id/complete", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const ownerUserId = user?.ownerId || userId;
      const [task] = await db.select().from(studentTasks).where(and(eq(studentTasks.id, req.params.id), eq(studentTasks.userId, ownerUserId)));
      if (!task) return res.status(404).json({ message: "Task not found" });
      const [updated] = await db.update(studentTasks)
        .set({ status: "completed", updatedAt: new Date().toISOString() })
        .where(eq(studentTasks.id, req.params.id))
        .returning();
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        studentId: task.studentId,
        insightId: task.insightId,
        action: "task_completed",
        details: `Task "${task.title}" completed by instructor.`,
        createdBy: user?.id || null,
      });
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to complete task" });
    }
  });

  // ===================================================================
  // Phase 13 — Parent Engagement Intelligence
  // ===================================================================

  app.post("/api/ai-pulse/parent-engagement/recalculate", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const ownerUserId = user?.ownerId || userId;
      const role = String(user?.role || "").toLowerCase();
      if (!(role === "owner" || role === "superadmin" || role === "admin" || role === "manager")) {
        return res.status(403).json({ message: "Only owners and admins can recalculate parent engagement." });
      }
      const settings = await getOrCreateAiSettings(ownerUserId);
      if (settings.mode === "off") {
        return res.status(400).json({ message: "Student Pulse AI is off. Switch to Watch or Suggest mode to recalculate parent engagement.", mode: "off" });
      }
      const result = await calculateParentEngagement({ ownerUserId, mode: settings.mode as any });
      res.json(result);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to recalculate parent engagement" });
    }
  });

  app.get("/api/ai-pulse/parent-engagement/dashboard", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const ownerUserId = user?.ownerId || userId;
      const role = String(user?.role || "").toLowerCase();
      const settings = await getOrCreateAiSettings(ownerUserId);
      const data = await getParentEngagementDashboard(ownerUserId, role);
      res.json({ mode: settings.mode, ...data });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load parent engagement dashboard" });
    }
  });

  app.get("/api/ai-pulse/parent-engagement/profiles", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const ownerUserId = user?.ownerId || userId;
      const conds: any[] = [eq(aiParentEngagementProfiles.schoolId, ownerUserId)];
      if (req.query.parentId) conds.push(eq(aiParentEngagementProfiles.parentId, req.query.parentId as string));
      if (req.query.engagementLevel) conds.push(eq(aiParentEngagementProfiles.engagementLevel, req.query.engagementLevel as string));
      const rows = await db.select().from(aiParentEngagementProfiles)
        .where(and(...conds))
        .orderBy(descOrder(aiParentEngagementProfiles.engagementScore))
        .limit(500);
      res.json(rows);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load profiles" });
    }
  });

  // ===================================================================
  // Phase 14 — Retention Analytics & BI Dashboard
  // ===================================================================

  function isOwnerOrAdminRole(role: string): boolean {
    return role === "owner" || role === "superadmin" || role === "admin" || role === "manager";
  }

  app.get("/api/ai-pulse/analytics/dashboard", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const ownerUserId = user?.ownerId || userId;
      const role = String(user?.role || "").toLowerCase();
      if (!isOwnerOrAdminRole(role)) {
        return res.status(403).json({ message: "Analytics dashboard is owner/admin only. Instructors should use the Instructor Command Centre." });
      }
      const settings = await getOrCreateAiSettings(ownerUserId);
      const data = await getAnalyticsDashboard({ ownerUserId, mode: settings.mode as any, forceRefresh: req.query.refresh === "true" });
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load analytics dashboard" });
    }
  });

  app.post("/api/ai-pulse/analytics/refresh", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const ownerUserId = user?.ownerId || userId;
      const role = String(user?.role || "").toLowerCase();
      if (!isOwnerOrAdminRole(role)) return res.status(403).json({ message: "Owner/admin only." });
      const settings = await getOrCreateAiSettings(ownerUserId);
      const data = await getAnalyticsDashboard({ ownerUserId, mode: settings.mode as any, forceRefresh: true });
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to refresh" });
    }
  });

  app.get("/api/ai-pulse/analytics/export", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const ownerUserId = user?.ownerId || userId;
      const role = String(user?.role || "").toLowerCase();
      if (!isOwnerOrAdminRole(role)) return res.status(403).json({ message: "Owner/admin only." });
      const type = String(req.query.type || "retention");
      const settings = await getOrCreateAiSettings(ownerUserId);
      const data = await getAnalyticsDashboard({ ownerUserId, mode: settings.mode as any });
      const { filename, csv } = buildAnalyticsCsv(type, data);
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.send(csv);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to export" });
    }
  });

  // ===================================================================
  // Phase 15 — Network Intelligence
  // ===================================================================

  async function resolveNetworkForRequest(req: any) {
    const user = req.user as any;
    // Use the actual authenticated user's id (NOT the staff->owner mapping) so
    // that an instructor under a network owner cannot inherit network access.
    const authUserId = user?.claims?.sub;
    const role = String(user?.role || "").toLowerCase();
    const access = await resolveNetworkAccess({ userId: authUserId, role });
    return { userId: authUserId, role, access };
  }

  app.get("/api/ai-pulse/network/dashboard", protectedRoute, async (req, res) => {
    try {
      const { access } = await resolveNetworkForRequest(req);
      let networkId: string | undefined;
      if (access.kind === "network_owner") networkId = access.networkId;
      else if (access.kind === "super_admin") networkId = (req.query.networkId as string) || access.networks[0]?.networkId;
      if (!networkId) return res.status(403).json({ message: "No network access. This dashboard is for network owners only." });
      // Super admin must specify a network they control or any network
      if (access.kind === "network_owner" && req.query.networkId && req.query.networkId !== access.networkId) {
        return res.status(403).json({ message: "You can only view your own network." });
      }
      const dashboard = await buildNetworkDashboard({ networkId, persist: true });
      res.json(dashboard);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load network dashboard" });
    }
  });

  app.post("/api/ai-pulse/network/recalculate", protectedRoute, async (req, res) => {
    try {
      const { access } = await resolveNetworkForRequest(req);
      let networkId: string | undefined;
      if (access.kind === "network_owner") networkId = access.networkId;
      else if (access.kind === "super_admin") networkId = (req.body?.networkId as string) || access.networks[0]?.networkId;
      if (!networkId) return res.status(403).json({ message: "No network access." });
      const dashboard = await buildNetworkDashboard({ networkId, persist: true });
      res.json(dashboard);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to recalculate" });
    }
  });

  app.get("/api/ai-pulse/network/schools/:schoolId/drilldown", protectedRoute, async (req, res) => {
    try {
      const { access } = await resolveNetworkForRequest(req);
      const schoolId = req.params.schoolId;
      let networkId: string | undefined;
      if (access.kind === "network_owner") {
        if (!access.schoolIds.includes(schoolId)) return res.status(403).json({ message: "School not in your network." });
        networkId = access.networkId;
      } else if (access.kind === "super_admin") {
        const found = access.networks.find((n) => n.schoolIds.includes(schoolId));
        if (!found) return res.status(404).json({ message: "School not assigned to any network." });
        networkId = found.networkId;
      } else {
        return res.status(403).json({ message: "Network access required." });
      }
      const data = await buildSchoolDrilldown(networkId!, schoolId);
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Drill-down failed" });
    }
  });

  app.get("/api/ai-pulse/network/alerts", protectedRoute, async (req, res) => {
    try {
      const { access } = await resolveNetworkForRequest(req);
      let networkIds: string[] = [];
      if (access.kind === "network_owner") networkIds = [access.networkId];
      else if (access.kind === "super_admin") networkIds = access.networks.map((n) => n.networkId);
      else return res.status(403).json({ message: "Network access required." });
      if (!networkIds.length) return res.json([]);
      const status = (req.query.status as string) || undefined;
      const rows = await db
        .select()
        .from(aiNetworkAlerts)
        .where(and(
          inArray(aiNetworkAlerts.networkId, networkIds),
          status ? eq(aiNetworkAlerts.status, status) : sql`1=1`,
        ))
        .orderBy(sql`${aiNetworkAlerts.createdAt} desc`)
        .limit(200);
      res.json(rows);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to load alerts" });
    }
  });

  app.patch("/api/ai-pulse/network/alerts/:id", protectedRoute, async (req, res) => {
    try {
      const { access } = await resolveNetworkForRequest(req);
      const status = String(req.body?.status || "").toLowerCase();
      if (!["new", "acknowledged", "resolved"].includes(status)) return res.status(400).json({ message: "Invalid status" });
      const [alert] = await db.select().from(aiNetworkAlerts).where(eq(aiNetworkAlerts.id, req.params.id));
      if (!alert) return res.status(404).json({ message: "Alert not found" });
      // Authorise
      let allowed = false;
      if (access.kind === "network_owner" && access.networkId === alert.networkId) allowed = true;
      else if (access.kind === "super_admin") allowed = true;
      if (!allowed) return res.status(403).json({ message: "Not allowed." });
      await db.update(aiNetworkAlerts).set({ status, updatedAt: new Date().toISOString() }).where(eq(aiNetworkAlerts.id, alert.id));
      try {
        await db.insert(aiActivityLog).values({ userId: alert.schoolId, action: "network_alert_acknowledged", details: JSON.stringify({ alertId: alert.id, status }), createdBy: null } as any);
      } catch {}
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to update alert" });
    }
  });

  app.get("/api/ai-pulse/network/export", protectedRoute, async (req, res) => {
    try {
      const { access } = await resolveNetworkForRequest(req);
      let networkId: string | undefined;
      if (access.kind === "network_owner") networkId = access.networkId;
      else if (access.kind === "super_admin") networkId = (req.query.networkId as string) || access.networks[0]?.networkId;
      if (!networkId) return res.status(403).json({ message: "No network access." });
      const type = String(req.query.type || "school-comparison");
      const dashboard = await buildNetworkDashboard({ networkId, persist: false });
      const { filename, csv } = buildNetworkCsv(type, dashboard);
      try {
        await db.insert(aiActivityLog).values({ userId: networkId, action: "network_report_exported", details: JSON.stringify({ type }), createdBy: null } as any);
      } catch {}
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.send(csv);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Export failed" });
    }
  });

  app.get("/api/ai-pulse/network/access", protectedRoute, async (req, res) => {
    try {
      const { access } = await resolveNetworkForRequest(req);
      res.json(access);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed" });
    }
  });

  // ===================================================================
  // Phase 16 — Predictive Intelligence Engine
  // ===================================================================
  function isInstructorRole(req: any) {
    const role = String((req.user as any)?.role || "").toLowerCase();
    return role === "instructor";
  }
  function isOwnerOrAdmin(req: any) {
    const role = String((req.user as any)?.role || "").toLowerCase();
    return ["owner", "admin", "superadmin"].includes(role);
  }
  async function loadPredictionForRequest(req: any) {
    const ownerUserId = getUserId(req);
    const [pred] = await db.select().from(aiStudentPredictions).where(and(eq(aiStudentPredictions.id, req.params.id), eq(aiStudentPredictions.schoolId, ownerUserId)));
    return { ownerUserId, pred };
  }
  function instructorMayMutate(req: any, predictionType: string): boolean {
    if (!isInstructorRole(req)) return true;
    return INSTRUCTOR_SAFE_PREDICTIONS.includes(predictionType as PredictionType);
  }

  app.get("/api/ai-pulse/predictions/dashboard", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const instructorMode = isInstructorRole(req);
      // expire stale first
      await expirePredictionsForOwner(ownerUserId);
      const data = await getPredictionDashboard(ownerUserId, instructorMode);
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed" });
    }
  });

  app.get("/api/ai-pulse/predictions", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const instructorMode = isInstructorRole(req);
      const status = String(req.query.status || "active");
      const type = req.query.type ? String(req.query.type) : null;
      const conds = [eq(aiStudentPredictions.schoolId, ownerUserId), eq(aiStudentPredictions.status, status)];
      if (type) conds.push(eq(aiStudentPredictions.predictionType, type));
      let rows = await db.select().from(aiStudentPredictions).where(and(...conds)).orderBy(desc(aiStudentPredictions.probabilityScore));
      if (instructorMode) {
        rows = rows.filter((r) => INSTRUCTOR_SAFE_PREDICTIONS.includes(r.predictionType as PredictionType));
      }
      res.json(rows);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed" });
    }
  });

  app.post("/api/ai-pulse/predictions/generate", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      await expirePredictionsForOwner(ownerUserId);
      const result = await generatePredictionsForOwner({ schoolId: ownerUserId });
      res.json(result);
    } catch (e: any) {
      console.error("[predictions/generate] error:", e?.stack || e?.message || e);
      res.status(500).json({ message: e?.message || "Failed", detail: e?.stack?.split("\n").slice(0, 3).join(" | ") });
    }
  });

  app.post("/api/ai-pulse/predictions/expire", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      const expired = await expirePredictionsForOwner(ownerUserId);
      res.json({ expired });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed" });
    }
  });

  app.post("/api/ai-pulse/predictions/:id/create-insight", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const [pred] = await db.select().from(aiStudentPredictions).where(and(eq(aiStudentPredictions.id, req.params.id), eq(aiStudentPredictions.schoolId, ownerUserId)));
      if (!pred) return res.status(404).json({ message: "Prediction not found" });
      if (isInstructorRole(req) && !INSTRUCTOR_SAFE_PREDICTIONS.includes(pred.predictionType as PredictionType)) {
        return res.status(403).json({ message: "Not allowed for instructor role" });
      }
      const insightType = predictionToInsightType(pred.predictionType as PredictionType);
      if (!insightType) return res.status(400).json({ message: "Cannot map prediction to insight" });
      const priority = pred.probabilityScore >= 80 ? "high" : pred.probabilityScore >= 65 ? "medium" : "low";
      // Dedup against existing open insight of same type for same student
      const [existing] = await db.select().from(aiStudentInsights).where(and(eq(aiStudentInsights.userId, ownerUserId), eq(aiStudentInsights.studentId, pred.studentId), eq(aiStudentInsights.insightType, insightType), inArray(aiStudentInsights.status, ["new", "approved"])));
      let insight = existing;
      if (!existing) {
        const [created] = await db.insert(aiStudentInsights).values({
          userId: ownerUserId,
          studentId: pred.studentId,
          insightType,
          priority,
          confidenceScore: pred.probabilityScore,
          title: `Prediction: ${pred.predictionType.replace(/_/g, " ")}`,
          explanation: pred.predictionSummary,
          recommendedAction: pred.recommendedNextAction || "Review and act on this prediction.",
          status: "new",
        }).returning();
        insight = created;
      }
      await db.update(aiStudentPredictions).set({ createdInsightId: insight.id, updatedAt: new Date().toISOString() }).where(eq(aiStudentPredictions.id, pred.id));
      try {
        await db.insert(aiActivityLog).values({
          userId: ownerUserId,
          studentId: pred.studentId,
          action: "prediction_to_insight",
          details: JSON.stringify({ predictionId: pred.id, insightId: insight.id, insightType }),
          createdBy: user?.id || null,
        } as any);
      } catch {}
      res.json({ prediction: pred.id, insight });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed" });
    }
  });

  app.post("/api/ai-pulse/predictions/:id/confirm", protectedRoute, async (req, res) => {
    try {
      const user = req.user as any;
      const { ownerUserId, pred } = await loadPredictionForRequest(req);
      if (!pred) return res.status(404).json({ message: "Prediction not found" });
      if (!instructorMayMutate(req, pred.predictionType)) return res.status(403).json({ message: "Not allowed for instructor role" });
      await db.update(aiStudentPredictions).set({ status: "confirmed", updatedAt: new Date().toISOString() }).where(eq(aiStudentPredictions.id, pred.id));
      try {
        await db.insert(aiActivityLog).values({
          userId: ownerUserId,
          studentId: pred.studentId,
          action: "prediction_confirmed",
          details: JSON.stringify({ predictionId: pred.id, type: pred.predictionType, score: pred.probabilityScore }),
          createdBy: user?.id || null,
        } as any);
      } catch {}
      try {
        const isOwnerSensitive = ["likely_dropout", "likely_upgrade", "referral_opportunity"].includes(pred.predictionType);
        await db.insert(aiStudentTimelineEvents).values({
          schoolId: ownerUserId,
          studentId: pred.studentId,
          eventType: "prediction_confirmed",
          eventTitle: `Prediction confirmed: ${pred.predictionType.replace(/_/g, " ")}`,
          eventDescription: pred.predictionSummary,
          priority: pred.probabilityScore >= 80 ? "high" : "medium",
          visibility: isOwnerSensitive ? "owner" : "instructor",
          source: "manual",
          createdBy: user?.id || null,
        } as any);
      } catch {}
      res.json({ id: pred.id, status: "confirmed" });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed" });
    }
  });

  app.post("/api/ai-pulse/predictions/:id/dismiss", protectedRoute, async (req, res) => {
    try {
      const user = req.user as any;
      const { ownerUserId, pred } = await loadPredictionForRequest(req);
      if (!pred) return res.status(404).json({ message: "Prediction not found" });
      if (!instructorMayMutate(req, pred.predictionType)) return res.status(403).json({ message: "Not allowed for instructor role" });
      await db.update(aiStudentPredictions).set({ status: "dismissed", updatedAt: new Date().toISOString() }).where(eq(aiStudentPredictions.id, pred.id));
      try {
        await db.insert(aiActivityLog).values({
          userId: ownerUserId,
          studentId: pred.studentId,
          action: "prediction_dismissed",
          details: JSON.stringify({ predictionId: pred.id, type: pred.predictionType }),
          createdBy: user?.id || null,
        } as any);
      } catch {}
      res.json({ id: pred.id, status: "dismissed" });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed" });
    }
  });

  // ===================================================================
  // Phase 17 — Autopilot Readiness System (owner/admin only)
  // ===================================================================
  app.get("/api/ai-pulse/autopilot/readiness", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      const data = await getReadinessForOwner(ownerUserId);
      res.json({
        readiness: data,
        lowRiskCategories: LOW_RISK_AUTOMATION_CATEGORIES,
        higherRiskCategories: HIGHER_RISK_AUTOMATION_CATEGORIES,
      });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed" });
    }
  });

  app.post("/api/ai-pulse/autopilot/calculate", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      const result = await calculateReadinessForOwner(ownerUserId);
      res.json({
        readiness: result,
        lowRiskCategories: LOW_RISK_AUTOMATION_CATEGORIES,
        higherRiskCategories: HIGHER_RISK_AUTOMATION_CATEGORIES,
      });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed" });
    }
  });

  // ===================================================================
  // Phase 18 — Controlled Limited Autopilot Engine (owner/admin only)
  // ===================================================================
  app.get("/api/ai-pulse/autopilot/settings", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      const [s] = await db.select().from(aiSettingsTable).where(eq(aiSettingsTable.userId, ownerUserId));
      const allowedTypes = (() => { try { return s?.autopilotAllowedEventTypesJson ? JSON.parse(s.autopilotAllowedEventTypesJson) : DEFAULT_ALLOWED_AUTOPILOT_EVENT_TYPES; } catch { return DEFAULT_ALLOWED_AUTOPILOT_EVENT_TYPES; } })();
      res.json({
        enabled: !!s?.autopilotEnabled,
        mode: s?.autopilotMode || "disabled",
        minimumConfidence: s?.autopilotMinimumConfidence ?? 85,
        allowedEventTypes: allowedTypes,
        availableEventTypes: DEFAULT_ALLOWED_AUTOPILOT_EVENT_TYPES,
        permanentlyDisallowedEventTypes: PERMANENTLY_DISALLOWED_EVENT_TYPES,
        requireOutcomeTracking: !!(s?.autopilotRequireOutcomeTracking ?? 1),
        dailySendLimit: s?.autopilotDailySendLimit ?? 5,
        pauseOnFailures: !!(s?.autopilotPauseOnFailures ?? 1),
        failureThreshold: s?.autopilotFailureThreshold ?? 3,
        requireManualReviewForHighPriority: !!(s?.autopilotRequireManualReviewForHighPriority ?? 1),
        paused: !!s?.autopilotPaused,
        pausedReason: s?.autopilotPausedReason || null,
        pausedAt: s?.autopilotPausedAt || null,
      });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed" });
    }
  });

  app.patch("/api/ai-pulse/autopilot/settings", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      const body = req.body || {};
      const update: any = {};
      if (typeof body.enabled === "boolean") update.autopilotEnabled = body.enabled ? 1 : 0;
      if (body.mode === "limited" || body.mode === "disabled") update.autopilotMode = body.mode;
      if (typeof body.minimumConfidence === "number") update.autopilotMinimumConfidence = Math.max(50, Math.min(100, body.minimumConfidence));
      if (Array.isArray(body.allowedEventTypes)) {
        const safe = body.allowedEventTypes.filter((t: string) => typeof t === "string" && !PERMANENTLY_DISALLOWED_EVENT_TYPES.includes(t));
        update.autopilotAllowedEventTypesJson = JSON.stringify(safe);
      }
      if (typeof body.requireOutcomeTracking === "boolean") update.autopilotRequireOutcomeTracking = body.requireOutcomeTracking ? 1 : 0;
      if (typeof body.dailySendLimit === "number") update.autopilotDailySendLimit = Math.max(1, Math.min(50, body.dailySendLimit));
      if (typeof body.pauseOnFailures === "boolean") update.autopilotPauseOnFailures = body.pauseOnFailures ? 1 : 0;
      if (typeof body.failureThreshold === "number") update.autopilotFailureThreshold = Math.max(1, Math.min(50, body.failureThreshold));
      if (typeof body.requireManualReviewForHighPriority === "boolean") update.autopilotRequireManualReviewForHighPriority = body.requireManualReviewForHighPriority ? 1 : 0;
      update.updatedAt = new Date().toISOString();
      const existing = await db.select().from(aiSettingsTable).where(eq(aiSettingsTable.userId, ownerUserId));
      if (existing.length === 0) {
        await db.insert(aiSettingsTable).values({ userId: ownerUserId, ...update } as any);
      } else {
        await db.update(aiSettingsTable).set(update).where(eq(aiSettingsTable.userId, ownerUserId));
      }
      try {
        await db.insert(aiActivityLog).values({ userId: ownerUserId, action: "autopilot_settings_updated", details: JSON.stringify(update), createdBy: (req.user as any)?.id || null } as any);
      } catch {}
      res.json({ ok: true });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed" });
    }
  });

  app.get("/api/ai-pulse/autopilot/queue", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      const data = await getAutopilotQueue(ownerUserId);
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed" });
    }
  });

  app.post("/api/ai-pulse/autopilot/evaluate", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      const result = await evaluateAndLogQueue(ownerUserId);
      res.json(result);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed" });
    }
  });

  app.post("/api/ai-pulse/autopilot/resume", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      await resumeAutopilot(ownerUserId, (req.user as any)?.id || null);
      res.json({ ok: true });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed" });
    }
  });

  app.post("/api/ai-pulse/autopilot/manual-override/:eventId", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      const action = req.body?.action === "send" ? "send" : "approve";
      const result = await autopilotManualOverride({ schoolId: ownerUserId, eventId: req.params.eventId, userId: (req.user as any)?.id || null, action });
      res.json(result);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed" });
    }
  });

  app.get("/api/ai-pulse/autopilot/logs", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      const logs = await db.select().from(aiAutopilotLogs).where(eq(aiAutopilotLogs.schoolId, ownerUserId)).orderBy(descOrder(aiAutopilotLogs.createdAt)).limit(200);
      res.json({ logs });
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed" });
    }
  });

  // ===================================================================
  // Phase 19 — AI Quality Control & Safety Review Centre (owner/admin only)
  // ===================================================================
  app.get("/api/ai-pulse/quality/dashboard", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      const data = await getQualityDashboard(ownerUserId);
      res.json(data);
    } catch (e: any) { res.status(500).json({ message: e?.message || "Failed" }); }
  });

  app.get("/api/ai-pulse/quality/safety-status", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      res.json(await getSafetyStatusBadge(ownerUserId));
    } catch (e: any) { res.status(500).json({ message: e?.message || "Failed" }); }
  });

  app.get("/api/ai-pulse/quality/reviews", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      const limit = Math.min(500, Number(req.query.limit) || 100);
      res.json({ reviews: await listQualityReviews(ownerUserId, limit) });
    } catch (e: any) { res.status(500).json({ message: e?.message || "Failed" }); }
  });

  app.post("/api/ai-pulse/quality/reviews", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      const result = await createQualityReview({ schoolId: ownerUserId, reviewedBy: (req.user as any)?.id || null, data: req.body || {} });
      res.json(result);
    } catch (e: any) { res.status(400).json({ message: e?.message || "Failed" }); }
  });

  app.post("/api/ai-pulse/quality/false-negative", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      const { studentId, whatWasMissed, whatShouldHaveHappened, urgency, ownerNotes } = req.body || {};
      if (!studentId || !whatWasMissed) return res.status(400).json({ message: "studentId and whatWasMissed required" });
      const feedback = `Missed: ${whatWasMissed}\nExpected: ${whatShouldHaveHappened || "—"}\nUrgency: ${urgency || "—"}\nNotes: ${ownerNotes || "—"}`;
      const result = await createQualityReview({
        schoolId: ownerUserId,
        reviewedBy: (req.user as any)?.id || null,
        data: { reviewType: "false_negative", rating: "poor", issueCategory: "missed_risk", ownerFeedback: feedback, studentId } as any,
      });
      res.json(result);
    } catch (e: any) { res.status(400).json({ message: e?.message || "Failed" }); }
  });

  app.get("/api/ai-pulse/quality/options", protectedRoute, async (req, res) => {
    if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
    res.json({ reviewTypes: REVIEW_TYPES, ratings: RATINGS, issueCategories: ISSUE_CATEGORIES });
  });

  // ===================================================================
  // Phase 20 — AI Training & School Preference System (owner/admin only)
  // ===================================================================
  app.get("/api/ai-pulse/training/preferences", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      const prefs = await getPreferences(ownerUserId);
      res.json({ preferences: prefs, options: { followUpStyles: FOLLOW_UP_STYLES, parentLanguageStyles: PARENT_LANGUAGE_STYLES, studentLanguageStyles: STUDENT_LANGUAGE_STYLES, callToActionStyles: CALL_TO_ACTION_STYLES, sensitivityLevels: SENSITIVITY_LEVELS } });
    } catch (e: any) { res.status(500).json({ message: e?.message || "Failed" }); }
  });

  app.patch("/api/ai-pulse/training/preferences", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      const prefs = await upsertPreferences({ schoolId: ownerUserId, reviewedBy: (req.user as any)?.id || null, data: req.body || {} });
      res.json({ preferences: prefs });
    } catch (e: any) { res.status(400).json({ message: e?.message || "Failed" }); }
  });

  app.post("/api/ai-pulse/training/style-summary/regenerate", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      const summary = await regenerateStyleSummary(ownerUserId);
      res.json({ schoolStyleSummary: summary });
    } catch (e: any) { res.status(500).json({ message: e?.message || "Failed" }); }
  });

  app.post("/api/ai-pulse/training/examples", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      const { originalMessage, editedMessage, insightType, actionType, messageTone, channel } = req.body || {};
      const result = await saveTrainingExample({ schoolId: ownerUserId, createdBy: (req.user as any)?.id || null, originalMessage, editedMessage, insightType, actionType, messageTone, channel });
      res.json(result);
    } catch (e: any) { res.status(400).json({ message: e?.message || "Failed" }); }
  });

  app.get("/api/ai-pulse/training/examples", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      const limit = Math.min(500, Number(req.query.limit) || 100);
      res.json({ examples: await listTrainingExamples(ownerUserId, limit) });
    } catch (e: any) { res.status(500).json({ message: e?.message || "Failed" }); }
  });

  // ===================================================================
  // Phase 21 — AI Setup Wizard (owner/admin only)
  // ===================================================================
  app.get("/api/ai-pulse/setup/status", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      res.json(await getSetupStatus(getUserId(req)));
    } catch (e: any) { res.status(500).json({ message: e?.message || "Failed" }); }
  });

  app.post("/api/ai-pulse/setup/dry-run", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const choices = { ...RECOMMENDED_DEFAULTS, ...(req.body || {}) };
      const data = await generateDryRunPreview(getUserId(req), choices as any);
      res.json(data);
    } catch (e: any) { res.status(400).json({ message: e?.message || "Failed" }); }
  });

  app.post("/api/ai-pulse/setup/complete", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const choices = { ...RECOMMENDED_DEFAULTS, ...(req.body || {}) };
      const result = await completeSetup({ ownerUserId: getUserId(req), userId: (req.user as any)?.id || null, choices: choices as any });
      res.json(result);
    } catch (e: any) { res.status(400).json({ message: e?.message || "Failed" }); }
  });

  // ===================================================================
  // Phase 22 — Instructor Intervention Coaching Engine
  // ===================================================================
  app.get("/api/ai-pulse/coaching/dashboard", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const ownerUserId = user?.ownerId || userId;
      const role = String(user?.role || "");
      const { getCoachingDashboard } = await import("./aiInterventionCoaching");
      const data = await getCoachingDashboard(ownerUserId, role);
      res.json(data);
    } catch (e: any) { res.status(500).json({ message: e?.message || "Failed" }); }
  });

  app.get("/api/ai-pulse/coaching/list", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const ownerUserId = user?.ownerId || userId;
      const role = String(user?.role || "");
      const { listGuidance } = await import("./aiInterventionCoaching");
      const rows = await listGuidance({
        ownerUserId, role,
        studentId: req.query.studentId as string,
        status: req.query.status as string,
        interventionType: req.query.interventionType as string,
        priority: req.query.priority as string,
      });
      res.json(rows);
    } catch (e: any) { res.status(500).json({ message: e?.message || "Failed" }); }
  });

  app.get("/api/ai-pulse/coaching/before-class", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const ownerUserId = user?.ownerId || userId;
      const role = String(user?.role || "");
      const { getBeforeClassGuidance } = await import("./aiInterventionCoaching");
      const rows = await getBeforeClassGuidance({ ownerUserId, role, classId: req.query.classId as string, date: req.query.date as string });
      res.json(rows);
    } catch (e: any) { res.status(500).json({ message: e?.message || "Failed" }); }
  });

  app.post("/api/ai-pulse/coaching/generate-from-insights", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req) && !isInstructorRole(req)) return res.status(403).json({ message: "Not allowed" });
      const userId = getUserId(req);
      const user = req.user as any;
      const ownerUserId = user?.ownerId || userId;
      const { generateGuidanceFromInsights } = await import("./aiInterventionCoaching");
      const limit = Math.min(50, Math.max(1, parseInt(req.body?.limit) || 25));
      const result = await generateGuidanceFromInsights(ownerUserId, limit);
      res.json(result);
    } catch (e: any) { res.status(500).json({ message: e?.message || "Failed" }); }
  });

  app.post("/api/ai-pulse/coaching/generate-for-student", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const ownerUserId = user?.ownerId || userId;
      const { studentId, insightId, predictionId, insightType, predictionType } = req.body || {};
      if (!studentId) return res.status(400).json({ message: "studentId required" });
      const { generateGuidanceForStudent } = await import("./aiInterventionCoaching");
      const row = await generateGuidanceForStudent({ ownerUserId, studentId, insightId, predictionId, insightType, predictionType, createdBy: user?.id || null });
      res.json(row);
    } catch (e: any) { res.status(500).json({ message: e?.message || "Failed" }); }
  });

  app.post("/api/ai-pulse/coaching/:id/outcome", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const ownerUserId = user?.ownerId || userId;
      const { outcome, notes } = req.body || {};
      if (!outcome) return res.status(400).json({ message: "outcome required" });
      const { recordOutcome } = await import("./aiInterventionCoaching");
      const result = await recordOutcome({ ownerUserId, guidanceId: req.params.id, outcome, notes, createdBy: user?.id || null });
      res.json(result);
    } catch (e: any) { res.status(500).json({ message: e?.message || "Failed" }); }
  });

  app.get("/api/ai-pulse/coaching/student/:studentId", protectedRoute, async (req, res) => {
    try {
      const userId = getUserId(req);
      const user = req.user as any;
      const ownerUserId = user?.ownerId || userId;
      const role = String(user?.role || "");
      const { listGuidance } = await import("./aiInterventionCoaching");
      const rows = await listGuidance({ ownerUserId, role, studentId: req.params.studentId, status: "active" });
      res.json(rows);
    } catch (e: any) { res.status(500).json({ message: e?.message || "Failed" }); }
  });

  app.post("/api/ai-pulse/setup/first-briefing", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const result = await generateDailyBriefing({ ownerUserId, generatedBy: user?.id || null });
      try {
        const { db: _db } = await import("./db");
        const { aiActivityLog } = await import("@shared/schema");
        await _db.insert(aiActivityLog).values({ userId: ownerUserId, action: "ai_setup_first_briefing", details: JSON.stringify({ briefingId: (result as any)?.id || null }), createdBy: user?.id || null } as any);
      } catch {}
      res.json({ success: true, briefing: result });
    } catch (e: any) { res.status(500).json({ message: e?.message || "Failed" }); }
  });

  app.post("/api/ai-pulse/setup/first-scores", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const summary = await calculateScoresForOwner(ownerUserId);
      try {
        const { db: _db } = await import("./db");
        const { aiActivityLog } = await import("@shared/schema");
        await _db.insert(aiActivityLog).values({ userId: ownerUserId, action: "ai_setup_first_scores", details: JSON.stringify(summary), createdBy: user?.id || null } as any);
      } catch {}
      res.json({ success: true, summary });
    } catch (e: any) { res.status(500).json({ message: e?.message || "Failed" }); }
  });

  app.get("/api/ai-pulse/training/observations", protectedRoute, async (req, res) => {
    try {
      if (!isOwnerOrAdmin(req)) return res.status(403).json({ message: "Owners and admins only" });
      const ownerUserId = getUserId(req);
      res.json({ observations: await getTrainingObservations(ownerUserId) });
    } catch (e: any) { res.status(500).json({ message: e?.message || "Failed" }); }
  });

  app.patch("/api/ai-pulse/suggestions/:id", protectedRoute, async (req, res) => {
    try {
      const ownerUserId = getUserId(req);
      const user = req.user as any;
      const { approvalStatus, suggestedMessage, internalNote } = req.body || {};
      if (approvalStatus && !["pending", "approved", "edited", "rejected"].includes(approvalStatus)) {
        return res.status(400).json({ message: "Invalid approvalStatus" });
      }
      const [existing] = await db.select().from(aiActionSuggestions).where(and(eq(aiActionSuggestions.id, req.params.id), eq(aiActionSuggestions.userId, ownerUserId)));
      if (!existing) return res.status(404).json({ message: "Suggestion not found" });
      const update: any = { updatedAt: new Date().toISOString() };
      if (approvalStatus) {
        update.approvalStatus = approvalStatus;
        if (approvalStatus === "approved" || approvalStatus === "edited") {
          update.approvedBy = user?.id;
          update.approvedAt = new Date().toISOString();
        }
      }
      if (suggestedMessage !== undefined) update.suggestedMessage = suggestedMessage;
      if (internalNote !== undefined) update.internalNote = internalNote;
      const [updated] = await db.update(aiActionSuggestions).set(update).where(and(eq(aiActionSuggestions.id, req.params.id), eq(aiActionSuggestions.userId, ownerUserId))).returning();
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        studentId: existing.studentId,
        insightId: existing.insightId,
        action: `suggestion_${approvalStatus || "updated"}`,
        details: `Suggestion ${existing.actionType} → ${approvalStatus || "updated"}`,
        createdBy: user?.id || null,
      });
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ message: e?.message || "Failed to update suggestion" });
    }
  });

  // Register object storage routes for file uploads
  registerObjectStorageRoutes(app);

  return httpServer;
}
