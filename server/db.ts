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
  } catch (error) {
    console.error("Error ensuring users owner_id column:", error);
  }
}
