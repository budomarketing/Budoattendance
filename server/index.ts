import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { registerSchoolAppRoutes } from "./schoolAppRoutes";
import { serveStatic } from "./static";
import { createServer } from "http";
import { db, ensureUserOwnerIdColumn, ensureSchoolProfileTable } from "./db";
import { seedSystemPlaybooks } from "./oos/playbooks-seed";
import { startBackupScheduler } from "./backup-scheduler";
import { storage } from "./storage";

const app = express();
const httpServer = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  // Ensure database migrations are run
  await ensureUserOwnerIdColumn();
  await ensureSchoolProfileTable();
  
  // Seed system playbooks if not already present
  try {
    await seedSystemPlaybooks();
  } catch (error) {
    console.log("Note: Could not seed playbooks (table may not exist yet)");
  }
  
  // Seed subscription plans and features if not already present
  try {
    await storage.seedPlansAndFeatures();
  } catch (error) {
    console.log("Note: Could not seed plans (table may not exist yet)");
  }
  
  // Ensure instructor_portal feature is added to elite plan (migration for existing installs)
  try {
    await storage.ensureEliteFeature("instructor_portal");
    await storage.ensureEliteFeature("elite_bi");
  } catch (error) {
    console.log("Note: Could not ensure elite plan features");
  }

  // Ensure Network Owner plan exists
  try {
    await (storage as any).ensureNetworkOwnerPlan();
  } catch (error) {
    console.log("Note: Could not ensure Network Owner plan");
  }
  
  await registerRoutes(httpServer, app);
  registerSchoolAppRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    () => {
      log(`serving on port ${port}`);
      startBackupScheduler();
      
      // Start announcement scheduler - check every minute for scheduled announcements to publish
      const announcementSchedulerInterval = setInterval(async () => {
        try {
          const count = await storage.publishScheduledAnnouncements();
          if (count > 0) {
            log(`Published ${count} scheduled announcement(s)`, "scheduler");
          }
        } catch (error) {
          console.error("Announcement scheduler error:", error);
        }
      }, 60000); // Check every minute
      
      // Run immediately on startup as well
      storage.publishScheduledAnnouncements().then(count => {
        if (count > 0) {
          log(`Published ${count} scheduled announcement(s) on startup`, "scheduler");
        }
      }).catch(console.error);
      
      log("Announcement scheduler started", "scheduler");

      // Finance recurring transaction scheduler
      async function processRecurringFinance() {
        try {
          const today = new Date().toISOString().split('T')[0];
          const dueRules = await storage.getDueRecurringRules(today);
          let created = 0;
          for (const rule of dueRules) {
            try {
              const existing = await storage.getFinanceTransactions(rule.userId, {
                startDate: today,
                endDate: today,
              });
              const alreadyCreated = existing.some(
                t => t.recurringRuleId === rule.id && t.date === today
              );
              if (alreadyCreated) {
                let nextDate = new Date(rule.nextRunDate);
                switch (rule.frequency) {
                  case 'weekly': nextDate.setDate(nextDate.getDate() + 7); break;
                  case 'monthly':
                    nextDate.setMonth(nextDate.getMonth() + 1);
                    if (rule.dayOfMonth) nextDate.setDate(Math.min(rule.dayOfMonth, new Date(nextDate.getFullYear(), nextDate.getMonth() + 1, 0).getDate()));
                    break;
                  case 'quarterly':
                    nextDate.setMonth(nextDate.getMonth() + 3);
                    if (rule.dayOfMonth) nextDate.setDate(Math.min(rule.dayOfMonth, new Date(nextDate.getFullYear(), nextDate.getMonth() + 1, 0).getDate()));
                    break;
                  case 'yearly': nextDate.setFullYear(nextDate.getFullYear() + 1); break;
                }
                const nextRunDate = nextDate.toISOString().split('T')[0];
                await storage.updateFinanceRecurringRule(rule.userId, rule.id, { nextRunDate });
                continue;
              }

              await storage.createFinanceTransaction(rule.userId, {
                locationId: rule.locationId,
                type: rule.type,
                categoryId: rule.categoryId,
                date: today,
                amountCents: rule.amountCents,
                description: rule.description,
                vendor: rule.vendor,
                notes: rule.notes,
                isRecurringInstance: 1,
                recurringRuleId: rule.id,
              });

              let nextDate = new Date(rule.nextRunDate);
              switch (rule.frequency) {
                case 'weekly':
                  nextDate.setDate(nextDate.getDate() + 7);
                  break;
                case 'monthly':
                  nextDate.setMonth(nextDate.getMonth() + 1);
                  if (rule.dayOfMonth) nextDate.setDate(Math.min(rule.dayOfMonth, new Date(nextDate.getFullYear(), nextDate.getMonth() + 1, 0).getDate()));
                  break;
                case 'quarterly':
                  nextDate.setMonth(nextDate.getMonth() + 3);
                  if (rule.dayOfMonth) nextDate.setDate(Math.min(rule.dayOfMonth, new Date(nextDate.getFullYear(), nextDate.getMonth() + 1, 0).getDate()));
                  break;
                case 'yearly':
                  nextDate.setFullYear(nextDate.getFullYear() + 1);
                  break;
              }
              const nextRunDate = nextDate.toISOString().split('T')[0];

              if (rule.endDate && nextRunDate > rule.endDate) {
                await storage.deleteFinanceRecurringRule(rule.userId, rule.id);
              } else {
                await storage.updateFinanceRecurringRule(rule.userId, rule.id, { nextRunDate });
              }
              created++;
            } catch (ruleError) {
              console.error(`Failed to process recurring rule ${rule.id}:`, ruleError);
            }
          }
          if (created > 0) {
            log(`Created ${created} recurring finance transaction(s)`, "scheduler");
          }
        } catch (error) {
          console.error("Finance recurring scheduler error:", error);
        }
      }

      const financeRecurringInterval = setInterval(processRecurringFinance, 3600000);
      processRecurringFinance();
      log("Finance recurring scheduler started", "scheduler");

      const financeSyncInterval = setInterval(async () => {
        try {
          const { runScheduledSync } = await import("./financeSync");
          const count = await runScheduledSync();
          if (count > 0) log(`Finance sync completed: ${count} provider(s) synced`, "scheduler");
        } catch (e) { console.error("Finance sync scheduler error:", e); }
      }, 3600000);
      log("Finance provider sync scheduler started (checks every hour)", "scheduler");

      const now = new Date();
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      const msUntilMidnight = midnight.getTime() - now.getTime();
      setTimeout(async () => {
        try {
          const { runNightlyEliteSnapshots } = await import("./eliteFinanceMetrics");
          await runNightlyEliteSnapshots();
        } catch (e) { console.error("Elite BI nightly snapshot error:", e); }
        setInterval(async () => {
          try {
            const { runNightlyEliteSnapshots } = await import("./eliteFinanceMetrics");
            await runNightlyEliteSnapshots();
          } catch (e) { console.error("Elite BI nightly snapshot error:", e); }
        }, 24 * 60 * 60 * 1000);
      }, msUntilMidnight);
      log(`Elite BI nightly snapshots scheduled (next run in ${Math.round(msUntilMidnight / 60000)}m)`, "scheduler");

      const outboxWorkerInterval = setInterval(async () => {
        try {
          const { processOutboxQueue } = await import("./automationOutbox");
          await processOutboxQueue();
        } catch (e) { console.error("Outbox worker error:", e); }
      }, 60000);
      log("Automation outbox worker started (runs every 60s)", "scheduler");

      const escalationInterval = setInterval(async () => {
        try {
          const { runEscalationJob } = await import("./automationOutbox");
          const result = await runEscalationJob();
          if (result.escalated > 0 || result.tasksCreated > 0) {
            log(`Escalation job: ${result.escalated} escalated, ${result.tasksCreated} tasks created`, "scheduler");
          }
        } catch (e) { console.error("Escalation job error:", e); }
      }, 24 * 60 * 60 * 1000);
      setTimeout(async () => {
        try {
          const { runEscalationJob } = await import("./automationOutbox");
          const result = await runEscalationJob();
          if (result.escalated > 0 || result.tasksCreated > 0) {
            log(`Escalation startup: ${result.escalated} escalated, ${result.tasksCreated} tasks created`, "scheduler");
          }
        } catch (e) { console.error("Escalation startup error:", e); }
      }, 15000);
      log("Escalation job scheduled (runs daily + on startup)", "scheduler");

      const hqAlertInterval = setInterval(async () => {
        try {
          const { generateAlerts } = await import("./hqDashboard");
          const { franchiseGroups, franchiseMembers } = await import("@shared/schema");
          const { eq } = await import("drizzle-orm");
          const allGroups = await db.select().from(franchiseGroups).where(eq(franchiseGroups.isActive, 1));
          let totalAlerts = 0;
          for (const group of allGroups) {
            const members = await db.select().from(franchiseMembers).where(eq(franchiseMembers.franchiseGroupId, group.id));
            const activeMembers = members.filter(m => m.status === "active" && m.schoolUserId);
            if (activeMembers.length === 0) continue;
            const schoolUserIds = activeMembers.map(m => m.schoolUserId!);
            const schoolNames: Record<string, string> = {};
            for (const m of activeMembers) {
              if (m.schoolUserId) schoolNames[m.schoolUserId] = m.schoolName || m.inviteEmail;
            }
            const count = await generateAlerts(group.id, schoolUserIds, schoolNames);
            totalAlerts += count;
          }
          if (totalAlerts > 0) {
            log(`HQ alert generation: ${totalAlerts} new alerts across ${allGroups.length} group(s)`, "scheduler");
          }
        } catch (e) { console.error("HQ alert scheduler error:", e); }
      }, 24 * 60 * 60 * 1000);
      setTimeout(async () => {
        try {
          const { generateAlerts } = await import("./hqDashboard");
          const { franchiseGroups, franchiseMembers } = await import("@shared/schema");
          const { eq } = await import("drizzle-orm");
          const allGroups = await db.select().from(franchiseGroups).where(eq(franchiseGroups.isActive, 1));
          let totalAlerts = 0;
          for (const group of allGroups) {
            const members = await db.select().from(franchiseMembers).where(eq(franchiseMembers.franchiseGroupId, group.id));
            const activeMembers = members.filter(m => m.status === "active" && m.schoolUserId);
            if (activeMembers.length === 0) continue;
            const schoolUserIds = activeMembers.map(m => m.schoolUserId!);
            const schoolNames: Record<string, string> = {};
            for (const m of activeMembers) {
              if (m.schoolUserId) schoolNames[m.schoolUserId] = m.schoolName || m.inviteEmail;
            }
            const count = await generateAlerts(group.id, schoolUserIds, schoolNames);
            totalAlerts += count;
          }
          if (totalAlerts > 0) {
            log(`HQ alert startup: ${totalAlerts} new alerts generated`, "scheduler");
          }
        } catch (e) { console.error("HQ alert startup error:", e); }
      }, 20000);
      log("HQ alert generation scheduled (runs daily + on startup)", "scheduler");
    },
  );

  setTimeout(async () => {
    try {
      const { backfillAllSchools } = await import("./transactionCategorizer");
      const count = await backfillAllSchools();
      if (count > 0) log(`Auto-categorised ${count} transactions across all schools`, "categorizer");
    } catch (e) { console.error("[categorizer] Backfill error:", e); }
  }, 10000);

  setInterval(async () => {
    try {
      const { cleanupOldWebhookLogs } = await import("./ghlAppointmentWebhook");
      await cleanupOldWebhookLogs(30);
    } catch (e) { console.error("[webhook-logs] Cleanup error:", e); }
  }, 24 * 60 * 60 * 1000);
})();
