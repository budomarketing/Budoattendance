import { db } from "./db";
import { eq, and } from "drizzle-orm";
import {
  aiSettings,
  aiStudentInsights,
  aiActionSuggestions,
  students,
  type Student,
  type AiStudentInsight,
  type AiActionSuggestion,
} from "@shared/schema";

export const VALID_MESSAGE_TONES = [
  "friendly_supportive",
  "professional_direct",
  "motivational",
  "parent_focused",
  "student_focused",
] as const;
export type MessageTone = typeof VALID_MESSAGE_TONES[number];

export const VALID_MESSAGE_CHANNELS = ["sms", "email", "internal_note", "instructor_task"] as const;
export type MessageChannel = typeof VALID_MESSAGE_CHANNELS[number];

export interface MessageGenerationContext {
  studentName: string;
  parentName?: string | null;
  ageGroup?: string | null;
  programme?: string | null;
  beltRank?: string | null;
  attendancePattern?: string | null;
  recentAchievement?: string | null;
  instructorNotes?: string | null;
  insightType: string;
  riskLevel?: string | null;
  confidenceScore?: number | null;
  recommendedAction?: string | null;
}

export interface GeneratedMessage {
  body: string;
  explanation: string; // owner-only
  generator: "template" | "openai";
}

/**
 * Compute a derived age group label from the student's date of birth.
 * Falls back to null if dateOfBirth is missing.
 */
function computeAgeGroup(dob?: string | null): string | null {
  if (!dob) return null;
  const d = new Date(dob);
  if (isNaN(d.getTime())) return null;
  const ageMs = Date.now() - d.getTime();
  const age = Math.floor(ageMs / (365.25 * 24 * 60 * 60 * 1000));
  if (age < 6) return "Little Dragon";
  if (age < 13) return "Junior";
  if (age < 18) return "Teen";
  return "Adult";
}

/**
 * Build a message-generation context from a student + insight.
 * Missing fields are simply left out — the templates handle absence gracefully.
 */
export async function buildContextForSuggestion(
  ownerUserId: string,
  insight: AiStudentInsight,
): Promise<MessageGenerationContext> {
  const [student] = await db.select().from(students)
    .where(and(eq(students.id, insight.studentId), eq(students.userId, ownerUserId)));
  const studentName = student?.firstName || "your child";
  return {
    studentName,
    parentName: student?.emergencyContactName || null,
    ageGroup: computeAgeGroup(student?.dateOfBirth || null),
    programme: student?.school || null,
    beltRank: student?.rank || null,
    attendancePattern: student?.attendanceRate != null ? `${student.attendanceRate}% attendance recently` : null,
    recentAchievement: null,
    instructorNotes: null,
    insightType: insight.insightType,
    riskLevel: insight.priority,
    confidenceScore: insight.confidenceScore,
    recommendedAction: insight.recommendedAction,
  };
}

/**
 * Apply the chosen tone to a base sentence stem.
 * Tones are deliberately gentle — never aggressive, never shaming.
 */
function toneOpener(tone: MessageTone, ctx: MessageGenerationContext): string {
  const who = ctx.parentName ? `Hi ${ctx.parentName}` : "Hi there";
  switch (tone) {
    case "professional_direct":
      return `${who},`;
    case "motivational":
      return `${who} — quick positive note from the team`;
    case "parent_focused":
      return `${who}, just wanted to check in about ${ctx.studentName}`;
    case "student_focused":
      return `Hey ${ctx.studentName}!`;
    case "friendly_supportive":
    default:
      return `${who}, hope you're doing well`;
  }
}

function toneSignoff(tone: MessageTone): string {
  switch (tone) {
    case "professional_direct":
      return "Thanks";
    case "motivational":
      return "Keep going — we're proud of the effort";
    case "parent_focused":
      return "Thanks for your support";
    case "student_focused":
      return "See you on the mats";
    case "friendly_supportive":
    default:
      return "Thanks so much";
  }
}

/**
 * Pure template-based generator. Always available; never fails.
 * Channel-aware: SMS is short, email is longer, internal_note is for staff,
 * instructor_task is action-oriented.
 */
export function generateTemplateMessage(
  ctx: MessageGenerationContext,
  channel: MessageChannel,
  tone: MessageTone,
): GeneratedMessage {
  const opener = toneOpener(tone, ctx);
  const signoff = toneSignoff(tone);
  const studentName = ctx.studentName;
  const programmeLine = ctx.programme ? ` in ${ctx.programme}` : "";
  const beltLine = ctx.beltRank ? ` (${ctx.beltRank})` : "";

  if (channel === "internal_note") {
    return {
      body: enforceSafetyRules(internalNoteBody(ctx)),
      explanation: explainSelection(ctx, channel, tone),
      generator: "template",
    };
  }
  if (channel === "instructor_task") {
    return {
      body: enforceSafetyRules(instructorTaskBody(ctx)),
      explanation: explainSelection(ctx, channel, tone),
      generator: "template",
    };
  }

  let body = "";
  switch (ctx.insightType) {
    case "missed_class_warning":
      body = channel === "sms"
        ? `${opener.replace(/,$/, "")} — just checking in about ${studentName}. We've missed them at training. Everything ok? ${signoff}.`
        : `${opener},\n\nWe noticed ${studentName}${beltLine} hasn't been in for a couple of classes${programmeLine} and just wanted to check in. There's no pressure — we'd just love to see them back on the mats when you're ready.\n\nLet us know if there's anything we can help with.\n\n${signoff},\nThe team`;
      break;

    case "attendance_risk":
      body = channel === "sms"
        ? `Hi! We'd love to see ${studentName} back at training soon. Reply if we can help with timing. ${signoff}.`
        : `${opener},\n\nWe'd love to see ${studentName} back in class soon${programmeLine}. If the current schedule isn't working, just let us know and we'll find a time that suits.\n\n${signoff},\nThe team`;
      break;

    case "celebration_moment":
      body = channel === "sms"
        ? `Great news — ${studentName} is doing brilliantly in training! Wanted to share. ${signoff}.`
        : `${opener},\n\nJust a quick note to say ${studentName} has been doing really well${programmeLine} lately. Their effort and consistency have stood out — well done to them (and to you for the support).\n\n${signoff},\nThe team`;
      break;

    case "grading_ready":
      body = channel === "sms"
        ? `${studentName} is approaching grading readiness — let's chat about next steps. ${signoff}.`
        : `${opener},\n\nWe wanted to flag that ${studentName}${beltLine} is approaching grading readiness. We'd love to schedule a short chat to talk through what comes next and make sure they feel ready.\n\n${signoff},\nThe team`;
      break;

    case "upgrade_opportunity":
      body = channel === "sms"
        ? `Quick chat about ${studentName}'s next training step? Let us know a good time. ${signoff}.`
        : `${opener},\n\n${studentName} has been progressing well${programmeLine}. When you have a moment, we'd love to chat about the next step in their training journey — no pressure at all.\n\n${signoff},\nThe team`;
      break;

    case "payment_risk":
      body = channel === "sms"
        ? `Hi — please get in touch when you have a moment, we'd like to help sort something on your account. ${signoff}.`
        : `${opener},\n\nWhen you get a chance, could you give us a call or drop us a message? We'd like to chat through your account and make sure everything is set up right. Nothing urgent — we just want to make sure ${studentName} can keep training without any interruptions.\n\n${signoff},\nThe team`;
      break;

    case "parent_engagement_needed":
      body = channel === "sms"
        ? `Hi! Would love to hear how ${studentName} is finding training — any feedback welcome. ${signoff}.`
        : `${opener},\n\nWe'd love to hear how ${studentName} is finding training${programmeLine}. Any feedback — what's going well, what could be better — really helps us support them.\n\n${signoff},\nThe team`;
      break;

    default:
      body = channel === "sms"
        ? `Hi — just a quick note about ${studentName}. Please reach out when convenient. ${signoff}.`
        : `${opener},\n\nJust a quick note about ${studentName}'s training${programmeLine}. Please reach out when convenient and we'll catch up properly.\n\n${signoff},\nThe team`;
  }

  body = enforceSafetyRules(body);
  return { body, explanation: explainSelection(ctx, channel, tone), generator: "template" };
}

function internalNoteBody(ctx: MessageGenerationContext): string {
  const lines = [
    `Internal note — ${ctx.studentName}`,
    `Insight: ${ctx.insightType.replace(/_/g, " ")} (priority: ${ctx.riskLevel || "n/a"})`,
  ];
  if (ctx.attendancePattern) lines.push(`Attendance: ${ctx.attendancePattern}`);
  if (ctx.beltRank) lines.push(`Rank: ${ctx.beltRank}`);
  if (ctx.recommendedAction) lines.push(`Recommended action: ${ctx.recommendedAction}`);
  lines.push("(Owner-only — not visible to parent/student)");
  return lines.join("\n");
}

function instructorTaskBody(ctx: MessageGenerationContext): string {
  const verb = ctx.insightType === "celebration_moment"
    ? "Acknowledge and celebrate"
    : ctx.insightType === "grading_ready"
      ? "Speak to about grading readiness"
      : ctx.insightType === "missed_class_warning"
        ? "Check in (warmly) about recent absences"
        : ctx.insightType === "payment_risk"
          ? "Flag to office to follow up gently on account"
          : ctx.insightType === "parent_engagement_needed"
            ? "Have a quick chat with parent at next class"
            : "Follow up";
  const lines = [
    `Task for instructor: ${verb} — ${ctx.studentName}.`,
  ];
  if (ctx.recommendedAction) lines.push(`Suggested approach: ${ctx.recommendedAction}`);
  return lines.join("\n");
}

function explainSelection(ctx: MessageGenerationContext, channel: MessageChannel, tone: MessageTone): string {
  const reasons: string[] = [];
  reasons.push(`This message was suggested for the "${ctx.insightType.replace(/_/g, " ")}" insight.`);
  if (ctx.attendancePattern) reasons.push(`Attendance signal: ${ctx.attendancePattern}.`);
  if (ctx.riskLevel) reasons.push(`Priority is ${ctx.riskLevel}.`);
  reasons.push(`Tone: ${tone.replace(/_/g, " ")}.`);
  reasons.push(`Channel: ${channel.replace(/_/g, " ")}.`);
  reasons.push("Wording is intentionally supportive and avoids risk scores, AI references, or pressure.");
  return reasons.join(" ");
}

/**
 * Strip phrases that would breach the message safety rules:
 * - never say "AI detected" / "our AI"
 * - never expose risk or confidence scores
 * - never make medical or guaranteed claims
 * - never use shaming or aggressive sales language
 */
function enforceSafetyRules(text: string): string {
  const banned = [
    /\bAI[- ]?detected\b/gi,
    /\bour AI\b/gi,
    /\bAI\b/g, // standalone "AI" — never reference AI in outbound messages
    /\bartificial intelligence\b/gi,
    /\brisk score\b/gi,
    /\bconfidence score\b/gi,
    /\bguaranteed?\b/gi,
    /\bcured?\b/gi,
    /\bdiagnosed?\b/gi,
    /\byou must\b/gi,
    /\byou need to\b/gi,
    /\bact now\b/gi,
    /\blast chance\b/gi,
    /\bdon't be lazy\b/gi,
    /\bfailing\b/gi,
  ];
  let out = text;
  for (const re of banned) out = out.replace(re, "");
  return out.replace(/\s{2,}/g, " ").trim();
}

/**
 * Main entry: generate a message for an action suggestion.
 * Uses OpenAI if OPENAI_API_KEY is configured, otherwise falls back to templates.
 * Never throws — always returns a usable message.
 */
export async function generateMessageForSuggestion(opts: {
  ownerUserId: string;
  insight: AiStudentInsight;
  channel?: MessageChannel;
  toneOverride?: MessageTone;
}): Promise<GeneratedMessage & { channel: MessageChannel; tone: MessageTone }> {
  const { ownerUserId, insight } = opts;

  const [settings] = await db.select().from(aiSettings).where(eq(aiSettings.userId, ownerUserId));
  const tone = (opts.toneOverride && VALID_MESSAGE_TONES.includes(opts.toneOverride))
    ? opts.toneOverride
    : (VALID_MESSAGE_TONES.includes(settings?.messageTone as MessageTone) ? (settings!.messageTone as MessageTone) : "friendly_supportive");
  const channel: MessageChannel = opts.channel && VALID_MESSAGE_CHANNELS.includes(opts.channel)
    ? opts.channel
    : defaultChannelFor(insight.insightType);

  const ctx = await buildContextForSuggestion(ownerUserId, insight);

  // Phase 20 — apply school AI training preferences as a post-process step
  const { getPreferences, applyPreferencesToMessage } = await import("./aiTraining");
  const prefs = await getPreferences(ownerUserId);

  if (process.env.OPENAI_API_KEY) {
    try {
      const aiMessage = await tryOpenAIGenerate(ctx, channel, tone);
      if (aiMessage) {
        return {
          ...aiMessage,
          body: applyPreferencesToMessage(aiMessage.body, prefs),
          channel,
          tone,
        };
      }
    } catch {
      // fall through to template — never break the app
    }
  }

  const tpl = generateTemplateMessage(ctx, channel, tone);
  return { ...tpl, body: applyPreferencesToMessage(tpl.body, prefs), channel, tone };
}

function defaultChannelFor(insightType: string): MessageChannel {
  switch (insightType) {
    case "celebration_moment":
    case "grading_ready":
    case "upgrade_opportunity":
    case "parent_engagement_needed":
      return "email";
    case "missed_class_warning":
    case "attendance_risk":
      return "sms";
    case "payment_risk":
      return "internal_note";
    default:
      return "internal_note";
  }
}

/**
 * OpenAI integration is best-effort. If the SDK isn't installed, the API key
 * isn't set, the call fails, or the response can't be parsed, we return null
 * and the caller falls back to the template generator.
 */
async function tryOpenAIGenerate(
  ctx: MessageGenerationContext,
  channel: MessageChannel,
  tone: MessageTone,
): Promise<GeneratedMessage | null> {
  try {
    // @ts-ignore - optional dependency
    const mod = await import("openai").catch(() => null);
    if (!mod) return null;
    const OpenAI = (mod as any).default || (mod as any).OpenAI;
    if (!OpenAI) return null;
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const sys = `You are writing a short ${channel} message for a martial arts school. ` +
      `Tone: ${tone.replace(/_/g, " ")}. ` +
      `Rules: Be friendly and human. Do NOT mention AI, risk scores, or confidence scores. ` +
      `Do NOT make medical, psychological, or guaranteed claims. Do NOT shame or pressure. ` +
      `${channel === "sms" ? "Keep it under 320 characters." : "Keep it under 180 words."}`;
    const user = JSON.stringify({
      insight_type: ctx.insightType,
      student_name: ctx.studentName,
      parent_name: ctx.parentName,
      age_group: ctx.ageGroup,
      programme: ctx.programme,
      belt_rank: ctx.beltRank,
      attendance_pattern: ctx.attendancePattern,
      recommended_action: ctx.recommendedAction,
    });
    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: sys },
        { role: "user", content: `Context: ${user}\n\nWrite the message body only.` },
      ],
      max_tokens: 350,
      temperature: 0.7,
    });
    const body = completion?.choices?.[0]?.message?.content?.trim();
    if (!body) return null;
    return {
      body: enforceSafetyRules(body),
      explanation: explainSelection(ctx, channel, tone) + " (Generated via OpenAI then safety-checked.)",
      generator: "openai",
    };
  } catch {
    return null;
  }
}
