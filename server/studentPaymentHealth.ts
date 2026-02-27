import { db } from "./db";
import { financeTransactions, oosTasks, students } from "@shared/schema";
import { eq, and, desc, sql } from "drizzle-orm";

export type PaymentHealthStatus = "ok" | "failed" | "at_risk" | "needs_mapping";

export interface StudentPaymentHealth {
  status: PaymentHealthStatus;
  daysPastDue: number | null;
  hasUnmappedPayments: boolean;
  lastAttendedAt: string | null;
  daysAbsent: number | null;
  linkedTaskId: string | null;
  linkedTaskAssigneeName: string | null;
  linkedTaskDueAt: string | null;
  failedTransactionDate: string | null;
}

export async function getStudentPaymentHealth(
  schoolId: string,
  studentId: string
): Promise<StudentPaymentHealth> {
  const [student] = await db
    .select({ lastAttendance: students.lastAttendance })
    .from(students)
    .where(and(eq(students.userId, schoolId), eq(students.id, studentId)))
    .limit(1);

  let lastAttendedAt: string | null = student?.lastAttendance || null;
  let daysAbsent: number | null = null;
  if (lastAttendedAt) {
    const lastDate = new Date(lastAttendedAt);
    const now = new Date();
    daysAbsent = Math.floor((now.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
  }

  const unmappedTxns = await db
    .select({ id: financeTransactions.id })
    .from(financeTransactions)
    .where(
      and(
        eq(financeTransactions.userId, schoolId),
        eq(financeTransactions.mappingStatus, "UNMAPPED"),
        sql`${financeTransactions.provider} IS NOT NULL`,
        sql`${financeTransactions.studentId} IS NULL`
      )
    )
    .limit(1);

  const hasUnmappedPayments = unmappedTxns.length > 0;

  const failedTxns = await db
    .select({
      id: financeTransactions.id,
      date: financeTransactions.date,
    })
    .from(financeTransactions)
    .where(
      and(
        eq(financeTransactions.userId, schoolId),
        eq(financeTransactions.studentId, studentId),
        eq(financeTransactions.status, "failed")
      )
    )
    .orderBy(desc(financeTransactions.date))
    .limit(1);

  let daysPastDue: number | null = null;
  let failedTransactionDate: string | null = null;
  if (failedTxns.length > 0) {
    failedTransactionDate = failedTxns[0].date;
    const failDate = new Date(failedTxns[0].date);
    daysPastDue = Math.floor((Date.now() - failDate.getTime()) / (1000 * 60 * 60 * 24));
  }

  const linkedTasks = await db
    .select({
      id: oosTasks.id,
      assignedToUserId: oosTasks.assignedToUserId,
      dueDate: oosTasks.dueDate,
    })
    .from(oosTasks)
    .where(
      and(
        eq(oosTasks.userId, schoolId),
        eq(oosTasks.type, "FAILED_PAYMENT_FOLLOWUP"),
        eq(oosTasks.status, "pending"),
        sql`${oosTasks.relatedStudentIds} @> ARRAY[${studentId}]::text[]`
      )
    )
    .orderBy(desc(oosTasks.createdAt))
    .limit(1);

  let linkedTaskId: string | null = null;
  let linkedTaskAssigneeName: string | null = null;
  let linkedTaskDueAt: string | null = null;

  if (linkedTasks.length > 0) {
    linkedTaskId = linkedTasks[0].id;
    linkedTaskDueAt = linkedTasks[0].dueDate;
    if (linkedTasks[0].assignedToUserId) {
      const [assignee] = await db
        .select({ name: sql<string>`COALESCE(name, email, 'Staff')` })
        .from(sql`users`)
        .where(sql`id = ${linkedTasks[0].assignedToUserId}`)
        .limit(1);
      linkedTaskAssigneeName = assignee?.name || "Staff";
    }
  }

  let status: PaymentHealthStatus = "ok";
  if (hasUnmappedPayments) {
    status = "needs_mapping";
  } else if (failedTxns.length > 0) {
    status = "failed";
  } else if (daysAbsent !== null && daysAbsent >= 14) {
    status = "at_risk";
  }

  return {
    status,
    daysPastDue,
    hasUnmappedPayments,
    lastAttendedAt,
    daysAbsent,
    linkedTaskId,
    linkedTaskAssigneeName,
    linkedTaskDueAt,
    failedTransactionDate,
  };
}
