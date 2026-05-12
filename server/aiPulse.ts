import { db } from "./db";
import {
  students,
  attendanceRecords,
  studentProgrammes,
  programmes,
  beltRanks,
  beltRequirements,
  aiSettings,
  aiStudentInsights,
  aiActionSuggestions,
  aiActivityLog,
  type AiStudentInsight,
  type AiSettings,
} from "@shared/schema";
import { and, eq, gte, sql, desc } from "drizzle-orm";
import { getTemplate } from "./aiTemplates";

const ACTION_PERMISSION_MAP: Record<string, keyof AiSettings> = {
  create_task: "allowInternalTaskSuggestions",
  notify_instructor: "allowInstructorNotificationSuggestions",
  send_sms: "allowSmsSuggestions",
  send_email: "allowEmailSuggestions",
  apply_tag: "allowPipelineTagSuggestions",
  move_pipeline: "allowPipelineTagSuggestions",
};

const INSIGHT_PERMISSION_MAP: Record<string, keyof AiSettings | null> = {
  upgrade_opportunity: "allowUpgradeSuggestions",
  payment_risk: "allowPaymentRiskSuggestions",
  grading_ready: "allowGradingReadinessSuggestions",
  celebration_moment: "allowCelebrationSuggestions",
  attendance_risk: null, // always allowed (core safety signal)
  missed_class_warning: null,
  parent_engagement_needed: null,
};

export function getEffectiveThreshold(insightType: string, settings: AiSettings): number {
  const base: Record<string, number> = {
    attendance_risk: settings.attendanceRiskThreshold,
    missed_class_warning: settings.missedClassThreshold,
    grading_ready: settings.gradingReadinessThreshold,
    upgrade_opportunity: settings.upgradeOpportunityThreshold,
    payment_risk: settings.paymentRiskThreshold,
    celebration_moment: settings.celebrationThreshold,
    parent_engagement_needed: settings.parentEngagementThreshold,
  };
  let threshold = base[insightType] ?? 70;
  if (settings.safetyLevel === "conservative") threshold += 10;
  else if (settings.safetyLevel === "proactive") threshold = Math.max(50, threshold - 10);
  return Math.max(0, Math.min(100, threshold));
}

type RuleHit = {
  studentId: string;
  insightType: string;
  priority: "low" | "medium" | "high" | "urgent";
  confidenceScore: number;
  title: string;
  explanation: string;
  recommendedAction: string;
};

function daysAgo(n: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
}

/**
 * Run all rule-based insights for a single tenant (school owner).
 * Returns a summary of how many insights were created/updated.
 */
export async function runScanForOwner(ownerUserId: string, options: { dryRun?: boolean } = {}): Promise<{
  scanned: number;
  hits: number;
  createdInsightIds: string[];
  suppressed: { belowThreshold: number; insightTypeDisabled: number };
  byType: Record<string, number>;
  byActionType: Record<string, number>;
  dryRun: boolean;
}> {
  const [settings] = await db.select().from(aiSettings).where(eq(aiSettings.userId, ownerUserId));
  const effectiveSettings: AiSettings = settings || ({
    mode: "off", safetyLevel: "balanced", dryRunEnabled: 0,
    attendanceRiskThreshold: 70, missedClassThreshold: 65, gradingReadinessThreshold: 75,
    upgradeOpportunityThreshold: 75, paymentRiskThreshold: 80, celebrationThreshold: 70,
    parentEngagementThreshold: 70,
    allowInternalTaskSuggestions: 1, allowInstructorNotificationSuggestions: 1,
    allowSmsSuggestions: 0, allowEmailSuggestions: 0, allowPipelineTagSuggestions: 0,
    allowUpgradeSuggestions: 1, allowPaymentRiskSuggestions: 1,
    allowGradingReadinessSuggestions: 1, allowCelebrationSuggestions: 1,
  } as any);
  const isDryRun = options.dryRun === true;
  const tenantStudents = await db
    .select()
    .from(students)
    .where(and(eq(students.userId, ownerUserId), eq(students.status, "active")));

  if (tenantStudents.length === 0) {
    return { scanned: 0, hits: 0, createdInsightIds: [], suppressed: { belowThreshold: 0, insightTypeDisabled: 0 }, byType: {}, byActionType: {}, dryRun: isDryRun };
  }

  // Pull recent attendance for the tenant in one shot (last 30 days)
  const since30 = daysAgo(30);
  const recentAttendance = await db
    .select()
    .from(attendanceRecords)
    .where(
      and(
        eq(attendanceRecords.userId, ownerUserId),
        gte(attendanceRecords.date, since30),
      ),
    );

  // Group attendance by studentId, status="present"
  const presentByStudent = new Map<string, { date: string }[]>();
  for (const rec of recentAttendance) {
    if (rec.status !== "present") continue;
    const arr = presentByStudent.get(rec.studentId) || [];
    arr.push({ date: rec.date });
    presentByStudent.set(rec.studentId, arr);
  }
  // Sort each student's attendance descending by date
  for (const arr of Array.from(presentByStudent.values())) {
    arr.sort((a, b) => (a.date < b.date ? 1 : -1));
  }

  // Pull student programmes + programmes for upgrade-opportunity rule
  const tenantProgrammes = await db
    .select()
    .from(programmes)
    .where(eq(programmes.userId, ownerUserId));
  const programmeById = new Map(tenantProgrammes.map((p) => [p.id, p]));

  const tenantStudentProgrammes = await db
    .select()
    .from(studentProgrammes)
    .where(eq(studentProgrammes.userId, ownerUserId));
  const studentProgrammesByStudent = new Map<string, typeof tenantStudentProgrammes>();
  for (const sp of tenantStudentProgrammes) {
    const arr = studentProgrammesByStudent.get(sp.studentId) || [];
    arr.push(sp);
    studentProgrammesByStudent.set(sp.studentId, arr);
  }

  // Pull belt requirements for grading-ready rule
  const tenantBeltReqs = await db
    .select()
    .from(beltRequirements)
    .where(eq(beltRequirements.userId, ownerUserId));
  const beltReqByBeltId = new Map(tenantBeltReqs.map((r) => [r.beltRankId, r]));

  const since14 = daysAgo(14);
  const since21 = daysAgo(21);
  const today = daysAgo(0);

  const hits: RuleHit[] = [];

  for (const student of tenantStudents) {
    const present = presentByStudent.get(student.id) || [];

    // ----- Rule 3: Celebration Moment (4 in a row) -----
    if (present.length >= 4) {
      const lastFour = present.slice(0, 4);
      hits.push({
        studentId: student.id,
        insightType: "celebration_moment",
        priority: "low",
        confidenceScore: 85,
        title: `${student.firstName} ${student.lastName} attended 4 classes in a row`,
        explanation: `Student has attended 4 of their most recent classes (${lastFour.map((p) => p.date).join(", ")}). This is a great consistency streak worth celebrating.`,
        recommendedAction: "Send a positive progress message to the student or parent.",
      });
    }

    // Determine days since last attendance
    const lastAttendDate = present[0]?.date;
    const daysSinceLast = lastAttendDate
      ? Math.floor((Date.parse(today) - Date.parse(lastAttendDate)) / 86_400_000)
      : 9999;

    // ----- Rule 2: High Attendance Risk (no attendance for 21 days) -----
    if (daysSinceLast >= 21) {
      hits.push({
        studentId: student.id,
        insightType: "attendance_risk",
        priority: "high",
        confidenceScore: 90,
        title: `${student.firstName} ${student.lastName} hasn't attended in ${daysSinceLast} days`,
        explanation: `Last attended class ${lastAttendDate ? `on ${lastAttendDate}` : "(no recent attendance on record)"}. 21+ days of inactivity is a strong churn-risk signal.`,
        recommendedAction: "Create an urgent instructor follow-up task to reach out today.",
      });
    } else {
      // ----- Rule 1: Missed Class Warning (only 0-1 attended in last 14 days) -----
      const last14 = present.filter((p) => p.date >= since14);
      // If they were active before but have <=1 class in 14 days, warn
      if (present.length > 0 && last14.length <= 1 && daysSinceLast >= 7) {
        hits.push({
          studentId: student.id,
          insightType: "missed_class_warning",
          priority: "medium",
          confidenceScore: 70,
          title: `${student.firstName} ${student.lastName} has missed multiple recent classes`,
          explanation: `Only ${last14.length} attended class(es) in the last 14 days. Last attendance was ${lastAttendDate || "unknown"}.`,
          recommendedAction: "Send a friendly check-in message to the parent or student.",
        });
      }
    }

    // ----- Rule 4: Grading Readiness -----
    if (student.currentBeltId) {
      const req = beltReqByBeltId.get(student.currentBeltId);
      const requiredCount = req?.requiredAttendanceCount ?? null;
      if (requiredCount && typeof requiredCount === "number") {
        // count attendance since last promotion (or all-time if unknown)
        const since = student.lastPromotedAt || "1970-01-01";
        const attendedSincePromo = await db
          .select({ c: sql<number>`count(*)::int` })
          .from(attendanceRecords)
          .where(
            and(
              eq(attendanceRecords.userId, ownerUserId),
              eq(attendanceRecords.studentId, student.id),
              eq(attendanceRecords.status, "present"),
              gte(attendanceRecords.date, since.slice(0, 10)),
            ),
          );
        const cnt = attendedSincePromo[0]?.c || 0;
        if (cnt >= requiredCount) {
          hits.push({
            studentId: student.id,
            insightType: "grading_ready",
            priority: "medium",
            confidenceScore: 80,
            title: `${student.firstName} ${student.lastName} has met grading attendance for their current belt`,
            explanation: `Student has attended ${cnt} class(es) since last promotion (${since.slice(0, 10)}), meeting the required ${requiredCount} for their current belt.`,
            recommendedAction: "Notify the instructor to review grading readiness.",
          });
        }
      }
    }

    // ----- Rule 5: Upgrade Opportunity -----
    const enrollments = studentProgrammesByStudent.get(student.id) || [];
    for (const sp of enrollments) {
      const prog = programmeById.get(sp.programmeId);
      if (!prog) continue;
      const progNameLc = (prog.name || "").toLowerCase();
      const isStarter = progNameLc.includes("discovery") || progNameLc.includes("starter") || progNameLc.includes("trial");
      if (!isStarter) continue;
      // Heuristic "near end": > 70% attendance and at least 6 classes in last 30 days
      const last30Count = present.length;
      if ((student.attendanceRate || 0) >= 70 && last30Count >= 6) {
        hits.push({
          studentId: student.id,
          insightType: "upgrade_opportunity",
          priority: "medium",
          confidenceScore: 75,
          title: `${student.firstName} ${student.lastName} is a strong upgrade candidate from ${prog.name}`,
          explanation: `Student is enrolled in ${prog.name} with ${student.attendanceRate}% attendance rate and ${last30Count} attended class(es) in the last 30 days. Strong signal for a programme upgrade conversation.`,
          recommendedAction: "Suggest a programme upgrade conversation with the parent or student.",
        });
        break;
      }
    }
  }

  // Filter hits by confidence threshold + insight-type permission toggles
  const suppressed = { belowThreshold: 0, insightTypeDisabled: 0 };
  const byType: Record<string, number> = {};
  const byActionType: Record<string, number> = {};
  const filteredHits = hits.filter((hit) => {
    const insightToggleKey = INSIGHT_PERMISSION_MAP[hit.insightType];
    if (insightToggleKey && (effectiveSettings as any)[insightToggleKey] === 0) {
      suppressed.insightTypeDisabled++;
      return false;
    }
    const minConfidence = getEffectiveThreshold(hit.insightType, effectiveSettings);
    if (hit.confidenceScore < minConfidence) {
      suppressed.belowThreshold++;
      return false;
    }
    return true;
  });
  for (const hit of filteredHits) {
    byType[hit.insightType] = (byType[hit.insightType] || 0) + 1;
  }

  // Dry run: count and return without inserting anything
  if (isDryRun) {
    for (const hit of filteredHits) {
      const student = tenantStudents.find((s) => s.id === hit.studentId);
      const studentName = student ? `${student.firstName} ${student.lastName}` : "the student";
      const tpl = getTemplate(hit.insightType, { studentName, parentName: "there" });
      const actionToggleKey = ACTION_PERMISSION_MAP[tpl.actionType];
      if (!actionToggleKey || (effectiveSettings as any)[actionToggleKey] === 1) {
        byActionType[tpl.actionType] = (byActionType[tpl.actionType] || 0) + 1;
      }
    }
    return {
      scanned: tenantStudents.length,
      hits: filteredHits.length,
      createdInsightIds: [],
      suppressed,
      byType,
      byActionType,
      dryRun: true,
    };
  }

  // Insert hits, skipping any that already have an open (status='new'|'approved') matching insight
  const createdIds: string[] = [];
  for (const hit of filteredHits) {
    const existing = await db
      .select({ id: aiStudentInsights.id })
      .from(aiStudentInsights)
      .where(
        and(
          eq(aiStudentInsights.userId, ownerUserId),
          eq(aiStudentInsights.studentId, hit.studentId),
          eq(aiStudentInsights.insightType, hit.insightType),
          sql`${aiStudentInsights.status} IN ('new','approved')`,
        ),
      )
      .limit(1);

    if (existing.length > 0) continue;

    const [inserted] = await db
      .insert(aiStudentInsights)
      .values({
        userId: ownerUserId,
        studentId: hit.studentId,
        insightType: hit.insightType,
        priority: hit.priority,
        confidenceScore: hit.confidenceScore,
        title: hit.title,
        explanation: hit.explanation,
        recommendedAction: hit.recommendedAction,
        status: "new",
      })
      .returning({ id: aiStudentInsights.id });

    createdIds.push(inserted.id);

    // Generate templated suggestion alongside the insight
    const student = tenantStudents.find((s) => s.id === hit.studentId);
    const studentName = student ? `${student.firstName} ${student.lastName}` : "the student";
    const parentName = (student as any)?.parentName || "there";
    const tpl = getTemplate(hit.insightType, { studentName, parentName });

    // Only create the suggestion row if the action_type is permitted by the school settings.
    const actionToggleKey = ACTION_PERMISSION_MAP[tpl.actionType];
    const actionAllowed = !actionToggleKey || (effectiveSettings as any)[actionToggleKey] === 1;
    if (actionAllowed) {
      byActionType[tpl.actionType] = (byActionType[tpl.actionType] || 0) + 1;
      await db.insert(aiActionSuggestions).values({
        userId: ownerUserId,
        studentId: hit.studentId,
        insightId: inserted.id,
        actionType: tpl.actionType,
        suggestedMessage: tpl.suggestedMessage,
        internalNote: tpl.internalNote,
        approvalStatus: "pending",
      });
    }

    await db.insert(aiActivityLog).values({
      userId: ownerUserId,
      studentId: hit.studentId,
      insightId: inserted.id,
      action: "insight_created",
      details: `${hit.insightType} (${hit.priority}, ${hit.confidenceScore}%)`,
      createdBy: null,
    });
    await db.insert(aiActivityLog).values({
      userId: ownerUserId,
      studentId: hit.studentId,
      insightId: inserted.id,
      action: "suggestion_generated",
      details: `Suggested action: ${tpl.actionType}`,
      createdBy: null,
    });
  }

  return {
    scanned: tenantStudents.length,
    hits: filteredHits.length,
    createdInsightIds: createdIds,
    suppressed,
    byType,
    byActionType,
    dryRun: false,
  };
}
