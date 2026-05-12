import { db } from "./db";
import { and, eq, sql, gte, desc, inArray } from "drizzle-orm";
import {
  aiSettings,
  aiAutopilotLogs,
  aiAutopilotReadiness,
  aiAutomationEvents,
  aiActionSuggestions,
  aiStudentInsights,
  aiStudentScores,
  aiOutcomeTracking,
  aiWebhookLogs,
  aiActivityLog,
} from "@shared/schema";

export const DEFAULT_ALLOWED_AUTOPILOT_EVENT_TYPES = [
  "celebration_moment",
  "grading_ready",
  "missed_class_warning_low_risk",
  "instructor_follow_up_task",
];

export const PERMANENTLY_DISALLOWED_EVENT_TYPES = [
  "payment_risk",
  "attendance_risk_high",
  "likely_dropout",
  "upgrade_opportunity",
  "parent_disengaged",
];

export type AutopilotDecision = "approved" | "blocked" | "manual_review_required";

export interface AutopilotEvaluation {
  decision: AutopilotDecision;
  reason: string;
  eventId: string;
  eventType: string;
  confidenceScore: number;
  readinessLevel: string;
  studentId: string | null;
}

async function getSettings(schoolId: string) {
  const [s] = await db.select().from(aiSettings).where(eq(aiSettings.userId, schoolId));
  return s;
}

async function getReadiness(schoolId: string) {
  const [r] = await db.select().from(aiAutopilotReadiness).where(eq(aiAutopilotReadiness.schoolId, schoolId));
  return r;
}

function parseAllowedTypes(json: string | null | undefined): string[] {
  if (!json) return DEFAULT_ALLOWED_AUTOPILOT_EVENT_TYPES;
  try {
    const arr = JSON.parse(json);
    return Array.isArray(arr) && arr.length > 0 ? arr.filter((t) => typeof t === "string") : DEFAULT_ALLOWED_AUTOPILOT_EVENT_TYPES;
  } catch {
    return DEFAULT_ALLOWED_AUTOPILOT_EVENT_TYPES;
  }
}

async function todaySentCount(schoolId: string): Promise<number> {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  const [row] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(aiAutopilotLogs)
    .where(and(eq(aiAutopilotLogs.schoolId, schoolId), eq(aiAutopilotLogs.webhookSent, 1), gte(aiAutopilotLogs.createdAt, since.toISOString())));
  return Number(row?.c || 0);
}

export async function evaluateAutopilotEligibility(params: { schoolId: string; eventId: string }): Promise<AutopilotEvaluation> {
  const { schoolId, eventId } = params;
  const [event] = await db.select().from(aiAutomationEvents).where(and(eq(aiAutomationEvents.id, eventId), eq(aiAutomationEvents.schoolId, schoolId)));
  const base = (decision: AutopilotDecision, reason: string, ev?: any, conf = 0) => ({
    decision,
    reason,
    eventId,
    eventType: ev?.eventType || event?.eventType || "unknown",
    confidenceScore: conf,
    readinessLevel: "unknown",
    studentId: ev?.studentId || event?.studentId || null,
  });
  if (!event) return base("blocked", "Event not found.");

  const settings = await getSettings(schoolId);
  if (!settings) return base("blocked", "AI settings not configured.", event);
  if (settings.mode !== "suggest") return base("blocked", "School AI mode is not in Suggest. Autopilot only runs in Suggest mode.", event);
  if (!settings.autopilotEnabled || settings.autopilotMode !== "limited") return base("blocked", "Autopilot is disabled.", event);
  if (settings.autopilotPaused) return base("blocked", `Autopilot is paused: ${settings.autopilotPausedReason || "safety pause"}`, event);

  if (PERMANENTLY_DISALLOWED_EVENT_TYPES.includes(event.eventType)) {
    return base("blocked", "Event type is never permitted on autopilot.", event);
  }
  const allowed = parseAllowedTypes(settings.autopilotAllowedEventTypesJson);
  if (!allowed.includes(event.eventType)) {
    return base("blocked", "Event type is not in the school's allowed autopilot list.", event);
  }
  if (["sent", "test_sent", "cancelled"].includes(event.status)) {
    return base("blocked", "Event has already been processed.", event);
  }

  // Confidence + priority + insight type
  let confidence = 0;
  let priority = "medium";
  let insightType = event.eventType;
  if (event.actionSuggestionId) {
    const [sug] = await db.select().from(aiActionSuggestions).where(and(eq(aiActionSuggestions.id, event.actionSuggestionId), eq(aiActionSuggestions.userId, schoolId)));
    if (sug?.insightId) {
      const [ins] = await db.select().from(aiStudentInsights).where(and(eq(aiStudentInsights.id, sug.insightId), eq(aiStudentInsights.userId, schoolId)));
      if (ins) {
        confidence = ins.confidenceScore || 0;
        priority = ins.priority;
        insightType = ins.insightType;
      }
    }
  } else if (event.insightId) {
    const [ins] = await db.select().from(aiStudentInsights).where(and(eq(aiStudentInsights.id, event.insightId), eq(aiStudentInsights.userId, schoolId)));
    if (ins) {
      confidence = ins.confidenceScore || 0;
      priority = ins.priority;
      insightType = ins.insightType;
    }
  }

  const evalBase = (decision: AutopilotDecision, reason: string) => ({
    decision, reason, eventId, eventType: event.eventType, confidenceScore: confidence, readinessLevel: "unknown", studentId: event.studentId,
  });

  if (PERMANENTLY_DISALLOWED_EVENT_TYPES.includes(insightType)) {
    return evalBase("blocked", "Linked insight type is never permitted on autopilot.");
  }
  if (confidence < (settings.autopilotMinimumConfidence ?? 85)) {
    return evalBase("blocked", `Confidence ${confidence}% is below threshold ${settings.autopilotMinimumConfidence}%.`);
  }
  if (settings.autopilotRequireManualReviewForHighPriority && (priority === "high" || priority === "urgent")) {
    return evalBase("manual_review_required", "Requires manual review because priority is high.");
  }

  // Readiness
  const readiness = await getReadiness(schoolId);
  const level = readiness?.readinessLevel || "not_ready";
  const evalWithLevel = (decision: AutopilotDecision, reason: string) => ({
    decision, reason, eventId, eventType: event.eventType, confidenceScore: confidence, readinessLevel: level, studentId: event.studentId,
  });
  if (level !== "ready_for_limited_autopilot") {
    return evalWithLevel("blocked", `Readiness level is "${level}". Autopilot needs "ready_for_limited_autopilot".`);
  }

  // Student safety: no red risk, no payment risk
  if (event.studentId) {
    const [score] = await db.select().from(aiStudentScores).where(and(eq(aiStudentScores.userId, schoolId), eq(aiStudentScores.studentId, event.studentId)));
    if (score?.riskLevel === "red") {
      return evalWithLevel("blocked", "Student is currently red-risk.");
    }
    // Check unresolved negative outcome
    const negOutcomes = await db.select().from(aiOutcomeTracking).where(and(eq(aiOutcomeTracking.schoolId, schoolId), eq(aiOutcomeTracking.studentId, event.studentId)));
    const hasUnresolvedNeg = negOutcomes.some((o) => (o.outcomeScore || 0) < 0);
    if (hasUnresolvedNeg) {
      return evalWithLevel("blocked", "Student has an unresolved negative outcome.");
    }
    // Check active payment risk insight (any open/active status)
    const [payRisk] = await db.select().from(aiStudentInsights).where(and(eq(aiStudentInsights.userId, schoolId), eq(aiStudentInsights.studentId, event.studentId), eq(aiStudentInsights.insightType, "payment_risk"), inArray(aiStudentInsights.status, ["new", "approved"])));
    if (payRisk) {
      return evalWithLevel("blocked", "Student has an active payment risk insight.");
    }
  }

  // Webhook failure check (always enforced as part of mandatory eligibility)
  const [failRow] = await db.select({ c: sql<number>`count(*)::int` }).from(aiWebhookLogs).where(and(eq(aiWebhookLogs.schoolId, schoolId), eq(aiWebhookLogs.success, 0), gte(aiWebhookLogs.sentAt, new Date(Date.now() - 24 * 3600 * 1000).toISOString())));
  if (Number(failRow?.c || 0) >= (settings.autopilotFailureThreshold ?? 3)) {
    return evalWithLevel("blocked", "Recent webhook failures exceed safety threshold.");
  }

  // Daily limit
  const sentToday = await todaySentCount(schoolId);
  if (sentToday >= (settings.autopilotDailySendLimit ?? 5)) {
    return { decision: "manual_review_required", reason: "Daily autopilot limit reached — moved to manual review.", eventId, eventType: event.eventType, confidenceScore: confidence, readinessLevel: level, studentId: event.studentId };
  }

  return { decision: "approved", reason: "Eligible for limited autopilot.", eventId, eventType: event.eventType, confidenceScore: confidence, readinessLevel: level, studentId: event.studentId };
}

async function logDecision(schoolId: string, e: AutopilotEvaluation, decidedBy: "autopilot" | "manual_override", webhookSent = false) {
  try {
    await db.insert(aiAutopilotLogs).values({
      schoolId,
      automationEventId: e.eventId,
      studentId: e.studentId,
      eventType: e.eventType,
      autopilotDecision: e.decision,
      reason: e.reason,
      confidenceScore: e.confidenceScore,
      readinessLevel: e.readinessLevel,
      webhookSent: webhookSent ? 1 : 0,
      decidedBy,
    });
  } catch {}
}

export async function checkAndApplySafetyPause(schoolId: string): Promise<{ paused: boolean; reason?: string }> {
  const settings = await getSettings(schoolId);
  if (!settings || !settings.autopilotPauseOnFailures) return { paused: !!settings?.autopilotPaused };
  if (settings.autopilotPaused) return { paused: true, reason: settings.autopilotPausedReason || undefined };

  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const [failRow] = await db.select({ c: sql<number>`count(*)::int` }).from(aiWebhookLogs).where(and(eq(aiWebhookLogs.schoolId, schoolId), eq(aiWebhookLogs.success, 0), gte(aiWebhookLogs.sentAt, since)));
  const failures = Number(failRow?.c || 0);
  const threshold = settings.autopilotFailureThreshold ?? 3;
  if (failures >= threshold) {
    const reason = `Webhook failures (${failures}) exceeded safety threshold (${threshold}).`;
    await db.update(aiSettings).set({ autopilotPaused: 1, autopilotPausedReason: reason, autopilotPausedAt: new Date().toISOString() } as any).where(eq(aiSettings.userId, schoolId));
    try {
      await db.insert(aiActivityLog).values({ userId: schoolId, action: "autopilot_paused", details: JSON.stringify({ reason, failures, threshold }), createdBy: null } as any);
    } catch {}
    return { paused: true, reason };
  }
  return { paused: false };
}

export async function resumeAutopilot(schoolId: string, userId: string | null) {
  await db.update(aiSettings).set({ autopilotPaused: 0, autopilotPausedReason: null, autopilotPausedAt: null } as any).where(eq(aiSettings.userId, schoolId));
  try {
    await db.insert(aiActivityLog).values({ userId: schoolId, action: "autopilot_resumed", details: JSON.stringify({ by: userId }), createdBy: userId } as any);
  } catch {}
}

export async function evaluateAndLogQueue(schoolId: string): Promise<{ approved: number; blocked: number; manual_review_required: number; evaluations: AutopilotEvaluation[] }> {
  await checkAndApplySafetyPause(schoolId);
  const events = await db.select().from(aiAutomationEvents).where(and(eq(aiAutomationEvents.schoolId, schoolId), inArray(aiAutomationEvents.status, ["draft", "queued", "ready_to_send"])));
  const out: AutopilotEvaluation[] = [];
  let approved = 0, blocked = 0, manual = 0;
  for (const ev of events) {
    const e = await evaluateAutopilotEligibility({ schoolId, eventId: ev.id });
    out.push(e);
    if (e.decision === "approved") approved++;
    else if (e.decision === "blocked") blocked++;
    else manual++;
    await logDecision(schoolId, e, "autopilot", false);
  }
  return { approved, blocked, manual_review_required: manual, evaluations: out };
}

export async function getAutopilotQueue(schoolId: string) {
  await checkAndApplySafetyPause(schoolId);
  const settings = await getSettings(schoolId);
  const readiness = await getReadiness(schoolId);
  const sentToday = await todaySentCount(schoolId);

  // Get recent logs (last 100)
  const recentLogs = await db.select().from(aiAutopilotLogs).where(eq(aiAutopilotLogs.schoolId, schoolId)).orderBy(desc(aiAutopilotLogs.createdAt)).limit(100);

  // Group by decision (most recent decision per event)
  const seen = new Set<string>();
  const eligible: any[] = [];
  const blocked: any[] = [];
  const manualReview: any[] = [];
  const recentSends: any[] = [];
  for (const log of recentLogs) {
    if (log.webhookSent === 1) recentSends.push(log);
    const key = log.automationEventId || log.id;
    if (seen.has(key)) continue;
    seen.add(key);
    if (log.autopilotDecision === "approved" && log.webhookSent === 0) eligible.push(log);
    else if (log.autopilotDecision === "blocked") blocked.push(log);
    else if (log.autopilotDecision === "manual_review_required") manualReview.push(log);
  }

  // Success rate
  const sendsCount = recentSends.length;
  const successCount = recentSends.filter((s) => s.webhookSent === 1).length;
  const successRate = sendsCount === 0 ? 0 : Math.round((successCount / sendsCount) * 100);

  // Recommendations (template-based)
  const recommendations: string[] = [];
  if (settings?.autopilotPaused) recommendations.push("Autopilot is paused. Review the reason and resume only when failures are resolved.");
  if (readiness && readiness.readinessLevel !== "ready_for_limited_autopilot") recommendations.push("Readiness is not yet at 'ready for limited autopilot' — keep using Suggest mode.");
  if (eligible.length > 0) recommendations.push(`Your celebration / low-risk workflows have ${eligible.length} event(s) eligible for autopilot.`);
  if (manualReview.length > 0) recommendations.push("Some events were routed to manual review — review them before sending.");
  if (sendsCount > 0 && successRate < 80) recommendations.push("Webhook failures suggest automation should remain limited.");

  return {
    enabled: !!settings?.autopilotEnabled,
    mode: settings?.autopilotMode || "disabled",
    paused: !!settings?.autopilotPaused,
    pausedReason: settings?.autopilotPausedReason || null,
    sentToday,
    dailyLimit: settings?.autopilotDailySendLimit ?? 5,
    successRate,
    failures: sendsCount - successCount,
    readinessLevel: readiness?.readinessLevel || "not_ready",
    eligible,
    blocked,
    manualReview,
    recentSends: recentSends.slice(0, 20),
    recommendations,
  };
}

export async function manualOverride(params: { schoolId: string; eventId: string; userId: string | null; action: "approve" | "send" }) {
  const { schoolId, eventId, userId, action } = params;
  const [event] = await db.select().from(aiAutomationEvents).where(and(eq(aiAutomationEvents.id, eventId), eq(aiAutomationEvents.schoolId, schoolId)));
  if (!event) throw new Error("Event not found");
  const newStatus = action === "send" ? "ready_to_send" : "ready_to_send";
  await db.update(aiAutomationEvents).set({ status: newStatus, updatedAt: new Date().toISOString() } as any).where(eq(aiAutomationEvents.id, eventId));
  await logDecision(schoolId, {
    decision: "approved", reason: `Manually overridden by owner — ${action}`, eventId, eventType: event.eventType, confidenceScore: 0, readinessLevel: "manual_override", studentId: event.studentId,
  }, "manual_override", false);
  try {
    await db.insert(aiActivityLog).values({ userId: schoolId, action: "autopilot_manual_override", details: JSON.stringify({ eventId, action }), createdBy: userId } as any);
  } catch {}
  return { ok: true, message: "Student Pulse AI recommends manual review — action recorded." };
}
