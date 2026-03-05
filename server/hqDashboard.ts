import { db } from "./db";
import { sql, eq, and, gte, lte, inArray, count } from "drizzle-orm";
import {
  students,
  attendanceRecords,
  prospects,
  trialBookings,
  prospectOutcomes,
  vaultDocuments,
  vaultDocumentVersions,
  vaultCategories,
  hqAlerts,
  hqTasks,
  franchiseMembers,
} from "@shared/schema";

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split("T")[0];
}

function weeksAgoMonday(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay() + 1 - n * 7);
  return d.toISOString().split("T")[0];
}

function monthsAgo(n: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  return d.toISOString().slice(0, 7);
}

export async function getHqSummary(schoolUserIds: string[]) {
  if (schoolUserIds.length === 0) {
    return {
      totalSchools: 0, activeStudents: 0, prospectsThisMonth: 0,
      trialsBooked: 0, trialsAttended: 0, trialsConverted: 0,
      trialShowRate: 0, trialConversionRate: 0,
      avgAttendancePerStudent: 0,
      atRisk14: 0, atRisk30: 0, atRisk60: 0,
    };
  }

  const today = new Date().toISOString().split("T")[0];
  const thirtyDaysAgo = daysAgo(30);
  const monthStart = new Date().toISOString().slice(0, 7);

  const activeStudentRows = await db.select({ cnt: count() }).from(students)
    .where(and(inArray(students.userId, schoolUserIds), eq(students.status, "active")));
  const activeStudents = activeStudentRows[0]?.cnt || 0;

  const prospectRows = await db.select({ cnt: count() }).from(prospects)
    .where(and(inArray(prospects.userId, schoolUserIds), gte(prospects.createdAt, monthStart)));
  const prospectsThisMonth = prospectRows[0]?.cnt || 0;

  const trialRows = await db.select().from(trialBookings)
    .where(and(inArray(trialBookings.userId, schoolUserIds), gte(trialBookings.createdAt, monthStart)));
  const trialsBooked = trialRows.length;
  const trialsAttended = trialRows.filter(t => t.status === "ATTENDED" || t.status === "COMPLETED").length;

  const outcomeRows = await db.select({ cnt: count() }).from(prospectOutcomes)
    .where(and(inArray(prospectOutcomes.userId, schoolUserIds), eq(prospectOutcomes.outcome, "ENROLLED"), gte(prospectOutcomes.createdAt, monthStart)));
  const trialsConverted = outcomeRows[0]?.cnt || 0;

  const trialShowRate = trialsBooked > 0 ? Math.round((trialsAttended / trialsBooked) * 100) : 0;
  const trialConversionRate = trialsAttended > 0 ? Math.round((trialsConverted / trialsAttended) * 100) : 0;

  const attendanceRows = await db.select({
    studentId: attendanceRecords.studentId,
    cnt: count(),
  }).from(attendanceRecords)
    .where(and(inArray(attendanceRecords.userId, schoolUserIds), gte(attendanceRecords.date, thirtyDaysAgo)))
    .groupBy(attendanceRecords.studentId);

  const avgAttendancePerStudent = activeStudents > 0
    ? Math.round((attendanceRows.reduce((sum, r) => sum + Number(r.cnt), 0) / activeStudents) * 10) / 10
    : 0;

  const allActiveStudents = await db.select({
    id: students.id,
    lastAttendance: students.lastAttendance,
  }).from(students)
    .where(and(inArray(students.userId, schoolUserIds), eq(students.status, "active")));

  let atRisk14 = 0, atRisk30 = 0, atRisk60 = 0;
  const d14 = daysAgo(14), d30 = daysAgo(30), d60 = daysAgo(60);
  for (const s of allActiveStudents) {
    const last = s.lastAttendance;
    if (!last || last === "Never" || last < d60) { atRisk60++; atRisk30++; atRisk14++; }
    else if (last < d30) { atRisk30++; atRisk14++; }
    else if (last < d14) { atRisk14++; }
  }

  return {
    totalSchools: schoolUserIds.length,
    activeStudents, prospectsThisMonth,
    trialsBooked, trialsAttended, trialsConverted,
    trialShowRate, trialConversionRate,
    avgAttendancePerStudent,
    atRisk14, atRisk30, atRisk60,
  };
}

export async function getSchoolLeaderboard(schoolUserIds: string[], schoolNames: Record<string, string>) {
  if (schoolUserIds.length === 0) return [];

  const thirtyDaysAgo = daysAgo(30);
  const monthStart = new Date().toISOString().slice(0, 7);

  const results = [];

  for (const uid of schoolUserIds) {
    const activeRows = await db.select({ cnt: count() }).from(students)
      .where(and(eq(students.userId, uid), eq(students.status, "active")));
    const studentCount = activeRows[0]?.cnt || 0;

    const joinedRecently = await db.select({ cnt: count() }).from(students)
      .where(and(eq(students.userId, uid), eq(students.status, "active"), gte(students.joinDate, thirtyDaysAgo)));
    const leftRecently = await db.select({ cnt: count() }).from(students)
      .where(and(eq(students.userId, uid), eq(students.status, "inactive")));
    const netGrowth30d = (joinedRecently[0]?.cnt || 0) - (leftRecently[0]?.cnt || 0);

    const attendanceCount = await db.select({ cnt: count() }).from(attendanceRecords)
      .where(and(eq(attendanceRecords.userId, uid), gte(attendanceRecords.date, thirtyDaysAgo)));
    const attendanceRate30d = studentCount > 0 ? Math.min(100, Math.round(((attendanceCount[0]?.cnt || 0) / (studentCount * 8)) * 100)) : 0;

    const trialRows = await db.select().from(trialBookings)
      .where(and(eq(trialBookings.userId, uid), gte(trialBookings.createdAt, monthStart)));
    const trialsBooked = trialRows.length;
    const trialsAttended = trialRows.filter(t => t.status === "ATTENDED" || t.status === "COMPLETED").length;
    const showRate = trialsBooked > 0 ? Math.round((trialsAttended / trialsBooked) * 100) : 0;

    const converted = await db.select({ cnt: count() }).from(prospectOutcomes)
      .where(and(eq(prospectOutcomes.userId, uid), eq(prospectOutcomes.outcome, "ENROLLED"), gte(prospectOutcomes.createdAt, monthStart)));
    const conversionRate = trialsAttended > 0 ? Math.round(((converted[0]?.cnt || 0) / trialsAttended) * 100) : 0;

    const allActive = await db.select({ lastAttendance: students.lastAttendance }).from(students)
      .where(and(eq(students.userId, uid), eq(students.status, "active")));
    const d30 = daysAgo(30);
    const atRisk30d = allActive.filter(s => !s.lastAttendance || s.lastAttendance === "Never" || s.lastAttendance < d30).length;

    const requiredDocs = await db.select().from(vaultDocuments)
      .where(and(eq(vaultDocuments.userId, uid), eq(vaultDocuments.isRequired, 1), eq(vaultDocuments.isArchived, 0)));
    let complianceWarnings = 0;
    for (const doc of requiredDocs) {
      const versions = await db.select({ cnt: count() }).from(vaultDocumentVersions)
        .where(and(eq(vaultDocumentVersions.documentId, doc.id), eq(vaultDocumentVersions.isCurrent, 1)));
      if ((versions[0]?.cnt || 0) === 0) complianceWarnings++;
    }

    const retentionRate = studentCount > 0 ? Math.max(0, Math.min(100, Math.round(((studentCount - atRisk30d) / studentCount) * 100))) : 0;
    const netGrowthNorm = Math.max(0, Math.min(100, 50 + netGrowth30d * 5));

    const healthScore = Math.round(
      (attendanceRate30d * 0.35) +
      (retentionRate * 0.25) +
      (conversionRate * 0.20) +
      (netGrowthNorm * 0.20)
    );

    results.push({
      schoolUserId: uid,
      schoolName: schoolNames[uid] || uid,
      studentCount,
      netGrowth30d,
      attendanceRate30d,
      trialsBooked,
      showRate,
      conversionRate,
      atRisk30d,
      complianceWarnings,
      healthScore: Math.max(0, Math.min(100, healthScore)),
    });
  }

  results.sort((a, b) => b.healthScore - a.healthScore);
  return results;
}

export async function getNetworkTrends(schoolUserIds: string[]) {
  if (schoolUserIds.length === 0) {
    return { studentGrowth: [], attendanceTrend: [], trialsTrend: [] };
  }

  const studentGrowth = [];
  for (let i = 11; i >= 0; i--) {
    const month = monthsAgo(i);
    const monthEnd = monthsAgo(i - 1);
    const joined = await db.select({ cnt: count() }).from(students)
      .where(and(inArray(students.userId, schoolUserIds), gte(students.joinDate, month + "-01"), lte(students.joinDate, (monthEnd || new Date().toISOString().slice(0, 7)) + "-31")));
    studentGrowth.push({
      month,
      label: new Date(month + "-15").toLocaleDateString("en-GB", { month: "short", year: "2-digit" }),
      count: joined[0]?.cnt || 0,
    });
  }

  const attendanceTrend = [];
  for (let i = 7; i >= 0; i--) {
    const weekStart = weeksAgoMonday(i);
    const weekEnd = weeksAgoMonday(i - 1);
    const attRows = await db.select({ cnt: count() }).from(attendanceRecords)
      .where(and(inArray(attendanceRecords.userId, schoolUserIds), gte(attendanceRecords.date, weekStart), lte(attendanceRecords.date, weekEnd)));
    attendanceTrend.push({
      week: weekStart,
      label: `W${8 - i}`,
      count: attRows[0]?.cnt || 0,
    });
  }

  const trialsTrend = [];
  for (let i = 7; i >= 0; i--) {
    const weekStart = weeksAgoMonday(i);
    const weekEnd = weeksAgoMonday(i - 1);
    const booked = await db.select().from(trialBookings)
      .where(and(inArray(trialBookings.userId, schoolUserIds), gte(trialBookings.createdAt, weekStart), lte(trialBookings.createdAt, weekEnd)));
    const attended = booked.filter(t => t.status === "ATTENDED" || t.status === "COMPLETED").length;
    const outcomes = await db.select({ cnt: count() }).from(prospectOutcomes)
      .where(and(inArray(prospectOutcomes.userId, schoolUserIds), eq(prospectOutcomes.outcome, "ENROLLED"), gte(prospectOutcomes.createdAt, weekStart), lte(prospectOutcomes.createdAt, weekEnd)));
    trialsTrend.push({
      week: weekStart,
      label: `W${8 - i}`,
      booked: booked.length,
      attended,
      converted: outcomes[0]?.cnt || 0,
    });
  }

  return { studentGrowth, attendanceTrend, trialsTrend };
}

export async function getSchoolDetail(schoolUserId: string, schoolName: string) {
  const thirtyDaysAgo = daysAgo(30);
  const monthStart = new Date().toISOString().slice(0, 7);

  const activeRows = await db.select({ cnt: count() }).from(students)
    .where(and(eq(students.userId, schoolUserId), eq(students.status, "active")));
  const activeStudents = activeRows[0]?.cnt || 0;

  const prospectRows = await db.select({ cnt: count() }).from(prospects)
    .where(and(eq(prospects.userId, schoolUserId), gte(prospects.createdAt, monthStart)));

  const trialRows = await db.select().from(trialBookings)
    .where(and(eq(trialBookings.userId, schoolUserId), gte(trialBookings.createdAt, monthStart)));
  const trialsBooked = trialRows.length;
  const trialsAttended = trialRows.filter(t => t.status === "ATTENDED" || t.status === "COMPLETED").length;

  const outcomeRows = await db.select({ cnt: count() }).from(prospectOutcomes)
    .where(and(eq(prospectOutcomes.userId, schoolUserId), eq(prospectOutcomes.outcome, "ENROLLED"), gte(prospectOutcomes.createdAt, monthStart)));

  const attendanceCount = await db.select({ cnt: count() }).from(attendanceRecords)
    .where(and(eq(attendanceRecords.userId, schoolUserId), gte(attendanceRecords.date, thirtyDaysAgo)));
  const attendanceRate = activeStudents > 0 ? Math.min(100, Math.round(((attendanceCount[0]?.cnt || 0) / (activeStudents * 8)) * 100)) : 0;

  const allActive = await db.select({ lastAttendance: students.lastAttendance }).from(students)
    .where(and(eq(students.userId, schoolUserId), eq(students.status, "active")));
  const d14 = daysAgo(14), d30 = daysAgo(30), d60 = daysAgo(60);
  let atRisk14 = 0, atRisk30 = 0, atRisk60 = 0;
  for (const s of allActive) {
    if (!s.lastAttendance || s.lastAttendance === "Never" || s.lastAttendance < d60) { atRisk60++; atRisk30++; atRisk14++; }
    else if (s.lastAttendance < d30) { atRisk30++; atRisk14++; }
    else if (s.lastAttendance < d14) { atRisk14++; }
  }

  const attendanceTrend = [];
  for (let i = 7; i >= 0; i--) {
    const weekStart = weeksAgoMonday(i);
    const weekEnd = weeksAgoMonday(i - 1);
    const attRows = await db.select({ cnt: count() }).from(attendanceRecords)
      .where(and(eq(attendanceRecords.userId, schoolUserId), gte(attendanceRecords.date, weekStart), lte(attendanceRecords.date, weekEnd)));
    attendanceTrend.push({ week: weekStart, label: `W${8 - i}`, count: attRows[0]?.cnt || 0 });
  }

  const studentTrend = [];
  for (let i = 11; i >= 0; i--) {
    const month = monthsAgo(i);
    const joined = await db.select({ cnt: count() }).from(students)
      .where(and(eq(students.userId, schoolUserId), gte(students.joinDate, month + "-01"), lte(students.joinDate, month + "-31")));
    studentTrend.push({
      month,
      label: new Date(month + "-15").toLocaleDateString("en-GB", { month: "short", year: "2-digit" }),
      count: joined[0]?.cnt || 0,
    });
  }

  const complianceItems = [];
  const categories = await db.select().from(vaultCategories).where(eq(vaultCategories.userId, schoolUserId));
  const docs = await db.select().from(vaultDocuments)
    .where(and(eq(vaultDocuments.userId, schoolUserId), eq(vaultDocuments.isRequired, 1), eq(vaultDocuments.isArchived, 0)));
  for (const doc of docs) {
    const versions = await db.select().from(vaultDocumentVersions)
      .where(and(eq(vaultDocumentVersions.documentId, doc.id), eq(vaultDocumentVersions.isCurrent, 1)));
    const cat = categories.find(c => c.id === doc.categoryId);
    complianceItems.push({
      id: doc.id,
      title: doc.title,
      category: cat?.name || "Uncategorised",
      effectiveDate: versions[0]?.effectiveDate || null,
      hasVersion: versions.length > 0,
    });
  }

  const tasks = await db.select().from(hqTasks)
    .where(eq(hqTasks.schoolUserId, schoolUserId));

  return {
    schoolUserId,
    schoolName,
    kpis: {
      activeStudents,
      prospects30d: prospectRows[0]?.cnt || 0,
      trialsBooked,
      trialsAttended,
      trialsConverted: outcomeRows[0]?.cnt || 0,
      attendanceRate,
      atRisk14, atRisk30, atRisk60,
    },
    attendanceTrend,
    studentTrend,
    complianceItems,
    tasks,
  };
}

export async function getComplianceOverview(schoolUserIds: string[], schoolNames: Record<string, string>) {
  if (schoolUserIds.length === 0) return [];

  const items = [];
  for (const uid of schoolUserIds) {
    const categories = await db.select().from(vaultCategories).where(eq(vaultCategories.userId, uid));
    const docs = await db.select().from(vaultDocuments)
      .where(and(eq(vaultDocuments.userId, uid), eq(vaultDocuments.isRequired, 1), eq(vaultDocuments.isArchived, 0)));
    for (const doc of docs) {
      const versions = await db.select().from(vaultDocumentVersions)
        .where(and(eq(vaultDocumentVersions.documentId, doc.id), eq(vaultDocumentVersions.isCurrent, 1)));
      const cat = categories.find(c => c.id === doc.categoryId);
      items.push({
        id: doc.id,
        schoolUserId: uid,
        schoolName: schoolNames[uid] || uid,
        title: doc.title,
        category: cat?.name || "Uncategorised",
        effectiveDate: versions[0]?.effectiveDate || null,
        hasVersion: versions.length > 0,
      });
    }
  }
  return items;
}

export async function generateAlerts(franchiseGroupId: string, schoolUserIds: string[], schoolNames: Record<string, string>) {
  const alerts: Array<{ schoolUserId: string; schoolName: string; reason: string; severity: string }> = [];
  const thirtyDaysAgo = daysAgo(30);

  for (const uid of schoolUserIds) {
    const currentWeekStart = weeksAgoMonday(0);
    const lastWeekStart = weeksAgoMonday(1);
    const twoWeeksAgoStart = weeksAgoMonday(2);

    const thisWeek = await db.select({ cnt: count() }).from(attendanceRecords)
      .where(and(eq(attendanceRecords.userId, uid), gte(attendanceRecords.date, lastWeekStart), lte(attendanceRecords.date, currentWeekStart)));
    const lastWeek = await db.select({ cnt: count() }).from(attendanceRecords)
      .where(and(eq(attendanceRecords.userId, uid), gte(attendanceRecords.date, twoWeeksAgoStart), lte(attendanceRecords.date, lastWeekStart)));

    const thisCount = thisWeek[0]?.cnt || 0;
    const lastCount = lastWeek[0]?.cnt || 0;
    if (lastCount > 0 && thisCount < lastCount * 0.85) {
      const dropPct = Math.round(((lastCount - thisCount) / lastCount) * 100);
      alerts.push({
        schoolUserId: uid,
        schoolName: schoolNames[uid] || uid,
        reason: `Attendance dropped ${dropPct}% week-over-week`,
        severity: dropPct > 30 ? "critical" : "warning",
      });
    }

    const joinedRecently = await db.select({ cnt: count() }).from(students)
      .where(and(eq(students.userId, uid), eq(students.status, "active"), gte(students.joinDate, thirtyDaysAgo)));
    const leftRecently = await db.select({ cnt: count() }).from(students)
      .where(and(eq(students.userId, uid), eq(students.status, "inactive"), gte(students.joinDate, thirtyDaysAgo)));
    const netGrowth = (joinedRecently[0]?.cnt || 0) - (leftRecently[0]?.cnt || 0);
    if (netGrowth < 0) {
      alerts.push({
        schoolUserId: uid,
        schoolName: schoolNames[uid] || uid,
        reason: `Net student loss of ${Math.abs(netGrowth)} in the last 30 days`,
        severity: Math.abs(netGrowth) > 5 ? "critical" : "warning",
      });
    }

    const trialRows = await db.select({ cnt: count() }).from(trialBookings)
      .where(and(eq(trialBookings.userId, uid), gte(trialBookings.createdAt, thirtyDaysAgo)));
    if ((trialRows[0]?.cnt || 0) < 2) {
      alerts.push({
        schoolUserId: uid,
        schoolName: schoolNames[uid] || uid,
        reason: `Only ${trialRows[0]?.cnt || 0} trials booked in the last 30 days`,
        severity: "info",
      });
    }

    const requiredDocs = await db.select().from(vaultDocuments)
      .where(and(eq(vaultDocuments.userId, uid), eq(vaultDocuments.isRequired, 1), eq(vaultDocuments.isArchived, 0)));
    for (const doc of requiredDocs) {
      const versions = await db.select().from(vaultDocumentVersions)
        .where(and(eq(vaultDocumentVersions.documentId, doc.id), eq(vaultDocumentVersions.isCurrent, 1)));
      if (versions.length === 0) {
        alerts.push({
          schoolUserId: uid,
          schoolName: schoolNames[uid] || uid,
          reason: `Missing compliance document: ${doc.title}`,
          severity: "critical",
        });
      }
    }
  }

  for (const alert of alerts) {
    const existing = await db.select({ id: hqAlerts.id }).from(hqAlerts)
      .where(and(
        eq(hqAlerts.franchiseGroupId, franchiseGroupId),
        eq(hqAlerts.schoolUserId, alert.schoolUserId),
        eq(hqAlerts.reason, alert.reason),
        sql`${hqAlerts.resolvedAt} IS NULL`,
      ));
    if (existing.length === 0) {
      await db.insert(hqAlerts).values({
        franchiseGroupId,
        schoolUserId: alert.schoolUserId,
        schoolName: alert.schoolName,
        reason: alert.reason,
        severity: alert.severity,
      });
    }
  }

  return alerts.length;
}
