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
