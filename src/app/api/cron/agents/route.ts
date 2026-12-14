import { eq } from "drizzle-orm";
import { tasks } from "@/db/schema";
import { AI_KEY_REQUIRED, generateDraft } from "@/lib/ai";
import { getDb } from "@/lib/db";
import { atRequestTime, bad, logActivity, ok } from "@/lib/api";

/**
 * Vercel Cron: ووكّاء المحتوى يومياً 05:30 UTC —
 * يولّد مسودات للمهام المعلّقة عند توفر مفتاح AI (بحد أقصى 5 لكل تشغيل).
 */
async function authorized(req: Request): Promise<boolean> {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const auth = req.headers.get("authorization") ?? "";
  const header = req.headers.get("x-cron-secret") ?? "";
  return auth === `Bearer ${secret}` || header === secret;
}

export async function GET(req: Request) {
  await atRequestTime();
  if (!(await authorized(req))) return bad("unauthorized", 403);
  try {
    const db = await getDb();
    const pending = await db
      .select()
      .from(tasks)
      .where(eq(tasks.status, "pending"))
      .limit(5);

    if (!pending.length) return ok({ generated: 0, message: "no pending tasks" });

    let generated = 0;
    let keyMissing = false;
    for (const task of pending) {
      const { draft, error } = await generateDraft(task.title, task.brief ?? "");
      if (error === AI_KEY_REQUIRED) {
        keyMissing = true;
        break;
      }
      if (draft) {
        await db
          .update(tasks)
          .set({ draft, status: "drafted" })
          .where(eq(tasks.id, task.id));
        generated++;
      }
    }

    if (generated) {
      await logActivity(
        "task",
        `ولّد وكيل المحتوى ${generated} مسودة تلقائياً`,
        `Content agent auto-generated ${generated} drafts`,
      );
    }
    return ok({ generated, keyMissing });
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}

export const POST = GET;
