import { and, eq } from "drizzle-orm";
import { clients, webhooks } from "@/db/schema";
import { getDb } from "@/lib/db";
import { after } from "next/server";
import { atRequestTime, bad, logActivity, ok, readJson } from "@/lib/api";
import { dispatchEvent } from "@/lib/webhooks";
import { runProspecting } from "@/lib/prospecting";

type Ctx = { params: Promise<{ token: string }> };

/**
 * الويب هوك الوارد — حسب docs/webhooks.md:
 * - event "lead.created" ينشئ عميلاً (يدعم المفاتيح العربية) مع منع التكرار
 * - event "ping" يعيد pong للفحص
 * - event "prospecting.run" يشغّل دورة الاستكشاف فوراً
 */
export async function POST(req: Request, ctx: Ctx) {
  await atRequestTime();
  try {
    const { token } = await ctx.params;
    const db = await getDb();

    const [hook] = await db
      .select()
      .from(webhooks)
      .where(and(eq(webhooks.secret, token), eq(webhooks.direction, "inbound"), eq(webhooks.active, true)));
    if (!hook) return bad("unknown webhook token", 404);

    const body = await readJson<Record<string, unknown>>(req);
    const event = String(body.event ?? "lead.created");

    if (event === "ping") return ok({ ok: true, pong: true });

    if (event === "prospecting.run") {
      const result = await runProspecting();
      return ok({ ok: true, event, result });
    }

    if (event !== "lead.created") {
      return ok({ ok: true, event, ignored: true });
    }

    // مفاتيح عربية وإنجليزية — حسب الدليل
    const str = (...keys: string[]): string | null => {
      for (const k of keys) {
        const v = body[k];
        if (v !== undefined && v !== null && String(v).trim()) return String(v).trim();
      }
      return null;
    };
    const name = str("name", "الاسم");
    const email = str("email", "البريد", "البريد الإلكتروني");
    const phone = str("phone", "الهاتف", "الجوال");
    if (!name && !email && !phone) return bad("lead needs at least name, email or phone", 400);

    // منع التكرار: نفس البريد أو الهاتف → تحديث
    const dupConds = [];
    if (email) dupConds.push(eq(clients.email, email));
    if (phone) dupConds.push(eq(clients.phone, phone));
    if (dupConds.length) {
      const existing = await db.select().from(clients).where(dupConds[0]!).limit(1);
      if (existing[0]) {
        await db
          .update(clients)
          .set({
            notes: [existing[0].notes, `lead.created via webhook ${new Date().toISOString()}`]
              .filter(Boolean)
              .join("\n"),
          })
          .where(eq(clients.id, existing[0].id));
        return ok({ ok: true, event, client_id: existing[0].id, deduplicated: true });
      }
    }

    const [row] = await db
      .insert(clients)
      .values({
        name: name ?? email ?? phone ?? "عميل جديد",
        company: str("company", "الشركة"),
        email,
        phone,
        country: str("country", "الدولة"),
        city: str("city", "المدينة"),
        category: str("industry", "النشاط"),
        notes: [str("notes", "ملاحظات"), "أُضيف عبر الويب هوك الوارد"].filter(Boolean).join("\n"),
        source: "webhook",
        status: "new",
        score: 50,
      })
      .returning();

    await logActivity(
      "webhook",
      `استقبال عميل جديد عبر الويب هوك: ${row.id}`,
      `New lead received via inbound webhook: ${row.id}`,
    );
    after(() =>
      dispatchEvent("lead.created", {
        id: row.id,
        name: row.name,
        company: row.company,
        email: row.email,
        phone: row.phone,
        source: "webhook",
      }),
    );
    return ok({ ok: true, event, client_id: row.id, deduplicated: false }, 201);
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}
