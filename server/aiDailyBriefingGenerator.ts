import { db } from "./db";
import { eq, and, sql, inArray } from "drizzle-orm";
import {
  aiSettings,
  aiStudentScores,
  aiStudentInsights,
  aiActionSuggestions,
  aiAutomationEvents,
  aiDailyBriefings,
  students,
  type AiDailyBriefing,
} from "@shared/schema";

export interface BriefingPriority {
  studentId: string;
  studentName: string;
  insightId: string | null;
  issue: string; // human-readable issue or opportunity
  insightType: string;
  priorityLevel: "low" | "medium" | "high" | "urgent" | string;
  confidenceScore: number;
  recommendedAction: string;
}

export interface BriefingResult {
  briefing: AiDailyBriefing;
  topPriorities: BriefingPriority[];
  recommendedActions: string[];
}

function todayISODate(): string {
  return new Date().toISOString().slice(0, 10);
}

const PRIORITY_RANK: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

function rankPriority(p: string | null | undefined): number {
  return PRIORITY_RANK[String(p || "").toLowerCase()] ?? 99;
}

/**
 * Build a list of top priorities by combining insight priority + risk score.
 * Highest urgency first; ties broken by confidence then by riskLevel red>amber>green.
 */
async function buildTopPriorities(ownerUserId: string): Promise<BriefingPriority[]> {
  const insights = await db
    .select()
    .from(aiStudentInsights)
    .where(and(eq(aiStudentInsights.userId, ownerUserId), sql`${aiStudentInsights.status} IN ('new','approved')`));

  if (insights.length === 0) return [];

  const studentIds = Array.from(new Set(insights.map((i) => i.studentId)));
  const studentRows = studentIds.length
    ? await db
        .select({ id: students.id, firstName: students.firstName, lastName: students.lastName })
        .from(students)
        .where(and(eq(students.userId, ownerUserId), inArray(students.id, studentIds)))
    : [];
  const studentMap = new Map(studentRows.map((s) => [s.id, `${s.firstName} ${s.lastName}`.trim()]));

  const sorted = insights
    .map((i) => ({
      studentId: i.studentId,
      studentName: studentMap.get(i.studentId) || "Unknown student",
      insightId: i.id,
      issue: i.title,
      insightType: i.insightType,
      priorityLevel: i.priority,
      confidenceScore: i.confidenceScore,
      recommendedAction: i.recommendedAction,
    }))
    .sort((a, b) => {
      const r = rankPriority(a.priorityLevel) - rankPriority(b.priorityLevel);
      if (r !== 0) return r;
      return (b.confidenceScore ?? 0) - (a.confidenceScore ?? 0);
    });

  return sorted.slice(0, 5);
}

function buildTemplateSummary(opts: {
  totalStudents: number;
  redRisk: number;
  amberRisk: number;
  upgradeOpportunities: number;
  gradingReady: number;
  celebrations: number;
  topPriority: BriefingPriority | null;
  mode: string;
}): string {
  const { totalStudents, redRisk, amberRisk, upgradeOpportunities, gradingReady, celebrations, topPriority, mode } = opts;
  if (mode === "off") {
    return "Student Pulse is currently turned off. Turn on Watch or Suggest mode to receive a daily briefing.";
  }
  const parts: string[] = [];
  parts.push(`Today, Student Pulse checked ${totalStudents} student${totalStudents === 1 ? "" : "s"}.`);
  const attentionTotal = redRisk + amberRisk;
  if (attentionTotal === 0) {
    parts.push(`No students need urgent attention right now — keep up the great work.`);
  } else {
    parts.push(`${attentionTotal} student${attentionTotal === 1 ? "" : "s"} need attention (${redRisk} red, ${amberRisk} amber).`);
  }
  if (celebrations > 0) {
    parts.push(`${celebrations} student${celebrations === 1 ? " is" : "s are"} showing strong momentum.`);
  }
  if (upgradeOpportunities > 0 || gradingReady > 0) {
    const opps: string[] = [];
    if (gradingReady > 0) opps.push(`${gradingReady} ready for a grading conversation`);
    if (upgradeOpportunities > 0) opps.push(`${upgradeOpportunities} ready for a programme conversation`);
    parts.push(`${opps.join(" and ")}.`);
  }
  if (topPriority) {
    parts.push(`Your highest priority is ${topPriority.studentName} — ${topPriority.issue.toLowerCase()}.`);
  }
  return parts.join(" ");
}

/**
 * Optional OpenAI summary. Best-effort: returns null on missing key/module/error
 * so the caller can fall back to the template.
 */
async function tryOpenAISummary(opts: {
  totalStudents: number;
  redRisk: number;
  amberRisk: number;
  greenCount: number;
  upgradeOpportunities: number;
  gradingReady: number;
  celebrations: number;
  paymentRisk: number;
  topPriorities: BriefingPriority[];
  mode: string;
}): Promise<string | null> {
  if (!process.env.OPENAI_API_KEY) return null;
  try {
    const mod = await import("openai").catch(() => null);
    if (!mod) return null;
    const OpenAI = (mod as any).default || (mod as any).OpenAI;
    if (!OpenAI) return null;
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const sys =
      "You are summarising a martial arts school owner's daily briefing. " +
      "Write 2-3 short sentences in plain, friendly, practical English. " +
      "Do not mention AI, risk scores, or confidence scores. " +
      "Do not make medical claims. Do not pressure or shame anyone. " +
      "Be specific where helpful (use the named top priority).";
    const user = JSON.stringify({
      total_students: opts.totalStudents,
      red_risk: opts.redRisk,
      amber_risk: opts.amberRisk,
      green: opts.greenCount,
      celebrations: opts.celebrations,
      grading_ready: opts.gradingReady,
      upgrade_opportunities: opts.upgradeOpportunities,
      payment_risk: opts.paymentRisk,
      top_priorities: opts.topPriorities.map((p) => ({
        student: p.studentName,
        issue: p.issue,
        priority: p.priorityLevel,
        action: p.recommendedAction,
      })),
    });
    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: sys },
        { role: "user", content: `Briefing data: ${user}\n\nWrite the daily summary.` },
      ],
      max_tokens: 220,
      temperature: 0.6,
    });
    const text = completion?.choices?.[0]?.message?.content?.trim();
    if (!text) return null;
    return enforceBriefingSafety(text);
  } catch {
    return null;
  }
}

function enforceBriefingSafety(text: string): string {
  const banned = [
    /\bAI\b/gi,
    /\bartificial intelligence\b/gi,
    /\brisk score\b/gi,
    /\bconfidence score\b/gi,
    /\bguaranteed?\b/gi,
    /\bdiagnosed?\b/gi,
    /\bcured?\b/gi,
  ];
  let out = text;
  for (const re of banned) out = out.replace(re, "");
  return out.replace(/\s{2,}/g, " ").trim();
}

/**
 * Generate (or refresh) today's briefing for a school owner.
 * Performs an UPSERT keyed on (schoolId, briefingDate).
 */
export async function generateDailyBriefing(opts: {
  ownerUserId: string;
  generatedBy?: string | null;
}): Promise<BriefingResult> {
  const { ownerUserId } = opts;
  const briefingDate = todayISODate();

  const [settings] = await db.select().from(aiSettings).where(eq(aiSettings.userId, ownerUserId));
  const mode = settings?.mode || "off";

  // Aggregate counts
  const allScores = await db.select().from(aiStudentScores).where(eq(aiStudentScores.userId, ownerUserId));
  const totalStudentsChecked = allScores.length;
  const redRiskCount = allScores.filter((s) => s.riskLevel === "red").length;
  const amberRiskCount = allScores.filter((s) => s.riskLevel === "amber").length;
  const greenCount = allScores.filter((s) => s.riskLevel === "green").length;

  const insights = await db
    .select({ insightType: aiStudentInsights.insightType })
    .from(aiStudentInsights)
    .where(and(eq(aiStudentInsights.userId, ownerUserId), sql`${aiStudentInsights.status} IN ('new','approved')`));
  const countBy = (t: string) => insights.filter((i) => i.insightType === t).length;
  const missedClassWarnings = countBy("missed_class_warning");
  const attendanceRiskAlerts = countBy("attendance_risk");
  const upgradeOpportunities = countBy("upgrade_opportunity");
  const gradingReadyStudents = countBy("grading_ready");
  const celebrationMoments = countBy("celebration_moment");
  const paymentRiskAlerts = countBy("payment_risk");
  const parentEngagementAlerts = countBy("parent_engagement_needed");

  const automationRows = await db
    .select({ status: aiAutomationEvents.status })
    .from(aiAutomationEvents)
    .where(eq(aiAutomationEvents.schoolId, ownerUserId));
  const automationEventsAwaiting = automationRows.filter((r) => r.status === "draft" || r.status === "pending_approval").length;
  const failedEventsCount = automationRows.filter((r) => r.status === "failed").length;

  const suggRows = await db
    .select({ messageStatus: aiActionSuggestions.messageStatus })
    .from(aiActionSuggestions)
    .where(eq(aiActionSuggestions.userId, ownerUserId));
  const suggestionsAwaitingApproval = suggRows.filter((r) => r.messageStatus === "draft" || r.messageStatus === "edited").length;

  const topPriorities = await buildTopPriorities(ownerUserId);

  // Recommended actions: take the unique set from top priorities, capped at 5.
  const recommendedActionsSet = new Set<string>();
  for (const p of topPriorities) {
    if (p.recommendedAction && p.recommendedAction.trim()) recommendedActionsSet.add(p.recommendedAction.trim());
    if (recommendedActionsSet.size >= 5) break;
  }
  const recommendedActions = Array.from(recommendedActionsSet);

  // Summary
  let summaryGenerator: "template" | "openai" = "template";
  let summaryText = buildTemplateSummary({
    totalStudents: totalStudentsChecked,
    redRisk: redRiskCount,
    amberRisk: amberRiskCount,
    upgradeOpportunities,
    gradingReady: gradingReadyStudents,
    celebrations: celebrationMoments,
    topPriority: topPriorities[0] || null,
    mode,
  });
  if (mode !== "off" && process.env.OPENAI_API_KEY) {
    const aiSummary = await tryOpenAISummary({
      totalStudents: totalStudentsChecked,
      redRisk: redRiskCount,
      amberRisk: amberRiskCount,
      greenCount,
      upgradeOpportunities,
      gradingReady: gradingReadyStudents,
      celebrations: celebrationMoments,
      paymentRisk: paymentRiskAlerts,
      topPriorities,
      mode,
    });
    if (aiSummary) {
      summaryText = aiSummary;
      summaryGenerator = "openai";
    }
  }

  const values = {
    schoolId: ownerUserId,
    briefingDate,
    totalStudentsChecked,
    redRiskCount,
    amberRiskCount,
    greenCount,
    missedClassWarnings,
    attendanceRiskAlerts,
    upgradeOpportunities,
    gradingReadyStudents,
    celebrationMoments,
    paymentRiskAlerts,
    parentEngagementAlerts,
    automationEventsAwaiting,
    failedEventsCount,
    suggestionsAwaitingApproval,
    summaryText: enforceBriefingSafety(summaryText),
    summaryGenerator,
    topPrioritiesJson: JSON.stringify(topPriorities),
    recommendedActionsJson: JSON.stringify(recommendedActions),
    mode,
    generatedBy: opts.generatedBy || null,
    updatedAt: new Date().toISOString(),
  };

  const [briefing] = await db
    .insert(aiDailyBriefings)
    .values(values)
    .onConflictDoUpdate({
      target: [aiDailyBriefings.schoolId, aiDailyBriefings.briefingDate],
      set: values,
    })
    .returning();

  return { briefing, topPriorities, recommendedActions };
}

export function parseBriefingPriorities(b: AiDailyBriefing | null | undefined): BriefingPriority[] {
  if (!b?.topPrioritiesJson) return [];
  try { return JSON.parse(b.topPrioritiesJson); } catch { return []; }
}
export function parseBriefingActions(b: AiDailyBriefing | null | undefined): string[] {
  if (!b?.recommendedActionsJson) return [];
  try { return JSON.parse(b.recommendedActionsJson); } catch { return []; }
}
