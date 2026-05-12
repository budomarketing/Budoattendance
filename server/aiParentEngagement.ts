import { db } from "./db";
import { and, eq, sql, inArray, desc as descOrder } from "drizzle-orm";
import {
  parents,
  parentStudents,
  students,
  attendanceRecords,
  studentMessages,
  aiParentEngagementProfiles,
  aiStudentInsights,
  aiActivityLog,
  aiStudentTimelineEvents,
} from "@shared/schema";

export type EngagementLevel = "low" | "medium" | "high";

const PARENT_INSIGHT_TYPES = [
  "parent_disengaged",
  "highly_supportive_parent",
  "needs_progress_update",
  "likely_referral_opportunity",
  "event_engagement_opportunity",
  "parent_follow_up_recommended",
] as const;

export type ParentInsightType = typeof PARENT_INSIGHT_TYPES[number];

// Insight types that an instructor is allowed to see (others are owner-only)
export const INSTRUCTOR_SAFE_PARENT_INSIGHTS: Set<string> = new Set([
  "needs_progress_update",
  "parent_follow_up_recommended",
]);

function clamp(n: number, lo = 0, hi = 100): number {
  return Math.max(lo, Math.min(hi, Math.round(n)));
}

function level(score: number): EngagementLevel {
  if (score >= 70) return "high";
  if (score < 40) return "low";
  return "medium";
}

interface ParentSignals {
  parent: any;
  studentIds: string[];
  primaryStudent: any | null;
  childAttendanceLast30: number;
  childAttendanceLast90: number;
  hasRecentMessageToFamily: boolean;
  totalMessagesToFamily: number;
  unreadMessagesToFamily: number;
  lastInteractionDate: string | null;
  parentLastLogin: string | null;
}

async function gatherSignals(ownerUserId: string, parent: any, links: any[]): Promise<ParentSignals> {
  const studentIds = links.map((l) => l.studentId);
  let primaryStudent: any = null;
  if (studentIds.length) {
    const rows = await db.select().from(students).where(and(eq(students.userId, ownerUserId), inArray(students.id, studentIds)));
    primaryStudent = rows[0] || null;
  }

  const today = new Date();
  const thirty = new Date(today.getTime() - 30 * 86400000).toISOString().slice(0, 10);
  const ninety = new Date(today.getTime() - 90 * 86400000).toISOString().slice(0, 10);

  let attend30 = 0;
  let attend90 = 0;
  if (studentIds.length) {
    const rows = await db
      .select({ d: attendanceRecords.date })
      .from(attendanceRecords)
      .where(and(
        eq(attendanceRecords.userId, ownerUserId),
        inArray(attendanceRecords.studentId, studentIds),
        eq(attendanceRecords.status, "present"),
        sql`${attendanceRecords.date} >= ${ninety}`,
      ));
    for (const r of rows) {
      attend90++;
      if (r.d >= thirty) attend30++;
    }
  }

  let messageCount = 0;
  let unreadCount = 0;
  let lastMsg: string | null = null;
  if (studentIds.length) {
    const rows = await db.select().from(studentMessages).where(and(
      eq(studentMessages.userId, ownerUserId),
      inArray(studentMessages.studentId, studentIds),
    ));
    messageCount = rows.length;
    for (const r of rows) {
      if (!r.isRead) unreadCount++;
      if (r.createdAt && (!lastMsg || r.createdAt > lastMsg)) lastMsg = r.createdAt;
    }
  }

  const lastLogin = parent.lastLogin || null;
  const lastInteraction = [lastMsg, lastLogin].filter(Boolean).sort().pop() || null;

  return {
    parent,
    studentIds,
    primaryStudent,
    childAttendanceLast30: attend30,
    childAttendanceLast90: attend90,
    hasRecentMessageToFamily: !!(lastMsg && lastMsg >= thirty),
    totalMessagesToFamily: messageCount,
    unreadMessagesToFamily: unreadCount,
    lastInteractionDate: lastInteraction,
    parentLastLogin: lastLogin,
  };
}

function buildScores(s: ParentSignals) {
  // Component scores 0-100
  const attendanceSupportScore = clamp((s.childAttendanceLast30 / 12) * 100); // 12+ in 30 days = 100
  // Read rate as proxy for responsiveness
  const readRate = s.totalMessagesToFamily > 0 ? 1 - s.unreadMessagesToFamily / s.totalMessagesToFamily : 0.5;
  const responsivenessScore = clamp(readRate * 100);
  // Communication score: parent has logged in OR family has any message contact recently
  const loginRecent = s.parentLastLogin ? (s.parentLastLogin >= new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)) : false;
  const communicationScore = clamp((loginRecent ? 60 : 30) + (s.hasRecentMessageToFamily ? 30 : 0) + Math.min(10, s.totalMessagesToFamily));
  // Positivity: blend of attendance + responsiveness
  const positivityScore = clamp((attendanceSupportScore + responsivenessScore) / 2);
  // Overall engagement = weighted blend
  const engagementScore = clamp(
    attendanceSupportScore * 0.35
    + responsivenessScore * 0.25
    + communicationScore * 0.25
    + positivityScore * 0.15
  );
  return {
    engagementScore,
    communicationScore,
    attendanceSupportScore,
    positivityScore,
    responsivenessScore,
    engagementLevel: level(engagementScore),
  };
}

function buildSummary(s: ParentSignals, scores: ReturnType<typeof buildScores>): string {
  const name = `${s.parent.firstName || ""} ${s.parent.lastName || ""}`.trim() || s.parent.email;
  const studentName = s.primaryStudent ? `${s.primaryStudent.firstName} ${s.primaryStudent.lastName}` : "their child";
  if (scores.engagementLevel === "high") {
    return `${name} is highly engaged. ${studentName} attended ${s.childAttendanceLast30} sessions in the last 30 days and the family responds well to communication.`;
  }
  if (scores.engagementLevel === "low") {
    return `${name} appears disengaged — ${s.childAttendanceLast30} sessions for ${studentName} in 30 days and limited message engagement. Consider a friendly check-in.`;
  }
  return `${name} is moderately engaged. A timely progress update could deepen their buy-in.`;
}

/**
 * Calculate engagement profiles for every parent in the tenant.
 * Mode rules:
 *  - off: returns immediately, writes nothing.
 *  - watch / suggest: writes profile rows + emits insights / timeline / activity log entries.
 */
export async function calculateParentEngagement(opts: {
  ownerUserId: string;
  mode: "off" | "watch" | "suggest";
}): Promise<{ created: number; updated: number; insightsCreated: number; mode: string }> {
  const { ownerUserId, mode } = opts;
  if (mode === "off") return { created: 0, updated: 0, insightsCreated: 0, mode };

  const allParents = await db.select().from(parents).where(eq(parents.userId, ownerUserId));
  const allLinks = await db.select().from(parentStudents).where(eq(parentStudents.userId, ownerUserId));
  const linksByParent = new Map<string, any[]>();
  for (const l of allLinks) {
    const a = linksByParent.get(l.parentId) || [];
    a.push(l);
    linksByParent.set(l.parentId, a);
  }

  let created = 0;
  let updated = 0;
  let insightsCreated = 0;
  const now = new Date().toISOString();

  for (const parent of allParents) {
    const links = linksByParent.get(parent.id) || [];
    if (!links.length) continue;
    const signals = await gatherSignals(ownerUserId, parent, links);
    const scores = buildScores(signals);
    const summary = buildSummary(signals, scores);

    const existing = await db.select().from(aiParentEngagementProfiles)
      .where(and(eq(aiParentEngagementProfiles.schoolId, ownerUserId), eq(aiParentEngagementProfiles.parentId, parent.id)));

    if (existing.length) {
      await db.update(aiParentEngagementProfiles).set({
        primaryStudentId: signals.primaryStudent?.id || null,
        ...scores,
        summary,
        lastInteractionDate: signals.lastInteractionDate,
        updatedAt: now,
      }).where(eq(aiParentEngagementProfiles.id, existing[0].id));
      updated++;
    } else {
      await db.insert(aiParentEngagementProfiles).values({
        schoolId: ownerUserId,
        parentId: parent.id,
        primaryStudentId: signals.primaryStudent?.id || null,
        ...scores,
        summary,
        lastInteractionDate: signals.lastInteractionDate,
      });
      created++;
    }

    // Emit insights (linked to primary student)
    if (signals.primaryStudent) {
      const studentId = signals.primaryStudent.id;

      // parent_disengaged
      if (scores.engagementLevel === "low" && signals.childAttendanceLast30 < 4) {
        insightsCreated += await emitParentInsight({
          ownerUserId, studentId, parentName: parent,
          insightType: "parent_disengaged",
          priority: "high",
          confidence: 75,
          title: "Parent appears disengaged",
          explanation: summary,
          recommendedAction: "Send a warm check-in message and offer a quick chat after class.",
        });
      }

      // highly_supportive_parent + likely_referral_opportunity (owner-only insight)
      if (scores.engagementLevel === "high" && signals.childAttendanceLast30 >= 8) {
        insightsCreated += await emitParentInsight({
          ownerUserId, studentId, parentName: parent,
          insightType: "highly_supportive_parent",
          priority: "low",
          confidence: 80,
          title: "Highly supportive parent",
          explanation: summary,
          recommendedAction: "Acknowledge their support and consider an invitation to share a testimonial.",
        });
        if (signals.primaryStudent.status === "active") {
          insightsCreated += await emitParentInsight({
            ownerUserId, studentId, parentName: parent,
            insightType: "likely_referral_opportunity",
            priority: "medium",
            confidence: 70,
            title: "Likely referral opportunity",
            explanation: `${signals.primaryStudent.firstName} is progressing well and the family is highly engaged — a great moment to invite a friend referral or testimonial.`,
            recommendedAction: "Invite the family to refer a friend or share a short testimonial.",
          });
        }
      }

      // needs_progress_update (instructor-safe)
      if (scores.engagementLevel !== "high" && signals.childAttendanceLast30 >= 6) {
        insightsCreated += await emitParentInsight({
          ownerUserId, studentId, parentName: parent,
          insightType: "needs_progress_update",
          priority: "medium",
          confidence: 65,
          title: "Progress update would build buy-in",
          explanation: `${signals.primaryStudent.firstName} has attended consistently. A short progress update will deepen the family's emotional buy-in.`,
          recommendedAction: "Send a brief positive progress update highlighting one specific improvement.",
        });
      }

      // event_engagement_opportunity
      if (scores.engagementLevel === "medium") {
        insightsCreated += await emitParentInsight({
          ownerUserId, studentId, parentName: parent,
          insightType: "event_engagement_opportunity",
          priority: "low",
          confidence: 55,
          title: "Event engagement opportunity",
          explanation: `${parent.firstName || "This parent"} is moderately engaged — inviting them to a workshop or grading event can lift engagement.`,
          recommendedAction: "Send a personal invitation to the next workshop or grading event.",
        });
      }

      // parent_follow_up_recommended (instructor-safe)
      if (scores.responsivenessScore < 40 && signals.totalMessagesToFamily > 0) {
        insightsCreated += await emitParentInsight({
          ownerUserId, studentId, parentName: parent,
          insightType: "parent_follow_up_recommended",
          priority: "medium",
          confidence: 60,
          title: "Parent follow-up recommended",
          explanation: `${parent.firstName || "This parent"} has unread messages and limited replies. A friendly direct follow-up will help.`,
          recommendedAction: "Try a phone or in-person follow-up next time you see them at the school.",
        });
      }
    }
  }

  // Activity log for the run
  await db.insert(aiActivityLog).values({
    userId: ownerUserId,
    action: "parent_engagement_calculated",
    details: `Parent engagement run (mode=${mode}, profiles=${created + updated}, insights=${insightsCreated}).`,
  });

  return { created, updated, insightsCreated, mode };
}

async function emitParentInsight(opts: {
  ownerUserId: string;
  studentId: string;
  parentName: any;
  insightType: ParentInsightType;
  priority: "low" | "medium" | "high" | "urgent";
  confidence: number;
  title: string;
  explanation: string;
  recommendedAction: string;
}): Promise<number> {
  const { ownerUserId, studentId, insightType, priority, confidence, title, explanation, recommendedAction } = opts;

  // Skip duplicates: an open insight of the same type for this student already exists
  const dupes = await db.select().from(aiStudentInsights).where(and(
    eq(aiStudentInsights.userId, ownerUserId),
    eq(aiStudentInsights.studentId, studentId),
    eq(aiStudentInsights.insightType, insightType),
    sql`${aiStudentInsights.status} IN ('new','approved')`,
  ));
  if (dupes.length) return 0;

  let inserted: any = null;
  try {
    const [row] = await db.insert(aiStudentInsights).values({
      userId: ownerUserId,
      studentId,
      insightType,
      priority,
      confidenceScore: confidence,
      title,
      explanation,
      recommendedAction,
      status: "new",
    }).returning();
    inserted = row;
  } catch {
    return 0;
  }

  // Visibility: instructor-safe parent insights → instructor; others → owner
  const visibility = INSTRUCTOR_SAFE_PARENT_INSIGHTS.has(insightType) ? "instructor" : "owner";

  await db.insert(aiActivityLog).values({
    userId: ownerUserId,
    studentId,
    insightId: inserted?.id || null,
    action: "parent_insight_created",
    details: `${insightType} (${priority}) — ${title}`,
  });
  await db.insert(aiStudentTimelineEvents).values({
    schoolId: ownerUserId,
    studentId,
    eventType: "parent_insight",
    eventTitle: title,
    eventDescription: explanation,
    relatedInsightId: inserted?.id || null,
    priority,
    visibility,
    source: "auto",
    eventDate: new Date().toISOString(),
  });

  return 1;
}

export async function getParentEngagementDashboard(ownerUserId: string, role: string | undefined | null): Promise<any> {
  const profiles = await db.select().from(aiParentEngagementProfiles)
    .where(eq(aiParentEngagementProfiles.schoolId, ownerUserId))
    .orderBy(descOrder(aiParentEngagementProfiles.engagementScore));

  const parentIds = profiles.map((p) => p.parentId);
  const parentRows = parentIds.length ? await db.select().from(parents).where(and(eq(parents.userId, ownerUserId), inArray(parents.id, parentIds))) : [];
  const parentMap = new Map(parentRows.map((p: any) => [p.id, p]));

  const studentIds = profiles.map((p) => p.primaryStudentId).filter(Boolean) as string[];
  const studentRows = studentIds.length ? await db.select().from(students).where(and(eq(students.userId, ownerUserId), inArray(students.id, studentIds))) : [];
  const studentMap = new Map(studentRows.map((s: any) => [s.id, s]));

  const decorate = (p: any) => {
    const par = parentMap.get(p.parentId);
    const stu = p.primaryStudentId ? studentMap.get(p.primaryStudentId) : null;
    return {
      ...p,
      parentName: par ? `${par.firstName || ""} ${par.lastName || ""}`.trim() || par.email : "Unknown parent",
      parentEmail: par?.email || null,
      studentName: stu ? `${stu.firstName} ${stu.lastName}` : null,
    };
  };

  const isOwner = role === "owner" || role === "superadmin" || role === "admin" || role === "manager";
  const fullList = profiles.map(decorate);

  // Pull related parent insights for opportunity counts
  const parentInsights = await db.select().from(aiStudentInsights).where(and(
    eq(aiStudentInsights.userId, ownerUserId),
    sql`${aiStudentInsights.insightType} IN ('parent_disengaged','highly_supportive_parent','needs_progress_update','likely_referral_opportunity','event_engagement_opportunity','parent_follow_up_recommended')`,
    sql`${aiStudentInsights.status} IN ('new','approved')`,
  ));
  const counts: Record<string, number> = {};
  for (const i of parentInsights) counts[i.insightType] = (counts[i.insightType] || 0) + 1;

  return {
    totals: {
      profiles: profiles.length,
      high: profiles.filter((p) => p.engagementLevel === "high").length,
      medium: profiles.filter((p) => p.engagementLevel === "medium").length,
      low: profiles.filter((p) => p.engagementLevel === "low").length,
    },
    insightCounts: counts,
    highlyEngaged: fullList.filter((p) => p.engagementLevel === "high").slice(0, 50),
    needFollowUp: fullList.filter((p) => p.engagementLevel === "low").slice(0, 50),
    referralOpportunities: isOwner ? fullList.filter((p) => p.engagementLevel === "high" && (p.attendanceSupportScore || 0) >= 60).slice(0, 50) : [],
    progressUpdateRecommended: fullList.filter((p) => p.engagementLevel !== "high" && (p.attendanceSupportScore || 0) >= 50).slice(0, 50),
    disengaged: fullList.filter((p) => p.engagementLevel === "low").slice(0, 50),
  };
}
