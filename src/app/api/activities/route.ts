import { desc } from "drizzle-orm";
import { activities } from "@/db/schema";
import { getDb } from "@/lib/db";
import { atRequestTime, bad, ok } from "@/lib/api";

export async function GET() {
  await atRequestTime();
  try {
    const db = await getDb();
    const rows = await db.select().from(activities).orderBy(desc(activities.at)).limit(50);
    return ok(rows);
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}
