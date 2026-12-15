import { createHmac } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { webhooks } from "@/db/schema";
import { getDb } from "@/lib/db";

export type PlatformEvent =
  | "lead.created"
  | "leads.imported"
  | "prospecting.completed"
  | "approval.decided"
  | "message.sent"
  | "webhook.test";

/**
 * إرسال حدث إلى كل الوجهات الصادرات النشطة المطابقة —
 * موقّع بـ HMAC-SHA256: X-Aljabiz-Signature = sha256=HMAC(secret, ts + "." + body)
 * حسب docs/webhooks.md — فشل وجهة واحدة لا يوقف الأخريات ولا العملية الأساسية.
 */
export async function dispatchEvent(
  event: PlatformEvent,
  data: Record<string, unknown>,
): Promise<{ delivered: number; failed: number }> {
  let delivered = 0;
  let failed = 0;
  try {
    const db = await getDb();
    const dests = await db
      .select()
      .from(webhooks)
      .where(and(eq(webhooks.direction, "outbound"), eq(webhooks.active, true)));
    const targets = dests.filter(
      (h) => h.url && (h.events.includes("*") || h.events.includes(event)),
    );
    if (!targets.length) return { delivered, failed };

    const payload = JSON.stringify({
      id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      event,
      created_at: new Date().toISOString(),
      data,
    });

    await Promise.allSettled(
      targets.map(async (h) => {
        const ts = Math.floor(Date.now() / 1000);
        const signature = `sha256=${createHmac("sha256", h.secret)
          .update(`${ts}.${payload}`)
          .digest("hex")}`;
        const started = Date.now();
        let status = 0;
        let ok = false;
        try {
          const res = await fetch(h.url!, {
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
          ok = res.ok;
        } catch {
          ok = false;
        }
        await db
          .update(webhooks)
          .set({
            lastDelivery: { at: new Date().toISOString(), status, ms: Date.now() - started },
          })
          .where(eq(webhooks.id, h.id));
        if (ok) delivered++;
        else failed++;
      }),
    );
  } catch {
    /* الأحداث لا توقف عملية المنصة */
  }
  return { delivered, failed };
}
