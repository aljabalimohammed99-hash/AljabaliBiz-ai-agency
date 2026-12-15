import { createSign } from "node:crypto";
import { desc } from "drizzle-orm";
import { clients } from "@/db/schema";
import { decryptSecret } from "@/lib/crypto";
import { getConfig, getDb } from "@/lib/db";

/**
 * مزامنة العملاء إلى Google Sheets — حسب docs/deploy-vercel.md:
 * حساب خدمي (Service Account) + صلاحية Editor على الجدول،
 * الكتابة بوضع RAW (لا تتحول الأرقام أو النصوص التي تبدأ بـ "=" إلى صيغ).
 * المزامنة تضيف الصفوف الناقصة فقط (كشف بالبريد/الهاتف/الاسم).
 */

const SCOPE = "https://www.googleapis.com/auth/spreadsheets";

const HEADERS = [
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
];

function b64url(input: string): string {
  return Buffer.from(input).toString("base64url");
}

async function getAccessToken(clientEmail: string, privateKey: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const jwt = [
    b64url(JSON.stringify({ alg: "RS256", typ: "JWT" })),
    b64url(
      JSON.stringify({
        iss: clientEmail,
        scope: SCOPE,
        aud: "https://oauth2.googleapis.com/token",
        iat: now,
        exp: now + 3600,
      }),
    ),
  ].join(".");
  const signature = createSign("RSA-SHA256")
    .update(jwt)
    .sign(privateKey, "base64url");

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${encodeURIComponent(
      `${jwt}.${signature}`,
    )}`,
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    throw new Error(`SHEETS_TOKEN_HTTP_${res.status}: ${(await res.text().catch(() => "")).slice(0, 160)}`);
  }
  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) throw new Error("SHEETS_TOKEN_MISSING");
  return data.access_token;
}

function rowKey(email?: string | null, phone?: string | null, name?: string, company?: string | null): string {
  if (email) return `e:${email.toLowerCase()}`;
  if (phone) return `p:${phone}`;
  return `n:${(name ?? "").toLowerCase()}|${(company ?? "").toLowerCase()}`;
}

function toRow(c: typeof clients.$inferSelect): (string | number)[] {
  return [
    c.id,
    c.name,
    c.company ?? "",
    c.phone ?? "",
    c.email ?? "",
    c.country ?? "",
    c.city ?? "",
    c.category ?? "",
    c.site ?? "",
    c.source,
    c.score,
    c.status,
    (c.weaknesses ?? []).join(" | "),
    (c.suggestedServices ?? []).join(" | "),
    c.notes ?? "",
    c.createdAt.toISOString(),
  ];
}

export interface SheetSyncResult {
  synced: number;
  already: number;
  message?: string;
}

export async function syncClientsToSheet(): Promise<SheetSyncResult> {
  const db = await getDb();
  const config = await getConfig(db);
  const raw = decryptSecret(config.providers.sheetsServiceAccountJson);
  const sheetId = config.providers.sheetId?.trim();
  if (!raw || !sheetId) return { synced: 0, already: 0, message: "NO_SHEET_CONFIG" };

  let sa: { client_email?: string; private_key?: string };
  try {
    sa = JSON.parse(raw);
  } catch {
    return { synced: 0, already: 0, message: "BAD_SERVICE_ACCOUNT_JSON" };
  }
  if (!sa.client_email || !sa.private_key) {
    return { synced: 0, already: 0, message: "BAD_SERVICE_ACCOUNT_JSON" };
  }

  const token = await getAccessToken(sa.client_email, sa.private_key);
  const sheetName = config.providers.sheetName?.trim() || "العملاء";
  const auth = { Authorization: `Bearer ${token}` };

  // 1) قراءة الصفوف الحالية للكشف عن المزامَن
  const readRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodeURIComponent(`${sheetName}!A2:Z`)}`,
    { headers: auth, signal: AbortSignal.timeout(15000) },
  );

  const existingKeys = new Set<string>();
  let needHeader = false;
  if (readRes.ok) {
    const data = (await readRes.json()) as { values?: string[][] };
    const rows = data.values ?? [];
    for (const r of rows) {
      existingKeys.add(rowKey(r[4], r[2], r[1], r[0]));
    }
    needHeader = rows.length === 0;
  } else if (readRes.status === 404 || readRes.status === 400) {
    // الورقة/الجدول غير موجود — ننشئه
    needHeader = true;
    const create = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}:batchUpdate`,
      {
        method: "POST",
        headers: { ...auth, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          requests: [{ addSheet: { properties: { title: sheetName } } }],
        }),
      },
    );
    if (!create.ok && create.status !== 400) {
      throw new Error(`SHEETS_CREATE_HTTP_${create.status}: ${(await create.text().catch(() => "")).slice(0, 160)}`);
    }
  } else {
    throw new Error(`SHEETS_READ_HTTP_${readRes.status}: ${(await readRes.text().catch(() => "")).slice(0, 160)}`);
  }

  // 2) الصفوف الناقصة فقط
  const all = await db.select().from(clients).orderBy(desc(clients.createdAt));
  const missing = all.filter(
    (c) => !existingKeys.has(rowKey(c.email, c.phone, c.name, c.company)),
  );
  if (!missing.length && !needHeader) return { synced: 0, already: all.length };

  const values: (string | number)[][] = [];
  if (needHeader) values.push(HEADERS);
  for (const c of missing) values.push(toRow(c));

  const appendRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodeURIComponent(`${sheetName}!A1`)}:append`,
    {
      method: "POST",
      headers: { ...auth, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({
        values,
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
      }),
    },
  );
  if (!appendRes.ok) {
    throw new Error(`SHEETS_APPEND_HTTP_${appendRes.status}: ${(await appendRes.text().catch(() => "")).slice(0, 160)}`);
  }

  return { synced: missing.length, already: all.length - missing.length };
}
