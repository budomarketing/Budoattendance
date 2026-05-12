import { db } from "./db";
import {
  students,
  attendanceRecords,
  studentProgrammes,
  programmes,
  aiStudentInsights,
  aiStudentScores,
  aiActivityLog,
  type Student,
} from "@shared/schema";
import { and, eq, gte, sql } from "drizzle-orm";

function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, n));
}

function daysAgoIso(n: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

export interface ScoreBreakdown {
  retentionRiskScore: number;
  momentumScore: number;
  upgradeOpportunityScore: number;
  engagementScore: number;
  riskLevel: "green" | "amber" | "red";
  summary: string;
}

interface StudentContext {
  student: Student;
  presentDates: string[]; // sorted desc, last 30 days
  hasGradingReadyInsight: boolean;
  hasUpgradeOpportunityInsight: boolean;
  isOnStarterProgramme: boolean;
  recentBeltPromotion: boolean;
}

function computeScoresFromContext(ctx: StudentContext): ScoreBreakdown {
  const today = daysAgoIso(0);
  const since7 = daysAgoIso(7);
  const since14 = daysAgoIso(14);
  const since21 = daysAgoIso(21);
  const since30 = daysAgoIso(30);

  const present = ctx.presentDates;
  const lastDate = present[0] || null;
  const daysSinceLast = lastDate
    ? Math.floor((Date.parse(today) - Date.parse(lastDate)) / 86_400_000)
    : 9999;
  const last7 = present.filter((d) => d >= since7).length;
  const last14 = present.filter((d) => d >= since14).length;
  const last30 = present.filter((d) => d >= since30).length;

  // Compute attendance streak (consecutive most recent days that follow expected gaps).
  // Simpler heuristic: count of consecutive present records (no gap > 8 days).
  let streak = 0;
  for (let i = 0; i < present.length; i++) {
    if (i === 0) { streak = 1; continue; }
    const gap = (Date.parse(present[i - 1]) - Date.parse(present[i])) / 86_400_000;
    if (gap <= 8) streak++; else break;
  }

  const notes: string[] = [];
  notes.push(`Attended ${last7}/${last14}/${last30} class(es) in last 7/14/30 days.`);
  if (lastDate) notes.push(`Last attendance: ${lastDate} (${daysSinceLast} days ago).`);
  else notes.push(`No attendance on record.`);

  // ===== Retention Risk Score =====
  let r = 0;
  // Missed classes proxy: low attended-count signal + streak gap
  // "missed 1 class in last 14 days" → 0-1 attended in 14d
  if (last14 === 0 && daysSinceLast >= 21) {
    r += 45;
  } else if (last14 === 0 && daysSinceLast >= 14) {
    r += 25;
  } else if (last14 === 1 && daysSinceLast >= 7) {
    r += 10;
  }
  // Payment data not yet wired — skip and note.
  notes.push(`Payment data not yet integrated — payment-risk component skipped.`);
  // Positive signals reduce risk
  if (last7 >= 1) r -= 15;
  if (streak >= 3) r -= 10;
  const retentionRiskScore = clamp(r);

  // ===== Momentum Score =====
  let m = 0;
  if (last7 >= 1) m += 25;
  if (streak >= 3) m += 20;
  if (ctx.recentBeltPromotion) m += 15;
  // Instructor sentiment data not yet wired — skip and note.
  notes.push(`Instructor note sentiment not yet integrated — note-positivity component skipped.`);
  if (daysSinceLast >= 14) m -= 20;
  const momentumScore = clamp(m);

  // ===== Engagement Score =====
  // Communication-response data not wired; consistent attendance proxies engagement.
  let e = 50; // neutral baseline so undocumented data doesn't zero this out
  if (last30 >= 8) e += 20; // attended consistently for last 30 days
  // Booking data: optional — skip if not present
  notes.push(`Parent communication and class-booking data not yet integrated — engagement uses attendance only.`);
  if (daysSinceLast >= 14) e -= 20;
  if (daysSinceLast >= 21) e -= 30;
  const engagementScore = clamp(e);

  // ===== Upgrade Opportunity Score =====
  let u = 0;
  if (streak >= 4) u += 25;
  if (ctx.isOnStarterProgramme) u += 20;
  if (ctx.hasGradingReadyInsight) u += 15;
  if (engagementScore >= 60) u += 10;
  if (retentionRiskScore >= 70) u -= 30;
  const upgradeOpportunityScore = clamp(u);

  // ===== Risk level (based on retention risk) =====
  let riskLevel: "green" | "amber" | "red" = "green";
  if (retentionRiskScore >= 70) riskLevel = "red";
  else if (retentionRiskScore >= 40) riskLevel = "amber";

  return {
    retentionRiskScore,
    momentumScore,
    upgradeOpportunityScore,
    engagementScore,
    riskLevel,
    summary: notes.join(" "),
  };
}

/**
 * Calculate (or recalculate) score for a single student.
 * Upserts into ai_student_scores; safe to run repeatedly.
 */
export async function calculateScoreForStudent(
  ownerUserId: string,
  studentId: string,
  log = true,
): Promise<ScoreBreakdown | null> {
  const [student] = await db
    .select()
    .from(students)
    .where(and(eq(students.id, studentId), eq(students.userId, ownerUserId)));
  if (!student) return null;

  const since30 = daysAgoIso(30);
  const recent = await db
    .select()
    .from(attendanceRecords)
    .where(
      and(
        eq(attendanceRecords.userId, ownerUserId),
        eq(attendanceRecords.studentId, studentId),
        gte(attendanceRecords.date, since30),
      ),
    );
  const presentDates = recent
    .filter((r) => r.status === "present")
    .map((r) => r.date)
    .sort((a, b) => (a < b ? 1 : -1));

  // Active insights for this student
  const insights = await db
    .select()
    .from(aiStudentInsights)
    .where(
      and(
        eq(aiStudentInsights.userId, ownerUserId),
        eq(aiStudentInsights.studentId, studentId),
        sql`${aiStudentInsights.status} IN ('new','approved')`,
      ),
    );
  const hasGradingReadyInsight = insights.some((i) => i.insightType === "grading_ready");
  const hasUpgradeOpportunityInsight = insights.some((i) => i.insightType === "upgrade_opportunity");

  // Programme starter detection
  const enrolled = await db
    .select({ programmeId: studentProgrammes.programmeId })
    .from(studentProgrammes)
    .where(and(eq(studentProgrammes.userId, ownerUserId), eq(studentProgrammes.studentId, studentId)));
  let isOnStarterProgramme = false;
  if (enrolled.length > 0) {
    const programmeIds = enrolled.map((e) => e.programmeId);
    const progRows = await db
      .select()
      .from(programmes)
      .where(and(eq(programmes.userId, ownerUserId)));
    isOnStarterProgramme = progRows
      .filter((p) => programmeIds.includes(p.id))
      .some((p) => /discovery|starter|trial/i.test(p.name || ""));
  }

  // Recent belt promotion (within 30 days)
  let recentBeltPromotion = false;
  if (student.lastPromotedAt) {
    const promotedDays = (Date.now() - Date.parse(student.lastPromotedAt)) / 86_400_000;
    if (promotedDays <= 30) recentBeltPromotion = true;
  }

  const breakdown = computeScoresFromContext({
    student,
    presentDates,
    hasGradingReadyInsight,
    hasUpgradeOpportunityInsight,
    isOnStarterProgramme,
    recentBeltPromotion,
  });

  const nowIso = new Date().toISOString();
  // Upsert (unique on user_id+student_id)
  await db
    .insert(aiStudentScores)
    .values({
      userId: ownerUserId,
      studentId,
      retentionRiskScore: breakdown.retentionRiskScore,
      momentumScore: breakdown.momentumScore,
      upgradeOpportunityScore: breakdown.upgradeOpportunityScore,
      engagementScore: breakdown.engagementScore,
      riskLevel: breakdown.riskLevel,
      summary: breakdown.summary,
      calculatedAt: nowIso,
    })
    .onConflictDoUpdate({
      target: [aiStudentScores.userId, aiStudentScores.studentId],
      set: {
        retentionRiskScore: breakdown.retentionRiskScore,
        momentumScore: breakdown.momentumScore,
        upgradeOpportunityScore: breakdown.upgradeOpportunityScore,
        engagementScore: breakdown.engagementScore,
        riskLevel: breakdown.riskLevel,
        summary: breakdown.summary,
        calculatedAt: nowIso,
        updatedAt: nowIso,
      },
    });

  if (log) {
    await db.insert(aiActivityLog).values({
      userId: ownerUserId,
      studentId,
      action: "score_calculated",
      details: `Risk ${breakdown.retentionRiskScore} (${breakdown.riskLevel}) · Momentum ${breakdown.momentumScore} · Upgrade ${breakdown.upgradeOpportunityScore} · Engagement ${breakdown.engagementScore}`,
      createdBy: null,
    });
  }

  return breakdown;
}

/**
 * Calculate scores for all active students of a tenant.
 */
export async function calculateScoresForOwner(ownerUserId: string): Promise<{
  scanned: number;
  byRisk: { green: number; amber: number; red: number };
}> {
  const tenantStudents = await db
    .select({ id: students.id })
    .from(students)
    .where(and(eq(students.userId, ownerUserId), eq(students.status, "active")));

  const byRisk = { green: 0, amber: 0, red: 0 };
  for (const s of tenantStudents) {
    const result = await calculateScoreForStudent(ownerUserId, s.id, false);
    if (result) byRisk[result.riskLevel] += 1;
  }

  await db.insert(aiActivityLog).values({
    userId: ownerUserId,
    action: "scores_recalculated",
    details: `Recalculated scores for ${tenantStudents.length} students (red ${byRisk.red}, amber ${byRisk.amber}, green ${byRisk.green}).`,
    createdBy: null,
  });

  return { scanned: tenantStudents.length, byRisk };
}
