import { eq } from "drizzle-orm";
import { bots } from "@/db/schema";
import { getDb } from "@/lib/db";
import { atRequestTime, bad, logActivity, ok, readJson } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  await atRequestTime();
  try {
    const { id } = await ctx.params;
    const body = await readJson<{
      name?: string;
      platform?: string;
      status?: string;
      greeting?: string;
      conversations?: number;
    }>(req);
    const db = await getDb();
    const [current] = await db.select().from(bots).where(eq(bots.id, Number(id)));
    if (!current) return bad("not found", 404);

    const patch: Partial<typeof bots.$inferInsert> = {};
    if (body.name !== undefined) patch.name = body.name;
    if (body.platform !== undefined) patch.platform = body.platform;
    if (body.greeting !== undefined) patch.greeting = body.greeting;
    if (body.conversations !== undefined) patch.conversations = body.conversations;
    if (body.status !== undefined && ["live", "paused", "draft"].includes(body.status)) {
      patch.status = body.status;
      if (body.status !== current.status) {
        await logActivity(
          "bot",
          body.status === "live" ? `تم تشغيل الروبوت: ${current.name}` : `إيقاف الروبوت: ${current.name}`,
          body.status === "live" ? `Chatbot activated: ${current.name}` : `Chatbot paused: ${current.name}`,
        );
      }
    }

    const [row] = await db.update(bots).set(patch).where(eq(bots.id, Number(id))).returning();
    return ok(row);
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  await atRequestTime();
  try {
    const { id } = await ctx.params;
    const db = await getDb();
    const [row] = await db
      .delete(bots)
      .where(eq(bots.id, Number(id)))
      .returning({ name: bots.name });
    if (row) {
      await logActivity("bot", `تم حذف الروبوت: ${row.name}`, `Chatbot deleted: ${row.name}`);
    }
    return ok({ ok: true });
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}
