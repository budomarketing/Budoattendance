import { db } from "./db";
import { usageEvents } from "@shared/schema";

export const EVENT_TYPES = {
  LOGIN: "LOGIN",
  VIEW_DASHBOARD_OOS: "VIEW_DASHBOARD_OOS",
  VIEW_HEALTH: "VIEW_HEALTH",
  VIEW_REPORTS: "VIEW_REPORTS",
  LOG_ATTENDANCE: "LOG_ATTENDANCE",
  BULK_LOG_ATTENDANCE: "BULK_LOG_ATTENDANCE",
  ADD_STUDENT: "ADD_STUDENT",
  EDIT_STUDENT: "EDIT_STUDENT",
  PROMOTE_BELT: "PROMOTE_BELT",
  VIEW_GRADING_CANDIDATES: "VIEW_GRADING_CANDIDATES",
  CREATE_ANNOUNCEMENT: "CREATE_ANNOUNCEMENT",
  UPDATE_SETTINGS: "UPDATE_SETTINGS",
  EXPORT_REPORT: "EXPORT_REPORT",
  INVITE_STAFF: "INVITE_STAFF",
  CREATE_CLASS: "CREATE_CLASS",
  BOOK_CLASS: "BOOK_CLASS",
  ENABLE_ALERTS: "ENABLE_ALERTS",
  ONBOARDING_STARTED: "ONBOARDING_STARTED",
  ONBOARDING_STEP_COMPLETED: "ONBOARDING_STEP_COMPLETED",
  ONBOARDING_COMPLETED: "ONBOARDING_COMPLETED",
  VIEW_LOCKED_ELITE_FEATURE: "VIEW_LOCKED_ELITE_FEATURE",
} as const;

export type EventType = (typeof EVENT_TYPES)[keyof typeof EVENT_TYPES];

export const EVENT_CATEGORY_MAP: Record<string, string> = {
  LOGIN: "auth",
  VIEW_DASHBOARD_OOS: "dashboard",
  VIEW_HEALTH: "reports",
  VIEW_REPORTS: "reports",
  LOG_ATTENDANCE: "attendance",
  BULK_LOG_ATTENDANCE: "attendance",
  ADD_STUDENT: "students",
  EDIT_STUDENT: "students",
  PROMOTE_BELT: "students",
  VIEW_GRADING_CANDIDATES: "students",
  CREATE_ANNOUNCEMENT: "portal",
  UPDATE_SETTINGS: "settings",
  EXPORT_REPORT: "reports",
  INVITE_STAFF: "staff",
  CREATE_CLASS: "classes",
  BOOK_CLASS: "classes",
  ENABLE_ALERTS: "settings",
  ONBOARDING_STARTED: "onboarding",
  ONBOARDING_STEP_COMPLETED: "onboarding",
  ONBOARDING_COMPLETED: "onboarding",
  VIEW_LOCKED_ELITE_FEATURE: "upgrade_interest",
};

export const KEY_ACTIONS: string[] = [
  "LOG_ATTENDANCE",
  "BULK_LOG_ATTENDANCE",
  "ADD_STUDENT",
  "EDIT_STUDENT",
  "PROMOTE_BELT",
  "CREATE_ANNOUNCEMENT",
  "EXPORT_REPORT",
  "INVITE_STAFF",
  "CREATE_CLASS",
];

export async function trackEvent(
  schoolId: string,
  userId: string | null,
  eventType: string,
  metadata?: Record<string, any>
): Promise<void> {
  try {
    const eventCategory = EVENT_CATEGORY_MAP[eventType] || "other";
    await db.insert(usageEvents).values({
      schoolId,
      userId,
      eventType,
      eventCategory,
      metadata: metadata ? JSON.stringify(metadata) : null,
    });
  } catch (error) {
    console.error(`[trackEvent] Failed to track ${eventType} for school ${schoolId}:`, error);
  }
}
