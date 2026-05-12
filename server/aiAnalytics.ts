import { db } from "./db";
import { and, eq, sql } from "drizzle-orm";
import {
  students,
  attendanceRecords,
  studentProgrammes,
  programmes,
  beltHistory,
  aiStudentScores,
  aiStudentInsights,
  aiActionSuggestions,
  aiOutcomeTracking,
  aiLearningMetrics,
  aiParentEngagementProfiles,
  aiAnalyticsSnapshots,
} from "@shared/schema";

const SNAPSHOT_TTL_MS = 60 * 60 * 1000; // 1 hour

export type AnalyticsMode = "off" | "watch" | "suggest";

export interface AnalyticsDashboard {
  mode: AnalyticsMode;
  cached: boolean;
  computedAt: string;
  retention: {
    activeStudents: number;
    cancelledStudents: number;
    atRiskStudents: number;
    studentsRecovered30d: number;
    retentionPct: number;
    attendanceRecoveryRate: number;
    avgAttendancePerWeek: number;
    avgEngagementScore: number;
    avgMomentumScore: number;
    studentsRecoveredThisMonth: number;
  };
  attendanceTrends: { weekStart: string; presentCount: number }[];
  programmes: Array<{ programmeId: string; programmeName: string; active: number; cancelled: number; retentionPct: number }>;
  riskBuckets: { red: number; amber: number; green: number };
  intervention: {
    totalAttempts: number;
    successful: number;
    failed: number;
    successRate: number;
    pendingApproval: number;
    approvedThisMonth: number;
    bestTone: string | null;
    bestAction: string | null;
    bestEventType: string | null;
  };
  grading: { last90dCount: number; uniqueStudents: number };
  parentEngagement: { high: number; medium: number; low: number };
  observations: string[];
}

function startOfWeek(d: Date): string {
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const m = new Date(d.setDate(diff));
  return m.toISOString().slice(0, 10);
}

function pct(num: number, denom: number): number {
  if (!denom) return 0;
  return Math.round((num / denom) * 1000) / 10;
}

export async function getDashboard(opts: {
  ownerUserId: string;
  mode: AnalyticsMode;
  forceRefresh?: boolean;
}): Promise<AnalyticsDashboard> {
  const { ownerUserId, mode, forceRefresh } = opts;

  // Cache check — OFF mode always recomputes (and never persists)
  if (!forceRefresh && mode !== "off") {
    const [cached] = await db
      .select()
      .from(aiAnalyticsSnapshots)
      .where(and(eq(aiAnalyticsSnapshots.schoolId, ownerUserId), eq(aiAnalyticsSnapshots.snapshotKey, "dashboard")));
    if (cached && cached.computedAt) {
      const age = Date.now() - new Date(cached.computedAt).getTime();
      if (age < SNAPSHOT_TTL_MS) {
        try {
          const payload = JSON.parse(cached.payload);
          return { ...payload, cached: true, computedAt: cached.computedAt, mode };
        } catch {}
      }
    }
  }

  // Live computation — uses aggregation SQL only, no per-row loops.
  const today = new Date();
  const ninetyAgo = new Date(today.getTime() - 90 * 86400000).toISOString().slice(0, 10);
  const thirtyAgo = new Date(today.getTime() - 30 * 86400000).toISOString().slice(0, 10);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().slice(0, 10);

  // 1. Student status counts
  const studentRows = await db
    .select({ status: students.status, count: sql<number>`count(*)::int` })
    .from(students)
    .where(eq(students.userId, ownerUserId))
    .groupBy(students.status);
  const statusMap = new Map<string, number>();
  for (const r of studentRows) statusMap.set(r.status, r.count);
  const activeStudents = statusMap.get("active") || 0;
  const cancelledStudents = (statusMap.get("cancelled") || 0) + (statusMap.get("inactive") || 0);

  // 2. Risk buckets from aiStudentScores
  const riskRows = await db
    .select({ level: aiStudentScores.riskLevel, count: sql<number>`count(*)::int`, avgEng: sql<number>`coalesce(avg(${aiStudentScores.engagementScore}),0)::float`, avgMom: sql<number>`coalesce(avg(${aiStudentScores.momentumScore}),0)::float` })
    .from(aiStudentScores)
    .where(eq(aiStudentScores.userId, ownerUserId))
    .groupBy(aiStudentScores.riskLevel);
  const riskBuckets = { red: 0, amber: 0, green: 0 };
  let avgEng = 0;
  let avgMom = 0;
  let totalScored = 0;
  for (const r of riskRows) {
    if (r.level === "red") riskBuckets.red = r.count;
    if (r.level === "amber") riskBuckets.amber = r.count;
    if (r.level === "green") riskBuckets.green = r.count;
    avgEng += (r.avgEng || 0) * r.count;
    avgMom += (r.avgMom || 0) * r.count;
    totalScored += r.count;
  }
  avgEng = totalScored ? Math.round(avgEng / totalScored) : 0;
  avgMom = totalScored ? Math.round(avgMom / totalScored) : 0;
  const atRiskStudents = riskBuckets.red + riskBuckets.amber;

  // 3. Attendance trend last 90 days, weekly buckets
  const attendRows = await db
    .select({ d: attendanceRecords.date, c: sql<number>`count(*)::int` })
    .from(attendanceRecords)
    .where(and(
      eq(attendanceRecords.userId, ownerUserId),
      eq(attendanceRecords.status, "present"),
      sql`${attendanceRecords.date} >= ${ninetyAgo}`,
    ))
    .groupBy(attendanceRecords.date)
    .orderBy(attendanceRecords.date);
  const weekBuckets = new Map<string, number>();
  let totalLast30 = 0;
  for (const r of attendRows) {
    const wk = startOfWeek(new Date(r.d + "T00:00:00"));
    weekBuckets.set(wk, (weekBuckets.get(wk) || 0) + r.c);
    if (r.d >= thirtyAgo) totalLast30 += r.c;
  }
  const attendanceTrends = Array.from(weekBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([weekStart, presentCount]) => ({ weekStart, presentCount }));
  const avgAttendancePerWeek = activeStudents > 0
    ? Math.round((totalLast30 / Math.max(1, activeStudents) / 4.3) * 10) / 10
    : 0;

  // 4. Programme retention
  const progEnrollRows = await db
    .select({ programmeId: studentProgrammes.programmeId, status: studentProgrammes.status, c: sql<number>`count(*)::int` })
    .from(studentProgrammes)
    .where(eq(studentProgrammes.userId, ownerUserId))
    .groupBy(studentProgrammes.programmeId, studentProgrammes.status);
  const progNames = await db
    .select({ id: programmes.id, name: programmes.name })
    .from(programmes)
    .where(eq(programmes.userId, ownerUserId));
  const progNameMap = new Map(progNames.map((p) => [p.id, p.name]));
  const progAgg = new Map<string, { active: number; cancelled: number }>();
  for (const r of progEnrollRows) {
    const cur = progAgg.get(r.programmeId) || { active: 0, cancelled: 0 };
    if (r.status === "active") cur.active += r.c;
    else if (r.status === "cancelled") cur.cancelled += r.c;
    progAgg.set(r.programmeId, cur);
  }
  const programmesArr = Array.from(progAgg.entries()).map(([programmeId, v]) => ({
    programmeId,
    programmeName: progNameMap.get(programmeId) || "Unknown programme",
    active: v.active,
    cancelled: v.cancelled,
    retentionPct: pct(v.active, v.active + v.cancelled),
  })).sort((a, b) => b.active - a.active);

  // 5. Intervention performance — reuse aiLearningMetrics + aiOutcomeTracking
  const learningRows = await db.select().from(aiLearningMetrics).where(eq(aiLearningMetrics.schoolId, ownerUserId));
  let totalAttempts = 0;
  let successful = 0;
  let failed = 0;
  const toneScores = new Map<string, { hits: number; n: number }>();
  const actionScores = new Map<string, { hits: number; n: number }>();
  const eventScores = new Map<string, { hits: number; n: number }>();
  for (const r of learningRows) {
    totalAttempts += r.totalAttempts || 0;
    successful += r.successfulOutcomes || 0;
    failed += r.failedOutcomes || 0;
    if (r.messageTone) {
      const c = toneScores.get(r.messageTone) || { hits: 0, n: 0 };
      c.hits += r.successfulOutcomes || 0;
      c.n += r.totalAttempts || 0;
      toneScores.set(r.messageTone, c);
    }
    if (r.actionType) {
      const c = actionScores.get(r.actionType) || { hits: 0, n: 0 };
      c.hits += r.successfulOutcomes || 0;
      c.n += r.totalAttempts || 0;
      actionScores.set(r.actionType, c);
    }
    if (r.eventType) {
      const c = eventScores.get(r.eventType) || { hits: 0, n: 0 };
      c.hits += r.successfulOutcomes || 0;
      c.n += r.totalAttempts || 0;
      eventScores.set(r.eventType, c);
    }
  }
  const pickBest = (m: Map<string, { hits: number; n: number }>) => {
    let best: string | null = null;
    let bestRate = -1;
    for (const [k, v] of m) {
      if (v.n < 2) continue;
      const rate = v.hits / v.n;
      if (rate > bestRate) { bestRate = rate; best = k; }
    }
    return best;
  };

  // Pending approvals + approved this month
  const [pendingRow] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(aiActionSuggestions)
    .where(and(eq(aiActionSuggestions.userId, ownerUserId), eq(aiActionSuggestions.approvalStatus, "pending")));
  const [approvedRow] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(aiActionSuggestions)
    .where(and(eq(aiActionSuggestions.userId, ownerUserId), eq(aiActionSuggestions.approvalStatus, "approved"), sql`${aiActionSuggestions.approvedAt} >= ${monthStart}`));

  // Recovered students this month — outcomes with positive score in current month
  const [recoveredMonthRow] = await db
    .select({ c: sql<number>`count(distinct ${aiOutcomeTracking.studentId})::int` })
    .from(aiOutcomeTracking)
    .where(and(eq(aiOutcomeTracking.schoolId, ownerUserId), sql`${aiOutcomeTracking.outcomeScore} > 0`, sql`${aiOutcomeTracking.measuredFromDate} >= ${monthStart}`));
  const [recovered30Row] = await db
    .select({ c: sql<number>`count(distinct ${aiOutcomeTracking.studentId})::int` })
    .from(aiOutcomeTracking)
    .where(and(eq(aiOutcomeTracking.schoolId, ownerUserId), sql`${aiOutcomeTracking.outcomeScore} > 0`, sql`${aiOutcomeTracking.measuredFromDate} >= ${thirtyAgo}`));

  // 6. Grading progression (belt promotions in last 90 days)
  const [gradingRow] = await db
    .select({ c: sql<number>`count(*)::int`, u: sql<number>`count(distinct ${beltHistory.studentId})::int` })
    .from(beltHistory)
    .where(and(eq(beltHistory.userId, ownerUserId), sql`${beltHistory.datePassed} >= ${ninetyAgo}`));

  // 7. Parent engagement summary
  const peRows = await db
    .select({ level: aiParentEngagementProfiles.engagementLevel, c: sql<number>`count(*)::int` })
    .from(aiParentEngagementProfiles)
    .where(eq(aiParentEngagementProfiles.schoolId, ownerUserId))
    .groupBy(aiParentEngagementProfiles.engagementLevel);
  const peBuckets = { high: 0, medium: 0, low: 0 };
  for (const r of peRows) {
    if (r.level === "high") peBuckets.high = r.c;
    else if (r.level === "low") peBuckets.low = r.c;
    else peBuckets.medium = r.c;
  }

  // 8. Observations (template-driven; OpenAI hook can be added later)
  const observations: string[] = [];
  const successRate = pct(successful, totalAttempts);
  if (totalAttempts >= 3) {
    observations.push(`Overall AI intervention recovery is at ${successRate}% across ${totalAttempts} measured outcomes.`);
  }
  const bestTone = pickBest(toneScores);
  if (bestTone) observations.push(`'${bestTone.replace(/_/g, " ")}' messages are currently your highest-converting tone.`);
  const bestAction = pickBest(actionScores);
  if (bestAction) observations.push(`'${bestAction.replace(/_/g, " ")}' is your most effective intervention type.`);
  const bestEvent = pickBest(eventScores);
  if (bestEvent) observations.push(`Your team handles '${bestEvent.replace(/_/g, " ")}' insights particularly well.`);
  if (riskBuckets.red > 0) observations.push(`${riskBuckets.red} students are currently at red-level risk and need owner attention.`);
  if (peBuckets.high > 0) observations.push(`${peBuckets.high} families are highly engaged — strong candidates for testimonials or referrals.`);
  if (programmesArr.length) {
    const top = programmesArr[0];
    observations.push(`Your strongest programme by retention is "${top.programmeName}" at ${top.retentionPct}%.`);
  }

  const totalKnown = activeStudents + cancelledStudents;
  const retentionPct = pct(activeStudents, totalKnown);
  const attendanceRecoveryRate = totalAttempts ? pct(successful, totalAttempts) : 0;

  const result: AnalyticsDashboard = {
    mode,
    cached: false,
    computedAt: new Date().toISOString(),
    retention: {
      activeStudents,
      cancelledStudents,
      atRiskStudents,
      studentsRecovered30d: recovered30Row?.c || 0,
      retentionPct,
      attendanceRecoveryRate,
      avgAttendancePerWeek,
      avgEngagementScore: avgEng,
      avgMomentumScore: avgMom,
      studentsRecoveredThisMonth: recoveredMonthRow?.c || 0,
    },
    attendanceTrends,
    programmes: programmesArr,
    riskBuckets,
    intervention: {
      totalAttempts,
      successful,
      failed,
      successRate,
      pendingApproval: pendingRow?.c || 0,
      approvedThisMonth: approvedRow?.c || 0,
      bestTone,
      bestAction,
      bestEventType: bestEvent,
    },
    grading: { last90dCount: gradingRow?.c || 0, uniqueStudents: gradingRow?.u || 0 },
    parentEngagement: peBuckets,
    observations,
  };

  // Persist snapshot (only when AI mode is not off — keeps cache writes traceable)
  if (mode !== "off") {
    try {
      const payload = JSON.stringify(result);
      const now = new Date().toISOString();
      const [existing] = await db
        .select()
        .from(aiAnalyticsSnapshots)
        .where(and(eq(aiAnalyticsSnapshots.schoolId, ownerUserId), eq(aiAnalyticsSnapshots.snapshotKey, "dashboard")));
      if (existing) {
        await db.update(aiAnalyticsSnapshots).set({ payload, computedAt: now }).where(eq(aiAnalyticsSnapshots.id, existing.id));
      } else {
        await db.insert(aiAnalyticsSnapshots).values({ schoolId: ownerUserId, snapshotKey: "dashboard", payload });
      }
    } catch {}
  }

  return result;
}

function csvEscape(s: any): string {
  if (s == null) return "";
  let str = String(s);
  // Neutralize spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) str = "'" + str;
  if (str.includes(",") || str.includes('"') || str.includes("\n")) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

export function buildCsv(type: string, dashboard: AnalyticsDashboard): { filename: string; csv: string } {
  switch (type) {
    case "retention": {
      const r = dashboard.retention;
      const rows = [
        ["Metric", "Value"],
        ["Active students", r.activeStudents],
        ["Cancelled / inactive students", r.cancelledStudents],
        ["At-risk students", r.atRiskStudents],
        ["Students recovered (30d)", r.studentsRecovered30d],
        ["Students recovered this month", r.studentsRecoveredThisMonth],
        ["Retention %", r.retentionPct],
        ["Attendance recovery rate %", r.attendanceRecoveryRate],
        ["Avg classes/week", r.avgAttendancePerWeek],
        ["Avg engagement score", r.avgEngagementScore],
        ["Avg momentum score", r.avgMomentumScore],
      ];
      return { filename: "retention-report.csv", csv: rows.map((r) => r.map(csvEscape).join(",")).join("\n") };
    }
    case "programmes": {
      const rows: any[][] = [["Programme", "Active", "Cancelled", "Retention %"]];
      for (const p of dashboard.programmes) rows.push([p.programmeName, p.active, p.cancelled, p.retentionPct]);
      return { filename: "programmes-report.csv", csv: rows.map((r) => r.map(csvEscape).join(",")).join("\n") };
    }
    case "intervention": {
      const i = dashboard.intervention;
      const rows = [
        ["Metric", "Value"],
        ["Total attempts", i.totalAttempts],
        ["Successful outcomes", i.successful],
        ["Failed outcomes", i.failed],
        ["Success rate %", i.successRate],
        ["Best tone", i.bestTone || ""],
        ["Best action type", i.bestAction || ""],
        ["Best event type", i.bestEventType || ""],
        ["Pending approval", i.pendingApproval],
        ["Approved this month", i.approvedThisMonth],
      ];
      return { filename: "intervention-report.csv", csv: rows.map((r) => r.map(csvEscape).join(",")).join("\n") };
    }
    case "attendance": {
      const rows: any[][] = [["Week starting", "Present count"]];
      for (const a of dashboard.attendanceTrends) rows.push([a.weekStart, a.presentCount]);
      return { filename: "attendance-recovery-report.csv", csv: rows.map((r) => r.map(csvEscape).join(",")).join("\n") };
    }
    default:
      return { filename: "report.csv", csv: "Metric,Value\nUnknown,0" };
  }
}
