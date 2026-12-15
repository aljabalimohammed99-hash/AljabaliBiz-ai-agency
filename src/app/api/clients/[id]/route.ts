import { eq } from "drizzle-orm";
import { approvals, clients, tasks, type NewClient } from "@/db/schema";
import { getDb } from "@/lib/db";
import { atRequestTime, bad, logActivity, ok, readJson } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

/** تفاصيل عميل: السجل + المهام والرسائل المرتبطة */
export async function GET(_req: Request, ctx: Ctx) {
  await atRequestTime();
  try {
    const { id } = await ctx.params;
    const db = await getDb();
    const clientId = Number(id);

    const [client] = await db.select().from(clients).where(eq(clients.id, clientId));
    if (!client) return bad("not found", 404);

    const [linkedTasks, linkedApprovals] = await Promise.all([
      db.select().from(tasks).where(eq(tasks.clientId, clientId)),
      db
        .select({
          id: approvals.id,
          subject: approvals.subject,
          channel: approvals.channel,
          status: approvals.status,
          body: approvals.body,
          createdAt: approvals.createdAt,
        })
        .from(approvals)
        .where(eq(approvals.clientId, clientId)),
    ]);

    return ok({ client, tasks: linkedTasks, approvals: linkedApprovals });
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  await atRequestTime();
  try {
    const { id } = await ctx.params;
    const body = await readJson<Partial<NewClient>>(req);
    const db = await getDb();

    const patch: Partial<NewClient> = {};
    const allowed: (keyof NewClient)[] = [
      "name",
      "company",
      "phone",
      "email",
      "country",
      "city",
      "category",
      "site",
      "score",
      "weaknesses",
      "suggestedServices",
      "status",
      "notes",
      "source",
    ];
    for (const k of allowed) {
      if (k in body) (patch as Record<string, unknown>)[k] = body[k];
    }

    const [row] = await db
      .update(clients)
      .set(patch)
      .where(eq(clients.id, Number(id)))
      .returning();
    if (!row) return bad("not found", 404);

    await logActivity("client", `تم تحديث عميل: ${row.name}`, `Client updated: ${row.name}`);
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
      .delete(clients)
      .where(eq(clients.id, Number(id)))
      .returning({ name: clients.name });
    if (!row) return bad("not found", 404);

    await logActivity("client", `تم حذف عميل: ${row.name}`, `Client deleted: ${row.name}`);
    return ok({ ok: true });
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}
