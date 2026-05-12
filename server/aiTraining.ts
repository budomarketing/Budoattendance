import { db } from "./db";
import { and, eq, desc, sql } from "drizzle-orm";
import {
  aiSchoolPreferences,
  aiMessageTrainingExamples,
  aiActivityLog,
  type AiSchoolPreferences,
  type InsertAiSchoolPreferences,
} from "@shared/schema";

export const FOLLOW_UP_STYLES = ["soft_supportive", "balanced", "direct"] as const;
export const PARENT_LANGUAGE_STYLES = ["warm_family_focused", "professional", "motivational", "simple_plain_english"] as const;
export const STUDENT_LANGUAGE_STYLES = ["encouraging", "disciplined", "fun", "leadership_focused"] as const;
export const CALL_TO_ACTION_STYLES = ["question_based", "direct_booking", "reassurance_first", "instructor_led"] as const;
export const SENSITIVITY_LEVELS = ["conservative", "balanced", "proactive"] as const;

// Safety: phrases that owner preferences can never introduce. Server strips these before save.
const UNSAFE_PHRASE_PATTERNS: RegExp[] = [
  /\bguarantee(?:d)?\b/i,
  /\bguaranteed?\s+(?:result|outcome|success)/i,
  /\byou\s+(?:must|have to|need to)\s+(?:pay|enrol|sign up|book)/i,
  /\bshame\b/i,
  /\bembarrass(?:ing|ment)?\b/i,
  /\bfailure\s+is\b/i,
  /\bquit(?:ter)?\b/i,
  /\bweak\b/i,
  /\blast\s+chance\b/i,
  /\bact\s+now\s+or\b/i,
  /\bnever\s+miss\b/i,
];

const SAFETY_NOTICE = "(blocked unsafe phrasing)";

function filterUnsafePhrases(input: string | null | undefined): string {
  if (!input) return "";
  let cleaned = input;
  for (const pattern of UNSAFE_PHRASE_PATTERNS) {
    const global = pattern.global ? pattern : new RegExp(pattern.source, pattern.flags + "g");
    cleaned = cleaned.replace(global, SAFETY_NOTICE);
  }
  return cleaned;
}

function safeJsonStringArray(v: any): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x) => typeof x === "string" && x.trim().length > 0).map((s) => filterUnsafePhrases(s).trim()).filter((s) => s && !s.includes(SAFETY_NOTICE));
}

export async function getPreferences(schoolId: string): Promise<AiSchoolPreferences | null> {
  const [row] = await db.select().from(aiSchoolPreferences).where(eq(aiSchoolPreferences.schoolId, schoolId));
  return row || null;
}

export async function upsertPreferences(params: {
  schoolId: string;
  reviewedBy: string | null;
  data: Partial<InsertAiSchoolPreferences> & { avoidPhrases?: string[]; preferredPhrases?: string[] };
}): Promise<AiSchoolPreferences> {
  const { schoolId, reviewedBy, data } = params;
  const update: any = {};

  function validateEnum(field: string, value: any, allowed: readonly string[]) {
    if (value === undefined || value === null || value === "") return;
    if (!allowed.includes(value)) throw new Error(`Invalid ${field}: must be one of ${allowed.join(", ")}`);
    update[field] = value;
  }
  if (data.preferredMessageTone) update.preferredMessageTone = filterUnsafePhrases(data.preferredMessageTone);
  validateEnum("preferredFollowUpStyle", data.preferredFollowUpStyle, FOLLOW_UP_STYLES);
  validateEnum("preferredParentLanguageStyle", data.preferredParentLanguageStyle, PARENT_LANGUAGE_STYLES);
  validateEnum("preferredStudentLanguageStyle", data.preferredStudentLanguageStyle, STUDENT_LANGUAGE_STYLES);
  validateEnum("preferredCallToActionStyle", data.preferredCallToActionStyle, CALL_TO_ACTION_STYLES);
  validateEnum("sensitivityLevel", data.sensitivityLevel, SENSITIVITY_LEVELS);
  if (data.ownerNotes !== undefined) update.ownerNotes = filterUnsafePhrases(String(data.ownerNotes));

  if (data.avoidPhrases !== undefined) update.avoidPhrasesJson = JSON.stringify(safeJsonStringArray(data.avoidPhrases));
  if (data.preferredPhrases !== undefined) update.preferredPhrasesJson = JSON.stringify(safeJsonStringArray(data.preferredPhrases));

  update.updatedAt = new Date().toISOString();

  const existing = await getPreferences(schoolId);
  if (!existing) {
    const [row] = await db.insert(aiSchoolPreferences).values({ schoolId, ...update } as any).returning();
    await regenerateStyleSummary(schoolId);
    try {
      await db.insert(aiActivityLog).values({ userId: schoolId, action: "ai_preferences_created", details: JSON.stringify(update), createdBy: reviewedBy } as any);
    } catch {}
    return row;
  } else {
    const [row] = await db.update(aiSchoolPreferences).set(update).where(eq(aiSchoolPreferences.schoolId, schoolId)).returning();
    await regenerateStyleSummary(schoolId);
    try {
      await db.insert(aiActivityLog).values({ userId: schoolId, action: "ai_preferences_updated", details: JSON.stringify(update), createdBy: reviewedBy } as any);
    } catch {}
    return row;
  }
}

export async function regenerateStyleSummary(schoolId: string): Promise<string> {
  const prefs = await getPreferences(schoolId);
  if (!prefs) return "";
  const summary = buildStyleSummaryTemplate(prefs);
  await db.update(aiSchoolPreferences).set({ schoolStyleSummary: summary, updatedAt: new Date().toISOString() } as any).where(eq(aiSchoolPreferences.schoolId, schoolId));
  return summary;
}

function buildStyleSummaryTemplate(prefs: AiSchoolPreferences): string {
  const parentMap: Record<string, string> = {
    warm_family_focused: "warm, family-focused parent communication",
    professional: "professional and concise parent communication",
    motivational: "motivational, energetic parent communication",
    simple_plain_english: "simple, plain-English parent communication",
  };
  const studentMap: Record<string, string> = {
    encouraging: "encouraging messages for students",
    disciplined: "disciplined, respectful messages for students",
    fun: "fun, playful messages for students",
    leadership_focused: "leadership-focused messages for students",
  };
  const ctaMap: Record<string, string> = {
    question_based: "question-based calls to action",
    direct_booking: "direct booking calls to action",
    reassurance_first: "reassurance first, then a gentle call to action",
    instructor_led: "instructor-led follow-ups",
  };
  const followMap: Record<string, string> = {
    soft_supportive: "soft, supportive follow-ups",
    balanced: "balanced follow-ups",
    direct: "direct follow-ups",
  };
  const sensitivityMap: Record<string, string> = {
    conservative: "with a conservative sensitivity (less is more)",
    balanced: "with a balanced sensitivity",
    proactive: "with a proactive sensitivity (earlier outreach)",
  };
  const parts = [
    `Your school prefers ${parentMap[prefs.preferredParentLanguageStyle || "warm_family_focused"]}`,
    studentMap[prefs.preferredStudentLanguageStyle || "encouraging"],
    `${followMap[prefs.preferredFollowUpStyle || "balanced"]}`,
    ctaMap[prefs.preferredCallToActionStyle || "reassurance_first"],
    sensitivityMap[prefs.sensitivityLevel || "balanced"],
  ];
  return parts.join(" · ") + ".";
}

export async function saveTrainingExample(params: {
  schoolId: string;
  createdBy: string | null;
  originalMessage: string;
  editedMessage: string;
  insightType?: string | null;
  actionType?: string | null;
  messageTone?: string | null;
  channel?: string | null;
}): Promise<{ id: string; trainingSummary: string }> {
  const { schoolId, createdBy, originalMessage, editedMessage } = params;
  if (!originalMessage || !editedMessage) throw new Error("originalMessage and editedMessage required");
  if (originalMessage.trim() === editedMessage.trim()) throw new Error("Original and edited messages are identical — nothing to learn from.");

  const trainingSummary = summariseEdit(originalMessage, editedMessage);

  const id = await db.transaction(async (tx) => {
    const [row] = await tx.insert(aiMessageTrainingExamples).values({
      schoolId,
      originalMessage: filterUnsafePhrases(originalMessage),
      editedMessage: filterUnsafePhrases(editedMessage),
      insightType: params.insightType || null,
      actionType: params.actionType || null,
      messageTone: params.messageTone || null,
      channel: params.channel || null,
      trainingSummary,
      createdBy,
    } as any).returning({ id: aiMessageTrainingExamples.id });
    await tx.insert(aiActivityLog).values({
      userId: schoolId,
      action: "ai_trained_from_owner_edit",
      details: JSON.stringify({ exampleId: row.id, summary: trainingSummary, insightType: params.insightType, channel: params.channel }),
      createdBy,
    } as any);
    return row.id;
  });

  return { id, trainingSummary };
}

function summariseEdit(original: string, edited: string): string {
  const oLen = original.length;
  const eLen = edited.length;
  const parts: string[] = [];
  if (eLen < oLen * 0.7) parts.push("Owner shortened the message significantly.");
  else if (eLen > oLen * 1.3) parts.push("Owner expanded the message with more context.");
  else parts.push("Owner refined the message length slightly.");

  const removedExclaim = (original.match(/!/g) || []).length - (edited.match(/!/g) || []).length;
  if (removedExclaim > 0) parts.push("Owner removed exclamation marks (softer tone).");

  if (/\?$/.test(edited.trim()) && !/\?$/.test(original.trim())) parts.push("Owner ended with a question (question-based call to action).");
  if (/book|enrol|sign up|register/i.test(original) && !/book|enrol|sign up|register/i.test(edited)) parts.push("Owner removed direct booking language.");
  if (/we're here|we are here|always here/i.test(edited) && !/we're here|we are here|always here/i.test(original)) parts.push("Owner added reassurance.");
  if (/please/i.test(edited) && !/please/i.test(original)) parts.push("Owner softened the request with 'please'.");

  return parts.join(" ");
}

export async function getTrainingObservations(schoolId: string): Promise<string[]> {
  const examples = await db.select().from(aiMessageTrainingExamples).where(eq(aiMessageTrainingExamples.schoolId, schoolId)).orderBy(desc(aiMessageTrainingExamples.createdAt)).limit(50);
  if (examples.length === 0) return ["No training examples saved yet. Edit an AI message and tick 'Train AI from this edit' to start teaching the system your style."];

  const obs: string[] = [];
  let shortened = 0, addedReassure = 0, removedBooking = 0, addedQuestion = 0, removedExclaim = 0;
  let attendanceSoftened = 0, attendanceCount = 0;
  for (const e of examples) {
    if (e.editedMessage.length < e.originalMessage.length * 0.7) shortened++;
    if (/we're here|always here|reassur/i.test(e.editedMessage) && !/we're here|always here|reassur/i.test(e.originalMessage)) addedReassure++;
    if (/book|enrol|sign up/i.test(e.originalMessage) && !/book|enrol|sign up/i.test(e.editedMessage)) removedBooking++;
    if (/\?$/.test(e.editedMessage.trim()) && !/\?$/.test(e.originalMessage.trim())) addedQuestion++;
    const exDiff = (e.originalMessage.match(/!/g) || []).length - (e.editedMessage.match(/!/g) || []).length;
    if (exDiff > 0) removedExclaim++;
    if (e.insightType === "attendance_risk" || e.insightType === "missed_class_warning") {
      attendanceCount++;
      if ((e.editedMessage.match(/!/g) || []).length < (e.originalMessage.match(/!/g) || []).length || /we're here|always here|reassur/i.test(e.editedMessage)) attendanceSoftened++;
    }
  }
  const total = examples.length;
  if (shortened / total > 0.4) obs.push("You prefer shorter messages.");
  if (addedReassure / total > 0.3) obs.push("You often add reassurance before the call to action.");
  if (removedBooking / total > 0.3) obs.push("You usually remove direct booking language.");
  if (addedQuestion / total > 0.3) obs.push("You often switch to question-based calls to action.");
  if (removedExclaim / total > 0.4) obs.push("You consistently soften messages by removing exclamation marks.");
  if (attendanceCount > 2 && attendanceSoftened / attendanceCount > 0.5) obs.push("You often soften attendance messages.");
  if (obs.length === 0) obs.push("Your edits are varied — keep training and patterns will emerge.");
  return obs;
}

/**
 * Apply school preferences to a generated message.
 * - Strips phrases the school wants to avoid (replaces with single space).
 * - Strips unsafe phrases (defence-in-depth, even if preferences allowed them through).
 * - Adjusts call-to-action when reasonable.
 * Never throws — returns input unchanged on any error.
 */
export function applyPreferencesToMessage(message: string, prefs: AiSchoolPreferences | null | undefined): string {
  if (!prefs || !message) return filterUnsafePhrases(message || "");
  let out = filterUnsafePhrases(message);
  try {
    const avoid: string[] = prefs.avoidPhrasesJson ? JSON.parse(prefs.avoidPhrasesJson) : [];
    for (const phrase of avoid) {
      if (!phrase) continue;
      const safe = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      out = out.replace(new RegExp(safe, "gi"), "");
    }
    out = out.replace(/\s{2,}/g, " ").trim();

    if (prefs.preferredCallToActionStyle === "question_based" && !/\?\s*$/.test(out)) {
      out = out.replace(/[.!]?\s*$/, "");
      out = out + " — would that work for you?";
    } else if (prefs.preferredCallToActionStyle === "reassurance_first" && !/we're here|always here|here to help/i.test(out)) {
      out = "We're here to help. " + out;
    }
  } catch {
    return filterUnsafePhrases(message);
  }
  return out;
}

export async function listTrainingExamples(schoolId: string, limit = 100) {
  return db.select().from(aiMessageTrainingExamples).where(eq(aiMessageTrainingExamples.schoolId, schoolId)).orderBy(desc(aiMessageTrainingExamples.createdAt)).limit(limit);
}
