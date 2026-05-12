import { db } from "../server/db";
import { eq, and, desc, sql } from "drizzle-orm";
import { aiSettings, aiActivityLog, aiSchoolPreferences } from "@shared/schema";
import {
  getSetupStatus,
  generateDryRunPreview,
  completeSetup,
  RECOMMENDED_DEFAULTS,
} from "../server/aiSetupWizard";

const OWNER = "52164808";
const USER = "52164808";
const log = (...a: any[]) => console.log("[test]", ...a);
const fail = (msg: string) => { console.error("[FAIL]", msg); process.exitCode = 1; };
const ok = (msg: string) => console.log("[ OK ]", msg);

async function snapshotSettings() {
  const [r] = await db.select().from(aiSettings).where(eq(aiSettings.userId, OWNER));
  return r;
}

async function run() {
  log("=== Phase 21 Setup Wizard — End-to-end test ===");
  log("Owner:", OWNER);

  // 1) Status before
  log("\n--- 1. getSetupStatus (initial) ---");
  const before = await getSetupStatus(OWNER);
  log("setupCompleted:", before.setupCompleted, "completedAt:", before.setupCompletedAt);
  log("recommendedDefaults:", JSON.stringify(before.recommendedDefaults, null, 2));

  // 2) Dry run with recommended defaults
  log("\n--- 2. generateDryRunPreview (recommended) ---");
  const preview = await generateDryRunPreview(OWNER, RECOMMENDED_DEFAULTS);
  log("totals:", preview.totals);
  log("wouldFlag:", preview.wouldFlag);
  log("chosenThresholds:", preview.chosenThresholds);
  log("note:", preview.note);
  if (preview.wouldFlag.studentsAtRisk !== 0) fail("attendanceRiskAlerts default off should produce 0 atRisk"); else ok("attendanceRiskAlerts off → 0 (default safe)");
  if (preview.wouldFlag.paymentRiskAlerts !== 0) fail("paymentRiskAlerts default off should produce 0"); else ok("paymentRiskAlerts off → 0 (default safe)");

  // Confirm dry-run is read-only by snapshotting activity log count
  const r = await db.execute(sql`SELECT COUNT(*)::int AS count FROM ai_activity_log WHERE user_id = ${OWNER}`);
  log("activity log rows before complete:", (r as any).rows?.[0]?.count ?? (r as any)[0]?.count);

  // 3) Dry run with PROACTIVE / more_active to see counts shift
  log("\n--- 3. generateDryRunPreview (proactive + more_active + attendance on) ---");
  const preview2 = await generateDryRunPreview(OWNER, {
    ...RECOMMENDED_DEFAULTS,
    safetyLevel: "proactive",
    thresholdPreset: "more_active",
    allowedSuggestions: { ...RECOMMENDED_DEFAULTS.allowedSuggestions, attendanceRiskAlerts: true, paymentRiskAlerts: true },
  });
  log("wouldFlag:", preview2.wouldFlag);
  log("chosenThresholds:", preview2.chosenThresholds);
  if (Object.values(preview2.chosenThresholds).some((v: any) => v < 50)) fail("threshold below 50!"); else ok("all thresholds ≥ 50");

  // 4) validateChoices rejects invalid input
  log("\n--- 4. validateChoices (should reject) ---");
  for (const bad of [
    { mode: "evil" }, { safetyLevel: "yolo" }, { thresholdPreset: "max" }, { messageTone: "rude" },
  ] as any[]) {
    try {
      await generateDryRunPreview(OWNER, { ...RECOMMENDED_DEFAULTS, ...bad });
      fail(`accepted invalid: ${JSON.stringify(bad)}`);
    } catch (e: any) {
      ok(`rejected ${JSON.stringify(bad)}: ${e.message}`);
    }
  }

  // 5) Pre-set unsafe flags ON to prove completeSetup forces them OFF
  log("\n--- 5. Pre-arming unsafe flags (autopilot ON, webhooks ON) ---");
  await db.update(aiSettings).set({
    allowLiveWebhookSending: 1,
    autopilotEnabled: 1,
    autopilotMode: "limited",
  }).where(eq(aiSettings.userId, OWNER));
  const armed = await snapshotSettings();
  log("armed:", { live: armed?.allowLiveWebhookSending, ap: armed?.autopilotEnabled, mode: armed?.autopilotMode });
  if (armed?.allowLiveWebhookSending !== 1 || armed?.autopilotEnabled !== 1) fail("could not arm unsafe flags");

  // 6) completeSetup — must force unsafe flags back OFF
  log("\n--- 6. completeSetup (with attempt to inject unsafe flags) ---");
  const choices: any = {
    mode: "watch",
    safetyLevel: "balanced",
    messageTone: "friendly_supportive",
    thresholdPreset: "balanced",
    allowedSuggestions: {
      internalInstructorTasks: true,
      celebrationMessages: true,
      gradingReadinessReminders: true,
      missedClassCheckIns: true,
      attendanceRiskAlerts: false,
      parentProgressUpdates: false,
      upgradeOpportunityAlerts: false,
      paymentRiskAlerts: false,
    },
    // Hostile injection attempt:
    allowLiveWebhookSending: 1,
    autopilotEnabled: 1,
    autopilotMode: "limited",
  };
  const result = await completeSetup({ ownerUserId: OWNER, userId: USER, choices });
  log("completeSetup result:", result);

  const after = await snapshotSettings();
  log("after settings: setupCompleted=", after?.setupCompleted, "completedAt=", after?.setupCompletedAt, "completedBy=", after?.setupCompletedBy);
  log("           mode=", after?.mode, "safetyLevel=", after?.safetyLevel, "messageTone=", after?.messageTone);
  log("           thresholds: attRisk=", after?.attendanceRiskThreshold, "missed=", after?.missedClassThreshold, "grading=", after?.gradingReadinessThreshold);
  log("           SAFETY: allowLiveWebhookSending=", after?.allowLiveWebhookSending, "autopilotEnabled=", after?.autopilotEnabled, "autopilotMode=", after?.autopilotMode, "dryRun=", after?.dryRunEnabled);

  if (after?.allowLiveWebhookSending !== 0) fail("allowLiveWebhookSending NOT forced to 0!"); else ok("allowLiveWebhookSending forced to 0");
  if (after?.autopilotEnabled !== 0) fail("autopilotEnabled NOT forced to 0!"); else ok("autopilotEnabled forced to 0");
  if (after?.autopilotMode !== "disabled") fail("autopilotMode NOT forced to disabled!"); else ok("autopilotMode forced to disabled");
  if (after?.dryRunEnabled !== 1) fail("dryRunEnabled NOT forced to 1!"); else ok("dryRunEnabled forced to 1");
  if (after?.setupCompleted !== 1) fail("setupCompleted NOT set"); else ok("setupCompleted = 1");
  if (!after?.setupCompletedAt) fail("setupCompletedAt empty"); else ok("setupCompletedAt set: " + after.setupCompletedAt);
  if (after?.setupCompletedBy !== USER) fail("setupCompletedBy mismatch"); else ok("setupCompletedBy = " + USER);

  // 7) Activity log
  log("\n--- 7. Activity log entry ---");
  const logs = await db.select().from(aiActivityLog).where(and(eq(aiActivityLog.userId, OWNER), eq(aiActivityLog.action, "ai_setup_completed"))).orderBy(desc(aiActivityLog.createdAt)).limit(1);
  if (!logs[0]) fail("no ai_setup_completed activity log written"); else {
    ok("ai_setup_completed log written");
    log("  details:", logs[0].details);
  }

  // 8) Preferences mirror
  log("\n--- 8. ai_school_preferences mirror ---");
  const [prefs] = await db.select().from(aiSchoolPreferences).where(eq(aiSchoolPreferences.schoolId, OWNER));
  if (!prefs) log("  (no preferences row — OK, mirror is best-effort)"); else {
    log("  preferredMessageTone:", prefs.preferredMessageTone);
    log("  sensitivityLevel:", prefs.sensitivityLevel);
    if (prefs.preferredMessageTone === "friendly_supportive") ok("tone mirrored to preferences");
    if (prefs.sensitivityLevel === "balanced") ok("sensitivity mirrored to preferences");
  }

  // 9) Status after
  log("\n--- 9. getSetupStatus (after) ---");
  const finalStatus = await getSetupStatus(OWNER);
  log("setupCompleted:", finalStatus.setupCompleted, "completedAt:", finalStatus.setupCompletedAt);

  log("\n=== Test complete ===");
  process.exit(process.exitCode || 0);
}

run().catch((e) => { console.error("FATAL", e); process.exit(1); });
