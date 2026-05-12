import { db } from "./db";
import { and, eq, sql, inArray, desc } from "drizzle-orm";
import {
  students,
  attendanceRecords,
  beltHistory,
  studentProgrammes,
  aiSettings,
  aiStudentScores,
  aiStudentInsights,
  aiOutcomeTracking,
  aiParentEngagementProfiles,
  aiInstructorNotes,
  aiStudentPredictions,
  aiActivityLog,
  aiStudentTimelineEvents,
  studentTasks,
  programmes,
} from "@shared/schema";

export type PredictionType =
  | "likely_dropout"
  | "attendance_decline"
  | "likely_recovery"
  | "likely_upgrade"
  | "grading_delay_risk"
  | "engagement_drop"
  | "referral_opportunity";

export const INSTRUCTOR_SAFE_PREDICTIONS: PredictionType[] = [
  "attendance_decline",
  "likely_recovery",
  "grading_delay_risk",
];

export const PREDICTION_WINDOWS: Record<PredictionType, number> = {
  likely_dropout: 30,
  attendance_decline: 14,
  likely_recovery: 14,
  likely_upgrade: 30,
  grading_delay_risk: 30,
  engagement_drop: 21,
  referral_opportunity: 30,
};

interface Factor { label: string; weight: number; present: boolean; value?: any }

function buildSummary(predictionType: PredictionType, studentName: string, score: number, factors: Factor[]): string {
  const reasons = factors.filter((f) => f.present).map((f) => f.label);
  const top = reasons.slice(0, 3).join(", ");
  const map: Record<PredictionType, (n: string, s: number, why: string) => string> = {
    likely_dropout: (n, s, why) => `${n} has a ${s}% dropout risk in the next 30 days because ${why || "of multiple risk indicators"}.`,
    attendance_decline: (n, s, why) => `${n} shows a ${s}% chance of attendance decline in the next 14 days because ${why || "attendance is trending down"}.`,
    likely_recovery: (n, s, why) => `${n} has a ${s}% chance of full attendance recovery in the next 14 days because ${why || "recent indicators are positive"}.`,
    likely_upgrade: (n, s, why) => `${n} has a ${s}% likelihood of upgrading to a longer programme in the next 30 days because ${why || "engagement and progress are strong"}.`,
    grading_delay_risk: (n, s, why) => `${n} has a ${s}% risk of delayed grading because ${why || "skill or attendance progress is behind"}.`,
    engagement_drop: (n, s, why) => `${n} shows a ${s}% chance of an engagement drop in the next 21 days because ${why || "engagement signals are weakening"}.`,
    referral_opportunity: (n, s, why) => `${n} represents a ${s}% likely referral opportunity because ${why || "their family is highly engaged"}.`,
  };
  return map[predictionType](studentName, score, top);
}

function recommendationFor(predictionType: PredictionType): string {
  switch (predictionType) {
    case "likely_dropout": return "Schedule a personal call with the parent and offer a check-in class. Review any unresolved follow-ups.";
    case "attendance_decline": return "Send a friendly nudge before the next class and confirm the parent's preferred timetable.";
    case "likely_recovery": return "Acknowledge their return with positive reinforcement and confirm their next class.";
    case "likely_upgrade": return "Offer an upgrade conversation — present the next programme tier with progress evidence.";
    case "grading_delay_risk": return "Review skill checklist with the student and book a private review or extra class.";
    case "engagement_drop": return "Have a coaching conversation, set a small short-term goal, and follow up with the parent.";
    case "referral_opportunity": return "Send a personalised thank-you and invite the family to refer a friend with a guest class offer.";
  }
}

function classifyConfidence(score: number): "low" | "medium" | "high" {
  if (score >= 80) return "high";
  if (score >= 60) return "medium";
  return "low";
}

function adjustThreshold(base: number, sensitivity: string): number {
  if (sensitivity === "conservative") return Math.min(100, base + 10);
  if (sensitivity === "proactive") return Math.max(50, base - 10);
  return base;
}

function daysBetween(a: string | null | undefined, b: Date): number | null {
  if (!a) return null;
  const ad = new Date(a);
  if (isNaN(ad.getTime())) return null;
  return Math.floor((b.getTime() - ad.getTime()) / 86400000);
}

interface StudentSignals {
  studentId: string;
  studentName: string;
  programmeName: string | null;
  // attendance
  daysSinceLastAttendance: number | null;
  attendanceLast7: number;
  attendancePrev7: number; // 7-14d ago
  attendanceLast14: number;
  attendanceLast30: number;
  attendanceLast60: number;
  missedLast14: number;
  longestStreakLast30: number;
  // scores
  retentionRiskScore: number;
  momentumScore: number;
  upgradeOpportunityScore: number;
  engagementScore: number;
  riskLevel: "green" | "amber" | "red";
  // belt
  daysSinceLastBelt: number | null;
  recentBeltLast30: boolean;
  // insights / outcomes / tasks
  hasOpenAttendanceRisk: boolean;
  hasOpenGradingReady: boolean;
  positiveOutcomeCount: number;
  cancelledOutcomeCount: number;
  recentTaskCompletedLast14: boolean;
  // parent engagement
  parentEngagementLevel: "low" | "medium" | "high" | null;
  // instructor note recent
  recentInstructorNoteLast14: boolean;
}

async function gatherSignals(schoolId: string): Promise<StudentSignals[]> {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const since60 = new Date(now.getTime() - 60 * 86400000).toISOString().slice(0, 10);

  const studentRows = await db
    .select({ id: students.id, firstName: students.firstName, lastName: students.lastName, status: students.status })
    .from(students)
    .where(and(eq(students.userId, schoolId), eq(students.status, "active")));
  if (!studentRows.length) return [];
  const ids = studentRows.map((s) => s.id);

  // Attendance present rows in last 60 days
  const att = await db
    .select({ sid: attendanceRecords.studentId, date: attendanceRecords.date, status: attendanceRecords.status })
    .from(attendanceRecords)
    .where(and(
      eq(attendanceRecords.userId, schoolId),
      inArray(attendanceRecords.studentId, ids),
      sql`${attendanceRecords.date} >= ${since60}`,
    ));

  const attBy = new Map<string, { date: string; status: string }[]>();
  for (const a of att) {
    if (!attBy.has(a.sid)) attBy.set(a.sid, []);
    attBy.get(a.sid)!.push({ date: a.date, status: a.status });
  }

  // Scores
  const scoreRows = await db.select().from(aiStudentScores).where(and(eq(aiStudentScores.userId, schoolId), inArray(aiStudentScores.studentId, ids)));
  const scoreBy = new Map(scoreRows.map((s) => [s.studentId, s]));

  // Belt history
  const belts = await db.select().from(beltHistory).where(and(eq(beltHistory.userId, schoolId), inArray(beltHistory.studentId, ids)));
  const beltBy = new Map<string, { datePassed: string }[]>();
  for (const b of belts) {
    if (!beltBy.has(b.studentId)) beltBy.set(b.studentId, []);
    beltBy.get(b.studentId)!.push({ datePassed: b.datePassed });
  }

  // Open insights
  const openInsights = await db
    .select({ sid: aiStudentInsights.studentId, type: aiStudentInsights.insightType })
    .from(aiStudentInsights)
    .where(and(eq(aiStudentInsights.userId, schoolId), inArray(aiStudentInsights.studentId, ids), inArray(aiStudentInsights.status, ["new", "approved"])));
  const openInsightsBy = new Map<string, Set<string>>();
  for (const i of openInsights) {
    if (!openInsightsBy.has(i.sid)) openInsightsBy.set(i.sid, new Set());
    openInsightsBy.get(i.sid)!.add(i.type);
  }

  // Outcomes
  const outcomes = await db
    .select({ sid: aiOutcomeTracking.studentId, score: aiOutcomeTracking.outcomeScore })
    .from(aiOutcomeTracking)
    .where(and(eq(aiOutcomeTracking.schoolId, schoolId), inArray(aiOutcomeTracking.studentId, ids)));
  const outcomeBy = new Map<string, { pos: number; neg: number }>();
  for (const o of outcomes) {
    const cur = outcomeBy.get(o.sid) || { pos: 0, neg: 0 };
    if ((o.score || 0) > 0) cur.pos += 1;
    else if ((o.score || 0) < 0) cur.neg += 1;
    outcomeBy.set(o.sid, cur);
  }

  // Tasks completed in last 14d
  const since14 = new Date(now.getTime() - 14 * 86400000).toISOString().slice(0, 10);
  const completedTasks = await db
    .select({ sid: studentTasks.studentId })
    .from(studentTasks)
    .where(and(eq(studentTasks.userId, schoolId), inArray(studentTasks.studentId, ids), eq(studentTasks.status, "completed"), sql`${studentTasks.updatedAt} >= ${since14}`));
  const recentTaskBy = new Set(completedTasks.map((t) => t.sid));

  // Parent engagement (joined via primary student)
  const peRows = await db
    .select({ sid: aiParentEngagementProfiles.primaryStudentId, level: aiParentEngagementProfiles.engagementLevel })
    .from(aiParentEngagementProfiles)
    .where(and(eq(aiParentEngagementProfiles.schoolId, schoolId), inArray(aiParentEngagementProfiles.primaryStudentId, ids)));
  const peBy = new Map(peRows.map((p) => [p.sid!, p.level]));

  // Instructor notes last 14d
  const noteRows = await db
    .select({ sid: aiInstructorNotes.studentId, createdAt: aiInstructorNotes.createdAt })
    .from(aiInstructorNotes)
    .where(and(eq(aiInstructorNotes.schoolId, schoolId), inArray(aiInstructorNotes.studentId, ids), sql`${aiInstructorNotes.createdAt} >= ${since14}`));
  const recentNoteBy = new Set(noteRows.map((n) => n.sid));

  // Programme name (most recent active)
  const prog = await db
    .select({ sid: studentProgrammes.studentId, name: programmes.name, status: studentProgrammes.status })
    .from(studentProgrammes)
    .leftJoin(programmes, eq(programmes.id, studentProgrammes.programmeId))
    .where(and(eq(studentProgrammes.userId, schoolId), inArray(studentProgrammes.studentId, ids)));
  const progBy = new Map<string, string>();
  for (const p of prog) {
    if (p.status === "active" && p.name) progBy.set(p.sid, p.name);
  }

  const out: StudentSignals[] = [];
  for (const s of studentRows) {
    const aRows = attBy.get(s.id) || [];
    const presents = aRows.filter((a) => a.status === "present").map((a) => a.date).sort();
    const lastPresent = presents[presents.length - 1] || null;
    const daysSinceLastAttendance = daysBetween(lastPresent, now);
    const ts7 = new Date(now.getTime() - 7 * 86400000).toISOString().slice(0, 10);
    const ts14 = new Date(now.getTime() - 14 * 86400000).toISOString().slice(0, 10);
    const ts30 = new Date(now.getTime() - 30 * 86400000).toISOString().slice(0, 10);
    const attendanceLast7 = presents.filter((d) => d >= ts7).length;
    const attendancePrev7 = presents.filter((d) => d >= ts14 && d < ts7).length;
    const attendanceLast14 = presents.filter((d) => d >= ts14).length;
    const attendanceLast30 = presents.filter((d) => d >= ts30).length;
    const attendanceLast60 = presents.length;
    const missedLast14 = aRows.filter((a) => a.status === "absent" && a.date >= ts14).length;

    // longest streak in last 30: count consecutive distinct days
    const last30Set = new Set(presents.filter((d) => d >= ts30));
    let longestStreak = 0; let cur = 0;
    const sorted = Array.from(last30Set).sort();
    for (let i = 0; i < sorted.length; i++) {
      if (i === 0) { cur = 1; }
      else {
        const prev = new Date(sorted[i - 1]);
        const curr = new Date(sorted[i]);
        const diff = (curr.getTime() - prev.getTime()) / 86400000;
        if (diff <= 4) cur += 1; else cur = 1;
      }
      if (cur > longestStreak) longestStreak = cur;
    }

    const beltDates = (beltBy.get(s.id) || []).map((b) => b.datePassed).sort();
    const lastBelt = beltDates[beltDates.length - 1] || null;
    const daysSinceLastBelt = daysBetween(lastBelt, now);

    const score = scoreBy.get(s.id);
    const opens = openInsightsBy.get(s.id) || new Set();
    const oc = outcomeBy.get(s.id) || { pos: 0, neg: 0 };

    out.push({
      studentId: s.id,
      studentName: `${s.firstName} ${s.lastName}`,
      programmeName: progBy.get(s.id) || null,
      daysSinceLastAttendance,
      attendanceLast7,
      attendancePrev7,
      attendanceLast14,
      attendanceLast30,
      attendanceLast60,
      missedLast14,
      longestStreakLast30: longestStreak,
      retentionRiskScore: score?.retentionRiskScore || 0,
      momentumScore: score?.momentumScore || 0,
      upgradeOpportunityScore: score?.upgradeOpportunityScore || 0,
      engagementScore: score?.engagementScore || 0,
      riskLevel: (score?.riskLevel as any) || "green",
      daysSinceLastBelt,
      recentBeltLast30: daysSinceLastBelt !== null && daysSinceLastBelt <= 30,
      hasOpenAttendanceRisk: opens.has("attendance_risk") || opens.has("missed_class_warning"),
      hasOpenGradingReady: opens.has("grading_ready"),
      positiveOutcomeCount: oc.pos,
      cancelledOutcomeCount: oc.neg,
      recentTaskCompletedLast14: recentTaskBy.has(s.id),
      parentEngagementLevel: (peBy.get(s.id) as any) || null,
      recentInstructorNoteLast14: recentNoteBy.has(s.id),
    });
  }
  return out;
}

interface ScoredPrediction {
  predictionType: PredictionType;
  score: number;
  factors: Factor[];
  missingData: string[];
}

function scoreLikelyDropout(s: StudentSignals): ScoredPrediction {
  const factors: Factor[] = [
    { label: "no attendance for 21+ days", weight: 35, present: (s.daysSinceLastAttendance ?? 0) >= 21 },
    { label: `${s.missedLast14} missed classes in 14 days`, weight: 20, present: s.missedLast14 >= 2 },
    { label: "low engagement score", weight: 15, present: s.engagementScore > 0 && s.engagementScore < 40 },
    { label: "unresolved attendance follow-up", weight: 15, present: s.hasOpenAttendanceRisk },
    { label: "previous intervention did not recover", weight: 15, present: s.cancelledOutcomeCount > 0 },
    { label: "parent engagement is low", weight: 10, present: s.parentEngagementLevel === "low" },
  ];
  const score = Math.min(100, factors.filter((f) => f.present).reduce((a, f) => a + f.weight, 0));
  const missing: string[] = [];
  if (s.engagementScore === 0) missing.push("engagement_score");
  if (s.parentEngagementLevel === null) missing.push("parent_engagement_profile");
  return { predictionType: "likely_dropout", score, factors, missingData: missing };
}

function scoreAttendanceDecline(s: StudentSignals): ScoredPrediction {
  const declined = s.attendancePrev7 > 0 && s.attendanceLast7 < Math.ceil(s.attendancePrev7 / 2);
  const factors: Factor[] = [
    { label: "attendance dropped sharply in the last 7 days", weight: 35, present: declined },
    { label: "no attendance in 7-14 days", weight: 20, present: (s.daysSinceLastAttendance ?? 0) >= 7 && (s.daysSinceLastAttendance ?? 0) < 14 },
    { label: "amber risk level", weight: 15, present: s.riskLevel === "amber" },
    { label: "missed at least one recent class", weight: 15, present: s.missedLast14 >= 1 },
    { label: "momentum score below 50", weight: 15, present: s.momentumScore > 0 && s.momentumScore < 50 },
  ];
  const score = Math.min(100, factors.filter((f) => f.present).reduce((a, f) => a + f.weight, 0));
  return { predictionType: "attendance_decline", score, factors, missingData: [] };
}

function scoreLikelyRecovery(s: StudentSignals): ScoredPrediction {
  const returnedAfterGap = (s.daysSinceLastAttendance ?? 0) <= 7 && s.attendanceLast14 >= 1 && s.attendanceLast30 - s.attendanceLast14 <= 1 && s.attendanceLast60 >= 4;
  const factors: Factor[] = [
    { label: "previously consistent attender", weight: 25, present: s.attendanceLast60 >= 8 },
    { label: "recently returned after a gap", weight: 30, present: returnedAfterGap },
    { label: "positive intervention outcome history", weight: 15, present: s.positiveOutcomeCount >= 1 },
    { label: "instructor task completed in last 14 days", weight: 10, present: s.recentTaskCompletedLast14 },
    { label: "instructor recently logged a positive note", weight: 10, present: s.recentInstructorNoteLast14 },
    { label: "parent engagement is high", weight: 10, present: s.parentEngagementLevel === "high" },
  ];
  const score = Math.min(100, factors.filter((f) => f.present).reduce((a, f) => a + f.weight, 0));
  return { predictionType: "likely_recovery", score, factors, missingData: [] };
}

function scoreLikelyUpgrade(s: StudentSignals): ScoredPrediction {
  const isStarter = (s.programmeName || "").toLowerCase().match(/discovery|starter|trial|intro/);
  const factors: Factor[] = [
    { label: "strong attendance streak", weight: 25, present: s.longestStreakLast30 >= 8 },
    { label: "high momentum score", weight: 20, present: s.momentumScore >= 70 },
    { label: "high engagement score", weight: 15, present: s.engagementScore >= 70 },
    { label: "grading ready", weight: 15, present: s.hasOpenGradingReady },
    { label: "currently on a starter / discovery programme", weight: 15, present: !!isStarter },
    { label: "parent engagement is high", weight: 10, present: s.parentEngagementLevel === "high" },
  ];
  const score = Math.min(100, factors.filter((f) => f.present).reduce((a, f) => a + f.weight, 0));
  return { predictionType: "likely_upgrade", score, factors, missingData: [] };
}

function scoreGradingDelayRisk(s: StudentSignals): ScoredPrediction {
  const factors: Factor[] = [
    { label: "no grading in 90+ days", weight: 25, present: (s.daysSinceLastBelt ?? 999) >= 90 },
    { label: "low attendance in last 30 days", weight: 25, present: s.attendanceLast30 < 6 },
    { label: "momentum score below 50", weight: 20, present: s.momentumScore > 0 && s.momentumScore < 50 },
    { label: "open grading-ready insight", weight: 15, present: s.hasOpenGradingReady },
    { label: "missed classes in last 14 days", weight: 15, present: s.missedLast14 >= 1 },
  ];
  const score = Math.min(100, factors.filter((f) => f.present).reduce((a, f) => a + f.weight, 0));
  const missing = s.daysSinceLastBelt === null ? ["belt_history"] : [];
  return { predictionType: "grading_delay_risk", score, factors, missingData: missing };
}

function scoreEngagementDrop(s: StudentSignals): ScoredPrediction {
  const factors: Factor[] = [
    { label: "engagement score below 50", weight: 30, present: s.engagementScore > 0 && s.engagementScore < 50 },
    { label: "low parent engagement", weight: 20, present: s.parentEngagementLevel === "low" },
    { label: "attendance trending down", weight: 20, present: s.attendanceLast7 < s.attendancePrev7 },
    { label: "no recent instructor notes or tasks", weight: 10, present: !s.recentInstructorNoteLast14 && !s.recentTaskCompletedLast14 },
    { label: "amber or red risk level", weight: 20, present: s.riskLevel !== "green" },
  ];
  const score = Math.min(100, factors.filter((f) => f.present).reduce((a, f) => a + f.weight, 0));
  return { predictionType: "engagement_drop", score, factors, missingData: [] };
}

function scoreReferralOpportunity(s: StudentSignals): ScoredPrediction {
  const factors: Factor[] = [
    { label: "highly engaged parent", weight: 30, present: s.parentEngagementLevel === "high" },
    { label: "positive intervention outcomes", weight: 20, present: s.positiveOutcomeCount >= 1 },
    { label: "recent grading pass", weight: 20, present: s.recentBeltLast30 },
    { label: "strong attendance streak", weight: 15, present: s.longestStreakLast30 >= 12 },
    { label: "high engagement score", weight: 15, present: s.engagementScore >= 70 },
  ];
  const score = Math.min(100, factors.filter((f) => f.present).reduce((a, f) => a + f.weight, 0));
  return { predictionType: "referral_opportunity", score, factors, missingData: [] };
}

const SCORERS: Record<PredictionType, (s: StudentSignals) => ScoredPrediction> = {
  likely_dropout: scoreLikelyDropout,
  attendance_decline: scoreAttendanceDecline,
  likely_recovery: scoreLikelyRecovery,
  likely_upgrade: scoreLikelyUpgrade,
  grading_delay_risk: scoreGradingDelayRisk,
  engagement_drop: scoreEngagementDrop,
  referral_opportunity: scoreReferralOpportunity,
};

async function maybeEnrichWithOpenAI(predictionType: PredictionType, summary: string, action: string, studentName: string): Promise<{ summary: string; action: string; generatedBy: "template" | "openai" }> {
  if (!process.env.OPENAI_API_KEY) return { summary, action, generatedBy: "template" };
  try {
    const mod: any = await import("openai");
    const OpenAI = mod.default || mod.OpenAI;
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const prompt = `Rewrite the prediction summary and the recommended action for an internal martial arts school dashboard. Keep it factual, owner-facing, ≤2 sentences each. Never use the words "guarantee" or "AI". Do NOT mention risk scores or confidence numbers. Student: ${studentName}. Prediction: ${predictionType}.\n\nSummary: ${summary}\nAction: ${action}\n\nReturn JSON: {"summary":"...","action":"..."}`;
    const r = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      max_tokens: 220,
    });
    const txt = r.choices?.[0]?.message?.content || "{}";
    const parsed = JSON.parse(txt);
    const safe = (s: string) => String(s || "").replace(/\b(AI|risk score|confidence score|guarantee[d]?|medical)\b/gi, "").trim();
    return { summary: safe(parsed.summary) || summary, action: safe(parsed.action) || action, generatedBy: "openai" };
  } catch {
    return { summary, action, generatedBy: "template" };
  }
}

export async function generatePredictionsForOwner(opts: { schoolId: string; useAi?: boolean }): Promise<{ created: number; updated: number; skipped: number }> {
  const { schoolId } = opts;
  const [settings] = await db.select().from(aiSettings).where(eq(aiSettings.userId, schoolId));
  if (!settings) return { created: 0, updated: 0, skipped: 0 };
  if (settings.mode === "off") return { created: 0, updated: 0, skipped: 0 };
  if (settings.enablePredictiveEngine === 0) return { created: 0, updated: 0, skipped: 0 };

  const baseThreshold = settings.minimumPredictionProbability || 65;
  const threshold = adjustThreshold(baseThreshold, settings.predictionSensitivity || "balanced");
  const useAi = opts.useAi ?? !!process.env.OPENAI_API_KEY;

  const signals = await gatherSignals(schoolId);
  let created = 0, updated = 0, skipped = 0;
  const types: PredictionType[] = ["likely_dropout", "attendance_decline", "likely_recovery", "likely_upgrade", "grading_delay_risk", "engagement_drop", "referral_opportunity"];

  for (const s of signals) {
    for (const t of types) {
      try {
      const scored = SCORERS[t](s);
      if (scored.score < threshold) { skipped++; continue; }
      let summary = buildSummary(t, s.studentName, scored.score, scored.factors);
      let action = recommendationFor(t);
      let generator: "template" | "openai" = "template";
      if (useAi) {
        const enriched = await maybeEnrichWithOpenAI(t, summary, action, s.studentName);
        summary = enriched.summary; action = enriched.action; generator = enriched.generatedBy;
      }
      const window = PREDICTION_WINDOWS[t];
      const expires = new Date(Date.now() + window * 86400000).toISOString();
      const keyFactors = {
        present: scored.factors.filter((f) => f.present).map((f) => ({ label: f.label, weight: f.weight })),
        missingData: scored.missingData,
        thresholdUsed: threshold,
        sensitivity: settings.predictionSensitivity,
      };
      const existing = await db
        .select()
        .from(aiStudentPredictions)
        .where(and(eq(aiStudentPredictions.schoolId, schoolId), eq(aiStudentPredictions.studentId, s.studentId), eq(aiStudentPredictions.predictionType, t), eq(aiStudentPredictions.status, "active")));
      if (existing.length) {
        await db.update(aiStudentPredictions).set({
          probabilityScore: scored.score,
          confidenceLevel: classifyConfidence(scored.score),
          predictionSummary: summary,
          keyFactorsJson: JSON.stringify(keyFactors),
          recommendedNextAction: action,
          predictionWindowDays: window,
          expiresAt: expires,
          generatedBy: generator,
          updatedAt: new Date().toISOString(),
        }).where(eq(aiStudentPredictions.id, existing[0].id));
        updated++;
      } else {
        try {
          await db.insert(aiStudentPredictions).values({
            schoolId,
            studentId: s.studentId,
            predictionType: t,
            probabilityScore: scored.score,
            confidenceLevel: classifyConfidence(scored.score),
            predictionSummary: summary,
            keyFactorsJson: JSON.stringify(keyFactors),
            recommendedNextAction: action,
            predictionWindowDays: window,
            status: "active",
            expiresAt: expires,
            generatedBy: generator,
          });
          created++;
          try {
            await db.insert(aiActivityLog).values({
              userId: schoolId,
              studentId: s.studentId,
              action: "prediction_created",
              details: JSON.stringify({ type: t, score: scored.score, generator }),
              createdBy: null,
            } as any);
          } catch {}
        } catch { /* unique violation safe */ }
      }
      } catch (err: any) {
        console.error(`[aiPredictions] failed for student=${s.studentId} type=${t}:`, err?.stack || err?.message || err);
        skipped++;
      }
    }
  }

  await db.update(aiSettings).set({ lastScanAt: new Date().toISOString() }).where(eq(aiSettings.userId, schoolId));
  return { created, updated, skipped };
}

export async function expirePredictionsForOwner(schoolId: string): Promise<number> {
  const now = new Date().toISOString();
  const rows = await db
    .select({ id: aiStudentPredictions.id })
    .from(aiStudentPredictions)
    .where(and(eq(aiStudentPredictions.schoolId, schoolId), eq(aiStudentPredictions.status, "active"), sql`${aiStudentPredictions.expiresAt} < ${now}`));
  if (!rows.length) return 0;
  const ids = rows.map((r) => r.id);
  await db.update(aiStudentPredictions).set({ status: "expired", updatedAt: now }).where(inArray(aiStudentPredictions.id, ids));
  return ids.length;
}

export function predictionToInsightType(predType: PredictionType): string | null {
  switch (predType) {
    case "likely_dropout": return "attendance_risk";
    case "attendance_decline": return "attendance_risk";
    case "likely_recovery": return "celebration_moment";
    case "likely_upgrade": return "upgrade_opportunity";
    case "grading_delay_risk": return "grading_ready";
    case "engagement_drop": return "parent_engagement_needed";
    case "referral_opportunity": return "celebration_moment";
    default: return null;
  }
}

export async function getPredictionDashboard(schoolId: string, instructorMode: boolean) {
  const allowedTypes = instructorMode ? INSTRUCTOR_SAFE_PREDICTIONS : (Object.keys(PREDICTION_WINDOWS) as PredictionType[]);
  const rows = await db
    .select()
    .from(aiStudentPredictions)
    .where(and(eq(aiStudentPredictions.schoolId, schoolId), eq(aiStudentPredictions.status, "active"), inArray(aiStudentPredictions.predictionType, allowedTypes as any)))
    .orderBy(desc(aiStudentPredictions.probabilityScore));

  const totals = {
    active: rows.length,
    likelyDropout: rows.filter((r) => r.predictionType === "likely_dropout").length,
    attendanceDecline: rows.filter((r) => r.predictionType === "attendance_decline").length,
    likelyRecovery: rows.filter((r) => r.predictionType === "likely_recovery").length,
    likelyUpgrade: rows.filter((r) => r.predictionType === "likely_upgrade").length,
    gradingDelayRisk: rows.filter((r) => r.predictionType === "grading_delay_risk").length,
    engagementDrop: rows.filter((r) => r.predictionType === "engagement_drop").length,
    referralOpportunity: rows.filter((r) => r.predictionType === "referral_opportunity").length,
    awaitingReview: rows.length,
  };
  return { totals, predictions: rows };
}
