import { after } from "next/server";
import { atRequestTime, bad, ok } from "@/lib/api";
import { dispatchEvent } from "@/lib/webhooks";
import { runProspecting } from "@/lib/prospecting";

/**
 * Vercel Cron: يومياً 04:00 UTC (حسب vercel.json).
 * يرفض التنفيذ بدون CRON_SECRET — حسب docs/deploy-vercel.md.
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
    const result = await runProspecting();
    after(() => dispatchEvent("prospecting.completed", { ...result }));
    return ok(result);
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}

export const POST = GET;
