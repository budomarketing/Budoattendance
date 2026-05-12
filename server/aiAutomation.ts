import crypto from "crypto";
import { db } from "./db";
import {
  aiExternalConnections,
  aiAutomationEvents,
  aiWorkflowMappings,
  aiActivityLog,
  aiStudentInsights,
  aiActionSuggestions,
  students,
  studentProgrammes,
  programmes,
  beltRanks,
  type AiStudentInsight,
  type AiActionSuggestion,
} from "@shared/schema";
import { and, eq } from "drizzle-orm";

const SECRET = process.env.SESSION_SECRET || process.env.DATABASE_URL || "budo-fallback-secret-key";
const KEY = crypto.createHash("sha256").update(SECRET).digest();

export function encryptApiKey(plain: string): string {
  if (!plain) return "";
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", KEY, iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${enc.toString("hex")}`;
}

export function decryptApiKey(payload: string | null): string | null {
  if (!payload) return null;
  try {
    const [ivH, tagH, dataH] = payload.split(":");
    if (!ivH || !tagH || !dataH) return null;
    const decipher = crypto.createDecipheriv("aes-256-gcm", KEY, Buffer.from(ivH, "hex"));
    decipher.setAuthTag(Buffer.from(tagH, "hex"));
    const dec = Buffer.concat([decipher.update(Buffer.from(dataH, "hex")), decipher.final()]);
    return dec.toString("utf8");
  } catch {
    return null;
  }
}

export function maskApiKey(payload: string | null): string | null {
  const k = decryptApiKey(payload);
  if (!k) return null;
  if (k.length <= 4) return "••••";
  return `••••${k.slice(-4)}`;
}

/**
 * Mask a webhook URL for safe display in logs.
 * Keeps protocol + host, masks the path.
 */
export function maskWebhookUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    const path = u.pathname && u.pathname !== "/" ? `/••••${u.pathname.slice(-4)}` : "";
    return `${u.protocol}//${u.host}${path}`;
  } catch {
    return url.length > 12 ? `${url.slice(0, 8)}••••${url.slice(-4)}` : "••••";
  }
}

/**
 * Format a payload for the target provider. Currently all providers receive
 * the same canonical structure, but provider-specific shaping happens here.
 */
export function formatPayloadForProvider(providerName: string, raw: Record<string, any>): Record<string, any> {
  const canonical: Record<string, any> = {
    event_source: "student_pulse_ai",
    event_type: raw.insight_type || raw.event_type || "unknown",
    school_id: raw.school_id,
    workflow: raw.workflow || null,
    student: {
      id: raw.student_id,
      name: raw.student_name,
      parent_name: raw.parent_name,
      programme: raw.programme,
      belt_rank: raw.belt_rank,
    },
    insight: {
      type: raw.insight_type,
      priority: raw.priority,
      confidence_score: raw.confidence_score,
      explanation: raw.explanation,
      recommended_action: raw.recommended_action,
    },
    action: {
      type: raw.action_type,
      suggested_message: raw.suggested_message,
      internal_note: raw.internal_note || null,
    },
    created_at: raw.created_at,
  };

  switch (providerName) {
    case "ghl":
      // GHL custom workflows expect flat top-level fields too
      return {
        ...canonical,
        contact: {
          firstName: (raw.student_name || "").split(" ")[0] || null,
          lastName: (raw.student_name || "").split(" ").slice(1).join(" ") || null,
          customField: { programme: raw.programme, belt: raw.belt_rank },
        },
      };
    case "make":
    case "zapier":
      // Flat keys are easier to map in no-code tools
      return {
        ...canonical,
        flat_student_name: raw.student_name,
        flat_event_type: raw.insight_type,
        flat_priority: raw.priority,
      };
    case "budo_pulse":
    case "webhook":
    default:
      return canonical;
  }
}

/**
 * Build a complete payload for an automation event from an insight + suggestion.
 */
export async function buildEventPayload(opts: {
  schoolId: string;
  insight?: AiStudentInsight | null;
  suggestion?: AiActionSuggestion | null;
  studentId?: string | null;
  isSampleTest?: boolean;
  workflow?: { name: string; key: string | null; mapping_id: string } | null;
}): Promise<Record<string, any>> {
  const { schoolId, insight, suggestion, studentId, isSampleTest, workflow } = opts;

  let student: any = null;
  let programmeName: string | null = null;
  let beltName: string | null = null;
  const sId = studentId || insight?.studentId || null;

  if (sId) {
    const [s] = await db.select().from(students).where(and(eq(students.id, sId), eq(students.userId, schoolId)));
    if (s) {
      student = s;
      const enrollments = await db.select().from(studentProgrammes).where(and(eq(studentProgrammes.userId, schoolId), eq(studentProgrammes.studentId, s.id)));
      if (enrollments[0]) {
        const [p] = await db.select().from(programmes).where(and(eq(programmes.userId, schoolId), eq(programmes.id, enrollments[0].programmeId)));
        if (p) programmeName = p.name;
      }
      if (s.currentBeltId) {
        const [b] = await db.select().from(beltRanks).where(and(eq(beltRanks.id, s.currentBeltId), eq(beltRanks.userId, schoolId)));
        if (b) beltName = b.name;
      }
    }
  }

  return {
    school_id: schoolId,
    student_id: sId,
    student_name: student ? `${student.firstName} ${student.lastName}` : (isSampleTest ? "Sample Student" : null),
    parent_name: student?.parentName || (isSampleTest ? "Sample Parent" : null),
    programme: programmeName,
    belt_rank: beltName,
    insight_type: insight?.insightType || (isSampleTest ? "celebration_moment" : null),
    priority: insight?.priority || (isSampleTest ? "low" : null),
    confidence_score: insight?.confidenceScore ?? (isSampleTest ? 90 : null),
    explanation: insight?.explanation || (isSampleTest ? "This is a sample test event payload." : null),
    recommended_action: insight?.recommendedAction || (isSampleTest ? "No action — this is a test." : null),
    suggested_message: suggestion?.suggestedMessage || (isSampleTest ? "Sample message body." : null),
    action_type: suggestion?.actionType || (isSampleTest ? "create_task" : null),
    workflow: workflow ? { name: workflow.name, key: workflow.key, mapping_id: workflow.mapping_id } : null,
    created_at: new Date().toISOString(),
  };
}

/**
 * Create a draft automation event (no live external send).
 * If no enabled connection exists, providerName falls back to "not_configured".
 */
export async function createDraftAutomationEvent(opts: {
  schoolId: string;
  insight?: AiStudentInsight | null;
  suggestion?: AiActionSuggestion | null;
  studentId?: string | null;
  eventType: string;
  createdBy?: string | null;
}): Promise<{ id: string; providerName: string; mappingStatus: string; status: string }> {
  const { schoolId, insight, suggestion, eventType, createdBy } = opts;
  const enabled = await db.select().from(aiExternalConnections)
    .where(and(eq(aiExternalConnections.schoolId, schoolId), eq(aiExternalConnections.isEnabled, 1)));
  const providerName = enabled[0]?.providerName || "not_configured";

  // Phase 7 — find workflow mapping for this event_type (most recent)
  const { desc: descOrderAi } = await import("drizzle-orm");
  const allMappings = await db.select().from(aiWorkflowMappings)
    .where(and(eq(aiWorkflowMappings.schoolId, schoolId), eq(aiWorkflowMappings.eventType, eventType)))
    .orderBy(descOrderAi(aiWorkflowMappings.createdAt));
  const enabledMappings = allMappings.filter((m) => m.isEnabled === 1);
  const disabledMapping = allMappings.find((m) => m.isEnabled === 0);
  const mapping = enabledMappings[0] || null;

  const confidenceScore = insight?.confidenceScore ?? 100;
  let mappingStatus: "mapped" | "not_configured" | "disabled" | "below_confidence_threshold" = "not_configured";
  let workflowMappingId: string | null = null;
  let workflowName: string | null = null;
  let workflowKey: string | null = null;
  let webhookUrlOverride: string | null = null;
  let initialStatus: "draft" | "queued" = "draft";
  let noteSuffix = "";

  if (mapping) {
    workflowMappingId = mapping.id;
    workflowName = mapping.workflowName;
    workflowKey = mapping.workflowKey || null;
    webhookUrlOverride = mapping.webhookUrlOverride || null;
    if (confidenceScore < (mapping.minimumConfidenceScore ?? 0)) {
      mappingStatus = "below_confidence_threshold";
      initialStatus = "draft";
      noteSuffix = ` — below mapping minimum confidence (${confidenceScore} < ${mapping.minimumConfidenceScore})`;
    } else {
      mappingStatus = "mapped";
      initialStatus = mapping.requiresManualApproval === 0 ? "queued" : "draft";
    }
  } else if (disabledMapping) {
    mappingStatus = "disabled";
    noteSuffix = " — workflow mapping is disabled";
  } else {
    mappingStatus = "not_configured";
    noteSuffix = " — no workflow mapping configured";
  }

  const payload = await buildEventPayload({
    schoolId, insight, suggestion, studentId: opts.studentId,
    workflow: mapping ? { name: workflowName!, key: workflowKey, mapping_id: workflowMappingId! } : null,
  });

  const [event] = await db.insert(aiAutomationEvents).values({
    schoolId,
    studentId: opts.studentId || insight?.studentId || null,
    insightId: insight?.id || null,
    actionSuggestionId: suggestion?.id || null,
    eventType,
    providerName,
    payloadJson: JSON.stringify(payload),
    status: initialStatus,
    workflowMappingId,
    workflowName,
    workflowKey,
    webhookUrlOverride,
    mappingStatus,
  }).returning();

  await db.insert(aiActivityLog).values({
    userId: schoolId,
    studentId: opts.studentId || insight?.studentId || null,
    insightId: insight?.id || null,
    action: "automation_event_prepared",
    details: `Automation event prepared (${eventType} → ${providerName}, status=${initialStatus}, mapping=${mappingStatus})${noteSuffix}`,
    createdBy: createdBy || null,
  });

  return { id: event.id, providerName, mappingStatus, status: initialStatus };
}
