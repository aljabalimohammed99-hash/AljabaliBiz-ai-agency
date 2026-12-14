import { eq } from "drizzle-orm";
import { tasks } from "@/db/schema";
import { AI_KEY_REQUIRED, generateDraft } from "@/lib/ai";
import { getDb } from "@/lib/db";
import { atRequestTime, bad, logActivity, ok, readJson } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  await atRequestTime();
  try {
    const { id } = await ctx.params;
    const body = await readJson<{ status?: string; draft?: string; title?: string; brief?: string; generate?: boolean }>(req);
    const db = await getDb();

    const [current] = await db.select().from(tasks).where(eq(tasks.id, Number(id)));
    if (!current) return bad("not found", 404);

    const patch: Partial<typeof tasks.$inferInsert> = {};
    if (body.title !== undefined) patch.title = body.title;
    if (body.brief !== undefined) patch.brief = body.brief;
    if (body.draft !== undefined) {
      patch.draft = body.draft;
      patch.status = current.status === "pending" ? "drafted" : current.status;
    }
    if (body.status && ["pending", "drafted", "done"].includes(body.status)) {
      patch.status = body.status;
    }

    if (body.generate) {
      const { draft, error } = await generateDraft(
        body.title ?? current.title,
        body.brief ?? current.brief ?? "",
      );
      if (error === AI_KEY_REQUIRED) {
        return bad("AI_REQUIRES_KEY", 409);
      }
      if (!draft) return bad("GENERATION_FAILED", 502);
      patch.draft = draft;
      patch.status = "drafted";
      await logActivity(
        "task",
        `تم توليد مسودة بالذكاء الاصطناعي: ${current.title}`,
        `AI draft generated: ${current.title}`,
      );
    }

    const [row] = await db.update(tasks).set(patch).where(eq(tasks.id, Number(id))).returning();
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
    await db.delete(tasks).where(eq(tasks.id, Number(id)));
    return ok({ ok: true });
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}
