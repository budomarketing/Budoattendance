import { db } from "./db";
import { students, financeTransactions } from "@shared/schema";
import { eq, and, sql, ilike, or } from "drizzle-orm";

export function normalizeEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  return email.trim().toLowerCase();
}

export function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 7 ? digits : null;
}

export async function autoMapTransaction(
  userId: string,
  txnId: string,
  providerCustomerId: string | null,
  providerSubscriptionId: string | null,
  customerEmail: string | null,
  customerPhone: string | null,
): Promise<{ studentId: string; reason: string } | null> {
  if (providerSubscriptionId) {
    const [match] = await db.select({ id: students.id })
      .from(students)
      .where(and(
        eq(students.userId, userId),
        eq(students.stripeSubscriptionId, providerSubscriptionId)
      ))
      .limit(1);
    if (match) return { studentId: match.id, reason: "Matched by subscription ID" };
  }

  if (providerCustomerId) {
    const [match] = await db.select({ id: students.id })
      .from(students)
      .where(and(
        eq(students.userId, userId),
        eq(students.stripeCustomerId, providerCustomerId)
      ))
      .limit(1);
    if (match) return { studentId: match.id, reason: "Matched by customer ID" };
  }

  const normEmail = normalizeEmail(customerEmail);
  if (normEmail) {
    const [match] = await db.select({ id: students.id })
      .from(students)
      .where(and(
        eq(students.userId, userId),
        or(
          ilike(students.billingEmail, normEmail),
          ilike(students.email, normEmail),
          ilike(students.secondaryEmail, normEmail),
        )
      ))
      .limit(1);
    if (match) return { studentId: match.id, reason: "Matched by email" };
  }

  const normPhone = normalizePhone(customerPhone);
  if (normPhone) {
    const allStudents = await db.select({ id: students.id, phone: students.phone, billingPhone: students.billingPhone })
      .from(students)
      .where(eq(students.userId, userId));

    for (const s of allStudents) {
      const sPhone = normalizePhone(s.phone);
      const sBillingPhone = normalizePhone(s.billingPhone);
      if ((sPhone && sPhone === normPhone) || (sBillingPhone && sBillingPhone === normPhone)) {
        return { studentId: s.id, reason: "Matched by phone" };
      }
    }
  }

  return null;
}

export async function markTransactionMapped(
  txnId: string,
  studentId: string,
  reason: string,
) {
  const now = new Date().toISOString();
  await db.update(financeTransactions)
    .set({
      studentId,
      mappingStatus: "MAPPED",
      mappingReason: reason,
      updatedAt: now,
    })
    .where(eq(financeTransactions.id, txnId));
}

export async function markTransactionUnmapped(txnId: string) {
  const now = new Date().toISOString();
  await db.update(financeTransactions)
    .set({
      mappingStatus: "UNMAPPED",
      mappingReason: "No subscription/customer/email/phone match",
      updatedAt: now,
    })
    .where(eq(financeTransactions.id, txnId));
}

export async function backfillStudentBillingInfo(
  studentId: string,
  data: {
    stripeCustomerId?: string | null;
    stripeSubscriptionId?: string | null;
    billingEmail?: string | null;
    billingPhone?: string | null;
  },
  forceOverwrite = false,
) {
  const [student] = await db.select().from(students)
    .where(eq(students.id, studentId)).limit(1);
  if (!student) return;

  const updates: Record<string, string> = {};
  if (data.stripeCustomerId && (forceOverwrite || !student.stripeCustomerId)) {
    updates.stripeCustomerId = data.stripeCustomerId;
  }
  if (data.stripeSubscriptionId && (forceOverwrite || !student.stripeSubscriptionId)) {
    updates.stripeSubscriptionId = data.stripeSubscriptionId;
  }
  if (data.billingEmail && (forceOverwrite || !student.billingEmail)) {
    updates.billingEmail = normalizeEmail(data.billingEmail)!;
  }
  if (data.billingPhone && (forceOverwrite || !student.billingPhone)) {
    const norm = normalizePhone(data.billingPhone);
    if (norm) updates.billingPhone = norm;
  }

  if (Object.keys(updates).length > 0) {
    await db.update(students)
      .set(updates)
      .where(eq(students.id, studentId));
  }
}

export async function getUnmappedTransactions(userId: string) {
  return db.select().from(financeTransactions)
    .where(and(
      eq(financeTransactions.userId, userId),
      eq(financeTransactions.mappingStatus, "UNMAPPED"),
      sql`${financeTransactions.provider} IS NOT NULL`,
    ))
    .orderBy(sql`${financeTransactions.date} DESC`);
}

export async function getUnmappedCount(userId: string): Promise<number> {
  const [result] = await db.select({ count: sql<number>`COUNT(*)::int` })
    .from(financeTransactions)
    .where(and(
      eq(financeTransactions.userId, userId),
      eq(financeTransactions.mappingStatus, "UNMAPPED"),
      sql`${financeTransactions.provider} IS NOT NULL`,
    ));
  return result?.count || 0;
}

export async function suggestStudentsForTransaction(
  userId: string,
  txnId: string,
): Promise<Array<{ id: string; firstName: string; lastName: string; email: string; score: number; reason: string }>> {
  const [txn] = await db.select().from(financeTransactions)
    .where(and(eq(financeTransactions.id, txnId), eq(financeTransactions.userId, userId))).limit(1);
  if (!txn) return [];

  const schoolStudents = await db.select({
    id: students.id,
    firstName: students.firstName,
    lastName: students.lastName,
    email: students.email,
    secondaryEmail: students.secondaryEmail,
    phone: students.phone,
    billingEmail: students.billingEmail,
    billingPhone: students.billingPhone,
    stripeCustomerId: students.stripeCustomerId,
    stripeSubscriptionId: students.stripeSubscriptionId,
  })
    .from(students)
    .where(and(eq(students.userId, userId), eq(students.status, "active")));

  const suggestions: Array<{ id: string; firstName: string; lastName: string; email: string; score: number; reason: string }> = [];
  const txnEmail = normalizeEmail(txn.mappingReason?.includes("email:") ? txn.mappingReason.split("email:")[1]?.trim() : null);
  const txnDesc = (txn.description || "").toLowerCase();

  for (const s of schoolStudents) {
    let score = 0;
    let reason = "";

    if (txn.providerSubscriptionId && s.stripeSubscriptionId === txn.providerSubscriptionId) {
      score += 100;
      reason = "Subscription ID match";
    }
    if (txn.providerCustomerId && s.stripeCustomerId === txn.providerCustomerId) {
      score += 80;
      reason = reason || "Customer ID match";
    }

    const sNormEmail = normalizeEmail(s.email);
    const sNormBillingEmail = normalizeEmail(s.billingEmail);
    const sNormSecondary = normalizeEmail(s.secondaryEmail);

    if (txnEmail) {
      if (sNormEmail === txnEmail || sNormBillingEmail === txnEmail || sNormSecondary === txnEmail) {
        score += 60;
        reason = reason || "Email match";
      }
    }

    const fullName = `${s.firstName} ${s.lastName}`.toLowerCase();
    if (txnDesc && fullName.length > 2 && txnDesc.includes(fullName)) {
      score += 40;
      reason = reason || "Name found in description";
    }

    if (score > 0) {
      suggestions.push({ id: s.id, firstName: s.firstName, lastName: s.lastName, email: s.email, score, reason });
    }
  }

  suggestions.sort((a, b) => b.score - a.score);
  return suggestions.slice(0, 5);
}

export async function tryAutoMapNewTransaction(
  userId: string,
  txnId: string,
  providerCustomerId: string | null,
  providerSubscriptionId: string | null,
  customerEmail: string | null,
  customerPhone: string | null,
) {
  const updates: Record<string, any> = {};
  if (providerCustomerId) updates.providerCustomerId = providerCustomerId;
  if (providerSubscriptionId) updates.providerSubscriptionId = providerSubscriptionId;
  if (customerEmail) {
    updates.mappingReason = `email:${normalizeEmail(customerEmail)}`;
  }
  if (Object.keys(updates).length > 0) {
    await db.update(financeTransactions)
      .set(updates)
      .where(eq(financeTransactions.id, txnId));
  }

  const match = await autoMapTransaction(userId, txnId, providerCustomerId, providerSubscriptionId, customerEmail, customerPhone);

  if (match) {
    await markTransactionMapped(txnId, match.studentId, match.reason);
    await backfillStudentBillingInfo(match.studentId, {
      stripeCustomerId: providerCustomerId,
      stripeSubscriptionId: providerSubscriptionId,
      billingEmail: customerEmail,
      billingPhone: customerPhone,
    });
    return true;
  } else {
    const reason = customerEmail
      ? `No match found. email:${normalizeEmail(customerEmail)}`
      : "No subscription/customer/email/phone match";
    await db.update(financeTransactions)
      .set({ mappingStatus: "UNMAPPED", mappingReason: reason, updatedAt: new Date().toISOString() })
      .where(eq(financeTransactions.id, txnId));
    return false;
  }
}
