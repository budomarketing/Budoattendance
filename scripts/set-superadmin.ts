import { db } from "../server/db";
import { users } from "../shared/models/auth";
import { eq } from "drizzle-orm";

const email = process.argv[2];

if (!email) {
  console.error("Usage: npx tsx scripts/set-superadmin.ts <email>");
  process.exit(1);
}

async function setSuperadmin() {
  try {
    const result = await db
      .update(users)
      .set({ isSuperadmin: true })
      .where(eq(users.email, email))
      .returning({ id: users.id, email: users.email });

    if (result.length === 0) {
      console.error(`No user found with email: ${email}`);
      process.exit(1);
    }

    console.log(`Successfully set ${result[0].email} as superadmin`);
    process.exit(0);
  } catch (error) {
    console.error("Error:", error);
    process.exit(1);
  }
}

setSuperadmin();
