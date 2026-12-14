import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { clients } from "@/db/schema";
import { getDb } from "@/lib/db";
import { atRequestTime, bad } from "@/lib/api";

/** تنزيل كل العملاء كملف Excel (حسب docs/deploy-vercel.md — زر ⬇ Excel) */
export async function GET(req: Request) {
  await atRequestTime();
  try {
    const url = new URL(req.url);
    const lang = url.searchParams.get("lang") === "en" ? "en" : "ar";

    const db = await getDb();
    const rows = await db.select().from(clients).orderBy(desc(clients.createdAt));

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(lang === "ar" ? "العملاء" : "Clients");

    const headers =
      lang === "ar"
        ? [
            "المعرف",
            "الاسم",
            "الشركة",
            "الهاتف",
            "البريد",
            "الدولة",
            "المدينة",
            "النشاط",
            "الموقع",
            "المصدر",
            "الدرجة",
            "الحالة",
            "نقاط الضعف",
            "خدمات مقترحة",
            "ملاحظات",
            "تاريخ الإضافة",
          ]
        : [
            "ID",
            "Name",
            "Company",
            "Phone",
            "Email",
            "Country",
            "City",
            "Industry",
            "Website",
            "Source",
            "Score",
            "Status",
            "Weaknesses",
            "Suggested services",
            "Notes",
            "Created at",
          ];

    ws.addRow(headers);
    ws.getRow(1).font = { bold: true };
    ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
    ws.columns.forEach((c) => (c.width = 18));

    for (const r of rows) {
      ws.addRow([
        r.id,
        r.name,
        r.company ?? "",
        r.phone ?? "",
        r.email ?? "",
        r.country ?? "",
        r.city ?? "",
        r.category ?? "",
        r.site ?? "",
        r.source,
        r.score,
        r.status,
        (r.weaknesses ?? []).join(" | "),
        (r.suggestedServices ?? []).join(" | "),
        r.notes ?? "",
        r.createdAt.toISOString(),
      ]);
    }

    const buffer = await wb.xlsx.writeBuffer();
    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(buffer as ArrayBuffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="aljabalibiz-clients-${stamp}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}
