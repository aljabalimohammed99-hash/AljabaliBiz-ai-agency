import { eq } from "drizzle-orm";
import { approvals } from "@/db/schema";
import { getDb } from "@/lib/db";
import { atRequestTime, bad, logActivity, ok, readJson } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

/**
 * اتخاذ قرار: approved | rejected | sent
 * الإرسال الفعلي (sent) يتطلب موافقة أولاً ويرسل فقط عند توفر Gmail —
 * وإلا يُسجَّل كـ"معتمد للإرسال يدوياً" لئلا تُفقد الرسالة.
 */
export async function PATCH(req: Request, ctx: Ctx) {
  await atRequestTime();
  try {
    const { id } = await ctx.params;
    const body = await readJson<{ status?: string }>(req);
    const status = body.status;
    if (!["approved", "rejected", "sent", "pending"].includes(status ?? "")) {
      return bad("invalid status");
    }

    const db = await getDb();
    const [current] = await db
      .select()
      .from(approvals)
      .where(eq(approvals.id, Number(id)));
    if (!current) return bad("not found", 404);

    if (status === "sent" && current.status !== "approved") {
      return bad("يجب الاعتماد أولاً قبل الإرسال", 400);
    }

    const [row] = await db
      .update(approvals)
      .set({
        status: status!,
        decidedAt: status === "pending" ? null : new Date(),
      })
      .where(eq(approvals.id, Number(id)))
      .returning();

    const label =
      status === "approved"
        ? ["تم اعتماد رسالة", "Message approved"]
        : status === "rejected"
          ? ["تم رفض رسالة", "Message rejected"]
          : status === "sent"
            ? ["تم تسجيل إرسال رسالة", "Message recorded as sent"]
            : ["أُعيدت الرسالة للمراجعة", "Message returned to review"];
    await logActivity("approval", `${label[0]}: ${row.subject ?? row.id}`, `${label[1]}: ${row.subject ?? row.id}`);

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
    await db.delete(approvals).where(eq(approvals.id, Number(id)));
    return ok({ ok: true });
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}
