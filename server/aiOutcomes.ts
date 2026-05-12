import { db } from "./db";
import { and, eq, sql, gte, lte, isNull } from "drizzle-orm";
import {
  aiOutcomeTracking,
  aiLearningMetrics,
  aiActionSuggestions,
  aiStudentInsights,
  aiActivityLog,
  aiStudentTimelineEvents,
  attendanceRecords,
  students,
  beltHistory,
  studentProgrammes,
} from "@shared/schema";

export type OutcomeType =
  | "attendance_recovered"
  | "no_change"
  | "student_cancelled"
  | "upgrade_completed"
  | "grading_completed"
  | "engagement_improved"
  | "parent_replied"
  | "payment_recovered";

const POSITIVE_TYPES = new Set<OutcomeType>([
  "attendance_recovered",
  "upgrade_completed",
  "grading_completed",
  "engagement_improved",
  "parent_replied",
  "payment_recovered",
]);

const SCORE_BY_TYPE: Record<OutcomeType, number> = {
  attendance_recovered: 60,
  no_change: 0,
  student_cancelled: -100,
  upgrade_completed: 80,
  grading_completed: 70,
  engagement_improved: 50,
  parent_replied: 40,
  payment_recovered: 70,
};

interface CandidateRow {
  suggestion: typeof aiActionSuggestions.$inferSelect;
  insight: typeof aiStudentInsights.$inferSelect;
}

function daysBetween(a: string | Date, b: string | Date): number {
  return (new Date(b).getTime() - new Date(a).getTime()) / 86_400_000;
}

/**
 * Evaluate outcomes for all approved suggestions in a tenant that don't yet have an outcome.
 * Idempotent — uses unique (school_id, action_suggestion_id) constraint.
 *
 * Mode rules:
 *  - off    → returns immediately (no new outcomes/metrics)
 *  - watch  → tracks outcomes passively but skips intervention analytics aggregation
 *  - suggest→ full tracking + metrics
 */
export async function evaluateOutcomesForOwner(opts: {
  ownerUserId: string;
  mode: "off" | "watch" | "suggest";
  measuredBy?: "system" | "owner" | "instructor";
}): Promise<{ created: number; types: Record<string, number> }> {
  const { ownerUserId, mode, measuredBy = "system" } = opts;
  if (mode === "off") return { created: 0, types: {} };

  // Approved or edited (acted-upon) suggestions with approvedAt set
  const candidates = await db
    .select({
      suggestion: aiActionSuggestions,
      insight: aiStudentInsights,
    })
    .from(aiActionSuggestions)
    .innerJoin(aiStudentInsights, and(
      eq(aiStudentInsights.id, aiActionSuggestions.insightId),
      eq(aiStudentInsights.userId, ownerUserId),
    ))
    .where(and(
      eq(aiActionSuggestions.userId, ownerUserId),
      sql`${aiActionSuggestions.approvalStatus} IN ('approved','edited')`,
      sql`${aiActionSuggestions.approvedAt} IS NOT NULL`,
    ));

  if (!candidates.length) return { created: 0, types: {} };

  // Suggestions that already have an outcome — skip
  const existing = await db
    .select({ id: aiOutcomeTracking.actionSuggestionId })
    .from(aiOutcomeTracking)
    .where(eq(aiOutcomeTracking.schoolId, ownerUserId));
  const seen = new Set(existing.map((e) => e.id).filter(Boolean) as string[]);

  const todoUnknown = candidates.filter((c) => !seen.has(c.suggestion.id));
  const types: Record<string, number> = {};
  let created = 0;

  for (const row of todoUnknown) {
    const result = await detectOutcomeForCandidate(ownerUserId, row);
    if (!result) continue; // not yet decidable (too soon)

    try {
      await db.insert(aiOutcomeTracking).values({
        schoolId: ownerUserId,
        studentId: row.suggestion.studentId,
        insightId: row.insight.id,
        actionSuggestionId: row.suggestion.id,
        outcomeType: result.outcomeType,
        outcomeScore: result.score,
        outcomeSummary: result.summary,
        insightType: row.insight.insightType,
        actionType: row.suggestion.actionType,
        messageTone: row.suggestion.messageTone || null,
        measuredFromDate: result.fromDate,
        measuredToDate: result.toDate,
        measuredBy,
      }).onConflictDoNothing();
      created += 1;
      types[result.outcomeType] = (types[result.outcomeType] || 0) + 1;

      // Mirror into activity log + timeline
      await db.insert(aiActivityLog).values({
        userId: ownerUserId,
        studentId: row.suggestion.studentId,
        insightId: row.insight.id,
        action: "outcome_detected",
        details: `${result.outcomeType} (score ${result.score}) — ${result.summary}`,
        createdBy: null,
      });

      await db.insert(aiStudentTimelineEvents).values({
        schoolId: ownerUserId,
        studentId: row.suggestion.studentId,
        eventType: "outcome_detected",
        eventTitle: outcomeTitle(result.outcomeType),
        eventDescription: result.summary,
        relatedInsightId: row.insight.id,
        relatedActionSuggestionId: row.suggestion.id,
        priority: result.score < 0 ? "high" : "medium",
        visibility: row.insight.insightType === "payment_risk" || row.insight.insightType === "upgrade_opportunity"
          ? "owner"
          : "instructor",
        source: "auto",
        createdBy: null,
        eventDate: new Date().toISOString(),
      });
    } catch (e) {
      // Unique constraint race — safe to ignore
    }
  }

  // SUGGEST mode: refresh learning metrics
  if (mode === "suggest") {
    await recalculateLearningMetrics(ownerUserId);
  }

  return { created, types };
}

function outcomeTitle(t: string): string {
  const map: Record<string, string> = {
    attendance_recovered: "Attendance recovered after intervention",
    student_cancelled: "Student cancellation detected despite intervention",
    upgrade_completed: "Upgrade completed after recommendation",
    grading_completed: "Grading completed after readiness flag",
    engagement_improved: "Engagement improved after intervention",
    parent_replied: "Parent replied after follow-up",
    payment_recovered: "Payment recovered after intervention",
    no_change: "No measurable change after intervention",
  };
  return map[t] || t.replace(/_/g, " ");
}

interface DetectedOutcome {
  outcomeType: OutcomeType;
  score: number;
  summary: string;
  fromDate: string;
  toDate: string;
}

async function detectOutcomeForCandidate(
  ownerUserId: string,
  row: CandidateRow,
): Promise<DetectedOutcome | null> {
  const { suggestion, insight } = row;
  const approvedAt = suggestion.approvedAt || suggestion.updatedAt || suggestion.createdAt;
  if (!approvedAt) return null;
  const approvedDate = new Date(approvedAt);
  const ageDays = daysBetween(approvedDate, new Date());

  const fromDate = approvedDate.toISOString().slice(0, 10);
  const toDate = new Date().toISOString().slice(0, 10);

  // === Attendance-related insights ===
  if (insight.insightType === "attendance_risk" || insight.insightType === "missed_class_warning" || insight.insightType === "parent_engagement_needed") {
    if (ageDays < 7) return null; // too soon to judge

    const sinceDate = approvedDate.toISOString().slice(0, 10);
    const recent = await db
      .select({ date: attendanceRecords.date })
      .from(attendanceRecords)
      .where(and(
        eq(attendanceRecords.userId, ownerUserId),
        eq(attendanceRecords.studentId, suggestion.studentId),
        eq(attendanceRecords.status, "present"),
        gte(attendanceRecords.date, sinceDate),
      ))
      .limit(5);

    if (recent.length > 0) {
      const t: OutcomeType = insight.insightType === "parent_engagement_needed" ? "engagement_improved" : "attendance_recovered";
      return {
        outcomeType: t,
        score: SCORE_BY_TYPE[t],
        summary: `Student attended ${recent.length} session(s) within ${Math.floor(ageDays)} days after the ${insight.insightType.replace(/_/g, " ")} intervention.`,
        fromDate, toDate,
      };
    }
    if (ageDays >= 30) {
      return {
        outcomeType: "student_cancelled",
        score: SCORE_BY_TYPE.student_cancelled,
        summary: `No attendance recorded in the 30 days following the intervention.`,
        fromDate, toDate,
      };
    }
    return null;
  }

  // === Upgrade opportunity ===
  if (insight.insightType === "upgrade_opportunity") {
    if (ageDays < 14) return null;

    const sinceIso = approvedDate.toISOString();
    // Heuristic: any new student_programme enrollment after the approval
    const newProg = await db
      .select({ id: studentProgrammes.id })
      .from(studentProgrammes)
      .where(and(
        eq(studentProgrammes.userId, ownerUserId),
        eq(studentProgrammes.studentId, suggestion.studentId),
        sql`${studentProgrammes.createdAt} >= ${sinceIso}`,
      ))
      .limit(1);

    if (newProg.length > 0) {
      return {
        outcomeType: "upgrade_completed",
        score: SCORE_BY_TYPE.upgrade_completed,
        summary: `Student enrolled in a new programme within ${Math.floor(ageDays)} days of the upgrade recommendation.`,
        fromDate, toDate,
      };
    }
    if (ageDays >= 45) {
      return {
        outcomeType: "no_change",
        score: SCORE_BY_TYPE.no_change,
        summary: `No upgrade detected in the 45 days following the recommendation.`,
        fromDate, toDate,
      };
    }
    return null;
  }

  // === Grading readiness ===
  if (insight.insightType === "grading_ready") {
    if (ageDays < 7) return null;

    const sinceIso = approvedDate.toISOString();
    const promoted = await db
      .select({ id: beltHistory.id })
      .from(beltHistory)
      .where(and(
        eq(beltHistory.studentId, suggestion.studentId),
        sql`${beltHistory.datePassed} >= ${sinceIso}`,
      ))
      .limit(1);

    if (promoted.length > 0) {
      return {
        outcomeType: "grading_completed",
        score: SCORE_BY_TYPE.grading_completed,
        summary: `Student was promoted within ${Math.floor(ageDays)} days of the grading-ready flag.`,
        fromDate, toDate,
      };
    }
    if (ageDays >= 60) {
      return {
        outcomeType: "no_change",
        score: SCORE_BY_TYPE.no_change,
        summary: `No promotion within 60 days of the grading-ready flag.`,
        fromDate, toDate,
      };
    }
    return null;
  }

  // === Payment risk ===
  if (insight.insightType === "payment_risk") {
    if (ageDays < 14) return null;
    // Light-touch heuristic: if student is still active 30+ days later we count as recovered
    if (ageDays >= 30) {
      const [stu] = await db.select({ status: students.status }).from(students)
        .where(and(eq(students.id, suggestion.studentId), eq(students.userId, ownerUserId)));
      if (stu?.status === "active") {
        return {
          outcomeType: "payment_recovered",
          score: SCORE_BY_TYPE.payment_recovered,
          summary: `Student remained active 30+ days after the payment-risk intervention.`,
          fromDate, toDate,
        };
      } else {
        return {
          outcomeType: "student_cancelled",
          score: SCORE_BY_TYPE.student_cancelled,
          summary: `Student became inactive after the payment-risk intervention.`,
          fromDate, toDate,
        };
      }
    }
    return null;
  }

  // === Celebration moment ===
  if (insight.insightType === "celebration_moment") {
    if (ageDays < 14) return null;
    const sinceDate = approvedDate.toISOString().slice(0, 10);
    const recent = await db.select({ date: attendanceRecords.date })
      .from(attendanceRecords)
      .where(and(
        eq(attendanceRecords.userId, ownerUserId),
        eq(attendanceRecords.studentId, suggestion.studentId),
        eq(attendanceRecords.status, "present"),
        gte(attendanceRecords.date, sinceDate),
      ))
      .limit(2);
    if (recent.length >= 2) {
      return {
        outcomeType: "engagement_improved",
        score: SCORE_BY_TYPE.engagement_improved,
        summary: `Student continued attending after the celebration message.`,
        fromDate, toDate,
      };
    }
    if (ageDays >= 30) {
      return { outcomeType: "no_change", score: 0, summary: `No measurable change after celebration message.`, fromDate, toDate };
    }
    return null;
  }

  return null;
}

/**
 * Recalculate learning metrics aggregated by (event_type, action_type, message_tone).
 * Wipes prior rows for the school then inserts fresh aggregates — keeps storage small.
 */
export async function recalculateLearningMetrics(ownerUserId: string): Promise<{ groups: number }> {
  const rows = await db
    .select({
      eventType: aiOutcomeTracking.insightType,
      actionType: aiOutcomeTracking.actionType,
      messageTone: aiOutcomeTracking.messageTone,
      outcomeType: aiOutcomeTracking.outcomeType,
      outcomeScore: aiOutcomeTracking.outcomeScore,
    })
    .from(aiOutcomeTracking)
    .where(eq(aiOutcomeTracking.schoolId, ownerUserId));

  // Group key
  const groups = new Map<string, { eventType: string | null; actionType: string | null; messageTone: string | null; total: number; success: number; fail: number; sum: number }>();
  for (const r of rows) {
    const key = `${r.eventType || ""}::${r.actionType || ""}::${r.messageTone || ""}`;
    let g = groups.get(key);
    if (!g) {
      g = { eventType: r.eventType, actionType: r.actionType, messageTone: r.messageTone, total: 0, success: 0, fail: 0, sum: 0 };
      groups.set(key, g);
    }
    g.total += 1;
    g.sum += r.outcomeScore || 0;
    if (POSITIVE_TYPES.has(r.outcomeType as OutcomeType)) g.success += 1;
    else if (r.outcomeType === "student_cancelled") g.fail += 1;
  }

  const nowIso = new Date().toISOString();
  await db.delete(aiLearningMetrics).where(eq(aiLearningMetrics.schoolId, ownerUserId));
  if (groups.size === 0) return { groups: 0 };

  const values = Array.from(groups.values()).map((g) => ({
    schoolId: ownerUserId,
    eventType: g.eventType,
    actionType: g.actionType,
    messageTone: g.messageTone,
    totalAttempts: g.total,
    successfulOutcomes: g.success,
    failedOutcomes: g.fail,
    averageOutcomeScore: g.total > 0 ? Math.round(g.sum / g.total) : 0,
    lastCalculatedAt: nowIso,
  }));
  await db.insert(aiLearningMetrics).values(values);
  return { groups: groups.size };
}

/**
 * Generate template-based, owner-facing observations from outcome data.
 * If OPENAI_API_KEY is set, attempts a richer natural-language observation; falls back safely.
 */
export async function generateSchoolInsights(ownerUserId: string): Promise<string[]> {
  const observations: string[] = [];

  // Top-performing tone
  const metrics = await db.select().from(aiLearningMetrics).where(eq(aiLearningMetrics.schoolId, ownerUserId));
  if (metrics.length === 0) {
    return ["Not enough outcome data yet — keep approving suggestions and check back after a few weeks."];
  }

  const byTone = new Map<string, { total: number; success: number; sum: number }>();
  const byAction = new Map<string, { total: number; success: number; sum: number }>();
  const byEvent = new Map<string, { total: number; success: number; sum: number }>();

  for (const m of metrics) {
    if (m.messageTone) {
      const t = byTone.get(m.messageTone) || { total: 0, success: 0, sum: 0 };
      t.total += m.totalAttempts;
      t.success += m.successfulOutcomes;
      t.sum += m.averageOutcomeScore * m.totalAttempts;
      byTone.set(m.messageTone, t);
    }
    if (m.actionType) {
      const t = byAction.get(m.actionType) || { total: 0, success: 0, sum: 0 };
      t.total += m.totalAttempts;
      t.success += m.successfulOutcomes;
      t.sum += m.averageOutcomeScore * m.totalAttempts;
      byAction.set(m.actionType, t);
    }
    if (m.eventType) {
      const t = byEvent.get(m.eventType) || { total: 0, success: 0, sum: 0 };
      t.total += m.totalAttempts;
      t.success += m.successfulOutcomes;
      t.sum += m.averageOutcomeScore * m.totalAttempts;
      byEvent.set(m.eventType, t);
    }
  }

  function rate(t: { total: number; success: number }): number {
    return t.total > 0 ? Math.round((t.success / t.total) * 100) : 0;
  }

  const bestTone = Array.from(byTone.entries()).sort((a, b) => rate(b[1]) - rate(a[1]))[0];
  if (bestTone) {
    observations.push(`Your most effective message tone is "${bestTone[0].replace(/_/g, " ")}" — recovering ${rate(bestTone[1])}% of approached students across ${bestTone[1].total} interventions.`);
  }
  const bestAction = Array.from(byAction.entries()).sort((a, b) => rate(b[1]) - rate(a[1]))[0];
  if (bestAction) {
    observations.push(`"${bestAction[0].replace(/_/g, " ")}" actions outperform other interventions in your school (${rate(bestAction[1])}% success).`);
  }
  const worstEvent = Array.from(byEvent.entries()).sort((a, b) => rate(a[1]) - rate(b[1]))[0];
  if (worstEvent && rate(worstEvent[1]) < 50) {
    observations.push(`Interventions for "${worstEvent[0].replace(/_/g, " ")}" insights are recovering at ${rate(worstEvent[1])}% — consider trying a different message tone or action type.`);
  }

  // Overall recovery rate
  const totals = metrics.reduce((acc, m) => {
    acc.total += m.totalAttempts;
    acc.success += m.successfulOutcomes;
    return acc;
  }, { total: 0, success: 0 });
  if (totals.total > 0) {
    observations.push(`Across all tracked interventions, ${Math.round((totals.success / totals.total) * 100)}% led to a positive outcome.`);
  }

  // Optional OpenAI enrichment (safe fallback if no key/module)
  if (process.env.OPENAI_API_KEY) {
    try {
      const openaiMod: any = await import("openai");
      const client = new openaiMod.default({ apiKey: process.env.OPENAI_API_KEY });
      const summary = metrics.slice(0, 12).map((m) => `${m.eventType || "?"}/${m.actionType || "?"}/${m.messageTone || "?"}: ${m.successfulOutcomes}/${m.totalAttempts} success, avg ${m.averageOutcomeScore}`).join("; ");
      const resp = await client.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: "You write short, plain-English observations for a martial-arts school owner about which interventions work best. Never use the words AI, risk score, confidence score, medical, guaranteed. 2 sentences max per observation. Output a JSON array of strings only." },
          { role: "user", content: `Outcome metrics summary: ${summary}. Generate up to 3 observations.` },
        ],
        temperature: 0.4,
      });
      const text = resp?.choices?.[0]?.message?.content || "";
      const match = text.match(/\[[\s\S]*\]/);
      if (match) {
        const arr = JSON.parse(match[0]);
        if (Array.isArray(arr)) {
          for (const s of arr) {
            if (typeof s === "string" && s.trim() && !/\b(ai|risk score|confidence score|medical|guaranteed)\b/i.test(s)) {
              observations.push(s.trim());
            }
          }
        }
      }
    } catch (e) {
      // Safe fallback — template observations are already populated
    }
  }

  return observations;
}

export async function getOutcomeDashboard(ownerUserId: string) {
  const outcomes = await db.select().from(aiOutcomeTracking).where(eq(aiOutcomeTracking.schoolId, ownerUserId));
  const totals = outcomes.length;
  const positive = outcomes.filter((o) => POSITIVE_TYPES.has(o.outcomeType as OutcomeType)).length;
  const cancelled = outcomes.filter((o) => o.outcomeType === "student_cancelled").length;
  const noChange = outcomes.filter((o) => o.outcomeType === "no_change").length;

  const byType: Record<string, number> = {};
  for (const o of outcomes) byType[o.outcomeType] = (byType[o.outcomeType] || 0) + 1;

  const attendanceRecovered = byType["attendance_recovered"] || 0;
  const attendanceCandidates = outcomes.filter((o) => o.insightType === "attendance_risk" || o.insightType === "missed_class_warning").length;
  const upgradeCompleted = byType["upgrade_completed"] || 0;
  const upgradeCandidates = outcomes.filter((o) => o.insightType === "upgrade_opportunity").length;
  const engagementImproved = byType["engagement_improved"] || 0;
  const engagementCandidates = outcomes.filter((o) => o.insightType === "parent_engagement_needed" || o.insightType === "celebration_moment").length;

  // Most effective tone & intervention type
  const metrics = await db.select().from(aiLearningMetrics).where(eq(aiLearningMetrics.schoolId, ownerUserId));
  function group(field: "messageTone" | "actionType" | "eventType") {
    const m = new Map<string, { success: number; total: number; sum: number }>();
    for (const r of metrics) {
      const k = (r as any)[field] || null;
      if (!k) continue;
      const g = m.get(k) || { success: 0, total: 0, sum: 0 };
      g.success += r.successfulOutcomes;
      g.total += r.totalAttempts;
      g.sum += r.averageOutcomeScore * r.totalAttempts;
      m.set(k, g);
    }
    return Array.from(m.entries()).map(([key, g]) => ({
      key,
      total: g.total,
      success: g.success,
      successRate: g.total > 0 ? Math.round((g.success / g.total) * 100) : 0,
      avgScore: g.total > 0 ? Math.round(g.sum / g.total) : 0,
    })).sort((a, b) => b.successRate - a.successRate);
  }

  const tones = group("messageTone");
  const actions = group("actionType");
  const events = group("eventType");

  return {
    totals: {
      total: totals,
      successful: positive,
      failed: cancelled,
      noChange,
      recoveryRate: totals > 0 ? Math.round((positive / totals) * 100) : 0,
    },
    rates: {
      attendanceRecovery: attendanceCandidates > 0 ? Math.round((attendanceRecovered / attendanceCandidates) * 100) : 0,
      upgradeConversion: upgradeCandidates > 0 ? Math.round((upgradeCompleted / upgradeCandidates) * 100) : 0,
      engagementImprovement: engagementCandidates > 0 ? Math.round((engagementImproved / engagementCandidates) * 100) : 0,
    },
    byOutcomeType: byType,
    byMessageTone: tones,
    byActionType: actions,
    byEventType: events,
    mostEffectiveTone: tones[0] || null,
    mostEffectiveAction: actions[0] || null,
    highestPerformingWorkflow: events[0] || null,
  };
}
