import { atRequestTime, bad, logActivity, ok } from "@/lib/api";
import { syncClientsToSheet } from "@/lib/sheets";

/** ⇪ مزامنة العملاء إلى Google Sheets (الصفوف الناقصة فقط — وضع RAW) */
export async function POST() {
  await atRequestTime();
  try {
    const result = await syncClientsToSheet();
    if (result.message === "NO_SHEET_CONFIG") {
      return bad("NO_SHEET_CONFIG", 409);
    }
    if (result.message) return bad(result.message, 400);
    if (result.synced > 0) {
      await logActivity(
        "settings",
        `تمت مزامنة ${result.synced} صفاً إلى Google Sheets`,
        `Synced ${result.synced} rows to Google Sheets`,
      );
    }
    return ok(result);
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 502);
  }
}
