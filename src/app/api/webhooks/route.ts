import { desc } from "drizzle-orm";
import { webhooks } from "@/db/schema";
import { randomToken } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import { atRequestTime, bad, logActivity, ok, readJson } from "@/lib/api";

export async function GET() {
  await atRequestTime();
  try {
    const db = await getDb();
    const rows = await db.select().from(webhooks).orderBy(desc(webhooks.createdAt));
    return ok(rows);
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}

export async function POST(req: Request) {
  await atRequestTime();
  try {
    const body = await readJson<{
      name?: string;
      direction?: string;
      url?: string;
      events?: string[];
    }>(req);
    if (!body.name?.trim()) return bad("name is required");
    const direction = body.direction === "inbound" ? "inbound" : "outbound";
    if (direction === "outbound" && !body.url?.trim()) return bad("url is required");

    const db = await getDb();
    const [row] = await db
      .insert(webhooks)
      .values({
        name: body.name.trim(),
        direction,
        url: direction === "outbound" ? body.url!.trim() : null,
        secret: randomToken(direction === "inbound" ? "in_" : "whsec_"),
        events: body.events?.length ? body.events : ["*"],
      })
      .returning();

    await logActivity(
      "webhook",
      `تمت إضافة ويب هوك ${direction === "inbound" ? "وارد" : "صادر"}: ${row.name}`,
      `Outbound webhook added: ${row.name}`.replace("Outbound", direction === "inbound" ? "Inbound" : "Outbound"),
    );
    return ok(row, 201);
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}
