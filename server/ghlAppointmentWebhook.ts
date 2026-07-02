import { db } from "./db";
import { ghlIntegrations, ghlCalendarProgrammeMap, prospects, webhookEventLogs } from "@shared/schema";
import { eq, and, sql } from "drizzle-orm";

interface AppointmentEventPayload {
  event: "appointment_booked" | "appointment_cancelled" | "appointment_no_show";
  location_id: string;
  contact_id: string;
  appointment_id: string;
  calendar_id?: string;
  calendar_name?: string;
  start_time?: string;
  end_time?: string;
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
}

const EVENT_TO_STAGE: Record<string, string> = {
  appointment_booked: "TRIAL_BOOKED",
  appointment_cancelled: "CANCELLED",
  appointment_no_show: "NO_SHOW",
};

export async function resolveSchoolByLocationId(locationId: string) {
  const [integration] = await db
    .select()
    .from(ghlIntegrations)
    .where(eq(ghlIntegrations.ghlLocationId, locationId))
    .limit(1);
  return integration || null;
}

export async function validateWebhookSecret(locationId: string, secret: string): Promise<{ valid: boolean; userId?: string; reason?: string }> {
  const integration = await resolveSchoolByLocationId(locationId);
  if (!integration) return { valid: false, reason: "Unknown GHL location" };
  if (!integration.isEnabled) return { valid: false, reason: "Integration disabled" };
  if (!integration.inboundWebhookSecret) return { valid: false, reason: "No webhook secret configured" };
  if (integration.inboundWebhookSecret !== secret) return { valid: false, reason: "Invalid secret" };
  return { valid: true, userId: integration.userId };
}

async function resolveProgramme(userId: string, calendarId?: string, calendarName?: string): Promise<string | null> {
  if (!calendarId && !calendarName) return null;

  if (calendarId) {
    const [byId] = await db
      .select()
      .from(ghlCalendarProgrammeMap)
      .where(and(eq(ghlCalendarProgrammeMap.userId, userId), eq(ghlCalendarProgrammeMap.ghlCalendarId, calendarId)))
      .limit(1);
    if (byId) return byId.programmeName;
  }

  if (calendarName) {
    const [byName] = await db
      .select()
      .from(ghlCalendarProgrammeMap)
      .where(and(eq(ghlCalendarProgrammeMap.userId, userId), eq(ghlCalendarProgrammeMap.ghlCalendarName, calendarName)))
      .limit(1);
    if (byName) return byName.programmeName;
  }

  return calendarName || null;
}

export async function logWebhookEvent(
  userId: string | null,
  eventType: string,
  appointmentId: string,
  payload: any,
  status: "OK" | "ERROR",
  errorMessage?: string
) {
  try {
    await db.insert(webhookEventLogs).values({
      userId,
      source: "ghl",
      eventType,
      appointmentId,
      payloadJson: JSON.stringify(payload),
      status,
      errorMessage: errorMessage || null,
    });
  } catch (e) {
    console.error("[ghl-webhook] Failed to log event:", e);
  }
}

export async function processAppointmentEvent(userId: string, payload: AppointmentEventPayload) {
  const now = new Date().toISOString();
  const stage = EVENT_TO_STAGE[payload.event] || "NEW_LEAD";
  const programme = await resolveProgramme(userId, payload.calendar_id, payload.calendar_name);

  const updateFields = {
    firstName: payload.first_name,
    lastName: payload.last_name,
    email: payload.email || null,
    phone: payload.phone || null,
    stage,
    source: "budo_pulse",
    trialStartAt: payload.start_time || null,
    trialEndAt: payload.end_time || null,
    programme,
    ghlLocationId: payload.location_id,
    ghlContactId: payload.contact_id,
    ghlAppointmentId: payload.appointment_id,
    ghlCalendarId: payload.calendar_id || null,
    ghlCalendarName: payload.calendar_name || null,
    lastEventType: payload.event,
    lastEventAt: now,
    updatedAt: now,
  };

  const [existingByAppt] = await db
    .select()
    .from(prospects)
    .where(and(eq(prospects.userId, userId), eq(prospects.ghlAppointmentId, payload.appointment_id)))
    .limit(1);

  if (existingByAppt) {
    await db
      .update(prospects)
      .set(updateFields)
      .where(eq(prospects.id, existingByAppt.id));
    return { action: "updated", prospectId: existingByAppt.id, matched: "appointment_id" };
  }

  if (payload.email) {
    const [byEmail] = await db
      .select()
      .from(prospects)
      .where(and(eq(prospects.userId, userId), eq(prospects.email, payload.email)))
      .limit(1);
    if (byEmail) {
      await db
        .update(prospects)
        .set(updateFields)
        .where(eq(prospects.id, byEmail.id));
      return { action: "updated", prospectId: byEmail.id, matched: "email" };
    }
  }

  if (payload.phone) {
    const normalised = payload.phone.replace(/\s+/g, "");
    const [byPhone] = await db
      .select()
      .from(prospects)
      .where(and(eq(prospects.userId, userId), eq(prospects.phone, normalised)))
      .limit(1);
    if (byPhone) {
      await db
        .update(prospects)
        .set({ ...updateFields, phone: normalised })
        .where(eq(prospects.id, byPhone.id));
      return { action: "updated", prospectId: byPhone.id, matched: "phone" };
    }
  }

  const [created] = await db
    .insert(prospects)
    .values({
      userId,
      ...updateFields,
      leadSource: "budo_pulse",
      status: "ACTIVE",
      ageGroup: "ADULTS",
    })
    .returning({ id: prospects.id });

  return { action: "created", prospectId: created.id, matched: "none" };
}

interface NewStudentPayload {
  location_id: string;
  contact_id: string;
  first_name?: string;
  last_name?: string;
  full_name?: string;
  email?: string;
  phone?: string;
  tags?: string[] | string;
}

export function parseContactTags(tags: string[] | string | undefined): string[] {
  if (!tags) return [];
  if (Array.isArray(tags)) return tags.map((t) => String(t).trim()).filter(Boolean);
  return String(tags).split(",").map((t) => t.trim()).filter(Boolean);
}

export function parseConfiguredTags(studentSyncTags: string | null | undefined): string[] {
  if (!studentSyncTags) return [];
  return studentSyncTags.split(",").map((t) => t.trim()).filter(Boolean);
}

export async function processNewStudentEvent(userId: string, payload: NewStudentPayload) {
  const { storage } = await import("./storage");

  const firstName = (payload.first_name || payload.full_name?.split(" ")[0] || "").trim();
  const lastName = (payload.last_name || payload.full_name?.split(" ").slice(1).join(" ") || "").trim();
  const email = (payload.email || "").trim();
  const phone = (payload.phone || "").trim();

  if (!firstName && !email && !phone) {
    return { action: "skipped", reason: "No usable contact details (name, email, or phone) in payload" };
  }

  // Dedupe against existing students — first by stable GHL contact ID,
  // then by email, phone, or full name (same rules as the manual GHL import)
  const existingStudents = await storage.getStudents(userId);
  const emailKey = email.toLowerCase();
  const phoneKey = phone.replace(/\D/g, "");
  const nameKey = `${firstName.toLowerCase()}|${lastName.toLowerCase()}`;

  for (const s of existingStudents) {
    if ((s as any).ghlContactId && (s as any).ghlContactId === payload.contact_id) {
      return { action: "skipped_existing", studentId: s.id, matched: "ghl_contact_id" };
    }
    if (emailKey && s.email && s.email.toLowerCase() === emailKey) {
      return { action: "skipped_existing", studentId: s.id, matched: "email" };
    }
    if (phoneKey && s.phone && s.phone.replace(/\D/g, "") === phoneKey) {
      return { action: "skipped_existing", studentId: s.id, matched: "phone" };
    }
    if (nameKey !== "|" && `${(s.firstName || "").trim().toLowerCase()}|${(s.lastName || "").trim().toLowerCase()}` === nameKey) {
      return { action: "skipped_existing", studentId: s.id, matched: "name" };
    }
  }

  const profile = await storage.getSchoolProfile(userId);
  const beltRanksList = await storage.getBeltRanks(userId).catch(() => [] as any[]);
  const defaultBelt = beltRanksList[0] || { name: "White Belt", color: "white" };
  const today = new Date().toISOString().split("T")[0];

  try {
    const created = await storage.createStudent(userId, {
      firstName: firstName || "Unknown",
      lastName: lastName || "(GHL)",
      enrollmentNumber: `GHL-${Date.now()}`,
      email: email || "",
      phone: phone || null,
      role: "Student",
      rank: defaultBelt.name,
      beltColor: defaultBelt.color,
      status: "active",
      joinDate: today,
      country: (profile as any)?.country || "United Kingdom",
      school: (profile as any)?.schoolName || "Main",
      attendanceRate: 0,
      lastAttendance: "Never",
      ghlContactId: payload.contact_id,
    } as any);

    return { action: "created", studentId: created.id, matched: "none" };
  } catch (err: any) {
    // Unique index (user_id, ghl_contact_id) guards against duplicate
    // webhook deliveries racing past the in-memory dedupe check
    if (err?.code === "23505") {
      return { action: "skipped_existing", matched: "ghl_contact_id_unique" };
    }
    throw err;
  }
}

export async function cleanupOldWebhookLogs(daysToKeep = 30) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - daysToKeep);
  await db.delete(webhookEventLogs).where(sql`${webhookEventLogs.receivedAt} < ${cutoff.toISOString()}`);
}
