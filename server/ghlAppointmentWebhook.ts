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

export async function cleanupOldWebhookLogs(daysToKeep = 30) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - daysToKeep);
  await db.delete(webhookEventLogs).where(sql`${webhookEventLogs.receivedAt} < ${cutoff.toISOString()}`);
}
