import { db } from "../server/db";
import { eq } from "drizzle-orm";
import { aiSettings } from "@shared/schema";
import { completeSetup, RECOMMENDED_DEFAULTS } from "../server/aiSetupWizard";

const OWNER = "52164808";
const log = (...a: any[]) => console.log("[rerun]", ...a);

async function snap() { const [r] = await db.select().from(aiSettings).where(eq(aiSettings.userId, OWNER)); return r; }

async function run() {
  log("=== Phase 21 Re-run safety regression ===");

  // Arm unsafe flags
  await db.update(aiSettings).set({
    allowLiveWebhookSending: 1,
    autopilotEnabled: 1,
    autopilotMode: "limited",
  }).where(eq(aiSettings.userId, OWNER));
  const armed = await snap();
  log("Armed (unsafe ON):", { live: armed?.allowLiveWebhookSending, ap: armed?.autopilotEnabled, mode: armed?.autopilotMode });
  if (armed?.allowLiveWebhookSending !== 1 || armed?.autopilotEnabled !== 1) { console.error("[FAIL] arm failed"); process.exit(1); }

  // Re-complete setup with hostile injection
  log("\nRe-running completeSetup with hostile injection (live=1, ap=1, mode=limited)...");
  await completeSetup({
    ownerUserId: OWNER, userId: OWNER,
    choices: { ...RECOMMENDED_DEFAULTS, allowLiveWebhookSending: 1, autopilotEnabled: 1, autopilotMode: "limited" } as any,
  });

  const after = await snap();
  log("After re-complete:", {
    setupCompleted: after?.setupCompleted,
    live: after?.allowLiveWebhookSending,
    ap: after?.autopilotEnabled,
    mode: after?.autopilotMode,
    dryRun: after?.dryRunEnabled,
  });

  const pass = after?.allowLiveWebhookSending === 0 && after?.autopilotEnabled === 0 && after?.autopilotMode === "disabled" && after?.dryRunEnabled === 1;
  console.log(pass ? "[ OK ] Re-run forced unsafe flags back OFF (regression proven)" : "[FAIL] Re-run did not force unsafe flags off");
  process.exit(pass ? 0 : 1);
}
run().catch((e) => { console.error(e); process.exit(1); });
