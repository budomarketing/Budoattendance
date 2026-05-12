import { db } from "./db";
import { and, eq, sql, gte } from "drizzle-orm";
import {
  aiActionSuggestions,
  aiOutcomeTracking,
  aiStudentInsights,
  aiAutomationEvents,
  aiWebhookLogs,
  aiSettings,
  aiAutopilotReadiness,
  aiActivityLog,
} from "@shared/schema";

export type ReadinessLevel = "not_ready" | "testing" | "nearly_ready" | "ready_for_limited_autopilot";

export interface ReadinessResult {
  schoolId: string;
  readinessScore: number;
  readinessLevel: ReadinessLevel;
  approvedActionsCount: number;
  editedActionsCount: number;
  rejectedActionsCount: number;
  successfulOutcomesCount: number;
  failedOutcomesCount: number;
  averageConfidenceScore: number;
  automationErrorCount: number;
  webhookSuccessRate: number;
  ownerTrustScore: number;
  recommendedNextStep: string;
  summary: string;
  whatWorking: string[];
  whatNeedsImprovement: string[];
  generatedBy: "template" | "openai";
  calculatedAt: string;
}

function levelFromScore(score: number, hasMinData: boolean): ReadinessLevel {
  if (!hasMinData) return "testing";
  if (score >= 80) return "ready_for_limited_autopilot";
  if (score >= 60) return "nearly_ready";
  if (score >= 40) return "testing";
  return "not_ready";
}

function recommendationFor(level: ReadinessLevel): string {
  switch (level) {
    case "not_ready": return "Keep using Suggest Mode. Review rejected actions and adjust thresholds.";
    case "testing": return "Continue approving or rejecting suggestions so Student Pulse AI can learn your school's preferences.";
    case "nearly_ready": return "Consider allowing limited automation for low-risk actions such as celebration messages or internal task creation.";
    case "ready_for_limited_autopilot": return "Your school may be ready to test limited autopilot for safe workflows.";
  }
}

async function maybeEnrich(summary: string, level: ReadinessLevel): Promise<{ summary: string; generatedBy: "template" | "openai" }> {
  if (!process.env.OPENAI_API_KEY) return { summary, generatedBy: "template" };
  try {
    const mod: any = await import("openai");
    const OpenAI = mod.default || mod.OpenAI;
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const r = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{
        role: "user",
        content: `Rewrite the following autopilot readiness summary in plain English for a martial arts school owner. Be factual, ≤2 sentences. Never use "AI", "guarantee", or "risk score". Readiness level: ${level}. Original: ${summary}`,
      }],
      max_tokens: 160,
    });
    const txt = r.choices?.[0]?.message?.content?.trim() || "";
    const safe = txt.replace(/\b(AI|guarantee[d]?|risk score|confidence score|medical)\b/gi, "").trim();
    return { summary: safe || summary, generatedBy: "openai" };
  } catch {
    return { summary, generatedBy: "template" };
  }
}

export async function calculateReadinessForOwner(schoolId: string): Promise<ReadinessResult> {
  // 1. Action suggestions counts
  const sugRows = await db
    .select({ status: aiActionSuggestions.approvalStatus, c: sql<number>`count(*)::int` })
    .from(aiActionSuggestions)
    .where(eq(aiActionSuggestions.userId, schoolId))
    .groupBy(aiActionSuggestions.approvalStatus);
  let approved = 0, edited = 0, rejected = 0, pending = 0;
  for (const r of sugRows) {
    if (r.status === "approved") approved = r.c;
    else if (r.status === "edited") edited = r.c;
    else if (r.status === "rejected") rejected = r.c;
    else if (r.status === "pending") pending = r.c;
  }

  // 2. Outcomes
  const outRows = await db
    .select({ score: aiOutcomeTracking.outcomeScore })
    .from(aiOutcomeTracking)
    .where(eq(aiOutcomeTracking.schoolId, schoolId));
  let successful = 0, failed = 0;
  for (const o of outRows) {
    const s = o.score || 0;
    if (s > 0) successful++;
    else if (s < 0) failed++;
  }

  // 3. Avg confidence over recent insights
  const [confRow] = await db
    .select({ avg: sql<number>`coalesce(avg(${aiStudentInsights.confidenceScore}),0)::int` })
    .from(aiStudentInsights)
    .where(eq(aiStudentInsights.userId, schoolId));
  const avgConfidence = Number(confRow?.avg || 0);

  // 4. Webhook stats
  const webhookRows = await db
    .select({ success: aiWebhookLogs.success, c: sql<number>`count(*)::int` })
    .from(aiWebhookLogs)
    .where(eq(aiWebhookLogs.schoolId, schoolId))
    .groupBy(aiWebhookLogs.success);
  let webhookSuccess = 0, webhookTotal = 0;
  for (const r of webhookRows) {
    webhookTotal += r.c;
    if (r.success === 1) webhookSuccess += r.c;
  }
  const webhookSuccessRate = webhookTotal === 0 ? 0 : Math.round((webhookSuccess / webhookTotal) * 100);

  // 5. Automation errors
  const [autoErrRow] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(aiAutomationEvents)
    .where(and(eq(aiAutomationEvents.schoolId, schoolId), sql`${aiAutomationEvents.status} IN ('failed','live_failed')`));
  const automationErrorCount = Number(autoErrRow?.c || 0);

  // 6. Owner trust = blend of strict approval rate + low edit rate
  const totalReviewed = approved + edited + rejected;
  const approvalRate = totalReviewed === 0 ? 0 : approved / totalReviewed;
  const editRate = totalReviewed === 0 ? 0 : edited / totalReviewed;
  const ownerTrustScore = Math.round((approvalRate * 70) + ((1 - editRate) * 30));

  // 7. Score
  let score = 0;
  const working: string[] = [];
  const improve: string[] = [];

  if (webhookTotal >= 3 && webhookSuccessRate >= 95) { score += 20; working.push("Webhook delivery is highly reliable."); }
  else if (webhookTotal >= 3 && webhookSuccessRate < 80) { score -= 20; improve.push("Webhook deliveries are failing too often — check provider connections."); }

  if (successful + failed >= 5 && successful > failed) { score += 20; working.push("Successful outcomes are outpacing failed ones."); }
  else if (successful + failed >= 5 && failed >= successful) { improve.push("Intervention outcomes need more wins before automation is safe."); }

  if (totalReviewed >= 10 && approvalRate >= 0.7) { score += 15; working.push("You approve most suggestions — strong signal of trust."); }
  else if (totalReviewed >= 10 && approvalRate < 0.5) { improve.push("Approval rate is below 50% — review suggestion quality before automating."); }

  if (avgConfidence >= 80) { score += 15; working.push("Average insight confidence is high."); }
  else if (avgConfidence > 0 && avgConfidence < 60) { improve.push("Insight confidence is low — fine-tune your AI thresholds."); }

  const rejectionRate = totalReviewed === 0 ? 0 : rejected / totalReviewed;
  if (totalReviewed >= 5 && rejectionRate < 0.15) { score += 10; working.push("Suggestion rejection rate is low."); }
  else if (totalReviewed >= 5 && rejectionRate > 0.3) { score -= 20; improve.push("Suggestion rejection rate is above 30%."); }

  if (totalReviewed >= 5 && editRate < 0.2) { score += 10; working.push("You rarely need to edit AI messages."); }
  else if (totalReviewed >= 5 && editRate > 0.4) { improve.push("You're editing many AI-drafted messages — tone may need tuning."); }

  if (automationErrorCount === 0 && webhookTotal >= 3) { score += 5; working.push("No automation errors recorded."); }
  else if (automationErrorCount >= 5) { score -= 10; improve.push(`${automationErrorCount} automation events have failed.`); }

  // Minimum data rule
  const hasMinData = totalReviewed >= 20;
  if (!hasMinData) {
    score -= 15;
    improve.push("Not enough usage data yet — keep approving or rejecting suggestions.");
  }

  score = Math.max(0, Math.min(100, score));
  const level = levelFromScore(score, hasMinData);
  let summary = hasMinData
    ? `Readiness is ${score}% (${level.replace(/_/g, " ")}). ${working[0] || ""} ${improve[0] || ""}`.trim()
    : "More usage data is needed before autopilot can be recommended.";
  const recommended = recommendationFor(level);

  const enriched = await maybeEnrich(summary, level);
  summary = enriched.summary;

  const result: ReadinessResult = {
    schoolId,
    readinessScore: score,
    readinessLevel: level,
    approvedActionsCount: approved,
    editedActionsCount: edited,
    rejectedActionsCount: rejected,
    successfulOutcomesCount: successful,
    failedOutcomesCount: failed,
    averageConfidenceScore: avgConfidence,
    automationErrorCount,
    webhookSuccessRate,
    ownerTrustScore,
    recommendedNextStep: recommended,
    summary,
    whatWorking: working.slice(0, 6),
    whatNeedsImprovement: improve.slice(0, 6),
    generatedBy: enriched.generatedBy,
    calculatedAt: new Date().toISOString(),
  };

  // Upsert
  const [existing] = await db.select().from(aiAutopilotReadiness).where(eq(aiAutopilotReadiness.schoolId, schoolId));
  const payload = {
    schoolId,
    readinessScore: result.readinessScore,
    readinessLevel: result.readinessLevel,
    approvedActionsCount: result.approvedActionsCount,
    editedActionsCount: result.editedActionsCount,
    rejectedActionsCount: result.rejectedActionsCount,
    successfulOutcomesCount: result.successfulOutcomesCount,
    failedOutcomesCount: result.failedOutcomesCount,
    averageConfidenceScore: result.averageConfidenceScore,
    automationErrorCount: result.automationErrorCount,
    webhookSuccessRate: result.webhookSuccessRate,
    ownerTrustScore: result.ownerTrustScore,
    recommendedNextStep: result.recommendedNextStep,
    summary: result.summary,
    whatWorkingJson: JSON.stringify(result.whatWorking),
    whatNeedsImprovementJson: JSON.stringify(result.whatNeedsImprovement),
    generatedBy: result.generatedBy,
    calculatedAt: result.calculatedAt,
    updatedAt: result.calculatedAt,
  };
  if (existing) {
    await db.update(aiAutopilotReadiness).set(payload).where(eq(aiAutopilotReadiness.schoolId, schoolId));
  } else {
    try { await db.insert(aiAutopilotReadiness).values(payload); }
    catch { await db.update(aiAutopilotReadiness).set(payload).where(eq(aiAutopilotReadiness.schoolId, schoolId)); }
  }

  try {
    await db.insert(aiActivityLog).values({
      userId: schoolId,
      action: "autopilot_readiness_calculated",
      details: JSON.stringify({ score: result.readinessScore, level: result.readinessLevel }),
      createdBy: null,
    } as any);
  } catch {}

  return result;
}

export async function getReadinessForOwner(schoolId: string): Promise<ReadinessResult | null> {
  const [row] = await db.select().from(aiAutopilotReadiness).where(eq(aiAutopilotReadiness.schoolId, schoolId));
  if (!row) return null;
  let working: string[] = [];
  let improve: string[] = [];
  try { working = row.whatWorkingJson ? JSON.parse(row.whatWorkingJson) : []; } catch {}
  try { improve = row.whatNeedsImprovementJson ? JSON.parse(row.whatNeedsImprovementJson) : []; } catch {}
  return {
    schoolId: row.schoolId,
    readinessScore: row.readinessScore,
    readinessLevel: row.readinessLevel as ReadinessLevel,
    approvedActionsCount: row.approvedActionsCount,
    editedActionsCount: row.editedActionsCount,
    rejectedActionsCount: row.rejectedActionsCount,
    successfulOutcomesCount: row.successfulOutcomesCount,
    failedOutcomesCount: row.failedOutcomesCount,
    averageConfidenceScore: row.averageConfidenceScore,
    automationErrorCount: row.automationErrorCount,
    webhookSuccessRate: row.webhookSuccessRate,
    ownerTrustScore: row.ownerTrustScore,
    recommendedNextStep: row.recommendedNextStep || recommendationFor(row.readinessLevel as ReadinessLevel),
    summary: row.summary || "",
    whatWorking: working,
    whatNeedsImprovement: improve,
    generatedBy: (row.generatedBy as any) || "template",
    calculatedAt: row.calculatedAt || new Date().toISOString(),
  };
}

export const LOW_RISK_AUTOMATION_CATEGORIES = [
  "Celebration messages",
  "Internal instructor tasks",
  "Grading review reminders",
  "Attendance encouragement messages",
];

export const HIGHER_RISK_AUTOMATION_CATEGORIES = [
  "Payment messages",
  "Dropout recovery",
  "Upgrade conversations",
  "Parent disengagement messages",
];
