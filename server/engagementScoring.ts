import { db } from "./db";
import { usageEvents, students, classes, attendanceRecords, staffMembers } from "@shared/schema";
import { eq, and, gte, sql, count, countDistinct } from "drizzle-orm";
import { KEY_ACTIONS, EVENT_CATEGORY_MAP } from "./trackEvent";

const WEIGHTS = {
  RECENCY: 25,
  BREADTH: 20,
  FREQUENCY: 25,
  ONBOARDING: 15,
  TREND: 15,
};

const THRESHOLDS = {
  ACTIVATED: 70,
  PASSIVE: 40,
};

const ACTIVATED_REQUIREMENTS = {
  MIN_ONBOARDING_PCT: 60,
  MIN_CATEGORIES_USED: 3,
  MIN_KEY_ACTIONS: 10,
};

const ALL_CATEGORIES = Object.values(EVENT_CATEGORY_MAP);
const UNIQUE_CATEGORIES = [...new Set(ALL_CATEGORIES.filter(c => c !== "onboarding" && c !== "other"))];

interface OnboardingStep {
  key: string;
  label: string;
}

export const ONBOARDING_STEPS: OnboardingStep[] = [
  { key: "has_class", label: "Create first class" },
  { key: "has_students", label: "Add at least 5 students" },
  { key: "has_attendance", label: "Log first attendance" },
  { key: "has_staff", label: "Add a staff member" },
  { key: "has_report", label: "View a report or export" },
];

export async function getOnboardingCompletion(schoolId: string) {
  const [studentCount] = await db.select({ c: count() }).from(students).where(eq(students.userId, schoolId));
  const [classCount] = await db.select({ c: count() }).from(classes).where(eq(classes.userId, schoolId));
  const [attendanceCount] = await db.select({ c: count() }).from(attendanceRecords).where(eq(attendanceRecords.userId, schoolId));
  const [staffCount] = await db.select({ c: count() }).from(staffMembers).where(eq(staffMembers.userId, schoolId));
  const [reportEventCount] = await db.select({ c: count() }).from(usageEvents).where(
    and(eq(usageEvents.schoolId, schoolId), sql`${usageEvents.eventType} IN ('VIEW_REPORTS', 'EXPORT_REPORT')`)
  );

  const checks: Record<string, boolean> = {
    has_class: (classCount?.c ?? 0) >= 1,
    has_students: (studentCount?.c ?? 0) >= 5,
    has_attendance: (attendanceCount?.c ?? 0) >= 1,
    has_staff: (staffCount?.c ?? 0) >= 1,
    has_report: (reportEventCount?.c ?? 0) >= 1,
  };

  const completedSteps = ONBOARDING_STEPS.filter(s => checks[s.key]).map(s => s.key);
  const missingSteps = ONBOARDING_STEPS.filter(s => !checks[s.key]).map(s => ({ key: s.key, label: s.label }));
  const percentage = Math.round((completedSteps.length / ONBOARDING_STEPS.length) * 100);

  return { completedSteps, totalSteps: ONBOARDING_STEPS.length, percentage, missingSteps };
}

function daysSince(dateStr: string | null): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24)));
}

export async function getEngagementScore(schoolId: string, lastLoginAt: string | null) {
  if (!lastLoginAt) {
    const onboarding = await getOnboardingCompletion(schoolId);
    return {
      score: 0,
      status: "NEVER_LOGGED_IN" as const,
      factors: { recency: 0, breadth: 0, frequency: 0, onboarding: 0, trend: 0 },
      onboardingPct: onboarding.percentage,
    };
  }

  const now = new Date();
  const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString();
  const twentyEightDaysAgo = new Date(now.getTime() - 28 * 24 * 60 * 60 * 1000).toISOString();

  const recentEvents = await db.select({
    eventType: usageEvents.eventType,
    eventCategory: usageEvents.eventCategory,
    createdAt: usageEvents.createdAt,
  }).from(usageEvents).where(
    and(eq(usageEvents.schoolId, schoolId), gte(usageEvents.createdAt, twentyEightDaysAgo))
  );

  const currentPeriodEvents = recentEvents.filter(e => e.createdAt && e.createdAt >= fourteenDaysAgo);
  const priorPeriodEvents = recentEvents.filter(e => e.createdAt && e.createdAt < fourteenDaysAgo);

  const daysLogin = daysSince(lastLoginAt) ?? 30;
  const recencyScore = Math.max(0, WEIGHTS.RECENCY * (1 - daysLogin / 30));

  const distinctCategories = new Set(currentPeriodEvents.map(e => e.eventCategory));
  const breadthScore = Math.min(WEIGHTS.BREADTH, (distinctCategories.size / Math.max(UNIQUE_CATEGORIES.length, 1)) * WEIGHTS.BREADTH);

  const keyActionCount = currentPeriodEvents.filter(e => KEY_ACTIONS.includes(e.eventType)).length;
  const frequencyScore = Math.min(WEIGHTS.FREQUENCY, (keyActionCount / 50) * WEIGHTS.FREQUENCY);

  const onboarding = await getOnboardingCompletion(schoolId);
  const onboardingScore = (onboarding.percentage / 100) * WEIGHTS.ONBOARDING;

  const currentCount = currentPeriodEvents.length;
  const priorCount = priorPeriodEvents.length;
  let trendScore = WEIGHTS.TREND * 0.5;
  if (priorCount > 0) {
    const ratio = currentCount / priorCount;
    trendScore = Math.min(WEIGHTS.TREND, Math.max(0, ratio * WEIGHTS.TREND * 0.5 + WEIGHTS.TREND * 0.25));
  } else if (currentCount > 0) {
    trendScore = WEIGHTS.TREND;
  }

  const rawScore = Math.round(recencyScore + breadthScore + frequencyScore + onboardingScore + trendScore);
  const score = Math.min(100, Math.max(0, rawScore));

  let status: "ACTIVATED" | "PASSIVE" | "AT_RISK";
  if (
    score >= THRESHOLDS.ACTIVATED &&
    onboarding.percentage >= ACTIVATED_REQUIREMENTS.MIN_ONBOARDING_PCT &&
    distinctCategories.size >= ACTIVATED_REQUIREMENTS.MIN_CATEGORIES_USED &&
    keyActionCount >= ACTIVATED_REQUIREMENTS.MIN_KEY_ACTIONS
  ) {
    status = "ACTIVATED";
  } else if (score >= THRESHOLDS.PASSIVE) {
    status = "PASSIVE";
  } else {
    status = "AT_RISK";
  }

  return {
    score,
    status,
    factors: {
      recency: Math.round(recencyScore),
      breadth: Math.round(breadthScore),
      frequency: Math.round(frequencyScore),
      onboarding: Math.round(onboardingScore),
      trend: Math.round(trendScore),
    },
    onboardingPct: onboarding.percentage,
  };
}

export async function getActivitySummary(schoolId: string, days: number) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const events = await db.select({
    eventType: usageEvents.eventType,
  }).from(usageEvents).where(
    and(eq(usageEvents.schoolId, schoolId), gte(usageEvents.createdAt, since))
  );

  return {
    logins: events.filter(e => e.eventType === "LOGIN").length,
    attendanceLogs: events.filter(e => e.eventType === "LOG_ATTENDANCE" || e.eventType === "BULK_LOG_ATTENDANCE").length,
    studentEdits: events.filter(e => e.eventType === "ADD_STUDENT" || e.eventType === "EDIT_STUDENT").length,
    reports: events.filter(e => e.eventType === "VIEW_REPORTS" || e.eventType === "EXPORT_REPORT").length,
    promotions: events.filter(e => e.eventType === "PROMOTE_BELT").length,
  };
}

export async function getLastKeyActionDate(schoolId: string): Promise<string | null> {
  const keyActionTypes = KEY_ACTIONS.map(k => `'${k}'`).join(",");
  const result = await db.select({
    latest: sql<string>`MAX(${usageEvents.createdAt})`,
  }).from(usageEvents).where(
    and(
      eq(usageEvents.schoolId, schoolId),
      sql`${usageEvents.eventType} IN (${sql.raw(keyActionTypes)})`
    )
  );
  return result[0]?.latest || null;
}

export async function getEngagementHistory(schoolId: string, days: number) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const events = await db.select({
    createdAt: usageEvents.createdAt,
    eventType: usageEvents.eventType,
    eventCategory: usageEvents.eventCategory,
  }).from(usageEvents).where(
    and(eq(usageEvents.schoolId, schoolId), gte(usageEvents.createdAt, since))
  );

  const dailyMap: Record<string, { total: number; keyActions: number; categories: Set<string> }> = {};
  for (let i = 0; i < days; i++) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const dateStr = d.toISOString().split("T")[0];
    dailyMap[dateStr] = { total: 0, keyActions: 0, categories: new Set() };
  }

  for (const e of events) {
    const dateStr = e.createdAt?.split("T")[0] || e.createdAt?.split(" ")[0];
    if (dateStr && dailyMap[dateStr]) {
      dailyMap[dateStr].total++;
      dailyMap[dateStr].categories.add(e.eventCategory);
      if (KEY_ACTIONS.includes(e.eventType)) dailyMap[dateStr].keyActions++;
    }
  }

  return Object.entries(dailyMap)
    .map(([date, data]) => ({
      date,
      events: data.total,
      keyActions: data.keyActions,
      categories: data.categories.size,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export async function getEventBreakdown(schoolId: string, days: number) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const results = await db.select({
    eventCategory: usageEvents.eventCategory,
    c: count(),
  }).from(usageEvents).where(
    and(eq(usageEvents.schoolId, schoolId), gte(usageEvents.createdAt, since))
  ).groupBy(usageEvents.eventCategory);

  const breakdown: Record<string, number> = {};
  for (const r of results) {
    breakdown[r.eventCategory] = r.c;
  }
  return breakdown;
}

export function getSuggestedActions(
  engagementData: { score: number; status: string; factors: any },
  onboardingData: { percentage: number; missingSteps: { key: string; label: string }[] },
  activitySummary: { logins: number; attendanceLogs: number; studentEdits: number; reports: number; promotions: number },
  daysSinceLastLogin: number | null,
  daysSinceLastKeyAction: number | null,
) {
  const actions: string[] = [];

  if (onboardingData.percentage < 50) {
    actions.push("Onboarding incomplete. Book a 10-min setup call.");
  }
  if (onboardingData.missingSteps.length > 0) {
    const next = onboardingData.missingSteps[0];
    actions.push(`Next onboarding step: ${next.label}`);
  }
  if (daysSinceLastKeyAction !== null && daysSinceLastKeyAction > 7) {
    actions.push("No key actions in 7+ days. Prompt them to log their next class.");
  }
  if (activitySummary.attendanceLogs === 0 && (daysSinceLastLogin ?? 30) < 14) {
    actions.push("Attendance logging has dropped. Prompt them to log the next class.");
  }
  if (activitySummary.reports === 0) {
    actions.push("Show them the Health tab to unlock retention tracking.");
  }
  if (engagementData.factors.breadth < 5) {
    actions.push("Low feature breadth. Suggest exploring more features like reports, announcements, or grading.");
  }
  if (engagementData.status === "AT_RISK") {
    actions.push("At-risk school. Consider a personal outreach call.");
  }

  return actions.slice(0, 5);
}
