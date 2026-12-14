import { eq } from "drizzle-orm";
import { webhooks } from "@/db/schema";
import { getDb } from "@/lib/db";
import { atRequestTime, bad, ok } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

/** تسليم اختبار موقّع بالتوقيع HMAC تماماً كالإرسال الحقيقي */
export async function POST(_req: Request, ctx: Ctx) {
  await atRequestTime();
  try {
    const { id } = await ctx.params;
    const db = await getDb();
    const [hook] = await db.select().from(webhooks).where(eq(webhooks.id, Number(id)));
    if (!hook) return bad("not found", 404);
    if (!hook.url) return bad("لا يوجد رابط وجهة", 400);

    const event = "webhook.test";
    const payload = JSON.stringify({
      id: `evt_test_${Date.now()}`,
      event,
      created_at: new Date().toISOString(),
      data: { message: "AljabaliBiz test delivery" },
    });
    const ts = Math.floor(Date.now() / 1000);
    const { createHmac } = await import("node:crypto");
    const signature = `sha256=${createHmac("sha256", hook.secret).update(`${ts}.${payload}`).digest("hex")}`;

    const started = Date.now();
    let status = 0;
    let failed = false;
    try {
      const res = await fetch(hook.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Aljabiz-Event": event,
          "X-Aljabiz-Timestamp": String(ts),
          "X-Aljabiz-Signature": signature,
        },
        body: payload,
        signal: AbortSignal.timeout(7000),
      });
      status = res.status;
      failed = !res.ok;
    } catch {
      failed = true;
    }
    const ms = Date.now() - started;

    await db
      .update(webhooks)
      .set({ lastDelivery: { at: new Date().toISOString(), status, ms } })
      .where(eq(webhooks.id, Number(id)));

    return ok({ ok: !failed, status, ms });
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}
