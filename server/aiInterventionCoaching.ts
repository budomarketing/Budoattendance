import { db } from "./db";
import { and, eq, desc, sql } from "drizzle-orm";
import {
  aiInterventionGuidance,
  aiActivityLog,
  aiOutcomeTracking,
  aiStudentInsights,
  aiStudentScores,
  students,
  attendanceRecords,
} from "@shared/schema";

export type InterventionType =
  | "attendance_recovery"
  | "confidence_boost"
  | "grading_encouragement"
  | "leadership_encouragement"
  | "re_engagement"
  | "motivation_support"
  | "shy_student_support"
  | "teen_retention_support"
  | "parent_reassurance"
  | "celebration_reinforcement";

export type CoachingPriority = "low" | "medium" | "high" | "urgent";
export type AgeGroup = "ninjas" | "juniors" | "teens" | "adults";

export const INTERVENTION_TYPES: InterventionType[] = [
  "attendance_recovery",
  "confidence_boost",
  "grading_encouragement",
  "leadership_encouragement",
  "re_engagement",
  "motivation_support",
  "shy_student_support",
  "teen_retention_support",
  "parent_reassurance",
  "celebration_reinforcement",
];

export const OUTCOME_TYPES = [
  "helpful",
  "not_helpful",
  "student_improved",
  "student_disengaged_further",
  "confidence_improved",
  "attendance_improved",
  "grading_confidence_improved",
] as const;

function ageGroupFromDob(dob: string | null | undefined): AgeGroup {
  if (!dob) return "adults";
  try {
    const d = new Date(dob);
    if (isNaN(d.getTime())) return "adults";
    const age = Math.floor((Date.now() - d.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
    if (age <= 6) return "ninjas";
    if (age <= 9) return "juniors";
    if (age <= 15) return "teens";
    return "adults";
  } catch {
    return "adults";
  }
}

interface AgeTemplate {
  toneSummary: string;
  approachAdd: string;
  languageAdd: string[];
  avoidAdd: string[];
}

const AGE_TEMPLATES: Record<AgeGroup, AgeTemplate> = {
  ninjas: {
    toneSummary: "Playful, visual, encouragement-based",
    approachAdd: "Keep it fun and bite-sized. Use praise often and make every small win feel big.",
    languageAdd: ["Wow, look at that effort!", "You're getting stronger every class.", "High five — great try!"],
    avoidAdd: ["complex instructions", "long explanations", "any negative comparison"],
  },
  juniors: {
    toneSummary: "Confidence + achievement-based",
    approachAdd: "Anchor coaching to clear achievements they can see and feel proud of.",
    languageAdd: ["You should be proud of that.", "I can see how hard you're working.", "That was a real improvement."],
    avoidAdd: ["over-correcting in front of peers", "vague feedback", "rushing them"],
  },
  teens: {
    toneSummary: "Autonomy, respect, challenge",
    approachAdd: "Talk with them, not at them. Offer ownership, choice, and a real challenge to rise to.",
    languageAdd: ["I trust you with this.", "What do you think the next step should be?", "You handled that with maturity."],
    avoidAdd: ["talking down to them", "public correction", "dismissive language"],
  },
  adults: {
    toneSummary: "Progress, belonging, personal goals",
    approachAdd: "Reconnect to their personal reason for training. Acknowledge progress and reinforce belonging.",
    languageAdd: ["Great to see you on the mat.", "Your consistency is making a real difference.", "You're moving in the right direction."],
    avoidAdd: ["overly childish phrasing", "patronising tone", "ignoring their personal goals"],
  },
};

export interface CoachingDraft {
  interventionType: InterventionType;
  coachingPriority: CoachingPriority;
  recommendedApproach: string;
  inClassStrategy: string;
  suggestedLanguage: string[];
  avoidLanguage: string[];
  instructorFocus: string;
  parentGuidance: string;
  emotionalContext: string;
  recommendedNextStep: string;
  confidenceScore: number;
  visibility: "instructor" | "owner" | "admin";
}

interface BuildContext {
  ageGroup: AgeGroup;
  insightType?: string | null;
  predictionType?: string | null;
  riskLevel?: string | null;
  momentumScore?: number | null;
  engagementScore?: number | null;
  recentAttendanceCount?: number;
}

function buildBaseDraft(type: InterventionType, ctx: BuildContext): CoachingDraft {
  const tmpl = AGE_TEMPLATES[ctx.ageGroup];
  const base: Record<InterventionType, CoachingDraft> = {
    attendance_recovery: {
      interventionType: "attendance_recovery",
      coachingPriority: "high",
      recommendedApproach: "Warm reconnection. Welcome them back without drawing attention to their absence. Create a quick win in their first class back.",
      inClassStrategy: "Greet them by name on arrival. Pair them with a friendly partner. Set them up for one clear success early in the lesson.",
      suggestedLanguage: ["Great to have you back.", "Glad you're here today.", "Let's focus on one small win today."],
      avoidLanguage: ["Where have you been?", "You've missed a lot.", "guilt or shame language"],
      instructorFocus: "Belonging and reconnection — make the first 5 minutes feel safe and welcoming.",
      parentGuidance: "If you speak with the parent, keep it positive — thank them for coming back and avoid pressure.",
      emotionalContext: "possible disconnection or hesitation about returning",
      recommendedNextStep: "Note them as 'returning student' for the next 2 classes and check in personally each time.",
      confidenceScore: 80,
      visibility: "instructor",
    },
    confidence_boost: {
      interventionType: "confidence_boost",
      coachingPriority: "medium",
      recommendedApproach: "Praise effort over outcome. Reinforce small visible improvements.",
      inClassStrategy: "Catch them doing something well early in the class and acknowledge it specifically.",
      suggestedLanguage: ["You're improving more than you think.", "I noticed how hard you tried that.", "That was a real step forward."],
      avoidLanguage: ["You should be better at this by now.", "comparing to other students", "harsh correction tone"],
      instructorFocus: "Confidence — every interaction should leave them feeling more capable, not less.",
      parentGuidance: "Share one specific thing the student did well today if the parent is there at pickup.",
      emotionalContext: "possible confidence dip",
      recommendedNextStep: "Watch for any breakthrough moments in the next 1–2 classes and reinforce them.",
      confidenceScore: 75,
      visibility: "instructor",
    },
    grading_encouragement: {
      interventionType: "grading_encouragement",
      coachingPriority: "medium",
      recommendedApproach: "Reinforce confidence and clarify the next step. Reduce fear of testing by making it feel achievable.",
      inClassStrategy: "Drill one element of the next grading clearly. Tell them 'this is exactly what you'll do at grading' so it feels familiar.",
      suggestedLanguage: ["You're closer than you think.", "Your grading is well within reach.", "We'll prepare you step by step."],
      avoidLanguage: ["heavy pressure about testing", "If you don't pass…", "doubt-loaded phrasing"],
      instructorFocus: "Grading readiness — confidence first, technique second.",
      parentGuidance: "Reassure parents that grading is a celebration of progress, not a test to fear.",
      emotionalContext: "fear of failure or grading anxiety",
      recommendedNextStep: "Confirm grading invite and walk them through what to expect on the day.",
      confidenceScore: 78,
      visibility: "instructor",
    },
    leadership_encouragement: {
      interventionType: "leadership_encouragement",
      coachingPriority: "medium",
      recommendedApproach: "Give them responsibility. Public praise for effort. Encourage mentoring behaviour with newer students.",
      inClassStrategy: "Ask them to demonstrate, lead a warm-up, or help a junior student with a basic technique.",
      suggestedLanguage: ["I'd love your help with this.", "You set a great example.", "The newer students look up to you."],
      avoidLanguage: ["bossy framing", "anything that sets them above peers in a way that creates resentment"],
      instructorFocus: "Leadership development — give ownership in safe, supported ways.",
      parentGuidance: "Let parents know their child is being trusted with leadership opportunities.",
      emotionalContext: "leadership readiness",
      recommendedNextStep: "Offer a small recurring helper role in the next 2–3 classes.",
      confidenceScore: 82,
      visibility: "instructor",
    },
    re_engagement: {
      interventionType: "re_engagement",
      coachingPriority: "high",
      recommendedApproach: "Reconnect personally. Find out what they enjoy and weave it into class. Avoid pressure.",
      inClassStrategy: "Have a short, friendly chat before or after class. Ask what they want to work on.",
      suggestedLanguage: ["Good to see you.", "What's something you'd like to work on today?", "I'm glad you're here."],
      avoidLanguage: ["You've been slipping.", "performance pressure", "any guilt-inducing language"],
      instructorFocus: "Belonging and personal connection — re-establish the relationship first.",
      parentGuidance: "If appropriate, share that you've reconnected with the student and they had a good class.",
      emotionalContext: "possible boredom or social discomfort",
      recommendedNextStep: "Check in with them again in 1 week and watch attendance closely.",
      confidenceScore: 76,
      visibility: "instructor",
    },
    motivation_support: {
      interventionType: "motivation_support",
      coachingPriority: "medium",
      recommendedApproach: "Reconnect them to their personal 'why'. Set one short-term goal they can hit quickly.",
      inClassStrategy: "Give them a clear focus area for the next 2 classes and review progress with them.",
      suggestedLanguage: ["What's one thing you'd like to get better at?", "Let's focus on one small win.", "You handled that really well."],
      avoidLanguage: ["dismissive of their effort", "comparing them unfavourably", "vague pep talk"],
      instructorFocus: "Motivation — short, achievable goals.",
      parentGuidance: "Share the goal you've set so the parent can reinforce it at home.",
      emotionalContext: "frustration plateau",
      recommendedNextStep: "Review the goal with the student in 2 classes and set the next one.",
      confidenceScore: 74,
      visibility: "instructor",
    },
    shy_student_support: {
      interventionType: "shy_student_support",
      coachingPriority: "medium",
      recommendedApproach: "Praise effort, not outcome. Pair with a supportive partner. Use playful encouragement.",
      inClassStrategy: "Avoid putting them on the spot in front of the class. Offer quiet, individual encouragement.",
      suggestedLanguage: ["I saw that — really good effort.", "Take your time, you're doing great.", "Want to try this one with me?"],
      avoidLanguage: ["public pressure", "Speak up!", "anything that draws negative attention"],
      instructorFocus: "Safety and belonging — let them participate at their pace.",
      parentGuidance: "Reassure parents that quiet students often progress steadily — celebrate small wins together.",
      emotionalContext: "social discomfort",
      recommendedNextStep: "Note their preferred partner and continue building gentle confidence.",
      confidenceScore: 77,
      visibility: "instructor",
    },
    teen_retention_support: {
      interventionType: "teen_retention_support",
      coachingPriority: "high",
      recommendedApproach: "Give responsibility. Avoid talking down. Involve them in leadership or challenge moments. Increase ownership.",
      inClassStrategy: "Ask them to lead a drill, set their own goal, or help with a younger student.",
      suggestedLanguage: ["I trust you with this.", "What do you think the next step is?", "You're capable of more than you realise."],
      avoidLanguage: ["childish framing", "talking down", "public correction"],
      instructorFocus: "Respect and ownership — treat them as a capable young adult.",
      parentGuidance: "Where helpful, let parents know their teen is being given more responsibility in class.",
      emotionalContext: "possible boredom or seeking autonomy",
      recommendedNextStep: "Offer a recurring role they can take pride in over the next 3–4 weeks.",
      confidenceScore: 80,
      visibility: "instructor",
    },
    parent_reassurance: {
      interventionType: "parent_reassurance",
      coachingPriority: "medium",
      recommendedApproach: "Reassure the parent with one specific positive observation. Keep it warm and concrete.",
      inClassStrategy: "Make a mental note of one specific thing the student did well to share with the parent.",
      suggestedLanguage: ["I wanted to share something great I noticed today…", "Your child is making steady progress.", "We're here to support them every step."],
      avoidLanguage: ["vague reassurance with no detail", "promises about grading or outcomes", "anything that sounds defensive"],
      instructorFocus: "Parent confidence and trust.",
      parentGuidance: "Lead with a specific positive moment. Keep the conversation short and warm.",
      emotionalContext: "parent reassurance opportunity",
      recommendedNextStep: "Note the parent conversation and follow up with them in 1–2 weeks.",
      confidenceScore: 78,
      visibility: "instructor",
    },
    celebration_reinforcement: {
      interventionType: "celebration_reinforcement",
      coachingPriority: "low",
      recommendedApproach: "Celebrate the moment publicly (in a way they'd enjoy). Reinforce the behaviour you want to see more of.",
      inClassStrategy: "Acknowledge the achievement in front of the class if they're comfortable, or quietly if not.",
      suggestedLanguage: ["That was outstanding.", "Everyone — look at that effort.", "You set the standard today."],
      avoidLanguage: ["over-the-top praise that feels hollow", "praise that singles out others negatively"],
      instructorFocus: "Positive momentum — make the win stick.",
      parentGuidance: "Share the win with the parent so they can celebrate it at home too.",
      emotionalContext: "positive momentum",
      recommendedNextStep: "Look for the next opportunity to reinforce the same positive behaviour.",
      confidenceScore: 85,
      visibility: "instructor",
    },
  };

  const draft = { ...base[type] };
  draft.recommendedApproach = `${draft.recommendedApproach} ${tmpl.approachAdd}`;
  draft.suggestedLanguage = [...draft.suggestedLanguage, ...tmpl.languageAdd];
  draft.avoidLanguage = [...draft.avoidLanguage, ...tmpl.avoidAdd];

  if (ctx.riskLevel === "red") {
    draft.coachingPriority = "urgent";
    draft.confidenceScore = Math.min(95, draft.confidenceScore + 8);
  } else if (ctx.riskLevel === "amber" && draft.coachingPriority === "low") {
    draft.coachingPriority = "medium";
  }

  if (typeof ctx.momentumScore === "number" && ctx.momentumScore < 30 && draft.coachingPriority === "low") {
    draft.coachingPriority = "medium";
  }

  return draft;
}

function pickInterventionType(insightType: string | null | undefined, ctx: BuildContext): InterventionType {
  const t = (insightType || "").toLowerCase();
  if (t === "missed_class_warning") return "attendance_recovery";
  if (t === "attendance_risk") return ctx.ageGroup === "teens" ? "teen_retention_support" : "re_engagement";
  if (t === "grading_ready") return "grading_encouragement";
  if (t === "celebration_moment") return "celebration_reinforcement";
  if (t === "upgrade_opportunity") return "motivation_support";
  if (t === "parent_engagement_needed") return "parent_reassurance";
  if (t === "leadership_potential") return "leadership_encouragement";
  if (ctx.ageGroup === "ninjas" || ctx.ageGroup === "juniors") return "shy_student_support";
  if (ctx.ageGroup === "teens") return "teen_retention_support";
  return "motivation_support";
}

async function tryOpenAIRefine(draft: CoachingDraft, studentName: string, ageGroup: AgeGroup): Promise<CoachingDraft> {
  if (!process.env.OPENAI_API_KEY) return draft;
  try {
    const mod = await import("openai").catch(() => null);
    if (!mod) return draft;
    const OpenAI = (mod as any).default || (mod as any).OpenAI;
    if (!OpenAI) return draft;
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const sys =
      "You are a respected martial arts head instructor coach. " +
      "Rewrite the recommended_approach in 1–2 short sentences in plain, warm, practical English. " +
      "Never make psychological diagnoses. Never shame. Never use medical language. " +
      "Never expose AI reasoning to students or parents. Keep the instructor in charge.";
    const userMsg = JSON.stringify({
      student: studentName,
      age_group: ageGroup,
      intervention_type: draft.interventionType,
      current_approach: draft.recommendedApproach,
      emotional_context: draft.emotionalContext,
    });
    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: sys },
        { role: "user", content: `Coaching context: ${userMsg}\n\nRewrite the recommended approach.` },
      ],
      max_tokens: 160,
      temperature: 0.6,
    });
    const text = completion?.choices?.[0]?.message?.content?.trim();
    if (text) {
      draft.recommendedApproach = text.replace(/\s{2,}/g, " ").slice(0, 800);
    }
  } catch {
    // ignore — fall back to template
  }
  return draft;
}

export async function generateGuidanceForStudent(opts: {
  ownerUserId: string;
  studentId: string;
  insightId?: string | null;
  predictionId?: string | null;
  insightType?: string | null;
  predictionType?: string | null;
  createdBy?: string | null;
}): Promise<any> {
  const { ownerUserId, studentId } = opts;
  const [student] = await db.select().from(students).where(and(eq(students.userId, ownerUserId), eq(students.id, studentId)));
  if (!student) throw new Error("Student not found");

  const ageGroup = ageGroupFromDob((student as any).dateOfBirth);

  const [score] = await db.select().from(aiStudentScores)
    .where(and(eq(aiStudentScores.userId, ownerUserId), eq(aiStudentScores.studentId, studentId)))
    .limit(1);

  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const recent = await db.select({ id: attendanceRecords.id })
    .from(attendanceRecords)
    .where(and(eq(attendanceRecords.userId, ownerUserId), eq(attendanceRecords.studentId, studentId), sql`${attendanceRecords.date} >= ${since}`))
    .limit(200);

  const ctx: BuildContext = {
    ageGroup,
    insightType: opts.insightType,
    predictionType: opts.predictionType,
    riskLevel: (score as any)?.riskLevel || null,
    momentumScore: (score as any)?.momentumScore ?? null,
    engagementScore: (score as any)?.engagementScore ?? null,
    recentAttendanceCount: recent.length,
  };

  const interventionType = pickInterventionType(opts.insightType, ctx);
  let draft = buildBaseDraft(interventionType, ctx);
  const studentName = `${(student as any).firstName || ""} ${(student as any).lastName || ""}`.trim() || "this student";
  draft = await tryOpenAIRefine(draft, studentName, ageGroup);

  const [row] = await db.insert(aiInterventionGuidance).values({
    schoolId: ownerUserId,
    studentId,
    relatedInsightId: opts.insightId || null,
    relatedPredictionId: opts.predictionId || null,
    interventionType: draft.interventionType,
    coachingPriority: draft.coachingPriority,
    recommendedApproach: draft.recommendedApproach,
    inClassStrategy: draft.inClassStrategy,
    suggestedLanguage: JSON.stringify(draft.suggestedLanguage),
    avoidLanguage: JSON.stringify(draft.avoidLanguage),
    instructorFocus: draft.instructorFocus,
    parentGuidance: draft.parentGuidance,
    emotionalContext: draft.emotionalContext,
    recommendedNextStep: draft.recommendedNextStep,
    confidenceScore: draft.confidenceScore,
    visibility: draft.visibility,
    status: "active",
    ageGroup,
    createdBy: opts.createdBy || null,
  } as any).returning();

  try {
    await db.insert(aiActivityLog).values({
      userId: ownerUserId,
      action: "intervention_guidance_generated",
      details: JSON.stringify({ studentId, interventionType: draft.interventionType, ageGroup }),
      createdBy: opts.createdBy || null,
    } as any);
  } catch {}

  return row;
}

export async function generateGuidanceFromInsights(ownerUserId: string, limit = 25): Promise<{ created: number }> {
  const insights = await db.select().from(aiStudentInsights)
    .where(and(eq(aiStudentInsights.userId, ownerUserId), sql`${aiStudentInsights.status} IN ('new','approved')`))
    .orderBy(desc(aiStudentInsights.createdAt))
    .limit(limit);

  let created = 0;
  for (const ins of insights) {
    try {
      const studentId = (ins as any).studentId;
      if (!studentId) continue;
      const existing = await db.select({ id: aiInterventionGuidance.id }).from(aiInterventionGuidance)
        .where(and(
          eq(aiInterventionGuidance.schoolId, ownerUserId),
          eq(aiInterventionGuidance.studentId, studentId),
          eq(aiInterventionGuidance.status, "active"),
          eq(aiInterventionGuidance.relatedInsightId, (ins as any).id),
        )).limit(1);
      if (existing.length) continue;
      try {
        await generateGuidanceForStudent({
          ownerUserId,
          studentId,
          insightId: (ins as any).id,
          insightType: (ins as any).insightType,
        });
        created++;
      } catch (err: any) {
        // Unique-index race: another request already created guidance for this insight — safe to skip
        if (!String(err?.message || "").toLowerCase().includes("unique")) throw err;
      }
    } catch {
      // skip on error
    }
  }
  return { created };
}

export async function listGuidance(opts: {
  ownerUserId: string;
  role: string;
  studentId?: string;
  status?: string;
  interventionType?: string;
  priority?: string;
}): Promise<any[]> {
  const role = (opts.role || "").toLowerCase();
  const conds: any[] = [eq(aiInterventionGuidance.schoolId, opts.ownerUserId)];
  if (opts.studentId) conds.push(eq(aiInterventionGuidance.studentId, opts.studentId));
  if (opts.status) conds.push(eq(aiInterventionGuidance.status, opts.status));
  if (opts.interventionType) conds.push(eq(aiInterventionGuidance.interventionType, opts.interventionType));
  if (opts.priority) conds.push(eq(aiInterventionGuidance.coachingPriority, opts.priority));
  if (!["owner", "admin", "superadmin", "manager"].includes(role)) {
    conds.push(eq(aiInterventionGuidance.visibility, "instructor"));
  }
  const rows = await db.select().from(aiInterventionGuidance)
    .where(and(...conds))
    .orderBy(desc(aiInterventionGuidance.createdAt))
    .limit(200);
  return rows.map((r: any) => ({
    ...r,
    suggestedLanguage: safeParseList(r.suggestedLanguage),
    avoidLanguage: safeParseList(r.avoidLanguage),
  }));
}

export async function getBeforeClassGuidance(opts: {
  ownerUserId: string;
  role: string;
  classId?: string;
  date?: string;
}): Promise<any[]> {
  const rows = await listGuidance({ ownerUserId: opts.ownerUserId, role: opts.role, status: "active" });
  return rows.slice(0, 20);
}

export async function recordOutcome(opts: {
  ownerUserId: string;
  guidanceId: string;
  outcome: string;
  notes?: string;
  createdBy?: string | null;
}): Promise<any> {
  if (!OUTCOME_TYPES.includes(opts.outcome as any)) throw new Error("Invalid outcome");
  const [g] = await db.select().from(aiInterventionGuidance)
    .where(and(eq(aiInterventionGuidance.schoolId, opts.ownerUserId), eq(aiInterventionGuidance.id, opts.guidanceId)))
    .limit(1);
  if (!g) throw new Error("Guidance not found");

  const positive = ["helpful", "student_improved", "confidence_improved", "attendance_improved", "grading_confidence_improved"].includes(opts.outcome);
  const newStatus = opts.outcome === "not_helpful" || opts.outcome === "student_disengaged_further" ? "ignored" : "completed";

  await db.update(aiInterventionGuidance)
    .set({ status: newStatus, updatedAt: sql`now()` } as any)
    .where(eq(aiInterventionGuidance.id, opts.guidanceId));

  try {
    await db.insert(aiActivityLog).values({
      userId: opts.ownerUserId,
      action: "intervention_outcome_recorded",
      details: JSON.stringify({ guidanceId: opts.guidanceId, outcome: opts.outcome, positive, notes: opts.notes || "" }),
      createdBy: opts.createdBy || null,
    } as any);
  } catch {}

  try {
    await db.insert(aiOutcomeTracking).values({
      schoolId: opts.ownerUserId,
      studentId: (g as any).studentId,
      outcomeType: opts.outcome,
      outcomeScore: positive ? 50 : -25,
      outcomeSummary: opts.notes || null,
      measuredBy: "instructor",
    } as any);
  } catch {}

  return { ok: true, status: newStatus };
}

export async function getCoachingDashboard(ownerUserId: string, role: string): Promise<any> {
  const all = await listGuidance({ ownerUserId, role, status: "active" });
  const byType = (t: InterventionType) => all.filter((g) => g.interventionType === t);
  return {
    total: all.length,
    byPriority: {
      urgent: all.filter((g) => g.coachingPriority === "urgent").length,
      high: all.filter((g) => g.coachingPriority === "high").length,
      medium: all.filter((g) => g.coachingPriority === "medium").length,
      low: all.filter((g) => g.coachingPriority === "low").length,
    },
    cards: {
      studentsNeedingAttention: byType("attendance_recovery").length + byType("re_engagement").length,
      confidenceSupport: byType("confidence_boost").length + byType("shy_student_support").length,
      leadershipOpportunities: byType("leadership_encouragement").length,
      reEngagementPriorities: byType("re_engagement").length + byType("teen_retention_support").length,
      gradingConfidenceWatch: byType("grading_encouragement").length,
    },
    items: all,
  };
}

function safeParseList(v: any): string[] {
  if (!v) return [];
  if (Array.isArray(v)) return v;
  try { const p = JSON.parse(v); return Array.isArray(p) ? p : []; } catch { return []; }
}
