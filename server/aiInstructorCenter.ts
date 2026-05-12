import { db } from "./db";
import { and, eq, sql, inArray, desc as descOrder } from "drizzle-orm";
import {
  aiStudentInsights,
  aiStudentScores,
  studentTasks,
  students,
  classes,
  attendanceRecords,
  aiInstructorNotes,
} from "@shared/schema";

export type CommandCentreFilters = {
  classId?: string;
  date?: string; // YYYY-MM-DD
  programmeId?: string;
  ageGroup?: string;
  beltId?: string;
  priority?: string;
  badge?: string;
};

export type StatusBadge = "Keep Encouraging" | "Needs Check-In" | "Grading Watch" | "Celebrate" | "Recently Returned";

const INSTRUCTOR_SAFE_INSIGHT_TYPES = [
  "attendance_risk",
  "missed_class_warning",
  "grading_ready",
  "celebration_moment",
  "parent_engagement_needed",
] as const;

const RECOMMENDED_ACTION_BY_BADGE: Record<StatusBadge, string> = {
  "Needs Check-In": "Welcome warmly during warm-up and avoid making them feel singled out.",
  "Grading Watch": "Check stance and core technique before any grading invite.",
  "Celebrate": "Praise their consistency at the end of class — public acknowledgement helps motivation.",
  "Recently Returned": "Welcome back, keep instructions simple, and rebuild confidence gradually.",
  "Keep Encouraging": "Give a confidence boost during warm-up and check in briefly mid-class.",
};

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function dayName(date: string): string {
  return new Date(date + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long" });
}

function badgeForInsightType(type: string | null | undefined): StatusBadge {
  switch (type) {
    case "attendance_risk":
    case "missed_class_warning":
      return "Needs Check-In";
    case "grading_ready":
      return "Grading Watch";
    case "celebration_moment":
      return "Celebrate";
    case "parent_engagement_needed":
      return "Keep Encouraging";
    default:
      return "Keep Encouraging";
  }
}

export interface InstructorStudentCard {
  studentId: string;
  studentName: string;
  ageGroup: string | null;
  beltName: string | null;
  rank: string | null;
  lastAttendance: string | null;
  badge: StatusBadge;
  priority: "low" | "medium" | "high" | "urgent";
  insightId: string | null;
  insightType: string | null;
  recommendedAction: string;
  explanation: string | null;
}

export interface CommandCentreResponse {
  mode: "off" | "watch" | "suggest";
  date: string;
  todayClassFocus: {
    attendingToday: InstructorStudentCard[];
    attendanceConcerns: InstructorStudentCard[];
    needingEncouragement: InstructorStudentCard[];
    closeToGrading: InstructorStudentCard[];
    celebrationMoments: InstructorStudentCard[];
  };
  needingAttention: {
    missedClassWarnings: InstructorStudentCard[];
    lowMomentum: InstructorStudentCard[];
    recentlyReturned: InstructorStudentCard[];
    openTasks: Array<{
      id: string;
      title: string;
      description: string | null;
      priority: string;
      status: string;
      studentId: string;
      studentName: string;
      dueDate: string | null;
      insightId: string | null;
      createdAt: string | null;
    }>;
  };
  gradingWatch: InstructorStudentCard[];
  positiveMoments: InstructorStudentCard[];
  preClassBriefing: string[];
  classes: Array<{ id: string; name: string; instructor: string; day: string; time: string }>;
}

function ageGroup(dob: string | null | undefined): string | null {
  if (!dob) return null;
  const d = new Date(dob);
  if (isNaN(d.getTime())) return null;
  const ageMs = Date.now() - d.getTime();
  const years = ageMs / (365.25 * 24 * 60 * 60 * 1000);
  if (years < 7) return "Under 7";
  if (years < 10) return "7-9";
  if (years < 13) return "10-12";
  if (years < 16) return "13-15";
  if (years < 18) return "16-17";
  return "Adult";
}

function asCard(opts: {
  student: any;
  insight: any | null;
  badge?: StatusBadge;
}): InstructorStudentCard {
  const { student, insight } = opts;
  const badge = opts.badge || badgeForInsightType(insight?.insightType);
  return {
    studentId: student.id,
    studentName: `${student.firstName || ""} ${student.lastName || ""}`.trim() || "Unknown",
    ageGroup: ageGroup(student.dateOfBirth),
    beltName: student.beltColor || null,
    rank: student.rank || null,
    lastAttendance: student.lastAttendance || null,
    badge,
    priority: (insight?.priority || "medium") as any,
    insightId: insight?.id || null,
    insightType: insight?.insightType || null,
    recommendedAction: insight?.recommendedAction || RECOMMENDED_ACTION_BY_BADGE[badge],
    explanation: insight?.explanation || null,
  };
}

function applyFilters(cards: InstructorStudentCard[], filters: CommandCentreFilters): InstructorStudentCard[] {
  return cards.filter((c) => {
    if (filters.priority && c.priority !== filters.priority) return false;
    if (filters.badge && c.badge !== filters.badge) return false;
    if (filters.beltId && c.beltName && c.beltName !== filters.beltId) return false;
    if (filters.ageGroup && c.ageGroup !== filters.ageGroup) return false;
    return true;
  });
}

/**
 * Build the Instructor Command Centre data for an owner's tenant.
 * Filters insights to instructor-safe types only — never returns payment_risk or upgrade_opportunity.
 */
export async function buildCommandCentre(opts: {
  ownerUserId: string;
  mode: "off" | "watch" | "suggest";
  filters: CommandCentreFilters;
}): Promise<CommandCentreResponse> {
  const { ownerUserId, mode, filters } = opts;
  const date = filters.date || todayDate();

  // Pull instructor-safe insights only (never payment_risk / upgrade_opportunity)
  let insights: any[] = [];
  if (mode !== "off") {
    insights = await db
      .select()
      .from(aiStudentInsights)
      .where(and(
        eq(aiStudentInsights.userId, ownerUserId),
        sql`${aiStudentInsights.insightType} IN ('attendance_risk','missed_class_warning','grading_ready','celebration_moment','parent_engagement_needed')`,
        sql`${aiStudentInsights.status} IN ('new','approved')`,
      ))
      .orderBy(descOrder(aiStudentInsights.createdAt))
      .limit(200);
  }

  const studentIds = Array.from(new Set(insights.map((i) => i.studentId)));
  const studentRows = studentIds.length
    ? await db.select().from(students).where(and(eq(students.userId, ownerUserId), inArray(students.id, studentIds)))
    : [];
  const studentMap = new Map(studentRows.map((s: any) => [s.id, s]));

  // Pull scores (low momentum)
  const scores = mode !== "off"
    ? await db.select().from(aiStudentScores).where(eq(aiStudentScores.userId, ownerUserId))
    : [];
  const scoreMap = new Map(scores.map((s: any) => [s.studentId, s]));

  // Open instructor tasks (always shown — even in OFF)
  const openTasks = await db.select()
    .from(studentTasks)
    .where(and(eq(studentTasks.userId, ownerUserId), sql`${studentTasks.status} IN ('open','in_progress')`))
    .orderBy(descOrder(studentTasks.createdAt))
    .limit(100);
  const taskStudentIds = Array.from(new Set(openTasks.map((t) => t.studentId).filter(Boolean) as string[]));
  const missingTaskStudents = taskStudentIds.filter((id) => !studentMap.has(id));
  if (missingTaskStudents.length) {
    const more = await db.select().from(students).where(and(eq(students.userId, ownerUserId), inArray(students.id, missingTaskStudents)));
    for (const s of more) studentMap.set(s.id, s);
  }

  const allCards: InstructorStudentCard[] = insights
    .map((ins) => {
      const student = studentMap.get(ins.studentId);
      if (!student) return null;
      return asCard({ student, insight: ins });
    })
    .filter(Boolean) as InstructorStudentCard[];

  const filtered = applyFilters(allCards, filters);

  // Section helpers
  const byType = (t: string) => filtered.filter((c) => c.insightType === t);

  const attendanceConcerns = filtered.filter((c) => c.insightType === "attendance_risk" || c.insightType === "missed_class_warning");
  const needingEncouragement = byType("parent_engagement_needed");
  const closeToGrading = byType("grading_ready");
  const celebrations = byType("celebration_moment");
  const missedClassWarnings = byType("missed_class_warning");

  // Low momentum: students with engagement/momentum score < 40
  const lowMomentum: InstructorStudentCard[] = [];
  for (const s of scores as any[]) {
    const score = (s.momentumScore ?? s.engagementScore ?? null);
    if (typeof score === "number" && score < 40) {
      const student = studentMap.get(s.studentId);
      if (!student) continue;
      const insight = insights.find((i) => i.studentId === s.studentId) || null;
      lowMomentum.push(asCard({ student, insight, badge: "Keep Encouraging" }));
    }
  }

  // Recently returned: lastAttendance within last 7 days but no attendance in the prior 14
  const recentlyReturned: InstructorStudentCard[] = [];
  if (mode !== "off") {
    const sevenAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
    const twentyOneAgo = new Date(Date.now() - 21 * 86400000).toISOString().slice(0, 10);
    const recentAttendance = await db
      .select({ studentId: attendanceRecords.studentId, date: attendanceRecords.date })
      .from(attendanceRecords)
      .where(and(
        eq(attendanceRecords.userId, ownerUserId),
        eq(attendanceRecords.status, "present"),
        sql`${attendanceRecords.date} >= ${twentyOneAgo}`,
      ));
    const byStudent = new Map<string, string[]>();
    for (const r of recentAttendance) {
      const arr = byStudent.get(r.studentId) || [];
      arr.push(r.date);
      byStudent.set(r.studentId, arr);
    }
    for (const [sid, dates] of byStudent) {
      const recent = dates.filter((d) => d >= sevenAgo);
      const older = dates.filter((d) => d < sevenAgo);
      if (recent.length > 0 && older.length === 0) {
        const student = studentMap.get(sid) || (await db.select().from(students).where(and(eq(students.userId, ownerUserId), eq(students.id, sid))))[0];
        if (!student) continue;
        studentMap.set(sid, student);
        recentlyReturned.push(asCard({ student, insight: null, badge: "Recently Returned" }));
      }
    }
  }

  // "Attending today" — students enrolled in today's classes (best-effort by day name)
  const attendingToday: InstructorStudentCard[] = [];
  let todaysClasses: any[] = [];
  try {
    const day = dayName(date);
    todaysClasses = await db.select().from(classes).where(and(eq(classes.userId, ownerUserId), eq(classes.day, day)));
    if (filters.classId) todaysClasses = todaysClasses.filter((c) => c.id === filters.classId);
  } catch {}

  // Pre-class briefing — natural language top items
  const briefing: string[] = [];
  for (const c of recentlyReturned.slice(0, 2)) {
    briefing.push(`${c.studentName} is returning after some time off. Welcome them warmly.`);
  }
  for (const c of celebrations.slice(0, 2)) {
    briefing.push(`${c.studentName} has strong momentum — praise their focus today.`);
  }
  for (const c of closeToGrading.slice(0, 2)) {
    briefing.push(`${c.studentName} may be grading-ready. Check stance and pad control.`);
  }
  for (const c of missedClassWarnings.slice(0, 2)) {
    briefing.push(`${c.studentName} has missed recent classes — a friendly check-in will help.`);
  }

  return {
    mode,
    date,
    todayClassFocus: {
      attendingToday,
      attendanceConcerns,
      needingEncouragement,
      closeToGrading,
      celebrationMoments: celebrations,
    },
    needingAttention: {
      missedClassWarnings,
      lowMomentum,
      recentlyReturned,
      openTasks: openTasks.map((t) => {
        const stu = studentMap.get(t.studentId);
        return {
          id: t.id,
          title: t.title,
          description: t.description,
          priority: t.priority,
          status: t.status,
          studentId: t.studentId,
          studentName: stu ? `${stu.firstName || ""} ${stu.lastName || ""}`.trim() : "Unknown",
          dueDate: t.dueDate,
          insightId: t.insightId,
          createdAt: t.createdAt,
        };
      }),
    },
    gradingWatch: closeToGrading,
    positiveMoments: celebrations,
    preClassBriefing: briefing,
    classes: todaysClasses.map((c) => ({ id: c.id, name: c.name, instructor: c.instructor, day: c.day, time: c.time })),
  };
}
