import { db } from "./db";
import {
  financeTransactions,
  transactionCategoryRules,
  students,
} from "@shared/schema";
import { eq, and, sql, gte, desc } from "drizzle-orm";

export const CATEGORY_LABELS: Record<string, string> = {
  membership_fees: "Membership Fees",
  grading: "Grading / Testing",
  private_training: "Private Training",
  merchandise: "Merchandise",
  events: "Events & Seminars",
  other_income: "Other Income",
  rent: "Rent / Lease",
  wages: "Wages / Payroll",
  utilities: "Utilities",
  marketing: "Marketing / Ads",
  equipment: "Equipment",
  insurance: "Insurance",
  other_expense: "Other Expense",
};

export const AUTO_CATEGORIES = Object.keys(CATEGORY_LABELS);

type DefaultRule = {
  keywords: string[];
  category: string;
};

const DEFAULT_INCOME_RULES: DefaultRule[] = [
  { keywords: ["membership", "tuition", "monthly", "subscription", "dojo fees", "monthly fee", "standing order", "direct debit"], category: "membership_fees" },
  { keywords: ["grading", "test", "belt", "examination", "graduation"], category: "grading" },
  { keywords: ["private lesson", "1-1", "pt", "personal training", "private session"], category: "private_training" },
  { keywords: ["uniform", "gi ", "merch", "shop", "t-shirt", "hoodie"], category: "merchandise" },
  { keywords: ["seminar", "workshop", "camp", "event", "tournament", "competition"], category: "events" },
];

const DEFAULT_EXPENSE_RULES: DefaultRule[] = [
  { keywords: ["rent", "lease", "premises"], category: "rent" },
  { keywords: ["wages", "payroll", "salary", "staff pay"], category: "wages" },
  { keywords: ["utilities", "electric", "gas", "water", "broadband", "internet", "phone bill"], category: "utilities" },
  { keywords: ["ads", "facebook", "google", "marketing", "advertising", "promo", "flyer"], category: "marketing" },
  { keywords: ["equipment", "mats", "pads", "bags", "gear"], category: "equipment" },
  { keywords: ["insurance", "indemnity", "liability"], category: "insurance" },
];

function matchesRule(description: string, rule: { matchType: string; matchValue: string }): boolean {
  const lowerDesc = description.toLowerCase();
  const val = rule.matchValue.toLowerCase();

  switch (rule.matchType) {
    case "contains":
      return lowerDesc.includes(val);
    case "starts_with":
      return lowerDesc.startsWith(val);
    case "regex":
      try { return new RegExp(val, "i").test(description); } catch { return false; }
    case "merchant_equals":
      return lowerDesc === val;
    default:
      return false;
  }
}

export async function categorizeTransaction(
  userId: string,
  txn: {
    id: string;
    type: string;
    description: string;
    vendor?: string | null;
    amountCents: number;
    categorySource?: string | null;
    autoCategory?: string | null;
    provider?: string | null;
  },
): Promise<{ category: string; source: string }> {
  if (txn.categorySource === "manual" && txn.autoCategory) {
    return { category: txn.autoCategory, source: "manual" };
  }

  const schoolRules = await db.select()
    .from(transactionCategoryRules)
    .where(eq(transactionCategoryRules.userId, userId))
    .orderBy(desc(transactionCategoryRules.priority));

  const txnDesc = txn.description || "";
  const direction = txn.type;

  for (const rule of schoolRules) {
    if (rule.direction !== "any" && rule.direction !== direction) continue;
    if (rule.provider && rule.provider !== txn.provider) continue;

    if (rule.matchType === "amount_equals") {
      if (txn.amountCents === parseInt(rule.matchValue, 10)) {
        return { category: rule.category, source: "auto" };
      }
    } else if (matchesRule(txnDesc, rule)) {
      return { category: rule.category, source: "auto" };
    }
  }

  const descLower = txnDesc.toLowerCase();
  const vendorLower = (txn.vendor || "").toLowerCase();
  const searchText = `${descLower} ${vendorLower}`;

  if (direction === "income") {
    for (const rule of DEFAULT_INCOME_RULES) {
      for (const kw of rule.keywords) {
        if (searchText.includes(kw)) {
          return { category: rule.category, source: "auto" };
        }
      }
    }
    return { category: "other_income", source: "auto" };
  } else {
    for (const rule of DEFAULT_EXPENSE_RULES) {
      for (const kw of rule.keywords) {
        if (searchText.includes(kw)) {
          return { category: rule.category, source: "auto" };
        }
      }
    }
    return { category: "other_expense", source: "auto" };
  }
}

export async function categorizeAndSave(userId: string, txnId: string) {
  const [txn] = await db.select().from(financeTransactions)
    .where(and(eq(financeTransactions.id, txnId), eq(financeTransactions.userId, userId)))
    .limit(1);
  if (!txn) return;

  if (txn.categorySource === "manual") return;

  const result = await categorizeTransaction(userId, txn);

  await db.update(financeTransactions)
    .set({
      autoCategory: result.category,
      categorySource: result.source,
      rawDescription: txn.rawDescription || txn.description,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(financeTransactions.id, txnId));
}

export async function backfillCategories(userId: string) {
  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
  const sinceDate = ninetyDaysAgo.toISOString().split("T")[0];

  const txns = await db.select()
    .from(financeTransactions)
    .where(and(
      eq(financeTransactions.userId, userId),
      gte(financeTransactions.date, sinceDate),
      sql`${financeTransactions.autoCategory} IS NULL`,
      sql`COALESCE(${financeTransactions.categorySource}, 'auto') != 'manual'`,
    ));

  let categorized = 0;
  for (const txn of txns) {
    const result = await categorizeTransaction(userId, txn);
    await db.update(financeTransactions)
      .set({
        autoCategory: result.category,
        categorySource: result.source,
        rawDescription: txn.rawDescription || txn.description,
      })
      .where(eq(financeTransactions.id, txn.id));
    categorized++;
  }

  return categorized;
}

export async function backfillAllSchools() {
  const schools = await db.selectDistinct({ userId: financeTransactions.userId })
    .from(financeTransactions);

  let total = 0;
  for (const school of schools) {
    const count = await backfillCategories(school.userId);
    if (count > 0) {
      console.log(`[categorizer] Backfilled ${count} transactions for school ${school.userId}`);
    }
    total += count;
  }
  return total;
}

export async function getUncategorisedCount(userId: string): Promise<number> {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const sinceDate = thirtyDaysAgo.toISOString().split("T")[0];

  const [result] = await db.select({ count: sql<number>`COUNT(*)::int` })
    .from(financeTransactions)
    .where(and(
      eq(financeTransactions.userId, userId),
      gte(financeTransactions.date, sinceDate),
      sql`${financeTransactions.autoCategory} IS NULL`,
    ));
  return result?.count || 0;
}

export async function calculateRevenueAtRiskV1(userId: string) {
  const fourteenDaysAgo = new Date();
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);
  const cutoffDate = fourteenDaysAgo.toISOString().split("T")[0];

  const absentStudents = await db.select({
    id: students.id,
    firstName: students.firstName,
    lastName: students.lastName,
    email: students.email,
    lastAttendance: students.lastAttendance,
    status: students.status,
  })
    .from(students)
    .where(and(
      eq(students.userId, userId),
      eq(students.status, "active"),
    ));

  const atRiskStudents = absentStudents.filter(s => {
    if (!s.lastAttendance || s.lastAttendance === "Never") return true;
    try {
      const lastDate = new Date(s.lastAttendance);
      if (isNaN(lastDate.getTime())) return true;
      return lastDate <= fourteenDaysAgo;
    } catch {
      return true;
    }
  });

  if (atRiskStudents.length === 0) {
    return { totalAtRiskCents: 0, students: [], atRiskCount: 0 };
  }

  const membershipTxns = await db.select()
    .from(financeTransactions)
    .where(and(
      eq(financeTransactions.userId, userId),
      eq(financeTransactions.autoCategory, "membership_fees"),
      eq(financeTransactions.status, "succeeded"),
    ))
    .orderBy(desc(financeTransactions.date));

  const result: Array<{
    studentId: string;
    firstName: string;
    lastName: string;
    email: string;
    lastAttendance: string;
    daysSinceAttendance: number;
    estimatedMonthlyCents: number;
  }> = [];

  let totalAtRiskCents = 0;

  for (const student of atRiskStudents) {
    const studentTxn = membershipTxns.find(t => t.studentId === student.id);

    let estimatedMonthlyCents = 0;
    if (studentTxn) {
      estimatedMonthlyCents = studentTxn.amountCents;
    }

    const lastDate = student.lastAttendance && student.lastAttendance !== "Never"
      ? student.lastAttendance
      : "N/A";

    const daysSince = lastDate !== "N/A"
      ? Math.floor((Date.now() - new Date(lastDate).getTime()) / (86400000))
      : 999;

    result.push({
      studentId: student.id,
      firstName: student.firstName,
      lastName: student.lastName,
      email: student.email,
      lastAttendance: lastDate,
      daysSinceAttendance: daysSince,
      estimatedMonthlyCents,
    });

    totalAtRiskCents += estimatedMonthlyCents;
  }

  result.sort((a, b) => b.daysSinceAttendance - a.daysSinceAttendance);

  return {
    totalAtRiskCents,
    atRiskCount: result.length,
    students: result,
  };
}

export async function setManualCategory(
  userId: string,
  txnId: string,
  category: string,
): Promise<void> {
  const [txn] = await db.select().from(financeTransactions)
    .where(and(eq(financeTransactions.id, txnId), eq(financeTransactions.userId, userId)))
    .limit(1);
  if (!txn) throw new Error("Transaction not found");

  await db.update(financeTransactions)
    .set({
      autoCategory: category,
      categorySource: "manual",
      updatedAt: new Date().toISOString(),
    })
    .where(eq(financeTransactions.id, txnId));

  const txnDescNorm = (txn.description || "").toLowerCase().trim();
  if (txnDescNorm.length > 2) {
    const [existing] = await db.select()
      .from(transactionCategoryRules)
      .where(and(
        eq(transactionCategoryRules.userId, userId),
        eq(transactionCategoryRules.matchType, "contains"),
        eq(transactionCategoryRules.matchValue, txnDescNorm),
      ))
      .limit(1);

    if (!existing) {
      await db.insert(transactionCategoryRules).values({
        userId,
        matchType: "contains",
        matchValue: txnDescNorm,
        direction: txn.type,
        category,
        priority: 10,
      });
    } else {
      await db.update(transactionCategoryRules)
        .set({ category, priority: 10 })
        .where(eq(transactionCategoryRules.id, existing.id));
    }
  }
}
