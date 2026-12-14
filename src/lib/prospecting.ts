import { sql } from "drizzle-orm";
import { activities, clients, type NewClient } from "@/db/schema";
import { decryptSecret } from "@/lib/crypto";
import { getConfig, getDb } from "@/lib/db";

interface PlaceLite {
  displayName?: { text?: string };
  nationalPhoneNumber?: string;
  websiteUri?: string;
}

export interface ProspectResult {
  mode: "live" | "demo";
  found: number;
  added: number;
  skipped: number;
  message?: string;
}

const AR_FIRST = ["أحمد", "سارة", "محمد", "فاطمة", "خالد", "ليلى", "عمر", "نور", "يوسف", "ريم", "خديجة", "صالح", "منى", "طارق", "هدى"];
const AR_LAST = ["الغامدي", "الحمادي", "الشمري", "العلي", "النعيمي", "بن صالح", "الطرابلسي", "القحطاني", "الحربي", "المطيري", "السقاف", "الزبيدي"];
const PREFIX = ["مطعم", "عيادة", "متجر", "مؤسسة", "أكاديمية", "مخبز", "صالون", "شركة", "ورشة", "معرض", "مركز", "سفراء"];
const CORE = ["الشعلة", "النور", "الانطلاق", "المجد", "الابتسامة", "الرقي", "الإنجاز", "الواحة", "البريق", "الأفق", "السدرة", "الرواد", "لمسة", "ضياء", "صفوة"];
const WEAK_POOL = [
  "لا يوجد واتساب على الموقع",
  "لا يوجد موقع إلكتروني",
  "سرعة تحميل بطيئة",
  "تصميم غير متجاوب مع الجوال",
  "لا يوجد حجز إلكتروني",
  "غياب المحتوى المنتظم",
  "لا يوجد نموذج تواصل",
  "روابط حسابات تواصل مفقودة",
  "الاستمارات ورقية يدوياً",
  "لا يوجد تذكير تلقائي للعملاء",
];
const SERVICE_POOL = [
  "روبوت واتساب",
  "تحسين الموقع",
  "بوت حجز مواعيد",
  "إدارة محتوى",
  "موقع إلكتروني",
  "أتمتة تسويق",
  "نموذج تواصل ذكي",
  "تحليل بيانات",
  "بوت دعم العملاء",
  "ربط واتساب",
];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function weightedCountry(codes: string[]): string {
  // حصة السعودية 50% من الهدف اليومي — حسب docs/deploy-vercel.md
  const saShare = Math.random() < 0.5;
  if (saShare && (!codes.length || codes.includes("SA"))) return "SA";
  const pool = codes.length ? codes : ["SA", "AE", "YE", "EG", "JO"];
  return pick(pool);
}

function scoreFor(): number {
  return Math.floor(Math.random() * 61) + 35; // 35..95
}

function weaknessesFor(): string[] {
  const n = 2 + Math.floor(Math.random() * 2);
  const pool = [...WEAK_POOL];
  const out: string[] = [];
  for (let i = 0; i < n && pool.length; i++) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]!);
  return out;
}

function suggestionsFor(weaknesses: string[]): string[] {
  return [...new Set(weaknesses.map((w) => {
    if (w.includes("واتساب")) return "ربط واتساب";
    if (w.includes("موقع")) return "موقع إلكتروني";
    if (w.includes("حجز")) return "بوت حجز مواعيد";
    if (w.includes("محتوى")) return "إدارة محتوى";
    if (w.includes("استمارات") || w.includes("تذكير")) return "أتمتة تسويق";
    return pick(SERVICE_POOL);
  }))];
}

function makeLead(config: Awaited<ReturnType<typeof getConfig>>): NewClient {
  const country = weightedCountry(config.prospecting.countries);
  const category = pick(config.prospecting.categories);
  const name = `${pick(PREFIX)} ${pick(CORE)}`;
  const contact = `${pick(AR_FIRST)} ${pick(AR_LAST)}`;
  const weaknesses = weaknessesFor();
  return {
    name: contact,
    company: name,
    country,
    city: null,
    category,
    phone: `+${966 + Math.floor(Math.random() * 90)}5${String(Math.floor(Math.random() * 90000000) + 10000000)}`,
    email: `info${Math.floor(Math.random() * 9000) + 1000}@${["example.com", "business.sa", "shop.ae", "clinic.jo"][Math.floor(Math.random() * 4)]}`,
    site: Math.random() > 0.45 ? `https://${Math.random().toString(36).slice(2, 9)}.example` : null,
    score: scoreFor(),
    weaknesses,
    suggestedServices: suggestionsFor(weaknesses),
    status: "new",
    source: "demo",
    notes: `اكتُشف عبر الوضع التجريبي — ${category}`,
  };
}

/**
 * دورة الاستكشاف: حقيقية عند توفر مفتاح Google Places،
 * وتجريبية (وضوح في الواجهة) عند غيابه أو تعذر الوصول.
 */
export async function runProspecting(): Promise<ProspectResult> {
  const db = await getDb();
  const config = await getConfig(db);
  const target = Math.max(1, Math.min(config.prospecting.dailyTarget, 200));
  const placesKey = decryptSecret(config.providers.placesKey);

  // عدد المضافين اليوم (لإكمال الهدف بالتدريج)
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const [todayRow] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(clients)
    .where(sql`${clients.createdAt} >= ${todayStart}`);
  const already = Number(todayRow?.n ?? 0);
  const remaining = Math.max(0, target - already);

  if (remaining === 0) {
    return { mode: placesKey ? "live" : "demo", found: 0, added: 0, skipped: 0, message: "TARGET_REACHED" };
  }

  // المسار الحي — يتطلب مفتاح Places ووصولاً للشبكة
  if (placesKey) {
    try {
      const query = `${config.prospecting.categories[0] ?? "restaurant"} in ${config.prospecting.countries[0] ?? "Saudi Arabia"}`;
      const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        headers: {
          "X-Goog-Api-Key": placesKey,
          "X-Goog-FieldMask": "places.displayName,places.nationalPhoneNumber,places.websiteUri,places.primaryAddress,places.id",
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(25000),
        body: JSON.stringify({ textQuery: query, pageSize: Math.min(remaining, 20) }),
      });
      if (!res.ok) throw new Error(`Places HTTP ${res.status}`);
      const data = await res.json();
      const places: PlaceLite[] = data.places ?? [];
      let added = 0;
      let skipped = 0;
      for (const p of places) {
        if (added >= remaining) break;
        const dup = await db
          .select({ id: clients.id })
          .from(clients)
          .where(sql`${clients.company} = ${p.displayName?.text ?? ""} and ${clients.company} is not null`)
          .limit(1);
        if (dup.length) {
          skipped++;
          continue;
        }
        const weaknesses = weaknessesFor();
        await db.insert(clients).values({
          name: p.displayName?.text ?? "نشاط جديد",
          company: p.displayName?.text ?? null,
          phone: p.nationalPhoneNumber ?? null,
          site: p.websiteUri ?? null,
          country: config.prospecting.countries[0] ?? null,
          category: config.prospecting.categories[0] ?? null,
          score: scoreFor(),
          weaknesses,
          suggestedServices: suggestionsFor(weaknesses),
          source: "prospecting",
          status: "new",
        });
        added++;
      }
      await db.insert(activities).values({
        type: "prospecting",
        textAr: `اكتملت دورة الاستكشاف الحية: ${added} عميلاً جديداً`,
        textEn: `Live discovery run completed: ${added} new clients`,
      });
      return { mode: "live", found: places.length, added, skipped };
    } catch (e) {
      // تعذر الوصول — نكمل بالوضع التجريبي مع توضيح السبب
      const demo = await demoRun(config, remaining);
      return { ...demo, mode: "demo", message: e instanceof Error ? e.message : String(e) };
    }
  }

  return demoRun(config, remaining);
}

async function demoRun(
  config: Awaited<ReturnType<typeof getConfig>>,
  count: number,
): Promise<ProspectResult> {
  const db = await getDb();
  const n = Math.min(count, 10); // جلسة تجريبية معقولة
  let added = 0;
  let skipped = 0;
  const existing = await db.select({ company: clients.company, email: clients.email }).from(clients);
  const names = new Set(existing.map((c) => c.company).filter(Boolean));
  const emails = new Set(existing.map((c) => c.email).filter(Boolean));

  let attempts = 0;
  while (added < n && attempts < n * 6) {
    attempts++;
    const lead = makeLead(config);
    if ((lead.company && names.has(lead.company)) || (lead.email && emails.has(lead.email))) {
      skipped++;
      continue;
    }
    await db.insert(clients).values(lead);
    if (lead.company) names.add(lead.company);
    if (lead.email) emails.add(lead.email);
    added++;
  }

  await db.insert(activities).values({
    type: "prospecting",
    textAr: `اكتملت دورة استكشاف تجريبية: ${added} عميلاً جديداً${skipped ? ` (${skipped} مكرر)` : ""}`,
    textEn: `Demo discovery run completed: ${added} new clients${skipped ? ` (${skipped} duplicates)` : ""}`,
  });

  return { mode: "demo", found: added + skipped, added, skipped };
}
