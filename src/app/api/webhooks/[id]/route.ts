import { eq } from "drizzle-orm";
import { webhooks } from "@/db/schema";
import { randomToken } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import { atRequestTime, bad, logActivity, ok, readJson } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  await atRequestTime();
  try {
    const { id } = await ctx.params;
    const body = await readJson<{
      active?: boolean;
      rotate?: boolean;
      url?: string;
      events?: string[];
      name?: string;
    }>(req);
    const db = await getDb();
    const [current] = await db.select().from(webhooks).where(eq(webhooks.id, Number(id)));
    if (!current) return bad("not found", 404);

    const patch: Partial<typeof webhooks.$inferInsert> = {};
    if (body.active !== undefined) patch.active = body.active;
    if (body.url !== undefined) patch.url = body.url;
    if (body.name !== undefined) patch.name = body.name;
    if (body.events !== undefined) patch.events = body.events;
    if (body.rotate) {
      patch.secret = randomToken(current.direction === "inbound" ? "in_" : "whsec_");
      await logActivity(
        "webhook",
        "تم تجديد رابط الويب هوك الوارد",
        "Inbound webhook URL rotated",
      );
    }

    const [row] = await db
      .update(webhooks)
      .set(patch)
      .where(eq(webhooks.id, Number(id)))
      .returning();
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
      .delete(webhooks)
      .where(eq(webhooks.id, Number(id)))
      .returning({ name: webhooks.name });
    if (row) {
      await logActivity(
        "webhook",
        `تم حذف وجهة ويب هوك: ${row.name}`,
        `Webhook destination deleted: ${row.name}`,
      );
    }
    return ok({ ok: true });
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}
