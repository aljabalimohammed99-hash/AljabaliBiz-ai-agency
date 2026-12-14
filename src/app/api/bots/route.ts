import { desc } from "drizzle-orm";
import { bots } from "@/db/schema";
import { getDb } from "@/lib/db";
import { atRequestTime, bad, logActivity, ok, readJson } from "@/lib/api";

export async function GET() {
  await atRequestTime();
  try {
    const db = await getDb();
    const rows = await db.select().from(bots).orderBy(desc(bots.createdAt));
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
      platform?: string;
      status?: string;
      greeting?: string;
    }>(req);
    if (!body.name?.trim()) return bad("name is required");
    const db = await getDb();
    const [row] = await db
      .insert(bots)
      .values({
        name: body.name.trim(),
        platform: ["web", "whatsapp", "telegram", "messenger"].includes(body.platform ?? "")
          ? body.platform!
          : "web",
        status: ["live", "paused", "draft"].includes(body.status ?? "") ? body.status! : "draft",
        greeting: body.greeting?.trim() || null,
      })
      .returning();
    await logActivity("bot", `تم إنشاء روبوت: ${row.name}`, `Chatbot created: ${row.name}`);
    return ok(row, 201);
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}
