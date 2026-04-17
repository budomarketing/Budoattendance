import { db } from "./db";
import { storage } from "./storage";
import {
  paymentProviderConnections,
  financeTransactions,
  subscriptions,
  financeDailyRollups,
} from "@shared/schema";
import { eq, and, sql, gte, lte } from "drizzle-orm";
import { tryAutoMapNewTransaction } from "./studentMapping";
import { categorizeAndSave } from "./transactionCategorizer";
import { onTransactionCreated, onPaymentRecovered } from "./automationOutbox";

type SyncResult = {
  synced: number;
  skipped: number;
  total: number;
  subscriptionsSynced?: number;
  error?: string;
};

async function getOrCreateCategory(userId: string, name: string, type: string = "income") {
  const categories = await storage.getFinanceCategories(userId);
  let cat = categories.find(c => c.name === name && c.type === type);
  if (!cat) {
    cat = await storage.createFinanceCategory(userId, {
      name,
      type,
      isDefault: 0,
      isArchived: 0,
    });
  }
  return cat;
}

async function isDuplicateTransaction(providerTxnId: string): Promise<boolean> {
  const [existing] = await db.select({ id: financeTransactions.id })
    .from(financeTransactions)
    .where(eq(financeTransactions.providerTransactionId, providerTxnId))
    .limit(1);
  return !!existing;
}

export async function syncStripeForSchool(userId: string): Promise<SyncResult> {
  const integration = await storage.getIntegration(userId, "stripe");
  if (!integration || !integration.isConfigured || !integration.secretKey) {
    return { synced: 0, skipped: 0, total: 0, error: "Stripe not configured" };
  }
  if (!integration.isEnabled) {
    return { synced: 0, skipped: 0, total: 0, error: "Stripe disabled" };
  }

  const conn = await getOrCreateConnection(userId, "stripe");
  const stripeHeaders = {
    "Authorization": `Bearer ${integration.secretKey}`,
    "Content-Type": "application/x-www-form-urlencoded",
  };

  type StripeCharge = {
    id: string; amount: number; currency: string; created: number;
    description: string | null; status: string; paid: boolean;
    customer: string | null; metadata: Record<string, string>;
    refunded: boolean; amount_refunded: number;
    invoice?: string | null;
    billing_details?: { email?: string; phone?: string; name?: string } | null;
    receipt_email?: string | null;
  };

  const allCharges: StripeCharge[] = [];
  let startingAfter: string | null = null;
  const sinceTs = conn.lastSyncedAt
    ? Math.floor(new Date(conn.lastSyncedAt).getTime() / 1000)
    : Math.floor((Date.now() - 90 * 24 * 3600 * 1000) / 1000);

  do {
    const params = new URLSearchParams({ limit: "100", "created[gte]": String(sinceTs) });
    if (startingAfter) params.set("starting_after", startingAfter);

    const res = await fetch(`https://api.stripe.com/v1/charges?${params}`, { headers: stripeHeaders });
    if (!res.ok) throw new Error(`Stripe API ${res.status}: ${await res.text()}`);

    const data = await res.json() as { data: StripeCharge[]; has_more: boolean };
    allCharges.push(...data.data);
    startingAfter = data.has_more && data.data.length > 0
      ? data.data[data.data.length - 1].id : null;
  } while (startingAfter && allCharges.length < 5000);

  const category = await getOrCreateCategory(userId, "Stripe Payments");

  let synced = 0, skipped = 0;
  for (const charge of allCharges) {
    const provTxnId = `stripe:${charge.id}`;
    if (await isDuplicateTransaction(provTxnId)) { skipped++; continue; }

    const chargeDate = new Date(charge.created * 1000).toISOString().split("T")[0];
    const txnStatus = charge.refunded ? "refunded" : charge.status === "succeeded" && charge.paid ? "succeeded" : "failed";

    const txn = await storage.createFinanceTransaction(userId, {
      type: txnStatus === "failed" ? "expense" : "income",
      categoryId: category.id,
      date: chargeDate,
      amountCents: charge.amount,
      description: charge.description || "Stripe Payment",
      vendor: "Stripe",
      notes: provTxnId,
      provider: "stripe",
      providerTransactionId: provTxnId,
      status: txnStatus,
      currency: (charge.currency || "gbp").toUpperCase(),
      locationId: null,
      isRecurringInstance: 0,
      recurringRuleId: null,
      providerCustomerId: charge.customer || null,
      providerSubscriptionId: null,
    });

    if (txn) {
      try {
        const custEmail = charge.billing_details?.email || charge.receipt_email || null;
        const custPhone = charge.billing_details?.phone || null;
        await tryAutoMapNewTransaction(userId, txn.id, charge.customer || null, null, custEmail, custPhone);
      } catch (e) {
        console.error("[financeSync] Auto-map error for", txn.id, e);
      }
      try { await categorizeAndSave(userId, txn.id); } catch (e) { console.error("[financeSync] Categorize error:", e); }
      try {
        const [freshTxn] = await db.select().from(financeTransactions).where(eq(financeTransactions.id, txn.id)).limit(1);
        if (freshTxn) {
          await onTransactionCreated(userId, freshTxn);
          if (freshTxn.status === "succeeded") await onPaymentRecovered(userId, freshTxn);
        }
      } catch (e) { console.error("[financeSync] Outbox hook error:", e); }
    }
    synced++;
  }

  let subscriptionsSynced = 0;
  try {
    subscriptionsSynced = await syncStripeSubscriptions(userId, stripeHeaders);
  } catch (e) {
    console.error("[financeSync] Stripe subscription sync error:", e);
  }

  await updateConnection(userId, "stripe", "OK", null);
  return { synced, skipped, total: allCharges.length, subscriptionsSynced };
}

async function syncStripeSubscriptions(userId: string, headers: Record<string, string>): Promise<number> {
  type StripeSub = {
    id: string; customer: string; status: string;
    current_period_end: number; start_date: number;
    canceled_at: number | null; items: { data: { price: { unit_amount: number; currency: string; recurring: { interval: string } } }[] };
  };

  let startingAfter: string | null = null;
  let synced = 0;

  do {
    const params = new URLSearchParams({ limit: "100" });
    if (startingAfter) params.set("starting_after", startingAfter);

    const res = await fetch(`https://api.stripe.com/v1/subscriptions?${params}`, { headers });
    if (!res.ok) break;

    const data = await res.json() as { data: StripeSub[]; has_more: boolean };

    for (const sub of data.data) {
      const item = sub.items?.data?.[0];
      const amountCents = item?.price?.unit_amount || 0;
      const currency = (item?.price?.currency || "gbp").toUpperCase();
      const interval = item?.price?.recurring?.interval || "month";
      const intervalMap: Record<string, string> = { day: "daily", week: "weekly", month: "monthly", year: "yearly" };

      await upsertSubscription(userId, {
        provider: "stripe",
        providerSubscriptionId: sub.id,
        providerCustomerId: sub.customer,
        status: sub.status === "active" ? "active" : sub.status === "canceled" ? "cancelled" : sub.status === "past_due" ? "past_due" : sub.status,
        amountCents,
        currency,
        interval: intervalMap[interval] || "monthly",
        nextBillingDate: sub.current_period_end ? new Date(sub.current_period_end * 1000).toISOString().split("T")[0] : null,
        startDate: new Date(sub.start_date * 1000).toISOString().split("T")[0],
        cancelledAt: sub.canceled_at ? new Date(sub.canceled_at * 1000).toISOString().split("T")[0] : null,
      });
      synced++;
    }

    startingAfter = data.has_more && data.data.length > 0
      ? data.data[data.data.length - 1].id : null;
  } while (startingAfter);

  return synced;
}

export async function syncGoCardlessForSchool(userId: string): Promise<SyncResult> {
  const integration = await storage.getIntegration(userId, "gocardless");
  if (!integration || !integration.isConfigured || !integration.apiKey) {
    return { synced: 0, skipped: 0, total: 0, error: "GoCardless not configured" };
  }
  if (!integration.isEnabled) {
    return { synced: 0, skipped: 0, total: 0, error: "GoCardless disabled" };
  }

  const conn = await getOrCreateConnection(userId, "gocardless");
  const gcHeaders = {
    "Authorization": `Bearer ${integration.apiKey}`,
    "GoCardless-Version": "2015-07-06",
    "Content-Type": "application/json",
  };

  type GCPayment = {
    id: string; amount: number; charge_date: string;
    description: string | null; status: string;
    reference: string | null; currency: string;
    links?: { mandate?: string; subscription?: string };
  };
  type GCMandate = { id: string; links?: { customer?: string } };
  type GCCustomer = {
    id: string; email: string | null; phone_number: string | null;
    given_name: string | null; family_name: string | null;
    company_name: string | null;
  };

  const fetchAll = async <T>(path: string, key: string, extra: Record<string, string> = {}): Promise<T[]> => {
    const out: T[] = [];
    let c: string | null = null;
    do {
      const params: Record<string, string> = { limit: "500", ...extra };
      if (c) params["after"] = c;
      const r = await fetch(`https://api.gocardless.com/${path}?${new URLSearchParams(params)}`, { headers: gcHeaders });
      if (!r.ok) throw new Error(`GoCardless ${path} ${r.status}: ${await r.text()}`);
      const d = await r.json() as any;
      out.push(...(d[key] || []));
      c = d.meta?.cursors?.after || null;
    } while (c && out.length < 10000);
    return out;
  };

  const extraPayments: Record<string, string> = {};
  if (conn.lastSyncedAt) extraPayments["charge_date[gte]"] = conn.lastSyncedAt.split("T")[0];
  const allPayments = await fetchAll<GCPayment>("payments", "payments", extraPayments);

  // Build mandate -> customer map and customer info map so we can attach
  // a student to each payment. Customers are usually a small set per school.
  const mandateToCustomer = new Map<string, string>();
  const customerInfo = new Map<string, GCCustomer>();
  let customerFetchError: string | null = null;
  try {
    const mandates = await fetchAll<GCMandate>("mandates", "mandates");
    for (const m of mandates) {
      if (m.links?.customer) mandateToCustomer.set(m.id, m.links.customer);
    }
    const customers = await fetchAll<GCCustomer>("customers", "customers");
    for (const c of customers) customerInfo.set(c.id, c);
    console.log(`[financeSync] GoCardless: fetched ${mandates.length} mandate(s), ${customers.length} customer(s)`);
  } catch (e: any) {
    customerFetchError = e?.message || String(e);
    console.error("[financeSync] GoCardless mandate/customer fetch failed:", e);
  }

  const validStatuses = ["confirmed", "paid_out"];
  const payments = allPayments.filter(p => validStatuses.includes(p.status));
  const failedPayments = allPayments.filter(p => p.status === "failed");

  const category = await getOrCreateCategory(userId, "GoCardless Payments");

  let synced = 0, skipped = 0;
  for (const payment of [...payments, ...failedPayments]) {
    const provTxnId = `gc:${payment.id}`;
    if (await isDuplicateTransaction(provTxnId)) { skipped++; continue; }

    const isFailed = payment.status === "failed";
    const mandateId = payment.links?.mandate || null;
    const subscriptionId = payment.links?.subscription || null;
    const customerId = mandateId ? mandateToCustomer.get(mandateId) || null : null;
    const customer = customerId ? customerInfo.get(customerId) || null : null;
    const customerEmail = customer?.email || null;
    const customerPhone = customer?.phone_number || null;
    const customerName = customer
      ? [customer.given_name, customer.family_name].filter(Boolean).join(" ").trim() ||
        customer.company_name || null
      : null;

    const baseDescription = payment.description || payment.reference || "GoCardless Payment";
    const description = customerName ? `${baseDescription} — ${customerName}` : baseDescription;

    const txn = await storage.createFinanceTransaction(userId, {
      type: "income",
      categoryId: category.id,
      date: payment.charge_date,
      amountCents: payment.amount,
      description,
      vendor: customerName || "GoCardless",
      notes: provTxnId,
      provider: "gocardless",
      providerTransactionId: provTxnId,
      status: isFailed ? "failed" : "succeeded",
      currency: (payment.currency || "GBP").toUpperCase(),
      locationId: null,
      isRecurringInstance: 0,
      recurringRuleId: null,
      providerCustomerId: customerId,
      providerSubscriptionId: subscriptionId,
    });

    if (txn) {
      try {
        await tryAutoMapNewTransaction(userId, txn.id, customerId, subscriptionId, customerEmail, customerPhone);
      } catch (e) {
        console.error("[financeSync] Auto-map error for GC txn", txn.id, e);
      }
      try { await categorizeAndSave(userId, txn.id); } catch (e) { console.error("[financeSync] GC categorize error:", e); }
      try {
        const [freshTxn] = await db.select().from(financeTransactions).where(eq(financeTransactions.id, txn.id)).limit(1);
        if (freshTxn) {
          await onTransactionCreated(userId, freshTxn);
          if (freshTxn.status === "succeeded") await onPaymentRecovered(userId, freshTxn);
        }
      } catch (e) { console.error("[financeSync] GC outbox hook error:", e); }
    }
    synced++;
  }

  let subscriptionsSynced = 0;
  try {
    subscriptionsSynced = await syncGoCardlessSubscriptions(userId, gcHeaders);
  } catch (e) {
    console.error("[financeSync] GoCardless subscription sync error:", e);
  }

  await updateConnection(userId, "gocardless", "OK", null);
  return {
    synced,
    skipped,
    total: allPayments.length,
    subscriptionsSynced,
    error: customerFetchError ? `Payments synced, but customer info couldn't be fetched: ${customerFetchError}` : undefined,
  };
}

export async function backfillGoCardlessStudentMapping(userId: string): Promise<{ updated: number; mapped: number; total: number; error?: string }> {
  const integration = await storage.getIntegration(userId, "gocardless");
  if (!integration?.isConfigured || !integration.apiKey) {
    return { updated: 0, mapped: 0, total: 0, error: "GoCardless not configured" };
  }
  const headers = {
    "Authorization": `Bearer ${integration.apiKey}`,
    "GoCardless-Version": "2015-07-06",
    "Content-Type": "application/json",
  };

  type GCMandate = { id: string; links?: { customer?: string } };
  type GCCustomer = {
    id: string; email: string | null; phone_number: string | null;
    given_name: string | null; family_name: string | null; company_name: string | null;
  };
  type GCPayment = { id: string; links?: { mandate?: string; subscription?: string } };

  const fetchAll = async <T>(path: string, key: string): Promise<T[]> => {
    const out: T[] = [];
    let c: string | null = null;
    do {
      const params: Record<string, string> = { limit: "500" };
      if (c) params["after"] = c;
      const r = await fetch(`https://api.gocardless.com/${path}?${new URLSearchParams(params)}`, { headers });
      if (!r.ok) throw new Error(`GoCardless ${path} ${r.status}`);
      const d = await r.json() as any;
      out.push(...(d[key] || []));
      c = d.meta?.cursors?.after || null;
    } while (c && out.length < 10000);
    return out;
  };

  let mandates: GCMandate[] = [];
  let customers: GCCustomer[] = [];
  let payments: GCPayment[] = [];
  try {
    mandates = await fetchAll<GCMandate>("mandates", "mandates");
    customers = await fetchAll<GCCustomer>("customers", "customers");
    payments = await fetchAll<GCPayment>("payments", "payments");
  } catch (e: any) {
    console.error("[backfillGC] GoCardless API error:", e);
    return { updated: 0, mapped: 0, total: 0, error: `GoCardless API error: ${e?.message || e}` };
  }
  console.log(`[backfillGC] Fetched ${mandates.length} mandate(s), ${customers.length} customer(s), ${payments.length} payment(s)`);

  const mandateToCustomer = new Map<string, string>();
  for (const m of mandates) if (m.links?.customer) mandateToCustomer.set(m.id, m.links.customer);

  const customerInfo = new Map<string, GCCustomer>();
  for (const c of customers) customerInfo.set(c.id, c);
  const paymentToCustomer = new Map<string, { customerId: string | null; subscriptionId: string | null }>();
  for (const p of payments) {
    const mandateId = p.links?.mandate;
    const customerId = mandateId ? mandateToCustomer.get(mandateId) || null : null;
    paymentToCustomer.set(`gc:${p.id}`, { customerId, subscriptionId: p.links?.subscription || null });
  }

  // Get all GC transactions for this user that need mapping or have no customer info
  const txns = await db.select().from(financeTransactions).where(and(
    eq(financeTransactions.userId, userId),
    eq(financeTransactions.provider, "gocardless"),
  ));

  let updated = 0, mapped = 0;
  for (const t of txns) {
    if (!t.providerTransactionId) continue;
    const link = paymentToCustomer.get(t.providerTransactionId);
    if (!link?.customerId) continue;
    const c = customerInfo.get(link.customerId);
    const customerName = c
      ? [c.given_name, c.family_name].filter(Boolean).join(" ").trim() || c.company_name || null
      : null;

    const updates: Record<string, any> = {};
    if (!t.providerCustomerId) updates.providerCustomerId = link.customerId;
    if (!t.providerSubscriptionId && link.subscriptionId) updates.providerSubscriptionId = link.subscriptionId;
    if (customerName && (t.vendor === "GoCardless" || !t.vendor)) {
      updates.vendor = customerName;
      const baseDesc = (t.description || "").replace(/ — .+$/, "");
      updates.description = `${baseDesc} — ${customerName}`;
    }
    if (Object.keys(updates).length > 0) {
      updates.updatedAt = new Date().toISOString();
      await db.update(financeTransactions).set(updates).where(eq(financeTransactions.id, t.id));
      updated++;
    }

    if (!t.studentId) {
      try {
        const ok = await tryAutoMapNewTransaction(
          userId, t.id, link.customerId, link.subscriptionId,
          c?.email || null, c?.phone_number || null,
        );
        if (ok) mapped++;
      } catch (e) {
        console.error("[backfillGC] auto-map error", t.id, e);
      }
    }
  }

  return { updated, mapped, total: txns.length };
}

async function syncGoCardlessSubscriptions(userId: string, headers: Record<string, string>): Promise<number> {
  type GCSub = {
    id: string; amount: number; currency: string;
    status: string; interval_unit: string; interval: number;
    start_date: string; end_date: string | null;
    upcoming_payments: { charge_date: string; amount: number }[];
    links: { customer: string; mandate: string };
  };

  let cursor: string | null = null;
  let synced = 0;

  do {
    const params: Record<string, string> = { limit: "500" };
    if (cursor) params["after"] = cursor;

    const res = await fetch(`https://api.gocardless.com/subscriptions?${new URLSearchParams(params)}`, { headers });
    if (!res.ok) break;

    const data = await res.json() as {
      subscriptions: GCSub[];
      meta: { cursors: { after: string | null } };
    };

    for (const sub of data.subscriptions) {
      const intervalMap: Record<string, string> = { weekly: "weekly", monthly: "monthly", yearly: "yearly" };
      const nextPayment = sub.upcoming_payments?.[0];

      await upsertSubscription(userId, {
        provider: "gocardless",
        providerSubscriptionId: sub.id,
        providerCustomerId: sub.links?.customer || null,
        status: sub.status === "active" ? "active" : sub.status === "cancelled" ? "cancelled" : sub.status,
        amountCents: sub.amount,
        currency: (sub.currency || "GBP").toUpperCase(),
        interval: intervalMap[sub.interval_unit] || "monthly",
        nextBillingDate: nextPayment?.charge_date || null,
        startDate: sub.start_date,
        cancelledAt: sub.status === "cancelled" ? sub.end_date : null,
      });
      synced++;
    }

    cursor = data.meta?.cursors?.after || null;
  } while (cursor);

  return synced;
}

export async function syncSumUpForSchool(userId: string): Promise<SyncResult> {
  const integration = await storage.getIntegration(userId, "sumup");
  if (!integration || !integration.isConfigured || !integration.apiKey) {
    return { synced: 0, skipped: 0, total: 0, error: "SumUp not configured" };
  }
  if (!integration.isEnabled) {
    return { synced: 0, skipped: 0, total: 0, error: "SumUp disabled" };
  }

  const conn = await getOrCreateConnection(userId, "sumup");
  const sumupHeaders = {
    "Authorization": `Bearer ${integration.apiKey}`,
    "Content-Type": "application/json",
  };

  type SumUpTxn = {
    id: string; transaction_code: string; amount: number;
    currency: string; timestamp: string; status: string;
    type: string; product_summary?: string; payment_type?: string;
  };

  const allTxns: SumUpTxn[] = [];
  let hasMore = true;
  let offset = 0;

  while (hasMore) {
    const params: Record<string, string> = {
      limit: "100", offset: String(offset),
      order: "descending", statuses: "SUCCESSFUL",
    };
    if (conn.lastSyncedAt) params["oldest_time"] = new Date(conn.lastSyncedAt).toISOString();

    const res = await fetch(`https://api.sumup.com/v0.1/me/transactions/history?${new URLSearchParams(params)}`, { headers: sumupHeaders });
    if (!res.ok) throw new Error(`SumUp API ${res.status}: ${await res.text()}`);

    const data = await res.json();
    const items = data.items || data || [];
    if (Array.isArray(items)) {
      allTxns.push(...items);
      hasMore = items.length >= 100;
      offset += 100;
    } else { hasMore = false; }
    if (allTxns.length > 5000) hasMore = false;
  }

  const category = await getOrCreateCategory(userId, "SumUp Payments");

  let synced = 0, skipped = 0;
  for (const txn of allTxns.filter(t => t.status === "SUCCESSFUL")) {
    const provTxnId = `sumup:${txn.transaction_code || txn.id}`;
    if (await isDuplicateTransaction(provTxnId)) { skipped++; continue; }

    const txDate = txn.timestamp ? txn.timestamp.split("T")[0] : new Date().toISOString().split("T")[0];
    const created = await storage.createFinanceTransaction(userId, {
      type: "income",
      categoryId: category.id,
      date: txDate,
      amountCents: Math.round(txn.amount * 100),
      description: txn.product_summary || txn.payment_type || "SumUp Payment",
      vendor: "SumUp",
      notes: provTxnId,
      provider: "sumup",
      providerTransactionId: provTxnId,
      status: "succeeded",
      currency: (txn.currency || "GBP").toUpperCase(),
      locationId: null,
      isRecurringInstance: 0,
      recurringRuleId: null,
    });
    if (created) {
      try { await categorizeAndSave(userId, created.id); } catch (e) { console.error("[financeSync] SumUp categorize error:", e); }
    }
    synced++;
  }

  await updateConnection(userId, "sumup", "OK", null);
  return { synced, skipped, total: allTxns.length };
}

async function getOrCreateConnection(userId: string, provider: string) {
  const [existing] = await db.select().from(paymentProviderConnections)
    .where(and(eq(paymentProviderConnections.userId, userId), eq(paymentProviderConnections.provider, provider)))
    .limit(1);
  if (existing) return existing;

  const [created] = await db.insert(paymentProviderConnections).values({
    userId, provider, isConnected: 1, syncStatus: "OK",
  }).returning();
  return created;
}

async function updateConnection(userId: string, provider: string, status: string, error: string | null) {
  const now = new Date().toISOString();
  await db.update(paymentProviderConnections)
    .set({ syncStatus: status, lastError: error, lastSyncedAt: now, updatedAt: now, isConnected: 1 })
    .where(and(eq(paymentProviderConnections.userId, userId), eq(paymentProviderConnections.provider, provider)));
}

async function upsertSubscription(userId: string, data: {
  provider: string; providerSubscriptionId: string; providerCustomerId: string | null;
  status: string; amountCents: number; currency: string; interval: string;
  nextBillingDate: string | null; startDate: string; cancelledAt: string | null;
}) {
  const now = new Date().toISOString();
  const [existing] = await db.select().from(subscriptions)
    .where(and(
      eq(subscriptions.userId, userId),
      eq(subscriptions.providerSubscriptionId, data.providerSubscriptionId)
    )).limit(1);

  if (existing) {
    await db.update(subscriptions)
      .set({
        status: data.status,
        amountCents: data.amountCents,
        currency: data.currency,
        interval: data.interval,
        nextBillingDate: data.nextBillingDate,
        cancelledAt: data.cancelledAt,
        updatedAt: now,
      })
      .where(eq(subscriptions.id, existing.id));
  } else {
    await db.insert(subscriptions).values({
      userId,
      provider: data.provider,
      providerSubscriptionId: data.providerSubscriptionId,
      providerCustomerId: data.providerCustomerId,
      status: data.status,
      amountCents: data.amountCents,
      currency: data.currency,
      interval: data.interval,
      nextBillingDate: data.nextBillingDate,
      startDate: data.startDate,
      cancelledAt: data.cancelledAt,
      needsMapping: 1,
    });
  }
}

export async function syncProviderForSchool(userId: string, provider: string): Promise<SyncResult> {
  try {
    switch (provider) {
      case "stripe": return await syncStripeForSchool(userId);
      case "gocardless": return await syncGoCardlessForSchool(userId);
      case "sumup": return await syncSumUpForSchool(userId);
      default: return { synced: 0, skipped: 0, total: 0, error: `Unknown provider: ${provider}` };
    }
  } catch (error: any) {
    console.error(`[financeSync] Error syncing ${provider} for ${userId}:`, error.message);
    await updateConnection(userId, provider, "ERROR", error.message || "Unknown error");
    return { synced: 0, skipped: 0, total: 0, error: error.message };
  }
}

export async function runScheduledSync() {
  try {
    const connections = await db.select().from(paymentProviderConnections)
      .where(eq(paymentProviderConnections.isConnected, 1));

    const now = Date.now();
    let synced = 0;

    for (const conn of connections) {
      const intervalMs = (conn.syncIntervalHours || 6) * 3600 * 1000;
      const lastSync = conn.lastSyncedAt ? new Date(conn.lastSyncedAt).getTime() : 0;

      if (now - lastSync >= intervalMs) {
        console.log(`[financeSync] Running scheduled sync for ${conn.provider} (school: ${conn.userId})`);
        const result = await syncProviderForSchool(conn.userId, conn.provider);
        console.log(`[financeSync] ${conn.provider} sync result: ${result.synced} synced, ${result.skipped} skipped`);
        synced++;
      }
    }

    return synced;
  } catch (error) {
    console.error("[financeSync] Scheduled sync error:", error);
    return 0;
  }
}

export async function computeMRR(userId: string) {
  const activeSubs = await db.select().from(subscriptions)
    .where(and(eq(subscriptions.userId, userId), eq(subscriptions.status, "active")));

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

  const today = new Date().toISOString().split("T")[0];
  const nextMonthEnd = new Date();
  nextMonthEnd.setMonth(nextMonthEnd.getMonth() + 1);
  const nextMonthEndDate = nextMonthEnd.toISOString().split("T")[0];

  const upcomingSubs = activeSubs.filter(s =>
    s.nextBillingDate && s.nextBillingDate >= today && s.nextBillingDate <= nextMonthEndDate
  );
  const projectedNextMonth = upcomingSubs.reduce((sum, s) => sum + s.amountCents, 0);

  const monthStart = new Date();
  monthStart.setDate(1);
  const monthStartDate = monthStart.toISOString().split("T")[0];

  const failedTxns = await db.select().from(financeTransactions)
    .where(and(
      eq(financeTransactions.userId, userId),
      eq(financeTransactions.status, "failed"),
      gte(financeTransactions.date, monthStartDate),
      lte(financeTransactions.date, today),
    ));

  return {
    mrrCents,
    activeSubscriptions: activeSubs.length,
    projectedNextMonthCents: projectedNextMonth || mrrCents,
    failedPaymentsCount: failedTxns.length,
    failedPaymentsCents: failedTxns.reduce((sum, t) => sum + t.amountCents, 0),
  };
}

export async function getProviderConnections(userId: string) {
  const existing = await db.select().from(paymentProviderConnections)
    .where(eq(paymentProviderConnections.userId, userId));

  const providers = ["stripe", "gocardless", "sumup"];
  for (const provider of providers) {
    if (!existing.find(c => c.provider === provider)) {
      const integration = await storage.getIntegration(userId, provider);
      if (integration && integration.isConfigured && integration.isEnabled) {
        const [created] = await db.insert(paymentProviderConnections).values({
          userId, provider, isConnected: 1, syncStatus: "OK",
        }).returning();
        existing.push(created);
      }
    }
  }

  return existing;
}

export async function getSubscriptionsForSchool(userId: string, filters?: { status?: string; needsMapping?: boolean }) {
  const conditions = [eq(subscriptions.userId, userId)];
  if (filters?.status) conditions.push(eq(subscriptions.status, filters.status));
  if (filters?.needsMapping) conditions.push(eq(subscriptions.needsMapping, 1));

  return db.select().from(subscriptions)
    .where(and(...conditions))
    .orderBy(subscriptions.updatedAt);
}

export async function mapSubscriptionToStudent(id: string, studentId: string) {
  const now = new Date().toISOString();
  await db.update(subscriptions)
    .set({ studentId, needsMapping: 0, updatedAt: now })
    .where(eq(subscriptions.id, id));
}

export { upsertSubscription };
