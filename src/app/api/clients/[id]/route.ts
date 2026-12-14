import { eq } from "drizzle-orm";
import { clients, type NewClient } from "@/db/schema";
import { getDb } from "@/lib/db";
import { atRequestTime, bad, logActivity, ok, readJson } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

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
