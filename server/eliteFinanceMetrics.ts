import { db } from "./db";
import { financeTransactions, subscriptions, eliteFinanceSnapshots } from "@shared/schema";
import { eq, and, gte, lte, sql } from "drizzle-orm";

export interface EliteFinanceMetrics {
  payingMembers: number;
  mrrCents: number;
  revenuePerPayingMemberCents: number;
  totalIncome30dCents: number;
  totalExpenses30dCents: number;
  netProfit30dCents: number;
  profitMarginPercent: number;
  failedRevenue30dCents: number;
  failedRevenueImpactPercent: number;
  revenueGrowthPercent: number;
  breakEvenMembers: number;
  averageSubscriptionValueCents: number;
}

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split("T")[0];
}

export async function calculateEliteFinanceMetrics(userId: string): Promise<EliteFinanceMetrics> {
  const today = new Date().toISOString().split("T")[0];
  const thirtyDaysAgo = daysAgo(30);
  const sixtyDaysAgo = daysAgo(60);

  const activeSubs = await db.select().from(subscriptions)
    .where(and(eq(subscriptions.userId, userId), eq(subscriptions.status, "active")));

  const payingMembers = activeSubs.length;

  let mrrCents = 0;
  for (const sub of activeSubs) {
    switch (sub.interval) {
      case "weekly": mrrCents += Math.round(sub.amountCents * 4.33); break;
      case "monthly": mrrCents += sub.amountCents; break;
      case "quarterly": mrrCents += Math.round(sub.amountCents / 3); break;
      case "yearly": mrrCents += Math.round(sub.amountCents / 12); break;
      default: mrrCents += sub.amountCents;
    }
  }

  const revenuePerPayingMemberCents = payingMembers > 0 ? Math.round(mrrCents / payingMembers) : 0;

  const averageSubscriptionValueCents = payingMembers > 0
    ? Math.round(mrrCents / payingMembers)
    : 0;

  const [income30d] = await db.select({
    total: sql<number>`COALESCE(SUM(amount_cents), 0)`,
  }).from(financeTransactions).where(and(
    eq(financeTransactions.userId, userId),
    eq(financeTransactions.type, "income"),
    gte(financeTransactions.date, thirtyDaysAgo),
    lte(financeTransactions.date, today),
  ));

  const [expenses30d] = await db.select({
    total: sql<number>`COALESCE(SUM(amount_cents), 0)`,
  }).from(financeTransactions).where(and(
    eq(financeTransactions.userId, userId),
    eq(financeTransactions.type, "expense"),
    gte(financeTransactions.date, thirtyDaysAgo),
    lte(financeTransactions.date, today),
  ));

  const totalIncome30dCents = Number(income30d?.total ?? 0);
  const totalExpenses30dCents = Number(expenses30d?.total ?? 0);
  const netProfit30dCents = totalIncome30dCents - totalExpenses30dCents;
  const profitMarginPercent = totalIncome30dCents > 0
    ? Math.round((netProfit30dCents / totalIncome30dCents) * 10000) / 100
    : 0;

  const [failed30d] = await db.select({
    total: sql<number>`COALESCE(SUM(amount_cents), 0)`,
  }).from(financeTransactions).where(and(
    eq(financeTransactions.userId, userId),
    eq(financeTransactions.status, "failed"),
    gte(financeTransactions.date, thirtyDaysAgo),
    lte(financeTransactions.date, today),
  ));

  const failedRevenue30dCents = Number(failed30d?.total ?? 0);
  const failedRevenueImpactPercent = mrrCents > 0
    ? Math.round((failedRevenue30dCents / mrrCents) * 10000) / 100
    : 0;

  const [prevIncome] = await db.select({
    total: sql<number>`COALESCE(SUM(amount_cents), 0)`,
  }).from(financeTransactions).where(and(
    eq(financeTransactions.userId, userId),
    eq(financeTransactions.type, "income"),
    gte(financeTransactions.date, sixtyDaysAgo),
    lte(financeTransactions.date, thirtyDaysAgo),
  ));

  const prevIncomeCents = Number(prevIncome?.total ?? 0);
  const revenueGrowthPercent = prevIncomeCents > 0
    ? Math.round(((totalIncome30dCents - prevIncomeCents) / prevIncomeCents) * 10000) / 100
    : 0;

  const monthlyExpenses = totalExpenses30dCents;
  const breakEvenMembers = averageSubscriptionValueCents > 0
    ? Math.ceil(monthlyExpenses / averageSubscriptionValueCents)
    : 0;

  return {
    payingMembers,
    mrrCents,
    revenuePerPayingMemberCents,
    totalIncome30dCents,
    totalExpenses30dCents,
    netProfit30dCents,
    profitMarginPercent,
    failedRevenue30dCents,
    failedRevenueImpactPercent,
    revenueGrowthPercent,
    breakEvenMembers,
    averageSubscriptionValueCents,
  };
}

export async function getCachedOrComputeMetrics(userId: string): Promise<EliteFinanceMetrics> {
  const today = new Date().toISOString().split("T")[0];
  const [latest] = await db.select().from(eliteFinanceSnapshots)
    .where(eq(eliteFinanceSnapshots.userId, userId))
    .orderBy(sql`created_at DESC`)
    .limit(1);

  if (latest) {
    const cachedTime = new Date(latest.createdAt || "").getTime();
    const twelveHoursAgo = Date.now() - (12 * 60 * 60 * 1000);
    if (cachedTime > twelveHoursAgo) {
      return JSON.parse(latest.metrics);
    }
  }

  const metrics = await calculateEliteFinanceMetrics(userId);

  const [todaySnapshot] = await db.select().from(eliteFinanceSnapshots)
    .where(and(
      eq(eliteFinanceSnapshots.userId, userId),
      eq(eliteFinanceSnapshots.snapshotDate, today),
    ))
    .limit(1);

  if (todaySnapshot) {
    await db.update(eliteFinanceSnapshots)
      .set({ metrics: JSON.stringify(metrics), createdAt: new Date().toISOString() })
      .where(eq(eliteFinanceSnapshots.id, todaySnapshot.id));
  } else {
    await db.insert(eliteFinanceSnapshots).values({
      userId,
      snapshotDate: today,
      metrics: JSON.stringify(metrics),
    });
  }

  return metrics;
}

export async function runNightlyEliteSnapshots() {
  try {
    const { storage } = await import("./storage");
    const allUsers = await storage.getAllUsers();
    const today = new Date().toISOString().split("T")[0];
    let processed = 0;

    for (const user of allUsers) {
      if (!user.id) continue;
      const tenantSettings = await storage.getTenantSettings(user.id);
      if (!tenantSettings || tenantSettings.plan !== "elite") continue;

      try {
        const metrics = await calculateEliteFinanceMetrics(user.id);
        const [existing] = await db.select().from(eliteFinanceSnapshots)
          .where(and(
            eq(eliteFinanceSnapshots.userId, user.id),
            eq(eliteFinanceSnapshots.snapshotDate, today),
          )).limit(1);

        if (existing) {
          await db.update(eliteFinanceSnapshots)
            .set({ metrics: JSON.stringify(metrics), createdAt: new Date().toISOString() })
            .where(eq(eliteFinanceSnapshots.id, existing.id));
        } else {
          await db.insert(eliteFinanceSnapshots).values({
            userId: user.id,
            snapshotDate: today,
            metrics: JSON.stringify(metrics),
          });
        }
        processed++;
      } catch (err) {
        console.error(`[elite-bi] Snapshot failed for ${user.id}:`, err);
      }
    }

    const ninetyDaysAgo = daysAgo(90);
    await db.delete(eliteFinanceSnapshots)
      .where(lte(eliteFinanceSnapshots.snapshotDate, ninetyDaysAgo));

    console.log(`[elite-bi] Nightly snapshots: ${processed} schools processed, old snapshots pruned`);
  } catch (error) {
    console.error("[elite-bi] Nightly snapshot job error:", error);
  }
}
