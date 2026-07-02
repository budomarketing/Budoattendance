import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

export const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 30000,
  max: 10,
});

pool.on('error', (err) => {
  console.error('Unexpected database pool error:', err.message);
});

export const db = drizzle(pool, { schema });

export async function ensureSchoolProfileTable(): Promise<void> {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS school_profile (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        school_name TEXT NOT NULL DEFAULT 'Budo Attendance Academy',
        contact_email TEXT NOT NULL DEFAULT 'contact@budoattendance.com',
        currency TEXT NOT NULL DEFAULT 'USD'
      )
    `);
    console.log("School profile table ensured");
    await pool.query(`ALTER TABLE school_profile ADD COLUMN IF NOT EXISTS smtp_email TEXT`);
    await pool.query(`ALTER TABLE school_profile ADD COLUMN IF NOT EXISTS smtp_password TEXT`);
    await pool.query(`ALTER TABLE class_plans ADD COLUMN IF NOT EXISTS pushed_at TEXT`);
    await pool.query(`ALTER TABLE class_plans ADD COLUMN IF NOT EXISTS pushed_by VARCHAR`);
    await pool.query(`ALTER TABLE class_plans ADD COLUMN IF NOT EXISTS sections TEXT`);
    await pool.query(`ALTER TABLE ghl_integrations ADD COLUMN IF NOT EXISTS student_sync_tags TEXT`);
    await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS ghl_contact_id TEXT`);
    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS students_user_ghl_contact_uniq ON students (user_id, ghl_contact_id) WHERE ghl_contact_id IS NOT NULL`);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS cash_payments (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id VARCHAR NOT NULL,
        student_id VARCHAR NOT NULL,
        amount_cents INTEGER NOT NULL,
        currency TEXT NOT NULL DEFAULT 'GBP',
        due_date TEXT NOT NULL,
        paid_date TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        notes TEXT,
        created_at TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        updated_at TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      )
    `);
    await pool.query(`CREATE INDEX IF NOT EXISTS cash_payments_user_id_idx ON cash_payments(user_id)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS cash_payments_student_id_idx ON cash_payments(student_id)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS cash_payments_status_idx ON cash_payments(status)`);
    console.log("Cash payments table ensured");

    // Phase 8 — AI message personalisation columns
    await pool.query(`ALTER TABLE ai_settings ADD COLUMN IF NOT EXISTS message_tone TEXT NOT NULL DEFAULT 'friendly_supportive'`);
    await pool.query(`ALTER TABLE ai_action_suggestions ADD COLUMN IF NOT EXISTS message_tone TEXT`);
    await pool.query(`ALTER TABLE ai_action_suggestions ADD COLUMN IF NOT EXISTS message_channel TEXT`);
    await pool.query(`ALTER TABLE ai_action_suggestions ADD COLUMN IF NOT EXISTS ai_generated_message TEXT`);
    await pool.query(`ALTER TABLE ai_action_suggestions ADD COLUMN IF NOT EXISTS edited_message TEXT`);
    await pool.query(`ALTER TABLE ai_action_suggestions ADD COLUMN IF NOT EXISTS final_message TEXT`);
    await pool.query(`ALTER TABLE ai_action_suggestions ADD COLUMN IF NOT EXISTS message_status TEXT NOT NULL DEFAULT 'draft'`);
    await pool.query(`ALTER TABLE ai_action_suggestions ADD COLUMN IF NOT EXISTS message_explanation TEXT`);
    await pool.query(`ALTER TABLE ai_action_suggestions ADD COLUMN IF NOT EXISTS message_generator TEXT`);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_message_versions (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        school_id VARCHAR NOT NULL,
        student_id VARCHAR,
        action_suggestion_id VARCHAR NOT NULL,
        insight_id VARCHAR,
        message_channel TEXT,
        message_tone TEXT,
        message_body TEXT NOT NULL,
        message_explanation TEXT,
        version_number INTEGER NOT NULL DEFAULT 1,
        generated_by TEXT NOT NULL DEFAULT 'ai',
        generator TEXT,
        created_by VARCHAR,
        created_at TEXT DEFAULT now()
      )
    `);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_message_versions_school_idx ON ai_message_versions(school_id)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_message_versions_suggestion_idx ON ai_message_versions(action_suggestion_id)`);

    // Phase 9 — AI Daily Briefings
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_daily_briefings (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        school_id VARCHAR NOT NULL,
        briefing_date TEXT NOT NULL,
        total_students_checked INTEGER NOT NULL DEFAULT 0,
        red_risk_count INTEGER NOT NULL DEFAULT 0,
        amber_risk_count INTEGER NOT NULL DEFAULT 0,
        green_count INTEGER NOT NULL DEFAULT 0,
        missed_class_warnings INTEGER NOT NULL DEFAULT 0,
        attendance_risk_alerts INTEGER NOT NULL DEFAULT 0,
        upgrade_opportunities INTEGER NOT NULL DEFAULT 0,
        grading_ready_students INTEGER NOT NULL DEFAULT 0,
        celebration_moments INTEGER NOT NULL DEFAULT 0,
        payment_risk_alerts INTEGER NOT NULL DEFAULT 0,
        parent_engagement_alerts INTEGER NOT NULL DEFAULT 0,
        automation_events_awaiting INTEGER NOT NULL DEFAULT 0,
        failed_events_count INTEGER NOT NULL DEFAULT 0,
        suggestions_awaiting_approval INTEGER NOT NULL DEFAULT 0,
        summary_text TEXT,
        summary_generator TEXT NOT NULL DEFAULT 'template',
        top_priorities_json TEXT,
        recommended_actions_json TEXT,
        mode TEXT NOT NULL DEFAULT 'watch',
        generated_by VARCHAR,
        created_at TEXT DEFAULT now(),
        updated_at TEXT DEFAULT now(),
        CONSTRAINT ai_daily_briefings_unique_per_day UNIQUE (school_id, briefing_date)
      )
    `);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_daily_briefings_school_idx ON ai_daily_briefings(school_id)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_daily_briefings_date_idx ON ai_daily_briefings(briefing_date)`);
    console.log("AI Pulse phase 8/9 tables ensured");

    // Phase 10 — AI Student Timeline Events
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_student_timeline_events (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        school_id VARCHAR NOT NULL,
        student_id VARCHAR NOT NULL,
        event_type TEXT NOT NULL,
        event_title TEXT NOT NULL,
        event_description TEXT,
        related_insight_id VARCHAR,
        related_action_suggestion_id VARCHAR,
        related_automation_event_id VARCHAR,
        related_task_id VARCHAR,
        related_score_id VARCHAR,
        priority TEXT NOT NULL DEFAULT 'medium',
        visibility TEXT NOT NULL DEFAULT 'owner',
        source TEXT NOT NULL DEFAULT 'auto',
        created_by VARCHAR,
        event_date TEXT NOT NULL DEFAULT now(),
        created_at TEXT DEFAULT now()
      )
    `);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_student_timeline_school_idx ON ai_student_timeline_events(school_id)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_student_timeline_student_idx ON ai_student_timeline_events(student_id)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_student_timeline_date_idx ON ai_student_timeline_events(event_date)`);
    console.log("AI Pulse phase 10 tables ensured");

    // Phase 11 — AI Outcome Tracking & Learning
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_outcome_tracking (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        school_id VARCHAR NOT NULL,
        student_id VARCHAR NOT NULL,
        insight_id VARCHAR,
        action_suggestion_id VARCHAR,
        automation_event_id VARCHAR,
        outcome_type TEXT NOT NULL,
        outcome_score INTEGER NOT NULL DEFAULT 0,
        outcome_summary TEXT,
        insight_type TEXT,
        action_type TEXT,
        message_tone TEXT,
        measured_from_date TEXT,
        measured_to_date TEXT,
        measured_by TEXT NOT NULL DEFAULT 'system',
        created_at TEXT DEFAULT now(),
        updated_at TEXT DEFAULT now(),
        CONSTRAINT ai_outcome_unique_per_suggestion UNIQUE (school_id, action_suggestion_id)
      )
    `);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_outcome_school_idx ON ai_outcome_tracking(school_id)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_outcome_student_idx ON ai_outcome_tracking(student_id)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_outcome_type_idx ON ai_outcome_tracking(outcome_type)`);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_learning_metrics (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        school_id VARCHAR NOT NULL,
        event_type TEXT,
        action_type TEXT,
        message_tone TEXT,
        total_attempts INTEGER NOT NULL DEFAULT 0,
        successful_outcomes INTEGER NOT NULL DEFAULT 0,
        failed_outcomes INTEGER NOT NULL DEFAULT 0,
        average_outcome_score INTEGER NOT NULL DEFAULT 0,
        last_calculated_at TEXT,
        created_at TEXT DEFAULT now(),
        updated_at TEXT DEFAULT now()
      )
    `);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_learning_metrics_school_idx ON ai_learning_metrics(school_id)`);
    console.log("AI Pulse phase 11 tables ensured");

    // Phase 12 — Instructor Command Centre notes
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_instructor_notes (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        school_id VARCHAR NOT NULL,
        student_id VARCHAR NOT NULL,
        instructor_id VARCHAR NOT NULL,
        note_type TEXT NOT NULL,
        note_body TEXT,
        visibility TEXT NOT NULL DEFAULT 'instructor',
        related_insight_id VARCHAR,
        related_task_id VARCHAR,
        created_at TEXT DEFAULT now(),
        updated_at TEXT DEFAULT now()
      )
    `);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_instructor_notes_school_idx ON ai_instructor_notes(school_id)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_instructor_notes_student_idx ON ai_instructor_notes(student_id)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_instructor_notes_instructor_idx ON ai_instructor_notes(instructor_id)`);
    console.log("AI Pulse phase 12 tables ensured");

    // Phase 13 — Parent Engagement Intelligence
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_parent_engagement_profiles (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        school_id VARCHAR NOT NULL,
        parent_id VARCHAR NOT NULL,
        primary_student_id VARCHAR,
        engagement_score INTEGER NOT NULL DEFAULT 0,
        communication_score INTEGER NOT NULL DEFAULT 0,
        attendance_support_score INTEGER NOT NULL DEFAULT 0,
        positivity_score INTEGER NOT NULL DEFAULT 0,
        responsiveness_score INTEGER NOT NULL DEFAULT 0,
        engagement_level TEXT NOT NULL DEFAULT 'medium',
        summary TEXT,
        last_interaction_date TEXT,
        created_at TEXT DEFAULT now(),
        updated_at TEXT DEFAULT now()
      )
    `);
    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS ai_parent_engagement_unique ON ai_parent_engagement_profiles(school_id, parent_id)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_parent_engagement_school_idx ON ai_parent_engagement_profiles(school_id)`);
    console.log("AI Pulse phase 13 tables ensured");

    // Phase 14 — Retention Analytics snapshot cache
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_analytics_snapshots (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        school_id VARCHAR NOT NULL,
        snapshot_key TEXT NOT NULL DEFAULT 'dashboard',
        payload TEXT NOT NULL,
        computed_at TEXT DEFAULT now()
      )
    `);
    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS ai_analytics_snapshot_unique ON ai_analytics_snapshots(school_id, snapshot_key)`);
    console.log("AI Pulse phase 14 tables ensured");

    // Phase 15 — Network Intelligence
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_school_health_scores (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        school_id VARCHAR NOT NULL,
        network_id VARCHAR NOT NULL,
        health_score INTEGER NOT NULL DEFAULT 100,
        health_status TEXT NOT NULL DEFAULT 'healthy',
        red_risk_count INTEGER NOT NULL DEFAULT 0,
        amber_risk_count INTEGER NOT NULL DEFAULT 0,
        retention_rate INTEGER NOT NULL DEFAULT 0,
        recovery_rate INTEGER NOT NULL DEFAULT 0,
        upgrade_conversion_rate INTEGER NOT NULL DEFAULT 0,
        open_recommendations_count INTEGER NOT NULL DEFAULT 0,
        summary TEXT,
        calculated_at TEXT DEFAULT now(),
        created_at TEXT DEFAULT now(),
        updated_at TEXT DEFAULT now()
      )
    `);
    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS ai_school_health_unique ON ai_school_health_scores(network_id, school_id)`);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_network_alerts (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        network_id VARCHAR NOT NULL,
        school_id VARCHAR NOT NULL,
        alert_type TEXT NOT NULL,
        priority TEXT NOT NULL DEFAULT 'medium',
        title TEXT NOT NULL,
        description TEXT,
        recommended_action TEXT,
        status TEXT NOT NULL DEFAULT 'new',
        created_at TEXT DEFAULT now(),
        updated_at TEXT DEFAULT now()
      )
    `);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_network_alerts_network_idx ON ai_network_alerts(network_id, status)`);
    // Race-safe dedup: at most one open alert per (network, school, type)
    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS ai_network_alerts_open_unique ON ai_network_alerts(network_id, school_id, alert_type) WHERE status <> 'resolved'`);
    console.log("AI Pulse phase 15 tables ensured");

    // Phase 16 — Predictive Intelligence
    await pool.query(`ALTER TABLE ai_settings ADD COLUMN IF NOT EXISTS enable_predictive_engine INTEGER NOT NULL DEFAULT 1`);
    await pool.query(`ALTER TABLE ai_settings ADD COLUMN IF NOT EXISTS prediction_sensitivity TEXT NOT NULL DEFAULT 'balanced'`);
    await pool.query(`ALTER TABLE ai_settings ADD COLUMN IF NOT EXISTS minimum_prediction_probability INTEGER NOT NULL DEFAULT 65`);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_student_predictions (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        school_id VARCHAR NOT NULL,
        student_id VARCHAR NOT NULL,
        prediction_type TEXT NOT NULL,
        probability_score INTEGER NOT NULL DEFAULT 0,
        confidence_level TEXT NOT NULL DEFAULT 'low',
        prediction_summary TEXT NOT NULL,
        key_factors_json TEXT,
        recommended_next_action TEXT,
        prediction_window_days INTEGER NOT NULL DEFAULT 30,
        status TEXT NOT NULL DEFAULT 'active',
        expires_at TEXT,
        created_insight_id VARCHAR,
        generated_by TEXT NOT NULL DEFAULT 'template',
        created_at TEXT DEFAULT now(),
        updated_at TEXT DEFAULT now()
      )
    `);
    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS ai_predictions_unique_open ON ai_student_predictions(school_id, student_id, prediction_type, status)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_predictions_status_idx ON ai_student_predictions(school_id, status, prediction_type)`);
    console.log("AI Pulse phase 16 tables ensured");

    // Phase 17 — Autopilot Readiness
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_autopilot_readiness (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        school_id VARCHAR NOT NULL UNIQUE,
        readiness_score INTEGER NOT NULL DEFAULT 0,
        readiness_level TEXT NOT NULL DEFAULT 'testing',
        approved_actions_count INTEGER NOT NULL DEFAULT 0,
        edited_actions_count INTEGER NOT NULL DEFAULT 0,
        rejected_actions_count INTEGER NOT NULL DEFAULT 0,
        successful_outcomes_count INTEGER NOT NULL DEFAULT 0,
        failed_outcomes_count INTEGER NOT NULL DEFAULT 0,
        average_confidence_score INTEGER NOT NULL DEFAULT 0,
        automation_error_count INTEGER NOT NULL DEFAULT 0,
        webhook_success_rate INTEGER NOT NULL DEFAULT 0,
        owner_trust_score INTEGER NOT NULL DEFAULT 0,
        recommended_next_step TEXT,
        summary TEXT,
        what_working_json TEXT,
        what_needs_improvement_json TEXT,
        generated_by TEXT NOT NULL DEFAULT 'template',
        calculated_at TEXT DEFAULT now(),
        created_at TEXT DEFAULT now(),
        updated_at TEXT DEFAULT now()
      )
    `);
    console.log("AI Pulse phase 17 tables ensured");

    // Phase 18 — Controlled Limited Autopilot
    await pool.query(`ALTER TABLE ai_settings ADD COLUMN IF NOT EXISTS autopilot_enabled INTEGER NOT NULL DEFAULT 0`);
    await pool.query(`ALTER TABLE ai_settings ADD COLUMN IF NOT EXISTS autopilot_mode TEXT NOT NULL DEFAULT 'disabled'`);
    await pool.query(`ALTER TABLE ai_settings ADD COLUMN IF NOT EXISTS autopilot_minimum_confidence INTEGER NOT NULL DEFAULT 85`);
    await pool.query(`ALTER TABLE ai_settings ADD COLUMN IF NOT EXISTS autopilot_allowed_event_types_json TEXT`);
    await pool.query(`ALTER TABLE ai_settings ADD COLUMN IF NOT EXISTS autopilot_require_outcome_tracking INTEGER NOT NULL DEFAULT 1`);
    await pool.query(`ALTER TABLE ai_settings ADD COLUMN IF NOT EXISTS autopilot_daily_send_limit INTEGER NOT NULL DEFAULT 5`);
    await pool.query(`ALTER TABLE ai_settings ADD COLUMN IF NOT EXISTS autopilot_pause_on_failures INTEGER NOT NULL DEFAULT 1`);
    await pool.query(`ALTER TABLE ai_settings ADD COLUMN IF NOT EXISTS autopilot_failure_threshold INTEGER NOT NULL DEFAULT 3`);
    await pool.query(`ALTER TABLE ai_settings ADD COLUMN IF NOT EXISTS autopilot_require_manual_review_for_high_priority INTEGER NOT NULL DEFAULT 1`);
    await pool.query(`ALTER TABLE ai_settings ADD COLUMN IF NOT EXISTS autopilot_paused INTEGER NOT NULL DEFAULT 0`);
    await pool.query(`ALTER TABLE ai_settings ADD COLUMN IF NOT EXISTS autopilot_paused_reason TEXT`);
    await pool.query(`ALTER TABLE ai_settings ADD COLUMN IF NOT EXISTS autopilot_paused_at TEXT`);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_autopilot_logs (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        school_id VARCHAR NOT NULL,
        automation_event_id VARCHAR,
        student_id VARCHAR,
        event_type TEXT NOT NULL,
        autopilot_decision TEXT NOT NULL,
        reason TEXT,
        confidence_score INTEGER NOT NULL DEFAULT 0,
        readiness_level TEXT,
        webhook_sent INTEGER NOT NULL DEFAULT 0,
        decided_by TEXT NOT NULL DEFAULT 'autopilot',
        created_at TEXT DEFAULT now()
      )
    `);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_autopilot_logs_school_idx ON ai_autopilot_logs(school_id, created_at)`);
    console.log("AI Pulse phase 18 tables ensured");

    // Phase 19 — AI Quality Control & Safety Review Centre
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_quality_reviews (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        school_id VARCHAR NOT NULL,
        student_id VARCHAR,
        related_insight_id VARCHAR,
        related_action_suggestion_id VARCHAR,
        related_message_version_id VARCHAR,
        related_automation_event_id VARCHAR,
        review_type TEXT NOT NULL,
        rating TEXT,
        issue_category TEXT,
        owner_feedback TEXT,
        improvement_suggestion TEXT,
        reviewed_by VARCHAR,
        reviewed_at TEXT,
        created_at TEXT DEFAULT now(),
        updated_at TEXT DEFAULT now()
      )
    `);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_quality_reviews_school_idx ON ai_quality_reviews(school_id, created_at)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_quality_reviews_type_idx ON ai_quality_reviews(school_id, review_type)`);
    console.log("AI Pulse phase 19 tables ensured");

    // Phase 20 — AI Training & School Preference System
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_school_preferences (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        school_id VARCHAR NOT NULL UNIQUE,
        preferred_message_tone TEXT DEFAULT 'friendly_supportive',
        preferred_follow_up_style TEXT DEFAULT 'balanced',
        preferred_parent_language_style TEXT DEFAULT 'warm_family_focused',
        preferred_student_language_style TEXT DEFAULT 'encouraging',
        avoid_phrases_json TEXT,
        preferred_phrases_json TEXT,
        preferred_call_to_action_style TEXT DEFAULT 'reassurance_first',
        sensitivity_level TEXT DEFAULT 'balanced',
        owner_notes TEXT,
        school_style_summary TEXT,
        created_at TEXT DEFAULT now(),
        updated_at TEXT DEFAULT now()
      )
    `);
    await pool.query(`ALTER TABLE ai_school_preferences ADD COLUMN IF NOT EXISTS school_style_summary TEXT`);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_message_training_examples (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        school_id VARCHAR NOT NULL,
        original_message TEXT NOT NULL,
        edited_message TEXT NOT NULL,
        insight_type TEXT,
        action_type TEXT,
        message_tone TEXT,
        channel TEXT,
        training_summary TEXT,
        created_by VARCHAR,
        created_at TEXT DEFAULT now()
      )
    `);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_msg_training_school_idx ON ai_message_training_examples(school_id, created_at)`);
    console.log("AI Pulse phase 20 tables ensured");

    // Phase 21 — AI Setup Wizard
    await pool.query(`ALTER TABLE ai_settings ADD COLUMN IF NOT EXISTS setup_completed INTEGER NOT NULL DEFAULT 0`);
    await pool.query(`ALTER TABLE ai_settings ADD COLUMN IF NOT EXISTS setup_completed_at TEXT`);
    await pool.query(`ALTER TABLE ai_settings ADD COLUMN IF NOT EXISTS setup_completed_by VARCHAR`);
    console.log("AI Pulse phase 21 columns ensured");

    // Phase 22 — Instructor Intervention Coaching Engine
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_intervention_guidance (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        school_id VARCHAR NOT NULL,
        student_id VARCHAR NOT NULL,
        related_insight_id VARCHAR,
        related_prediction_id VARCHAR,
        intervention_type TEXT NOT NULL,
        coaching_priority TEXT NOT NULL DEFAULT 'medium',
        recommended_approach TEXT,
        in_class_strategy TEXT,
        suggested_language TEXT,
        avoid_language TEXT,
        instructor_focus TEXT,
        parent_guidance TEXT,
        emotional_context TEXT,
        recommended_next_step TEXT,
        confidence_score INTEGER NOT NULL DEFAULT 70,
        visibility TEXT NOT NULL DEFAULT 'instructor',
        status TEXT NOT NULL DEFAULT 'active',
        age_group TEXT,
        created_by VARCHAR,
        created_at TEXT DEFAULT now(),
        updated_at TEXT DEFAULT now()
      )
    `);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_intervention_school_idx ON ai_intervention_guidance(school_id, status)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS ai_intervention_student_idx ON ai_intervention_guidance(school_id, student_id)`);
    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS ai_intervention_active_insight_uniq ON ai_intervention_guidance(school_id, related_insight_id) WHERE status = 'active' AND related_insight_id IS NOT NULL`);
    console.log("AI Pulse phase 22 tables ensured");
  } catch (error) {
    console.error("Error ensuring school_profile table:", error);
  }
}

export async function ensureUserOwnerIdColumn(): Promise<void> {
  try {
    // Add owner_id column if it doesn't exist
    await pool.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS owner_id VARCHAR
    `);
    console.log("Users owner_id column ensured");
    
    // Backfill owner_id for existing staff accounts from staff_members table
    const result = await pool.query(`
      UPDATE users u 
      SET owner_id = sm.user_id 
      FROM staff_members sm 
      WHERE sm.email = u.email 
        AND u.role != 'owner' 
        AND sm.user_id IS NOT NULL 
        AND (u.owner_id IS NULL OR u.owner_id != sm.user_id)
    `);
    
    if (result.rowCount && result.rowCount > 0) {
      console.log(`Backfilled owner_id for ${result.rowCount} staff accounts`);
    }
    
    // Auto-create missing staff_members records for non-owner users
    // This ensures users created via legacy paths are properly linked
    const staffBackfill = await pool.query(`
      INSERT INTO staff_members (id, user_id, first_name, last_name, email, role, status, created_at)
      SELECT gen_random_uuid(), u.owner_id, u.first_name, u.last_name, u.email, u.role, 'active', u.created_at
      FROM users u
      WHERE u.role != 'owner' 
        AND u.owner_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM staff_members sm WHERE sm.email = u.email)
    `);
    
    if (staffBackfill.rowCount && staffBackfill.rowCount > 0) {
      console.log(`Auto-created ${staffBackfill.rowCount} missing staff_members records`);
      
      // Also link them to their owner's first location
      await pool.query(`
        INSERT INTO staff_locations (staff_member_id, location_id, user_id)
        SELECT sm.id, l.id, sm.user_id
        FROM staff_members sm
        JOIN locations l ON l.user_id = sm.user_id
        WHERE NOT EXISTS (SELECT 1 FROM staff_locations sl WHERE sl.staff_member_id = sm.id)
        AND l.id = (SELECT id FROM locations WHERE user_id = sm.user_id ORDER BY created_at LIMIT 1)
      `);
    }
    await pool.query(`
      UPDATE vault_document_versions
      SET object_path = REPLACE(object_path, '/objects/objects/', '/objects/')
      WHERE object_path LIKE '/objects/objects/%'
    `).then(r => {
      if (r.rowCount && r.rowCount > 0) console.log(`Fixed ${r.rowCount} vault document paths`);
    }).catch(() => {});
  } catch (error) {
    console.error("Error ensuring users owner_id column:", error);
  }
}
