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
