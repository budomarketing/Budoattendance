import { db } from "./db";
import { and, eq, sql, gte, lte, inArray } from "drizzle-orm";
import {
  aiActivityLog,
  aiStudentTimelineEvents,
  aiStudentInsights,
  aiActionSuggestions,
  type AiStudentTimelineEvent,
} from "@shared/schema";

/**
 * Visibility classification for timeline events.
 * - owner: business-sensitive (payment risk, automation/webhook payloads, business upgrade ops, AI internals).
 * - instructor: safe-for-instructor items (attendance, tasks, grading readiness, celebrations, progress notes).
 * - admin: school admins (everything except owner-only superadmin internals).
 */
export type TimelineVisibility = "owner" | "instructor" | "admin";
export type TimelineMode = "off" | "watch" | "suggest";

export interface TimelineItem {
  id: string;
  source: "activity_log" | "manual" | "auto_event";
  eventType: string;
  eventTitle: string;
  eventDescription: string | null;
  priority: "low" | "medium" | "high" | "urgent";
  visibility: TimelineVisibility;
  relatedInsightId: string | null;
  relatedActionSuggestionId: string | null;
  relatedAutomationEventId: string | null;
  relatedTaskId: string | null;
  relatedScoreId: string | null;
  createdBy: string | null;
  eventDate: string;
}

const OWNER_ONLY_ACTIONS = new Set([
  "automation_event_prepared",
  "automation_event_marked_ready",
  "automation_event_cancelled",
  "automation_sent_live",
  "automation_send_failed",
  "automation_retry_sent",
  "automation_retry_failed",
  "automation_send_blocked",
  "connection_test",
  "workflow_mapping_created",
  "workflow_mapping_updated",
  "workflow_mapping_deleted",
  "workflow_mapping_tested",
  "daily_briefing_generated",
  "ai_settings_updated",
  "scores_recalculated",
  "message_generated",
  "message_regenerated",
  "message_edited",
  "message_approved",
  "message_rejected",
]);

const INSTRUCTOR_VISIBLE_ACTIONS = new Set([
  "task_created",
  "task_completed",
  "score_calculated",
  "insight_completed",
]);

// Insight types that are safe to show to instructors when surfaced via insight_created
const INSTRUCTOR_VISIBLE_INSIGHT_TYPES = new Set([
  "attendance_risk",
  "missed_class_warning",
  "grading_ready",
  "celebration_moment",
  "parent_engagement_needed",
]);

const OWNER_ONLY_INSIGHT_TYPES = new Set(["payment_risk", "upgrade_opportunity"]);

// Actions that count as "AI-generated" for mode gating.
const SCORE_OR_INSIGHT_ACTIONS = new Set([
  "insight_created",
  "score_calculated",
  "scores_recalculated",
]);

function priorityFromAction(action: string, details: string | null): "low" | "medium" | "high" | "urgent" {
  if (!details) return "medium";
  const m = details.match(/\((urgent|high|medium|low)/i);
  if (m) return m[1].toLowerCase() as any;
  if (/failed/i.test(action)) return "high";
  if (/insight_created/.test(action)) return "medium";
  return "medium";
}

function titleFromAction(action: string, details: string | null): string {
  const map: Record<string, string> = {
    insight_created: "AI insight created",
    suggestion_generated: "Suggested action created",
    insight_approved: "Insight approved",
    suggestion_edited: "Suggested action edited",
    insight_ignored: "Insight ignored",
    insight_completed: "Insight marked complete",
    task_created: "Task created",
    task_completed: "Task completed",
    score_calculated: "AI score updated",
    scores_recalculated: "Scores recalculated",
    message_generated: "Message draft generated",
    message_regenerated: "Message draft regenerated",
    message_edited: "Message draft edited",
    message_approved: "Message approved",
    message_rejected: "Message rejected",
    automation_event_prepared: "Automation event prepared",
    automation_event_marked_ready: "Automation event ready",
    automation_event_cancelled: "Automation event cancelled",
    automation_sent_live: "Automation sent to provider",
    automation_send_failed: "Automation send failed",
    automation_retry_sent: "Automation retry sent",
    automation_retry_failed: "Automation retry failed",
    automation_send_blocked: "Duplicate send blocked",
    connection_test: "External connection tested",
    daily_briefing_generated: "Daily briefing generated",
  };
  return map[action] || action.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function classifyVisibility(action: string, insightType: string | null): TimelineVisibility {
  if (action === "insight_created" || action === "insight_approved" || action === "insight_ignored" || action === "suggestion_generated" || action === "suggestion_edited") {
    if (insightType && OWNER_ONLY_INSIGHT_TYPES.has(insightType)) return "owner";
    if (insightType && INSTRUCTOR_VISIBLE_INSIGHT_TYPES.has(insightType)) return "instructor";
    return "admin";
  }
  if (OWNER_ONLY_ACTIONS.has(action)) return "owner";
  if (INSTRUCTOR_VISIBLE_ACTIONS.has(action)) return "instructor";
  return "admin";
}

export function isVisibleForRole(visibility: TimelineVisibility, role: string | undefined | null): boolean {
  // owner sees everything; admin sees admin+instructor; instructor only instructor; others (e.g. read-only staff) see instructor.
  const r = String(role || "").toLowerCase();
  if (r === "owner" || r === "superadmin") return true;
  if (r === "admin" || r === "manager") return visibility !== "owner";
  // instructor / instructor_app / others
  return visibility === "instructor";
}

export function passesModeGate(action: string, mode: TimelineMode): boolean {
  if (mode === "off") return false; // OFF: never show new AI-generated entries (existing history still shown via separate read)
  if (mode === "watch") return SCORE_OR_INSIGHT_ACTIONS.has(action);
  return true; // suggest: everything
}

/**
 * Read the unified timeline for a student. Combines historical ai_activity_log entries
 * with new ai_student_timeline_events (manual notes, future-only auto events).
 *
 * Mode rules:
 * - OFF: only show events created BEFORE the moment AI was switched off (i.e. show all history but no new AI-generated rows).
 *   In practice nothing new is being written by the gated routes, so we just return everything historic that exists.
 * - WATCH: hide non-insight/score AI-generated activity rows from the response.
 * - SUGGEST: show everything.
 *
 * Visibility filter: based on caller role.
 */
export async function getStudentTimeline(opts: {
  ownerUserId: string;
  studentId: string;
  role: string | undefined | null;
  mode: TimelineMode;
  filters?: {
    eventType?: string;
    priority?: string;
    fromDate?: string;
    toDate?: string;
    visibility?: TimelineVisibility;
  };
  limit?: number;
}): Promise<TimelineItem[]> {
  const { ownerUserId, studentId, role, mode, filters = {}, limit = 200 } = opts;

  // Activity log rows
  const logRows = await db
    .select({
      id: aiActivityLog.id,
      action: aiActivityLog.action,
      details: aiActivityLog.details,
      insightId: aiActivityLog.insightId,
      createdBy: aiActivityLog.createdBy,
      createdAt: aiActivityLog.createdAt,
    })
    .from(aiActivityLog)
    .where(and(eq(aiActivityLog.userId, ownerUserId), eq(aiActivityLog.studentId, studentId)))
    .orderBy(sql`${aiActivityLog.createdAt} DESC`)
    .limit(limit);

  // Resolve insight types for items that link an insight (one query, not N)
  const insightIds = Array.from(new Set(logRows.map((r) => r.insightId).filter(Boolean))) as string[];
  const insightTypeById = new Map<string, string>();
  if (insightIds.length) {
    const insRows = await db
      .select({ id: aiStudentInsights.id, type: aiStudentInsights.insightType })
      .from(aiStudentInsights)
      .where(and(eq(aiStudentInsights.userId, ownerUserId), inArray(aiStudentInsights.id, insightIds)));
    for (const r of insRows) insightTypeById.set(r.id, r.type);
  }

  const fromActivity: TimelineItem[] = logRows
    .filter((r) => mode === "off" ? true : passesModeGate(r.action, mode))
    .map((r) => {
      const insightType = r.insightId ? (insightTypeById.get(r.insightId) || null) : null;
      const visibility = classifyVisibility(r.action, insightType);
      return {
        id: `act_${r.id}`,
        source: "activity_log" as const,
        eventType: r.action,
        eventTitle: titleFromAction(r.action, r.details),
        eventDescription: r.details,
        priority: priorityFromAction(r.action, r.details),
        visibility,
        relatedInsightId: r.insightId,
        relatedActionSuggestionId: null,
        relatedAutomationEventId: null,
        relatedTaskId: null,
        relatedScoreId: null,
        createdBy: r.createdBy,
        eventDate: r.createdAt || new Date().toISOString(),
      };
    });

  // Dedicated timeline events (manual notes + future auto events)
  const conds: any[] = [
    eq(aiStudentTimelineEvents.schoolId, ownerUserId),
    eq(aiStudentTimelineEvents.studentId, studentId),
  ];
  if (filters.fromDate) conds.push(gte(aiStudentTimelineEvents.eventDate, filters.fromDate));
  if (filters.toDate) conds.push(lte(aiStudentTimelineEvents.eventDate, filters.toDate));
  const dedicated = await db.select().from(aiStudentTimelineEvents)
    .where(and(...conds))
    .orderBy(sql`${aiStudentTimelineEvents.eventDate} DESC`)
    .limit(limit);

  const fromDedicated: TimelineItem[] = dedicated.map((r: AiStudentTimelineEvent) => ({
    id: r.id,
    source: r.source === "manual" ? "manual" : "auto_event",
    eventType: r.eventType,
    eventTitle: r.eventTitle,
    eventDescription: r.eventDescription,
    priority: (r.priority as any) || "medium",
    visibility: r.visibility as TimelineVisibility,
    relatedInsightId: r.relatedInsightId,
    relatedActionSuggestionId: r.relatedActionSuggestionId,
    relatedAutomationEventId: r.relatedAutomationEventId,
    relatedTaskId: r.relatedTaskId,
    relatedScoreId: r.relatedScoreId,
    createdBy: r.createdBy,
    eventDate: r.eventDate,
  }));

  // Apply role visibility + filters
  let merged = [...fromActivity, ...fromDedicated].filter((item) => isVisibleForRole(item.visibility, role));

  if (filters.fromDate) merged = merged.filter((i) => i.eventDate >= filters.fromDate!);
  if (filters.toDate) merged = merged.filter((i) => i.eventDate <= filters.toDate!);
  if (filters.eventType && filters.eventType !== "all") merged = merged.filter((i) => i.eventType === filters.eventType);
  if (filters.priority && filters.priority !== "all") merged = merged.filter((i) => i.priority === filters.priority);
  if (filters.visibility && filters.visibility !== ("all" as any)) merged = merged.filter((i) => i.visibility === filters.visibility);

  merged.sort((a, b) => (a.eventDate < b.eventDate ? 1 : a.eventDate > b.eventDate ? -1 : 0));
  return merged.slice(0, limit);
}

/**
 * Insert a manual note into the timeline + mirror entry into ai_activity_log.
 */
export async function addManualTimelineNote(opts: {
  ownerUserId: string;
  studentId: string;
  title: string;
  body?: string | null;
  visibility: TimelineVisibility;
  priority?: "low" | "medium" | "high" | "urgent";
  createdBy: string | null;
}): Promise<AiStudentTimelineEvent> {
  const [row] = await db.insert(aiStudentTimelineEvents).values({
    schoolId: opts.ownerUserId,
    studentId: opts.studentId,
    eventType: "manual_note",
    eventTitle: opts.title,
    eventDescription: opts.body || null,
    visibility: opts.visibility,
    priority: opts.priority || "medium",
    source: "manual",
    createdBy: opts.createdBy,
    eventDate: new Date().toISOString(),
  }).returning();

  await db.insert(aiActivityLog).values({
    userId: opts.ownerUserId,
    studentId: opts.studentId,
    action: "timeline_note_added",
    details: `Manual timeline note: "${opts.title}" (visibility=${opts.visibility}, priority=${opts.priority || "medium"})`,
    createdBy: opts.createdBy || null,
  });

  return row;
}
