import { db } from "./db";
import { and, eq, sql, gte } from "drizzle-orm";
import { aiSettings, aiActivityLog, students, attendanceRecords } from "@shared/schema";
import { upsertPreferences } from "./aiTraining";

export type WizardMode = "off" | "watch" | "suggest";
export type SafetyLevel = "conservative" | "balanced" | "proactive";
export type ThresholdPreset = "safe_start" | "balanced" | "more_active";

export interface WizardChoices {
  mode: WizardMode;
  safetyLevel: SafetyLevel;
  messageTone: string;
  thresholdPreset: ThresholdPreset;
  allowedSuggestions: {
    internalInstructorTasks?: boolean;
    celebrationMessages?: boolean;
    gradingReadinessReminders?: boolean;
    missedClassCheckIns?: boolean;
    attendanceRiskAlerts?: boolean;
    parentProgressUpdates?: boolean;
    upgradeOpportunityAlerts?: boolean;
    paymentRiskAlerts?: boolean;
  };
}

export const RECOMMENDED_DEFAULTS: WizardChoices = {
  mode: "watch",
  safetyLevel: "conservative",
  messageTone: "friendly_supportive",
  thresholdPreset: "safe_start",
  allowedSuggestions: {
    internalInstructorTasks: true,
    celebrationMessages: true,
    gradingReadinessReminders: true,
    missedClassCheckIns: true,
    attendanceRiskAlerts: false,
    parentProgressUpdates: false,
    upgradeOpportunityAlerts: false,
    paymentRiskAlerts: false,
  },
};

const VALID_MODES: WizardMode[] = ["off", "watch", "suggest"];
const VALID_SAFETY: SafetyLevel[] = ["conservative", "balanced", "proactive"];
const VALID_PRESETS: ThresholdPreset[] = ["safe_start", "balanced", "more_active"];
const VALID_TONES = ["friendly_supportive", "professional_direct", "motivational", "parent_focused", "student_focused"];

function thresholdsForPreset(preset: ThresholdPreset) {
  // Never below 50.
  if (preset === "safe_start") return {
    attendanceRiskThreshold: 80, missedClassThreshold: 75, gradingReadinessThreshold: 85,
    upgradeOpportunityThreshold: 85, paymentRiskThreshold: 88, celebrationThreshold: 80, parentEngagementThreshold: 80,
  };
  if (preset === "more_active") return {
    attendanceRiskThreshold: 60, missedClassThreshold: 55, gradingReadinessThreshold: 65,
    upgradeOpportunityThreshold: 65, paymentRiskThreshold: 70, celebrationThreshold: 60, parentEngagementThreshold: 60,
  };
  return {
    attendanceRiskThreshold: 70, missedClassThreshold: 65, gradingReadinessThreshold: 75,
    upgradeOpportunityThreshold: 75, paymentRiskThreshold: 80, celebrationThreshold: 70, parentEngagementThreshold: 70,
  };
}

function validateChoices(c: WizardChoices) {
  if (!VALID_MODES.includes(c.mode)) throw new Error("Invalid mode");
  if (!VALID_SAFETY.includes(c.safetyLevel)) throw new Error("Invalid safety level");
  if (!VALID_PRESETS.includes(c.thresholdPreset)) throw new Error("Invalid threshold preset");
  if (!VALID_TONES.includes(c.messageTone)) throw new Error("Invalid message tone");
}

export async function getSetupStatus(ownerUserId: string) {
  const [s] = await db.select().from(aiSettings).where(eq(aiSettings.userId, ownerUserId));
  return {
    setupCompleted: !!s?.setupCompleted,
    setupCompletedAt: s?.setupCompletedAt || null,
    settings: s || null,
    recommendedDefaults: RECOMMENDED_DEFAULTS,
  };
}

export async function generateDryRunPreview(ownerUserId: string, choices: WizardChoices) {
  // Read-only counts. NEVER creates records.
  validateChoices(choices);
  const t = thresholdsForPreset(choices.thresholdPreset);

  const since30 = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
  const since14 = new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString();

  const [studentsRow] = await db.select({ count: sql<number>`count(*)::int` }).from(students).where(eq(students.userId, ownerUserId));
  const totalStudents = Number(studentsRow?.count || 0);

  const [attendingRow] = await db.select({ count: sql<number>`count(distinct ${attendanceRecords.studentId})::int` })
    .from(attendanceRecords).where(and(eq(attendanceRecords.userId, ownerUserId), gte(attendanceRecords.date, since30)));
  const attendingLast30 = Number(attendingRow?.count || 0);

  const [missingRow] = await db.select({ count: sql<number>`count(distinct ${attendanceRecords.studentId})::int` })
    .from(attendanceRecords).where(and(eq(attendanceRecords.userId, ownerUserId), gte(attendanceRecords.date, since14)));
  const attendingLast14 = Number(missingRow?.count || 0);

  // Approx counts shaped by sensitivity. Pure heuristics — no records created.
  const sensitivityMultiplier = choices.safetyLevel === "conservative" ? 0.6 : choices.safetyLevel === "proactive" ? 1.4 : 1.0;
  const presetMultiplier = choices.thresholdPreset === "safe_start" ? 0.6 : choices.thresholdPreset === "more_active" ? 1.4 : 1.0;
  const m = sensitivityMultiplier * presetMultiplier;
  const inactive = Math.max(0, totalStudents - attendingLast14);

  const enabled = choices.allowedSuggestions || {};
  const wouldFlag = {
    studentsAtRisk: enabled.attendanceRiskAlerts ? Math.round(inactive * 0.6 * m) : 0,
    missedClassWarnings: enabled.missedClassCheckIns ? Math.round(inactive * 0.8 * m) : 0,
    gradingReadyStudents: enabled.gradingReadinessReminders ? Math.round(attendingLast30 * 0.08 * m) : 0,
    celebrationMoments: enabled.celebrationMessages ? Math.round(attendingLast30 * 0.12 * m) : 0,
    upgradeOpportunities: enabled.upgradeOpportunityAlerts ? Math.round(attendingLast30 * 0.05 * m) : 0,
    suggestedTasks: enabled.internalInstructorTasks ? Math.round(inactive * 0.5 * m + attendingLast30 * 0.05 * m) : 0,
    paymentRiskAlerts: enabled.paymentRiskAlerts ? Math.round(totalStudents * 0.04 * m) : 0,
  };

  return {
    totals: { totalStudents, attendingLast30, attendingLast14, inactive },
    wouldFlag,
    note: "This is a preview only — no insights, messages or tasks have been created. Click Finish Setup to apply your choices.",
    chosenThresholds: t,
  };
}

export async function completeSetup(params: { ownerUserId: string; userId: string | null; choices: WizardChoices }) {
  const { ownerUserId, userId, choices } = params;
  validateChoices(choices);
  const t = thresholdsForPreset(choices.thresholdPreset);
  const enabled = choices.allowedSuggestions || {};

  const update: any = {
    mode: choices.mode,
    safetyLevel: choices.safetyLevel,
    messageTone: choices.messageTone,
    ...t,
    allowInternalTaskSuggestions: enabled.internalInstructorTasks ? 1 : 0,
    allowInstructorNotificationSuggestions: enabled.internalInstructorTasks ? 1 : 0,
    allowCelebrationSuggestions: enabled.celebrationMessages ? 1 : 0,
    allowGradingReadinessSuggestions: enabled.gradingReadinessReminders ? 1 : 0,
    allowUpgradeSuggestions: enabled.upgradeOpportunityAlerts ? 1 : 0,
    allowPaymentRiskSuggestions: enabled.paymentRiskAlerts ? 1 : 0,
    // Safety: keep live automations + autopilot OFF on setup completion.
    allowLiveWebhookSending: 0,
    autopilotEnabled: 0,
    autopilotMode: "disabled",
    dryRunEnabled: 1,
    setupCompleted: 1,
    setupCompletedAt: new Date().toISOString(),
    setupCompletedBy: userId,
    updatedAt: new Date().toISOString(),
  };

  await db.transaction(async (tx) => {
    const [existing] = await tx.select().from(aiSettings).where(eq(aiSettings.userId, ownerUserId));
    if (existing) {
      await tx.update(aiSettings).set(update).where(eq(aiSettings.userId, ownerUserId));
    } else {
      await tx.insert(aiSettings).values({ userId: ownerUserId, ...update } as any);
    }
    await tx.insert(aiActivityLog).values({
      userId: ownerUserId,
      action: "ai_setup_completed",
      details: JSON.stringify({ mode: choices.mode, safetyLevel: choices.safetyLevel, thresholdPreset: choices.thresholdPreset, messageTone: choices.messageTone, allowedSuggestions: enabled }),
      createdBy: userId,
    } as any);
  });

  // Mirror tone + sensitivity into school preferences (best effort, never blocks setup).
  try {
    await upsertPreferences({
      schoolId: ownerUserId,
      reviewedBy: userId,
      data: { preferredMessageTone: choices.messageTone, sensitivityLevel: choices.safetyLevel } as any,
    });
  } catch {}

  return { setupCompleted: true };
}
