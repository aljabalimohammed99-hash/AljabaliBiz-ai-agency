import { after } from "next/server";
import { eq } from "drizzle-orm";
import { approvals, clients } from "@/db/schema";
import { getDb } from "@/lib/db";
import { sendApprovalEmail } from "@/lib/mail";
import { atRequestTime, bad, logActivity, ok, readJson } from "@/lib/api";
import { dispatchEvent } from "@/lib/webhooks";

type Ctx = { params: Promise<{ id: string }> };

/**
 * اتخاذ قرار: approved | rejected | sent | pending
 * - الإرسال الفعلي (sent) يتطلب اعتماداً أولاً.
 * - عند توفر Gmail/Resend يُرسل فعلياً؛ فشل الإرسال لا يغيّر الحالة (قابل لإعادة المحاولة).
 * - بدون بريد مُعد تُسجَّل الرسالة كإرسال يدوي (كما في الوثائق).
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
      .select({
        approval: approvals,
        client: clients,
      })
      .from(approvals)
      .leftJoin(clients, eq(approvals.clientId, clients.id))
      .where(eq(approvals.id, Number(id)));
    if (!current) return bad("not found", 404);

    if (status === "sent" && current.approval.status !== "approved") {
      return bad("يجب الاعتماد أولاً قبل الإرسال", 400);
    }

    // إرسال فعلي عند الطلب — يفشل بلا تغيير الحالة
    let mail: Awaited<ReturnType<typeof sendApprovalEmail>> | null = null;
    if (status === "sent") {
      mail = await sendApprovalEmail({
        to: current.client?.email ?? "",
        subject: current.approval.subject ?? "AljabaliBiz",
        body: current.approval.body,
      });
      if (mail.attempted && !mail.sent) {
        return bad(`EMAIL_SEND_FAILED: ${mail.message}`, 502);
      }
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
            ? mail?.sent
              ? ["تم إرسال رسالة فعلياً", "Message actually sent by email"]
              : ["تم تسجيل إرسال رسالة (يدوي)", "Message recorded as manually sent"]
            : ["أُعيدت الرسالة للمراجعة", "Message returned to review"];
    await logActivity(
      "approval",
      `${label[0]}: ${row.subject ?? row.id}`,
      `${label[1]}: ${row.subject ?? row.id}`,
    );

    if (status !== "pending") {
      after(() => dispatchEvent("approval.decided", { id: row.id, status: row.status }));
    }
    if (status === "sent" && mail?.sent) {
      after(() =>
        dispatchEvent("message.sent", {
          id: row.id,
          channel: row.channel,
          provider: mail.provider,
          to: current.client?.email ?? null,
        }),
      );
    }

    return ok({ ...row, mail });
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
