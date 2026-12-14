import { atRequestTime, bad, ok } from "@/lib/api";
import { runProspecting } from "@/lib/prospecting";

/** تشغيل دورة الاستكشاف يدوياً من الواجهة */
export async function POST() {
  await atRequestTime();
  try {
    const result = await runProspecting();
    return ok(result);
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}
