import { db } from "./db";
import { and, eq, sql, gte, desc, inArray } from "drizzle-orm";
import {
  aiQualityReviews,
  aiActivityLog,
  aiActionSuggestions,
  aiStudentInsights,
  aiWebhookLogs,
  aiAutopilotLogs,
  aiSettings,
  type InsertAiQualityReview,
} from "@shared/schema";

export const REVIEW_TYPES = ["message_quality", "false_positive", "false_negative", "automation_safety", "owner_feedback", "outcome_mismatch"] as const;
export const RATINGS = ["excellent", "good", "needs_review", "poor"] as const;
export const ISSUE_CATEGORIES = ["too_many_alerts", "weak_message", "wrong_tone", "unnecessary_action", "missed_risk", "wrong_priority", "unsafe_automation", "poor_timing", "irrelevant_recommendation"] as const;

export type SafetyStatus = "healthy" | "needs_review" | "caution" | "paused";

export async function createQualityReview(params: {
  schoolId: string;
  reviewedBy: string | null;
  data: Partial<InsertAiQualityReview>;
}): Promise<{ id: string }> {
  const { schoolId, reviewedBy, data } = params;
  if (!data.reviewType || !REVIEW_TYPES.includes(data.reviewType as any)) {
    throw new Error("Invalid review type");
  }
  if (data.rating && !RATINGS.includes(data.rating as any)) throw new Error("Invalid rating");
  if (data.issueCategory && !ISSUE_CATEGORIES.includes(data.issueCategory as any)) throw new Error("Invalid issue category");

  const action = data.reviewType === "false_positive" ? "quality_false_positive_marked"
    : data.reviewType === "false_negative" ? "quality_false_negative_reported"
    : "quality_review_submitted";

  const id = await db.transaction(async (tx) => {
    const [row] = await tx.insert(aiQualityReviews).values({
      schoolId,
      studentId: data.studentId || null,
      relatedInsightId: data.relatedInsightId || null,
      relatedActionSuggestionId: data.relatedActionSuggestionId || null,
      relatedMessageVersionId: data.relatedMessageVersionId || null,
      relatedAutomationEventId: data.relatedAutomationEventId || null,
      reviewType: data.reviewType,
      rating: data.rating || null,
      issueCategory: data.issueCategory || null,
      ownerFeedback: data.ownerFeedback || null,
      improvementSuggestion: data.improvementSuggestion || null,
      reviewedBy: reviewedBy || null,
      reviewedAt: new Date().toISOString(),
    } as any).returning({ id: aiQualityReviews.id });

    await tx.insert(aiActivityLog).values({
      userId: schoolId,
      action,
      details: JSON.stringify({ reviewId: row.id, reviewType: data.reviewType, rating: data.rating, issueCategory: data.issueCategory, studentId: data.studentId || null }),
      createdBy: reviewedBy,
    } as any);

    return row.id;
  });

  return { id };
}

export async function getQualityDashboard(schoolId: string) {
  const since30 = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
  const since7 = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();

  const reviews = await db.select().from(aiQualityReviews).where(and(eq(aiQualityReviews.schoolId, schoolId), gte(aiQualityReviews.createdAt, since30)));
  const suggestions = await db.select().from(aiActionSuggestions).where(and(eq(aiActionSuggestions.userId, schoolId), gte(aiActionSuggestions.createdAt, since30)));
  const insights = await db.select().from(aiStudentInsights).where(and(eq(aiStudentInsights.userId, schoolId), gte(aiStudentInsights.createdAt, since7)));
  const webhookFails = await db.select({ c: sql<number>`count(*)::int` }).from(aiWebhookLogs).where(and(eq(aiWebhookLogs.schoolId, schoolId), eq(aiWebhookLogs.success, 0), gte(aiWebhookLogs.sentAt, since7)));
  const webhookTotal = await db.select({ c: sql<number>`count(*)::int` }).from(aiWebhookLogs).where(and(eq(aiWebhookLogs.schoolId, schoolId), gte(aiWebhookLogs.sentAt, since7)));
  const autopilotBlocked = await db.select({ c: sql<number>`count(*)::int` }).from(aiAutopilotLogs).where(and(eq(aiAutopilotLogs.schoolId, schoolId), eq(aiAutopilotLogs.autopilotDecision, "blocked"), gte(aiAutopilotLogs.createdAt, since7)));
  const [settings] = await db.select().from(aiSettings).where(eq(aiSettings.userId, schoolId));

  // Stats
  const helpful = reviews.filter((r) => r.rating === "excellent" || r.rating === "good").length;
  const notHelpful = reviews.filter((r) => r.rating === "needs_review" || r.rating === "poor").length;
  const totalRated = helpful + notHelpful;
  const helpfulPct = totalRated === 0 ? 0 : Math.round((helpful / totalRated) * 100);
  const notHelpfulPct = totalRated === 0 ? 0 : Math.round((notHelpful / totalRated) * 100);

  const totalSuggestions = suggestions.length;
  const editedBeforeApproval = suggestions.filter((s) => s.approvalStatus === "edited" || s.messageStatus === "edited").length;
  const rejected = suggestions.filter((s) => s.approvalStatus === "rejected").length;
  const editPct = totalSuggestions === 0 ? 0 : Math.round((editedBeforeApproval / totalSuggestions) * 100);
  const rejectedPct = totalSuggestions === 0 ? 0 : Math.round((rejected / totalSuggestions) * 100);

  const falsePositives = reviews.filter((r) => r.reviewType === "false_positive").length;
  const falseNegatives = reviews.filter((r) => r.reviewType === "false_negative").length;
  const unsafeFlags = reviews.filter((r) => r.issueCategory === "unsafe_automation" || r.reviewType === "automation_safety").length;

  // Most common issue
  const issueCount: Record<string, number> = {};
  for (const r of reviews) if (r.issueCategory) issueCount[r.issueCategory] = (issueCount[r.issueCategory] || 0) + 1;
  const mostCommonIssue = Object.entries(issueCount).sort((a, b) => b[1] - a[1])[0]?.[0] || null;

  // Alert volume trend (last 7 vs prior 7)
  const insightsLast7 = insights.length;
  const since14 = new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString();
  const insightsPrior = await db.select({ c: sql<number>`count(*)::int` }).from(aiStudentInsights).where(and(eq(aiStudentInsights.userId, schoolId), gte(aiStudentInsights.createdAt, since14)));
  const priorCount = Math.max(0, Number(insightsPrior[0]?.c || 0) - insightsLast7);
  const alertTrend = priorCount === 0 ? (insightsLast7 > 0 ? "rising" : "steady") : insightsLast7 > priorCount * 1.3 ? "rising" : insightsLast7 < priorCount * 0.7 ? "falling" : "steady";

  // Owner trust trend (helpful% over last 7 vs prior)
  const reviews7 = reviews.filter((r) => r.createdAt && r.createdAt >= since7);
  const reviews14 = reviews.filter((r) => r.createdAt && r.createdAt < since7);
  const helpful7 = reviews7.filter((r) => r.rating === "excellent" || r.rating === "good").length;
  const helpfulPrior = reviews14.filter((r) => r.rating === "excellent" || r.rating === "good").length;
  const trustTrend = reviews7.length === 0 ? "unknown" : helpful7 / Math.max(1, reviews7.length) > (helpfulPrior / Math.max(1, reviews14.length)) ? "improving" : "declining";

  const webhookFailRate = Number(webhookTotal[0]?.c || 0) === 0 ? 0 : Math.round((Number(webhookFails[0]?.c || 0) / Number(webhookTotal[0]?.c || 1)) * 100);

  // Safety warnings
  const warnings: { level: "info" | "caution" | "danger"; message: string }[] = [];
  if (insightsLast7 > 50) warnings.push({ level: "caution", message: `High alert volume — ${insightsLast7} alerts in the last 7 days. Consider raising thresholds.` });
  if (rejectedPct > 30) warnings.push({ level: "caution", message: `Rejected action rate is high (${rejectedPct}%). Review your AI thresholds.` });
  if (editPct > 50) warnings.push({ level: "info", message: `Owners are editing ${editPct}% of messages — message tone may need refinement.` });
  if (unsafeFlags > 0) warnings.push({ level: "danger", message: `${unsafeFlags} unsafe-recommendation flag(s) recorded — review automation safety settings.` });
  if (webhookFailRate > 10) warnings.push({ level: "caution", message: `Webhook failure rate is ${webhookFailRate}% — automation deliverability may be unreliable.` });
  if (Number(autopilotBlocked[0]?.c || 0) > 20) warnings.push({ level: "info", message: "Autopilot is blocking many events — that's safety working as intended, but worth reviewing." });
  if (falsePositives > 5) warnings.push({ level: "caution", message: `${falsePositives} false-positive reports in 30 days — confidence thresholds may be too low.` });

  // Safety status
  const safetyStatus = computeSafetyStatus({
    paused: !!settings?.autopilotPaused,
    unsafeFlags,
    rejectedPct,
    helpfulPct,
    webhookFailRate,
    falsePositives,
  });

  // Insights (template-based, swappable for OpenAI later)
  const insightsList: string[] = [];
  if (rejectedPct > 30) insightsList.push("Attendance risk alerts are being rejected frequently. Consider increasing the confidence threshold.");
  if (editPct < 15 && totalSuggestions > 5) insightsList.push("Messages are rarely edited, suggesting they are working well.");
  const upgradeRejects = reviews.filter((r) => r.reviewType === "owner_feedback" && r.rating === "poor").length;
  if (upgradeRejects > 3) insightsList.push("Upgrade opportunity suggestions are often marked not helpful. Keep these manual for now.");
  if (mostCommonIssue === "wrong_tone") insightsList.push("Message tone feedback shows owners want a different style. Consider adjusting the school message tone setting.");
  if (alertTrend === "rising") insightsList.push("Alert volume is rising sharply this week. Review whether sensitivity should be lowered.");
  if (insightsList.length === 0) insightsList.push("AI usage is steady. No quality concerns detected in the last 30 days.");

  // Recommended fixes (suggestions only — never auto-applied)
  const recommendedFixes: string[] = [];
  if (rejectedPct > 30) recommendedFixes.push("Raise confidence thresholds for the alert types being rejected most often.");
  if (unsafeFlags > 0) recommendedFixes.push("Switch safety level to Conservative until unsafe flags are resolved.");
  if (upgradeRejects > 0) recommendedFixes.push("Keep upgrade opportunity suggestions manual for now.");
  if (webhookFailRate > 10) recommendedFixes.push("Disable SMS/webhook suggestions temporarily and investigate failures.");
  if (mostCommonIssue === "wrong_tone") recommendedFixes.push("Review message tone settings on the AI Settings page.");
  if (insightsLast7 > 50) recommendedFixes.push("Keep autopilot off for attendance risk until alert volume settles.");
  if (recommendedFixes.length === 0) recommendedFixes.push("No fixes recommended right now — keep monitoring quality reviews.");

  return {
    safetyStatus,
    stats: {
      helpfulPct,
      notHelpfulPct,
      editedBeforeApprovalPct: editPct,
      rejectedPct,
      falsePositives,
      falseNegatives,
      unsafeFlags,
      mostCommonIssue,
      alertVolumeLast7: insightsLast7,
      alertVolumeTrend: alertTrend,
      ownerTrustTrend: trustTrend,
      webhookFailRate,
      autopilotBlocked7d: Number(autopilotBlocked[0]?.c || 0),
      totalReviews: reviews.length,
    },
    warnings,
    insights: insightsList,
    recommendedFixes,
    reviewTypes: REVIEW_TYPES,
    ratings: RATINGS,
    issueCategories: ISSUE_CATEGORIES,
  };
}

export function computeSafetyStatus(input: { paused: boolean; unsafeFlags: number; rejectedPct: number; helpfulPct: number; webhookFailRate: number; falsePositives: number }): SafetyStatus {
  if (input.paused) return "paused";
  if (input.unsafeFlags > 0 || input.webhookFailRate > 30) return "caution";
  if (input.rejectedPct > 40 || input.falsePositives > 10) return "needs_review";
  if (input.helpfulPct === 0 && (input.rejectedPct > 0 || input.falsePositives > 0)) return "needs_review";
  return "healthy";
}

export async function getSafetyStatusBadge(schoolId: string): Promise<{ status: SafetyStatus; reason: string }> {
  const dashboard = await getQualityDashboard(schoolId);
  const reasonMap: Record<SafetyStatus, string> = {
    healthy: "All quality checks are within normal ranges.",
    needs_review: "Some quality signals need attention — review the Quality Control page.",
    caution: "Unsafe flags or webhook failures detected — review automation settings.",
    paused: "Autopilot is paused for safety.",
  };
  return { status: dashboard.safetyStatus, reason: reasonMap[dashboard.safetyStatus] };
}

export async function listQualityReviews(schoolId: string, limit = 100) {
  return db.select().from(aiQualityReviews).where(eq(aiQualityReviews.schoolId, schoolId)).orderBy(desc(aiQualityReviews.createdAt)).limit(limit);
}
