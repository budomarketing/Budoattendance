import { db } from "./db";
import { and, eq, sql, inArray } from "drizzle-orm";
import {
  franchiseGroups,
  franchiseMembers,
  students,
  studentProgrammes,
  attendanceRecords,
  aiStudentScores,
  aiActionSuggestions,
  aiOutcomeTracking,
  aiLearningMetrics,
  aiParentEngagementProfiles,
  aiDailyBriefings,
  aiSchoolHealthScores,
  aiNetworkAlerts,
  aiActivityLog,
} from "@shared/schema";

export type NetworkAccess =
  | { kind: "none" }
  | { kind: "single_school"; schoolId: string }
  | { kind: "network_owner"; networkId: string; schoolIds: string[] }
  | { kind: "super_admin"; networks: { networkId: string; schoolIds: string[] }[] };

export interface SchoolMetrics {
  schoolId: string;
  schoolName: string;
  activeStudents: number;
  cancelledStudents: number;
  redRisk: number;
  amberRisk: number;
  greenRisk: number;
  retentionRate: number;
  recoveryRate: number;
  upgradeConversionRate: number;
  openRecommendations: number;
  recoveredThisMonth: number;
  avgAttendancePerWeek: number;
  highEngagedFamilies: number;
  interventionAttempts: number;
  interventionSuccesses: number;
  interventionSuccessRate: number;
  lastBriefingDate: string | null;
  healthScore: number;
  healthStatus: "healthy" | "watch" | "needs_support" | "urgent";
  summary: string;
}

export interface NetworkDashboard {
  networkId: string;
  networkName: string;
  totals: {
    schools: number;
    activeStudents: number;
    redRisk: number;
    amberRisk: number;
    recoveredThisMonth: number;
    openRecommendations: number;
    upgradeOpportunities: number;
    avgRetentionRate: number;
    avgAttendancePerWeek: number;
    interventionSuccessRate: number;
    schoolsNeedingSupport: number;
  };
  schools: SchoolMetrics[];
  highlights: {
    bestPerforming: SchoolMetrics | null;
    needsMostSupport: SchoolMetrics | null;
    highestRecovery: SchoolMetrics | null;
    mostAtRisk: SchoolMetrics | null;
    mostOpenRecommendations: SchoolMetrics | null;
    strongestUpgrade: SchoolMetrics | null;
  };
  insights: string[];
  computedAt: string;
}

export async function resolveNetworkAccess(opts: { userId: string; role: string }): Promise<NetworkAccess> {
  const { userId, role } = opts;
  const lowerRole = String(role || "").toLowerCase();
  if (!userId) return { kind: "none" };

  // Hard deny instructor / parent / student roles before any network lookup —
  // these never get network or single-school dashboard access here.
  if (lowerRole === "instructor" || lowerRole === "parent" || lowerRole === "student" || lowerRole === "staff") {
    return { kind: "none" };
  }

  // Superadmin sees all networks (single grouped query, not per-network N+1)
  if (lowerRole === "superadmin") {
    const groups = await db.select().from(franchiseGroups);
    if (!groups.length) return { kind: "super_admin", networks: [] };
    const allMembers = await db
      .select({ groupId: franchiseMembers.franchiseGroupId, sid: franchiseMembers.schoolUserId })
      .from(franchiseMembers)
      .where(and(inArray(franchiseMembers.franchiseGroupId, groups.map((g) => g.id)), eq(franchiseMembers.status, "active")));
    const byGroup = new Map<string, string[]>();
    for (const m of allMembers) if (m.sid) {
      const arr = byGroup.get(m.groupId) || [];
      arr.push(m.sid);
      byGroup.set(m.groupId, arr);
    }
    return { kind: "super_admin", networks: groups.map((g) => ({ networkId: g.id, schoolIds: byGroup.get(g.id) || [] })) };
  }

  // Network owner = HQ owner of a franchise group (auth user must own the group)
  const [ownedGroup] = await db.select().from(franchiseGroups).where(eq(franchiseGroups.ownerId, userId));
  if (ownedGroup) {
    const members = await db
      .select({ id: franchiseMembers.schoolUserId })
      .from(franchiseMembers)
      .where(and(eq(franchiseMembers.franchiseGroupId, ownedGroup.id), eq(franchiseMembers.status, "active")));
    return { kind: "network_owner", networkId: ownedGroup.id, schoolIds: members.map((m) => m.id!).filter(Boolean) };
  }

  // Single-school owner sees only their school
  if (lowerRole === "owner" || lowerRole === "admin" || lowerRole === "manager") {
    return { kind: "single_school", schoolId: userId };
  }

  return { kind: "none" };
}

function pct(num: number, denom: number, decimals = 1): number {
  if (!denom) return 0;
  const f = Math.pow(10, decimals);
  return Math.round((num / denom) * 100 * f) / f;
}

function startOfMonth(): string {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
}

function thirtyDaysAgo(): string {
  return new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
}

function calcHealthScore(m: Omit<SchoolMetrics, "healthScore" | "healthStatus" | "summary">): {
  score: number;
  status: SchoolMetrics["healthStatus"];
  summary: string;
} {
  let score = 100;
  const reasons: string[] = [];

  const total = Math.max(1, m.activeStudents);
  const redPct = (m.redRisk / total) * 100;
  const amberPct = (m.amberRisk / total) * 100;

  // Subtractions
  if (redPct > 0) {
    const sub = Math.min(30, Math.round(redPct));
    score -= sub;
    if (sub >= 10) reasons.push(`${redPct.toFixed(0)}% of active students are at red risk`);
  }
  if (amberPct > 15) {
    const sub = Math.min(15, Math.round((amberPct - 15) / 2));
    score -= sub;
  }
  if (m.recoveryRate < 50 && m.interventionAttempts >= 3) {
    const sub = Math.min(20, Math.round((50 - m.recoveryRate) / 2));
    score -= sub;
    reasons.push(`recovery rate below benchmark at ${m.recoveryRate}%`);
  }
  if (m.openRecommendations > 5) {
    const sub = Math.min(15, Math.round((m.openRecommendations - 5) / 2));
    score -= sub;
    if (m.openRecommendations >= 10) reasons.push(`${m.openRecommendations} unresolved AI recommendations`);
  }

  // Additions
  if (m.recoveryRate >= 60 && m.interventionAttempts >= 3) {
    score += Math.min(5, Math.round((m.recoveryRate - 60) / 4));
    reasons.push(`strong recovery at ${m.recoveryRate}%`);
  }
  if (m.highEngagedFamilies > 0) {
    score += Math.min(5, Math.floor(m.highEngagedFamilies / 2));
  }
  if (m.upgradeConversionRate >= 25) {
    score += Math.min(5, Math.round((m.upgradeConversionRate - 25) / 5));
    reasons.push(`good upgrade conversion at ${m.upgradeConversionRate}%`);
  }

  score = Math.max(0, Math.min(100, score));
  let status: SchoolMetrics["healthStatus"] = "healthy";
  if (score < 40) status = "urgent";
  else if (score < 60) status = "needs_support";
  else if (score < 80) status = "watch";

  const summary = reasons.length ? reasons.join("; ") : "Performance is stable across key indicators.";
  return { score, status, summary };
}

async function computeMetricsForSchools(schoolIds: string[], nameMap: Map<string, string>): Promise<Map<string, SchoolMetrics>> {
  const out = new Map<string, SchoolMetrics>();
  if (!schoolIds.length) return out;
  const monthStart = startOfMonth();
  const since30 = thirtyDaysAgo();

  // 1. Student status counts — single grouped query
  const studentRows = await db
    .select({ uid: students.userId, status: students.status, c: sql<number>`count(*)::int` })
    .from(students)
    .where(inArray(students.userId, schoolIds))
    .groupBy(students.userId, students.status);

  // 2. Risk levels
  const riskRows = await db
    .select({ uid: aiStudentScores.userId, level: aiStudentScores.riskLevel, c: sql<number>`count(*)::int` })
    .from(aiStudentScores)
    .where(inArray(aiStudentScores.userId, schoolIds))
    .groupBy(aiStudentScores.userId, aiStudentScores.riskLevel);

  // 3. Programme retention
  const progRows = await db
    .select({ uid: studentProgrammes.userId, status: studentProgrammes.status, c: sql<number>`count(*)::int` })
    .from(studentProgrammes)
    .where(inArray(studentProgrammes.userId, schoolIds))
    .groupBy(studentProgrammes.userId, studentProgrammes.status);

  // 4. Open recommendations
  const openRows = await db
    .select({ uid: aiActionSuggestions.userId, c: sql<number>`count(*)::int` })
    .from(aiActionSuggestions)
    .where(and(inArray(aiActionSuggestions.userId, schoolIds), eq(aiActionSuggestions.approvalStatus, "pending")))
    .groupBy(aiActionSuggestions.userId);

  // 5. Recovered this month + upgrade outcomes (single query each, grouped by school)
  const recoveredRows = await db
    .select({ sid: aiOutcomeTracking.schoolId, c: sql<number>`count(distinct ${aiOutcomeTracking.studentId})::int` })
    .from(aiOutcomeTracking)
    .where(and(
      inArray(aiOutcomeTracking.schoolId, schoolIds),
      sql`${aiOutcomeTracking.outcomeScore} > 0`,
      sql`${aiOutcomeTracking.measuredFromDate} >= ${monthStart}`,
    ))
    .groupBy(aiOutcomeTracking.schoolId);

  const upgradeRows = await db
    .select({ sid: aiOutcomeTracking.schoolId, type: aiOutcomeTracking.outcomeType, c: sql<number>`count(*)::int` })
    .from(aiOutcomeTracking)
    .where(and(inArray(aiOutcomeTracking.schoolId, schoolIds), inArray(aiOutcomeTracking.outcomeType, ["upgrade_completed", "no_change_upgrade"])))
    .groupBy(aiOutcomeTracking.schoolId, aiOutcomeTracking.outcomeType);

  // 6. Learning metrics — totals per school
  const learnRows = await db
    .select({ sid: aiLearningMetrics.schoolId, attempts: sql<number>`coalesce(sum(${aiLearningMetrics.totalAttempts}),0)::int`, succ: sql<number>`coalesce(sum(${aiLearningMetrics.successfulOutcomes}),0)::int` })
    .from(aiLearningMetrics)
    .where(inArray(aiLearningMetrics.schoolId, schoolIds))
    .groupBy(aiLearningMetrics.schoolId);

  // 7. Attendance last 30d
  const attRows = await db
    .select({ uid: attendanceRecords.userId, c: sql<number>`count(*)::int` })
    .from(attendanceRecords)
    .where(and(
      inArray(attendanceRecords.userId, schoolIds),
      eq(attendanceRecords.status, "present"),
      sql`${attendanceRecords.date} >= ${since30}`,
    ))
    .groupBy(attendanceRecords.userId);

  // 8. High-engaged parents
  const peRows = await db
    .select({ sid: aiParentEngagementProfiles.schoolId, c: sql<number>`count(*)::int` })
    .from(aiParentEngagementProfiles)
    .where(and(inArray(aiParentEngagementProfiles.schoolId, schoolIds), eq(aiParentEngagementProfiles.engagementLevel, "high")))
    .groupBy(aiParentEngagementProfiles.schoolId);

  // 9. Last briefing date per school (window fn would be ideal; group max is safe)
  const briefingRows = await db
    .select({ sid: aiDailyBriefings.schoolId, d: sql<string>`max(${aiDailyBriefings.briefingDate})` })
    .from(aiDailyBriefings)
    .where(inArray(aiDailyBriefings.schoolId, schoolIds))
    .groupBy(aiDailyBriefings.schoolId);

  // Build per-school maps
  const studentMap = new Map<string, { active: number; cancelled: number }>();
  for (const r of studentRows) {
    const cur = studentMap.get(r.uid) || { active: 0, cancelled: 0 };
    if (r.status === "active") cur.active = r.c;
    else if (r.status === "cancelled" || r.status === "inactive") cur.cancelled += r.c;
    studentMap.set(r.uid, cur);
  }
  const riskMap = new Map<string, { red: number; amber: number; green: number }>();
  for (const r of riskRows) {
    const cur = riskMap.get(r.uid) || { red: 0, amber: 0, green: 0 };
    if (r.level === "red") cur.red = r.c;
    else if (r.level === "amber") cur.amber = r.c;
    else if (r.level === "green") cur.green = r.c;
    riskMap.set(r.uid, cur);
  }
  const progMap = new Map<string, { active: number; cancelled: number }>();
  for (const r of progRows) {
    const cur = progMap.get(r.uid) || { active: 0, cancelled: 0 };
    if (r.status === "active") cur.active = r.c;
    else if (r.status === "cancelled") cur.cancelled = r.c;
    progMap.set(r.uid, cur);
  }
  const openMap = new Map(openRows.map((r) => [r.uid, r.c]));
  const recoveredMap = new Map(recoveredRows.map((r) => [r.sid, r.c]));
  const upgradeMap = new Map<string, { won: number; noChange: number }>();
  for (const r of upgradeRows) {
    const cur = upgradeMap.get(r.sid) || { won: 0, noChange: 0 };
    if (r.type === "upgrade_completed") cur.won = r.c;
    else if (r.type === "no_change_upgrade") cur.noChange = r.c;
    upgradeMap.set(r.sid, cur);
  }
  const learnMap = new Map(learnRows.map((r) => [r.sid, { attempts: r.attempts, succ: r.succ }]));
  const attMap = new Map(attRows.map((r) => [r.uid, r.c]));
  const peMap = new Map(peRows.map((r) => [r.sid, r.c]));
  const briefMap = new Map(briefingRows.map((r) => [r.sid, r.d]));

  for (const schoolId of schoolIds) {
    const stu = studentMap.get(schoolId) || { active: 0, cancelled: 0 };
    const risk = riskMap.get(schoolId) || { red: 0, amber: 0, green: 0 };
    const prog = progMap.get(schoolId) || { active: 0, cancelled: 0 };
    const upg = upgradeMap.get(schoolId) || { won: 0, noChange: 0 };
    const learn = learnMap.get(schoolId) || { attempts: 0, succ: 0 };
    const totalLast30 = attMap.get(schoolId) || 0;
    const upgradeAttempts = upg.won + upg.noChange;
    const upgradeConversionRate = pct(upg.won, upgradeAttempts, 0);
    const interventionSuccessRate = pct(learn.succ, learn.attempts, 0);
    const retentionRate = pct(prog.active, prog.active + prog.cancelled, 0);
    const studentRetention = pct(stu.active, stu.active + stu.cancelled, 0);
    const blendedRetention = Math.round(((retentionRate || studentRetention) + studentRetention) / 2);
    const avgAttendancePerWeek = stu.active > 0 ? Math.round((totalLast30 / Math.max(1, stu.active) / 4.3) * 10) / 10 : 0;

    const partial = {
      schoolId,
      schoolName: nameMap.get(schoolId) || "School",
      activeStudents: stu.active,
      cancelledStudents: stu.cancelled,
      redRisk: risk.red,
      amberRisk: risk.amber,
      greenRisk: risk.green,
      retentionRate: blendedRetention,
      recoveryRate: interventionSuccessRate,
      upgradeConversionRate,
      openRecommendations: openMap.get(schoolId) || 0,
      recoveredThisMonth: recoveredMap.get(schoolId) || 0,
      avgAttendancePerWeek,
      highEngagedFamilies: peMap.get(schoolId) || 0,
      interventionAttempts: learn.attempts,
      interventionSuccesses: learn.succ,
      interventionSuccessRate,
      lastBriefingDate: briefMap.get(schoolId) || null,
    };
    const { score, status, summary } = calcHealthScore(partial);
    out.set(schoolId, { ...partial, healthScore: score, healthStatus: status, summary });
  }
  return out;
}

async function computeMetricsForSchool(schoolId: string): Promise<SchoolMetrics> {
  const monthStart = startOfMonth();
  const since30 = thirtyDaysAgo();

  // Student counts
  const studentRows = await db
    .select({ status: students.status, c: sql<number>`count(*)::int` })
    .from(students)
    .where(eq(students.userId, schoolId))
    .groupBy(students.status);
  let activeStudents = 0;
  let cancelledStudents = 0;
  for (const r of studentRows) {
    if (r.status === "active") activeStudents = r.c;
    else if (r.status === "cancelled" || r.status === "inactive") cancelledStudents += r.c;
  }

  // Risk
  const riskRows = await db
    .select({ level: aiStudentScores.riskLevel, c: sql<number>`count(*)::int` })
    .from(aiStudentScores)
    .where(eq(aiStudentScores.userId, schoolId))
    .groupBy(aiStudentScores.riskLevel);
  let redRisk = 0;
  let amberRisk = 0;
  let greenRisk = 0;
  for (const r of riskRows) {
    if (r.level === "red") redRisk = r.c;
    else if (r.level === "amber") amberRisk = r.c;
    else if (r.level === "green") greenRisk = r.c;
  }

  // Programme retention (active vs cancelled)
  const progRows = await db
    .select({ status: studentProgrammes.status, c: sql<number>`count(*)::int` })
    .from(studentProgrammes)
    .where(eq(studentProgrammes.userId, schoolId))
    .groupBy(studentProgrammes.status);
  let progActive = 0;
  let progCancelled = 0;
  for (const r of progRows) {
    if (r.status === "active") progActive = r.c;
    else if (r.status === "cancelled") progCancelled = r.c;
  }

  // Open recommendations
  const [openRow] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(aiActionSuggestions)
    .where(and(eq(aiActionSuggestions.userId, schoolId), eq(aiActionSuggestions.approvalStatus, "pending")));

  // Recovered this month
  const [recoveredRow] = await db
    .select({ c: sql<number>`count(distinct ${aiOutcomeTracking.studentId})::int` })
    .from(aiOutcomeTracking)
    .where(and(
      eq(aiOutcomeTracking.schoolId, schoolId),
      sql`${aiOutcomeTracking.outcomeScore} > 0`,
      sql`${aiOutcomeTracking.measuredFromDate} >= ${monthStart}`,
    ));

  // Upgrade conversion = upgrade_completed outcomes / upgrade_opportunity attempts
  const [upgradeAttemptsRow] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(aiOutcomeTracking)
    .where(and(eq(aiOutcomeTracking.schoolId, schoolId), eq(aiOutcomeTracking.outcomeType, "no_change_upgrade")));
  const [upgradeWonRow] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(aiOutcomeTracking)
    .where(and(eq(aiOutcomeTracking.schoolId, schoolId), eq(aiOutcomeTracking.outcomeType, "upgrade_completed")));
  const upgradeAttempts = (upgradeAttemptsRow?.c || 0) + (upgradeWonRow?.c || 0);
  const upgradeConversionRate = pct(upgradeWonRow?.c || 0, upgradeAttempts, 0);

  // Intervention success (from learning metrics)
  const learningRows = await db.select().from(aiLearningMetrics).where(eq(aiLearningMetrics.schoolId, schoolId));
  let attempts = 0;
  let successes = 0;
  for (const r of learningRows) {
    attempts += r.totalAttempts || 0;
    successes += r.successfulOutcomes || 0;
  }
  const interventionSuccessRate = pct(successes, attempts, 0);

  // Attendance last 30d
  const [attRow] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(attendanceRecords)
    .where(and(
      eq(attendanceRecords.userId, schoolId),
      eq(attendanceRecords.status, "present"),
      sql`${attendanceRecords.date} >= ${since30}`,
    ));
  const totalLast30 = attRow?.c || 0;
  const avgAttendancePerWeek = activeStudents > 0
    ? Math.round((totalLast30 / Math.max(1, activeStudents) / 4.3) * 10) / 10
    : 0;

  // Parent engagement
  const [highEngagedRow] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(aiParentEngagementProfiles)
    .where(and(eq(aiParentEngagementProfiles.schoolId, schoolId), eq(aiParentEngagementProfiles.engagementLevel, "high")));

  // Last briefing
  const [briefingRow] = await db
    .select({ d: aiDailyBriefings.briefingDate })
    .from(aiDailyBriefings)
    .where(eq(aiDailyBriefings.schoolId, schoolId))
    .orderBy(sql`${aiDailyBriefings.briefingDate} desc`)
    .limit(1);

  // School name from franchise members
  const [memberName] = await db
    .select({ n: franchiseMembers.schoolName })
    .from(franchiseMembers)
    .where(eq(franchiseMembers.schoolUserId, schoolId))
    .limit(1);

  const retentionRate = pct(progActive, progActive + progCancelled, 0);
  const studentRetention = pct(activeStudents, activeStudents + cancelledStudents, 0);
  const blendedRetention = Math.round(((retentionRate || studentRetention) + studentRetention) / 2);

  const partial = {
    schoolId,
    schoolName: memberName?.n || "School",
    activeStudents,
    cancelledStudents,
    redRisk,
    amberRisk,
    greenRisk,
    retentionRate: blendedRetention,
    recoveryRate: interventionSuccessRate,
    upgradeConversionRate,
    openRecommendations: openRow?.c || 0,
    recoveredThisMonth: recoveredRow?.c || 0,
    avgAttendancePerWeek,
    highEngagedFamilies: highEngagedRow?.c || 0,
    interventionAttempts: attempts,
    interventionSuccesses: successes,
    interventionSuccessRate,
    lastBriefingDate: briefingRow?.d || null,
  };
  const { score, status, summary } = calcHealthScore(partial);
  return { ...partial, healthScore: score, healthStatus: status, summary };
}

async function persistHealthScore(networkId: string, m: SchoolMetrics) {
  const now = new Date().toISOString();
  const [existing] = await db
    .select()
    .from(aiSchoolHealthScores)
    .where(and(eq(aiSchoolHealthScores.networkId, networkId), eq(aiSchoolHealthScores.schoolId, m.schoolId)));
  const values = {
    schoolId: m.schoolId,
    networkId,
    healthScore: m.healthScore,
    healthStatus: m.healthStatus,
    redRiskCount: m.redRisk,
    amberRiskCount: m.amberRisk,
    retentionRate: Math.round(m.retentionRate),
    recoveryRate: Math.round(m.recoveryRate),
    upgradeConversionRate: Math.round(m.upgradeConversionRate),
    openRecommendationsCount: m.openRecommendations,
    summary: m.summary,
  };
  if (existing) {
    await db.update(aiSchoolHealthScores).set({ ...values, calculatedAt: now, updatedAt: now }).where(eq(aiSchoolHealthScores.id, existing.id));
  } else {
    await db.insert(aiSchoolHealthScores).values(values);
  }
  try {
    await db.insert(aiActivityLog).values({
      userId: m.schoolId,
      action: "school_health_score_calculated",
      details: JSON.stringify({ networkId, score: m.healthScore, status: m.healthStatus }),
      createdBy: null,
    } as any);
  } catch {}
}

async function generateAlertsForSchool(networkId: string, m: SchoolMetrics) {
  const alerts: { type: string; priority: string; title: string; description: string; action: string }[] = [];
  if (m.healthStatus === "urgent") {
    alerts.push({
      type: "school_retention_drop",
      priority: "urgent",
      title: `${m.schoolName}: urgent attention needed`,
      description: m.summary,
      action: "Review red-risk students and intervention performance with the school owner.",
    });
  }
  if (m.redRisk > 0 && (m.redRisk / Math.max(1, m.activeStudents)) > 0.15) {
    alerts.push({
      type: "high_risk_students_spike",
      priority: "high",
      title: `${m.schoolName}: high concentration of red-risk students`,
      description: `${m.redRisk} of ${m.activeStudents} active students are at red risk.`,
      action: "Schedule a recovery sprint and review insights with the head instructor.",
    });
  }
  if (m.openRecommendations >= 10) {
    alerts.push({
      type: "unresolved_recommendations",
      priority: "medium",
      title: `${m.schoolName}: ${m.openRecommendations} AI recommendations awaiting action`,
      description: "Recommendations are accumulating without owner approval.",
      action: "Encourage the school owner to review and clear the recommendations queue.",
    });
  }
  if (m.interventionAttempts < 3 && m.activeStudents >= 20) {
    alerts.push({
      type: "low_ai_usage",
      priority: "low",
      title: `${m.schoolName}: low AI usage`,
      description: "Few interventions logged — the school may not be approving suggested actions.",
      action: "Offer training or a refresher on the Student Pulse AI workflow.",
    });
  }
  if (m.healthScore >= 85 && m.activeStudents >= 10) {
    alerts.push({
      type: "strong_school_performance",
      priority: "low",
      title: `${m.schoolName}: strong performance`,
      description: `Health score ${m.healthScore} — ${m.summary}`,
      action: "Consider featuring this school as a network case study.",
    });
  }
  if (m.upgradeConversionRate >= 30 && m.interventionAttempts >= 3) {
    alerts.push({
      type: "upgrade_conversion_opportunity",
      priority: "medium",
      title: `${m.schoolName}: strong upgrade conversion`,
      description: `${m.upgradeConversionRate}% upgrade conversion rate — share their playbook.`,
      action: "Document the upgrade approach and share across the network.",
    });
  }

  for (const a of alerts) {
    // Skip if an unresolved alert of same type already exists for this school
    const [existing] = await db
      .select()
      .from(aiNetworkAlerts)
      .where(and(
        eq(aiNetworkAlerts.networkId, networkId),
        eq(aiNetworkAlerts.schoolId, m.schoolId),
        eq(aiNetworkAlerts.alertType, a.type),
        sql`${aiNetworkAlerts.status} <> 'resolved'`,
      ))
      .limit(1);
    if (existing) continue;
    try {
      // Partial unique index on (network_id, school_id, alert_type) WHERE status <> 'resolved'
      // makes this race-safe: concurrent inserts will fail with unique violation, swallowed.
      await db.insert(aiNetworkAlerts).values({
        networkId,
        schoolId: m.schoolId,
        alertType: a.type,
        priority: a.priority,
        title: a.title,
        description: a.description,
        recommendedAction: a.action,
        status: "new",
      });
      try {
        await db.insert(aiActivityLog).values({
          userId: m.schoolId,
          action: "network_alert_created",
          details: JSON.stringify({ networkId, alertType: a.type, priority: a.priority }),
          createdBy: null,
        } as any);
      } catch {}
    } catch (err: any) {
      // Duplicate from race — safe to ignore
    }
  }
}

function generateInsights(schools: SchoolMetrics[]): string[] {
  if (!schools.length) return [];
  const insights: string[] = [];
  const avgRecovery = schools.reduce((s, x) => s + x.recoveryRate, 0) / schools.length;
  const avgRetention = schools.reduce((s, x) => s + x.retentionRate, 0) / schools.length;
  const sortedRecovery = [...schools].sort((a, b) => b.recoveryRate - a.recoveryRate);
  const sortedRetention = [...schools].sort((a, b) => b.retentionRate - a.retentionRate);
  const sortedRisk = [...schools].sort((a, b) => b.redRisk - a.redRisk);
  const sortedOpen = [...schools].sort((a, b) => b.openRecommendations - a.openRecommendations);

  if (sortedRecovery[0] && sortedRecovery[0].recoveryRate > avgRecovery + 5) {
    insights.push(`${sortedRecovery[0].schoolName} has a higher recovery rate (${sortedRecovery[0].recoveryRate}%) than the network average (${avgRecovery.toFixed(0)}%).`);
  }
  if (sortedRetention[0]) {
    insights.push(`Strongest retention is at ${sortedRetention[0].schoolName} (${sortedRetention[0].retentionRate}%).`);
  }
  const stuck = sortedOpen.find((s) => s.openRecommendations >= 10);
  if (stuck) insights.push(`${stuck.schoolName} has ${stuck.openRecommendations} unresolved AI recommendations.`);
  const risingRisk = schools.filter((s) => s.redRisk > 0).length;
  if (risingRisk >= 3) insights.push(`Attendance risk is present across ${risingRisk} schools this month — coordinate a network-level intervention review.`);
  if (sortedRisk[0] && sortedRisk[0].redRisk >= 5) insights.push(`${sortedRisk[0].schoolName} has the highest red-risk count (${sortedRisk[0].redRisk}).`);
  insights.push(`Network-wide average retention is ${avgRetention.toFixed(0)}% with average recovery at ${avgRecovery.toFixed(0)}%.`);
  return insights;
}

export async function buildNetworkDashboard(opts: { networkId: string; persist?: boolean }): Promise<NetworkDashboard> {
  const { networkId, persist = true } = opts;
  const [group] = await db.select().from(franchiseGroups).where(eq(franchiseGroups.id, networkId));
  if (!group) throw new Error("Network not found");
  const memberRows = await db
    .select()
    .from(franchiseMembers)
    .where(and(eq(franchiseMembers.franchiseGroupId, networkId), eq(franchiseMembers.status, "active")));

  const schoolIds = memberRows.map((m) => m.schoolUserId).filter((x): x is string => !!x);
  const nameMap = new Map<string, string>();
  for (const m of memberRows) if (m.schoolUserId && m.schoolName) nameMap.set(m.schoolUserId, m.schoolName);
  const metricsMap = await computeMetricsForSchools(schoolIds, nameMap);
  const schools: SchoolMetrics[] = schoolIds.map((id) => metricsMap.get(id)!).filter(Boolean);
  if (persist) {
    for (const metrics of schools) {
      await persistHealthScore(networkId, metrics);
      await generateAlertsForSchool(networkId, metrics);
    }
  }

  const totals = schools.reduce(
    (acc, s) => {
      acc.activeStudents += s.activeStudents;
      acc.redRisk += s.redRisk;
      acc.amberRisk += s.amberRisk;
      acc.recoveredThisMonth += s.recoveredThisMonth;
      acc.openRecommendations += s.openRecommendations;
      acc.upgradeOpportunities += Math.max(0, s.activeStudents - s.cancelledStudents) * 0; // placeholder; actual upgrade opps from suggestions below
      acc.attendanceSum += s.avgAttendancePerWeek;
      acc.retentionSum += s.retentionRate;
      acc.interventionAttempts += s.interventionAttempts;
      acc.interventionSuccesses += s.interventionSuccesses;
      if (s.healthStatus === "needs_support" || s.healthStatus === "urgent") acc.schoolsNeedingSupport += 1;
      return acc;
    },
    { activeStudents: 0, redRisk: 0, amberRisk: 0, recoveredThisMonth: 0, openRecommendations: 0, upgradeOpportunities: 0, attendanceSum: 0, retentionSum: 0, interventionAttempts: 0, interventionSuccesses: 0, schoolsNeedingSupport: 0 },
  );

  // True upgrade opportunities: count of pending upgrade_opportunity insights via suggestions linked to those insights — approximated by aiActionSuggestions per school
  let totalUpgradeOpps = 0;
  if (schools.length) {
    const ids = schools.map((s) => s.schoolId);
    const upgradeRows = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(aiActionSuggestions)
      .where(and(inArray(aiActionSuggestions.userId, ids), eq(aiActionSuggestions.approvalStatus, "pending")));
    totalUpgradeOpps = upgradeRows[0]?.c || 0;
  }

  const ranked = (key: keyof SchoolMetrics, dir: "asc" | "desc") =>
    schools.length ? [...schools].sort((a, b) => (dir === "desc" ? (b[key] as number) - (a[key] as number) : (a[key] as number) - (b[key] as number)))[0] : null;

  const dashboard: NetworkDashboard = {
    networkId,
    networkName: group.name,
    totals: {
      schools: schools.length,
      activeStudents: totals.activeStudents,
      redRisk: totals.redRisk,
      amberRisk: totals.amberRisk,
      recoveredThisMonth: totals.recoveredThisMonth,
      openRecommendations: totals.openRecommendations,
      upgradeOpportunities: totalUpgradeOpps,
      avgRetentionRate: schools.length ? Math.round(totals.retentionSum / schools.length) : 0,
      avgAttendancePerWeek: schools.length ? Math.round((totals.attendanceSum / schools.length) * 10) / 10 : 0,
      interventionSuccessRate: pct(totals.interventionSuccesses, totals.interventionAttempts, 0),
      schoolsNeedingSupport: totals.schoolsNeedingSupport,
    },
    schools: schools.sort((a, b) => b.healthScore - a.healthScore),
    highlights: {
      bestPerforming: ranked("healthScore", "desc"),
      needsMostSupport: ranked("healthScore", "asc"),
      highestRecovery: ranked("recoveryRate", "desc"),
      mostAtRisk: ranked("redRisk", "desc"),
      mostOpenRecommendations: ranked("openRecommendations", "desc"),
      strongestUpgrade: ranked("upgradeConversionRate", "desc"),
    },
    insights: generateInsights(schools),
    computedAt: new Date().toISOString(),
  };
  return dashboard;
}

export async function buildSchoolDrilldown(networkId: string, schoolId: string) {
  // Confirm school is in network
  const [member] = await db
    .select()
    .from(franchiseMembers)
    .where(and(eq(franchiseMembers.franchiseGroupId, networkId), eq(franchiseMembers.schoolUserId, schoolId), eq(franchiseMembers.status, "active")));
  if (!member) throw new Error("School not in this network");

  const metrics = await computeMetricsForSchool(schoolId);
  if (member.schoolName) metrics.schoolName = member.schoolName;

  // Recent briefings (last 5)
  const briefings = await db
    .select({ id: aiDailyBriefings.id, briefingDate: aiDailyBriefings.briefingDate, summary: aiDailyBriefings.summary })
    .from(aiDailyBriefings)
    .where(eq(aiDailyBriefings.schoolId, schoolId))
    .orderBy(sql`${aiDailyBriefings.briefingDate} desc`)
    .limit(5);

  return { metrics, recentBriefings: briefings };
}

function csvEscape(s: any): string {
  if (s == null) return "";
  let str = String(s);
  if (/^[=+\-@\t\r]/.test(str)) str = "'" + str;
  if (str.includes(",") || str.includes('"') || str.includes("\n")) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

export function buildNetworkCsv(type: string, dashboard: NetworkDashboard): { filename: string; csv: string } {
  switch (type) {
    case "school-comparison": {
      const rows: any[][] = [["School", "Health", "Status", "Active", "Retention %", "Red", "Amber", "Recovery %", "Upgrade %", "Open Recs", "Last Briefing"]];
      for (const s of dashboard.schools) rows.push([s.schoolName, s.healthScore, s.healthStatus, s.activeStudents, s.retentionRate, s.redRisk, s.amberRisk, s.recoveryRate, s.upgradeConversionRate, s.openRecommendations, s.lastBriefingDate || ""]);
      return { filename: "network-school-comparison.csv", csv: rows.map((r) => r.map(csvEscape).join(",")).join("\n") };
    }
    case "retention": {
      const rows: any[][] = [["School", "Active", "Retention %", "Recovered This Month", "Avg Attendance / Week"]];
      for (const s of dashboard.schools) rows.push([s.schoolName, s.activeStudents, s.retentionRate, s.recoveredThisMonth, s.avgAttendancePerWeek]);
      return { filename: "network-retention-report.csv", csv: rows.map((r) => r.map(csvEscape).join(",")).join("\n") };
    }
    case "risk": {
      const rows: any[][] = [["School", "Red", "Amber", "Green", "Active", "Health"]];
      for (const s of dashboard.schools) rows.push([s.schoolName, s.redRisk, s.amberRisk, s.greenRisk, s.activeStudents, s.healthScore]);
      return { filename: "network-risk-summary.csv", csv: rows.map((r) => r.map(csvEscape).join(",")).join("\n") };
    }
    case "intervention": {
      const rows: any[][] = [["School", "Attempts", "Successes", "Success Rate %", "Recovery Rate %", "Recovered This Month"]];
      for (const s of dashboard.schools) rows.push([s.schoolName, s.interventionAttempts, s.interventionSuccesses, s.interventionSuccessRate, s.recoveryRate, s.recoveredThisMonth]);
      return { filename: "network-intervention-report.csv", csv: rows.map((r) => r.map(csvEscape).join(",")).join("\n") };
    }
    default:
      return { filename: "network-report.csv", csv: "Metric,Value\nUnknown,0" };
  }
}
