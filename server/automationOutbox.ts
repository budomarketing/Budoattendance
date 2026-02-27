import { db } from "./db";
import { storage } from "./storage";
import {
  automationOutbox,
  budoPulseIntegrations,
  financeTransactions,
  students,
  oosTasks,
} from "@shared/schema";
import { eq, and, sql, lte, inArray, or, isNull } from "drizzle-orm";

export async function queueOutboxEvent(
  userId: string,
  eventType: string,
  eventKey: string,
  payload: Record<string, any>
): Promise<{ queued: boolean; id?: string }> {
  const [existing] = await db.select().from(automationOutbox)
    .where(eq(automationOutbox.eventKey, eventKey)).limit(1);

  if (existing) {
    if (existing.status === "resolved") {
      return { queued: false };
    }
    if (existing.status === "pending" || existing.status === "sent") {
      return { queued: false, id: existing.id };
    }
    if (existing.status === "failed" && existing.attempts < 5) {
      await db.update(automationOutbox).set({
        status: "pending",
        nextAttemptAt: new Date().toISOString(),
      }).where(eq(automationOutbox.id, existing.id));
      return { queued: true, id: existing.id };
    }
    return { queued: false, id: existing.id };
  }

  const [created] = await db.insert(automationOutbox).values({
    userId,
    eventType,
    eventKey,
    payloadJson: JSON.stringify(payload),
    status: "pending",
    attempts: 0,
  }).returning();

  return { queued: true, id: created.id };
}

export async function buildFailedPaymentPayload(
  userId: string,
  txn: any,
  studentRecord?: any
): Promise<Record<string, any>> {
  let student = studentRecord;
  if (!student && txn.studentId) {
    const [s] = await db.select().from(students)
      .where(and(eq(students.id, txn.studentId), eq(students.userId, userId))).limit(1);
    student = s;
  }

  const now = new Date();
  const failedDate = txn.date || txn.createdAt || now.toISOString();
  const daysPastDue = Math.floor((now.getTime() - new Date(failedDate).getTime()) / (1000 * 60 * 60 * 24));

  let daysAbsent = 0;
  let lastAttendedAt: string | null = null;
  if (student && student.lastAttendance && student.lastAttendance !== "Never") {
    lastAttendedAt = student.lastAttendance;
    daysAbsent = Math.floor((now.getTime() - new Date(student.lastAttendance).getTime()) / (1000 * 60 * 60 * 24));
  }

  const riskContext = daysAbsent >= 14 ? "finance_plus_attendance" : "finance_only";

  return {
    studentId: student?.id || null,
    studentName: student ? `${student.firstName} ${student.lastName}` : "Unknown",
    studentEmail: student?.email || null,
    payerEmail: student?.billingEmail || student?.email || null,
    payerPhone: student?.billingPhone || student?.phone || null,
    amountCents: txn.amountCents,
    currency: txn.currency || "GBP",
    provider: txn.provider,
    providerTransactionId: txn.providerTransactionId,
    transactionId: txn.id,
    failedAt: failedDate,
    daysPastDue,
    lastAttendedAt,
    daysAbsent,
    riskContext,
    schoolId: userId,
  };
}

export async function onTransactionCreated(userId: string, txn: any): Promise<void> {
  if (txn.status !== "failed" || !txn.studentId) return;

  try {
    const payload = await buildFailedPaymentPayload(userId, txn);
    const eventKey = `payment_failed:${txn.provider}:${txn.providerTransactionId}`;
    await queueOutboxEvent(userId, "payment_failed", eventKey, payload);
    console.log(`[outbox] Queued payment_failed event for ${txn.providerTransactionId}`);
  } catch (e) {
    console.error("[outbox] Error queuing failed payment event:", e);
  }
}

export async function onPaymentRecovered(userId: string, txn: any): Promise<void> {
  if (!txn.providerCustomerId && !txn.providerSubscriptionId) return;

  try {
    const conditions = [eq(financeTransactions.userId, userId), eq(financeTransactions.status, "failed")];
    if (txn.providerCustomerId) {
      conditions.push(eq(financeTransactions.providerCustomerId, txn.providerCustomerId));
    }
    if (txn.providerSubscriptionId) {
      conditions.push(eq(financeTransactions.providerSubscriptionId, txn.providerSubscriptionId));
    }

    const failedTxns = await db.select().from(financeTransactions).where(and(...conditions));

    for (const failed of failedTxns) {
      const eventKeyPrefix = `payment_failed:${failed.provider}:${failed.providerTransactionId}`;
      await markOutboxResolved(eventKeyPrefix);

      const recoveryKey = `payment_recovered:${txn.provider}:${txn.providerTransactionId}:${failed.providerTransactionId}`;
      const payload = await buildFailedPaymentPayload(userId, failed);
      payload.recoveredTransactionId = txn.id;
      payload.recoveredAt = new Date().toISOString();
      await queueOutboxEvent(userId, "payment_recovered", recoveryKey, payload);

      await autoResolveTasksForTransaction(userId, failed.id);
    }
  } catch (e) {
    console.error("[outbox] Error processing payment recovery:", e);
  }
}

export async function markOutboxResolved(eventKeyPrefix: string): Promise<number> {
  const rows = await db.update(automationOutbox)
    .set({ status: "resolved" })
    .where(and(
      sql`${automationOutbox.eventKey} LIKE ${eventKeyPrefix + '%'}`,
      or(
        eq(automationOutbox.status, "pending"),
        eq(automationOutbox.status, "sent"),
        eq(automationOutbox.status, "failed")
      )
    )).returning();
  return rows.length;
}

async function autoResolveTasksForTransaction(userId: string, transactionId: string): Promise<void> {
  const openTasks = await db.select().from(oosTasks).where(and(
    eq(oosTasks.userId, userId),
    eq(oosTasks.relatedFinanceTransactionId, transactionId),
    eq(oosTasks.type, "FAILED_PAYMENT_FOLLOWUP"),
    or(eq(oosTasks.status, "pending"), eq(oosTasks.status, "in_progress"))
  ));

  for (const task of openTasks) {
    await db.update(oosTasks).set({
      status: "completed",
      completedAt: new Date().toISOString(),
      completedNotes: "Resolved automatically: payment recovered",
      updatedAt: new Date().toISOString(),
    }).where(eq(oosTasks.id, task.id));
  }

  if (openTasks.length > 0) {
    console.log(`[outbox] Auto-resolved ${openTasks.length} task(s) for transaction ${transactionId}`);
  }
}

export async function runEscalationJob(): Promise<{ escalated: number; tasksCreated: number }> {
  const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
  let escalated = 0, tasksCreated = 0;

  const pendingFailures = await db.select().from(automationOutbox).where(and(
    eq(automationOutbox.eventType, "payment_failed"),
    or(eq(automationOutbox.status, "sent"), eq(automationOutbox.status, "pending")),
    lte(automationOutbox.createdAt, threeDaysAgo)
  ));

  for (const event of pendingFailures) {
    try {
      const payload = JSON.parse(event.payloadJson);
      const txnId = payload.transactionId;
      if (!txnId) continue;

      const [txn] = await db.select().from(financeTransactions)
        .where(eq(financeTransactions.id, txnId)).limit(1);
      if (!txn || txn.status !== "failed") continue;

      if (txn.providerCustomerId || txn.providerSubscriptionId) {
        const recoveryConditions = [
          eq(financeTransactions.userId, event.userId),
          eq(financeTransactions.status, "succeeded"),
        ];
        if (txn.providerCustomerId) {
          recoveryConditions.push(eq(financeTransactions.providerCustomerId, txn.providerCustomerId));
        }
        if (txn.providerSubscriptionId) {
          recoveryConditions.push(eq(financeTransactions.providerSubscriptionId, txn.providerSubscriptionId));
        }
        recoveryConditions.push(sql`${financeTransactions.createdAt} > ${event.createdAt}`);

        const [recovered] = await db.select().from(financeTransactions)
          .where(and(...recoveryConditions)).limit(1);
        if (recovered) {
          await markOutboxResolved(event.eventKey);
          await autoResolveTasksForTransaction(event.userId, txnId);
          continue;
        }
      }

      const updatedPayload = { ...payload, daysPastDue: 3 };
      if (payload.studentId) {
        const [student] = await db.select().from(students)
          .where(eq(students.id, payload.studentId)).limit(1);
        if (student && student.lastAttendance && student.lastAttendance !== "Never") {
          const daysAbsent = Math.floor((Date.now() - new Date(student.lastAttendance).getTime()) / (1000 * 60 * 60 * 24));
          updatedPayload.daysAbsent = daysAbsent;
          updatedPayload.riskContext = daysAbsent >= 14 ? "finance_plus_attendance" : "finance_only";
        }
      }

      const escalationKey = `payment_failed_escalation:${txn.provider}:${txn.providerTransactionId}:d3`;
      const result = await queueOutboxEvent(event.userId, "payment_failed_escalation", escalationKey, updatedPayload);
      if (result.queued) escalated++;

      const taskResult = await createFailedPaymentTask(event.userId, txn, updatedPayload);
      if (taskResult) tasksCreated++;
    } catch (e) {
      console.error("[escalation] Error processing event:", event.id, e);
    }
  }

  if (escalated > 0 || tasksCreated > 0) {
    console.log(`[escalation] Escalated ${escalated} events, created ${tasksCreated} tasks`);
  }
  return { escalated, tasksCreated };
}

async function createFailedPaymentTask(
  userId: string,
  txn: any,
  payload: Record<string, any>
): Promise<boolean> {
  const taskEventKey = `FAILED_PAYMENT_FOLLOWUP:${txn.provider}:${txn.providerTransactionId}`;

  const [existing] = await db.select().from(oosTasks).where(and(
    eq(oosTasks.userId, userId),
    eq(oosTasks.eventKey, taskEventKey)
  )).limit(1);

  if (existing) {
    if (existing.status === "pending" || existing.status === "in_progress") {
      return false;
    }
    if (existing.status === "completed") {
      await db.update(oosTasks).set({
        status: "pending",
        completedAt: null,
        completedNotes: null,
        dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split("T")[0],
        updatedAt: new Date().toISOString(),
      }).where(eq(oosTasks.id, existing.id));
      console.log(`[tasks] Reopened task ${existing.id} for unresolved failure`);
      return true;
    }
    return false;
  }

  const assigneeId = await resolveTaskAssignee(userId, txn.locationId);

  const dueDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split("T")[0];
  const studentName = payload.studentName || "Unknown Student";
  const amountStr = payload.currency === "GBP"
    ? `£${(payload.amountCents / 100).toFixed(2)}`
    : `${(payload.amountCents / 100).toFixed(2)} ${payload.currency}`;

  const descriptionLines = [
    `Student: ${studentName}`,
    `Amount: ${amountStr}`,
    `Provider: ${payload.provider || "Unknown"}`,
    `Failed: ${payload.failedAt || "Unknown date"}`,
    `Days past due: ${payload.daysPastDue || 3}`,
  ];
  if (payload.lastAttendedAt) {
    descriptionLines.push(`Last attended: ${payload.lastAttendedAt}`);
    descriptionLines.push(`Days absent: ${payload.daysAbsent}`);
  }
  if (payload.riskContext === "finance_plus_attendance") {
    descriptionLines.push("Risk: Combined finance + attendance concern");
  }
  descriptionLines.push("", "Suggested action: Call/text to update payment details.");

  await storage.createOosTask(userId, {
    title: "Failed Payment Follow-Up",
    description: descriptionLines.join("\n"),
    assignedToUserId: assigneeId,
    dueDate,
    priority: "high",
    status: "pending",
    type: "FAILED_PAYMENT_FOLLOWUP",
    relatedFinanceTransactionId: txn.id,
    eventKey: taskEventKey,
    relatedStudentIds: payload.studentId ? [payload.studentId] : [],
    relatedClassIds: [],
  });

  console.log(`[tasks] Created FAILED_PAYMENT_FOLLOWUP task for ${txn.providerTransactionId}`);
  return true;
}

async function resolveTaskAssignee(userId: string, locationId?: string | null): Promise<string | undefined> {
  return undefined;
}

export async function processOutboxQueue(): Promise<{ sent: number; failed: number; skipped: number }> {
  const now = new Date();
  let sent = 0, failed = 0, skipped = 0;

  const pendingEvents = await db.select().from(automationOutbox).where(and(
    eq(automationOutbox.status, "pending"),
    or(
      isNull(automationOutbox.nextAttemptAt),
      lte(automationOutbox.nextAttemptAt, now.toISOString())
    )
  )).limit(50);

  for (const event of pendingEvents) {
    try {
      const [integration] = await db.select().from(budoPulseIntegrations)
        .where(and(
          eq(budoPulseIntegrations.userId, event.userId),
          eq(budoPulseIntegrations.enabled, 1)
        )).limit(1);

      if (!integration) {
        skipped++;
        continue;
      }

      if (integration.quietHoursStart && integration.quietHoursEnd) {
        const currentHour = now.getHours();
        const qStart = parseInt(integration.quietHoursStart);
        const qEnd = parseInt(integration.quietHoursEnd);
        if (qStart <= qEnd ? (currentHour >= qStart && currentHour < qEnd) : (currentHour >= qStart || currentHour < qEnd)) {
          const nextMorning = new Date(now);
          nextMorning.setHours(qEnd, 0, 0, 0);
          if (nextMorning <= now) nextMorning.setDate(nextMorning.getDate() + 1);
          await db.update(automationOutbox).set({
            nextAttemptAt: nextMorning.toISOString(),
          }).where(eq(automationOutbox.id, event.id));
          skipped++;
          continue;
        }
      }

      let webhookUrl: string | null = null;
      if (event.eventType === "payment_failed") webhookUrl = integration.webhookUrlPaymentFailed;
      else if (event.eventType === "payment_failed_escalation") webhookUrl = integration.webhookUrlPaymentFailedEscalation;
      else if (event.eventType === "payment_recovered") webhookUrl = integration.webhookUrlPaymentRecovered;

      if (!webhookUrl) {
        skipped++;
        continue;
      }

      const payload = JSON.parse(event.payloadJson);
      const sanitisedPayload = { ...payload };
      delete sanitisedPayload.payerPhone;

      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventType: event.eventType,
          eventKey: event.eventKey,
          timestamp: new Date().toISOString(),
          data: payload,
        }),
      });

      if (response.ok) {
        await db.update(automationOutbox).set({
          status: "sent",
          sentAt: new Date().toISOString(),
          attempts: event.attempts + 1,
        }).where(eq(automationOutbox.id, event.id));
        sent++;
      } else {
        const errorText = await response.text().catch(() => "Unknown error");
        const newAttempts = event.attempts + 1;
        const backoffMs = Math.min(Math.pow(2, newAttempts) * 60000, 24 * 60 * 60 * 1000);
        const nextAttempt = new Date(Date.now() + backoffMs).toISOString();

        await db.update(automationOutbox).set({
          attempts: newAttempts,
          lastError: `HTTP ${response.status}: ${errorText.substring(0, 500)}`,
          status: newAttempts >= 5 ? "failed" : "pending",
          nextAttemptAt: newAttempts >= 5 ? null : nextAttempt,
        }).where(eq(automationOutbox.id, event.id));
        failed++;
      }
    } catch (e: any) {
      const newAttempts = event.attempts + 1;
      const backoffMs = Math.min(Math.pow(2, newAttempts) * 60000, 24 * 60 * 60 * 1000);
      await db.update(automationOutbox).set({
        attempts: newAttempts,
        lastError: e.message?.substring(0, 500) || "Unknown error",
        status: newAttempts >= 5 ? "failed" : "pending",
        nextAttemptAt: newAttempts >= 5 ? null : new Date(Date.now() + backoffMs).toISOString(),
      }).where(eq(automationOutbox.id, event.id));
      failed++;
    }
  }

  if (sent > 0 || failed > 0) {
    console.log(`[outbox-worker] Processed: ${sent} sent, ${failed} failed, ${skipped} skipped`);
  }
  return { sent, failed, skipped };
}

export async function getOutboxEvents(userId: string, status?: string, limit = 50): Promise<any[]> {
  const conditions = [eq(automationOutbox.userId, userId)];
  if (status) conditions.push(eq(automationOutbox.status, status));
  return db.select().from(automationOutbox).where(and(...conditions))
    .orderBy(sql`${automationOutbox.createdAt} DESC`).limit(limit);
}

export async function getOutboxFailures(limit = 100): Promise<any[]> {
  return db.select().from(automationOutbox)
    .where(eq(automationOutbox.status, "failed"))
    .orderBy(sql`${automationOutbox.createdAt} DESC`).limit(limit);
}

export async function getOutboxStatusForTransaction(transactionId: string): Promise<string | null> {
  const [event] = await db.select().from(automationOutbox)
    .where(sql`${automationOutbox.payloadJson}::text LIKE ${'%"transactionId":"' + transactionId + '"%'}`)
    .orderBy(sql`${automationOutbox.createdAt} DESC`).limit(1);
  return event?.status || null;
}
