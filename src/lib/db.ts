import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzleNode } from "drizzle-orm/node-postgres";
import pg from "pg";
import { activities, approvals, bots, clients, settings, tasks, webhooks } from "@/db/schema";
import { encryptSecret, randomToken } from "@/lib/crypto";

const DDL = `
CREATE TABLE IF NOT EXISTS clients (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  company TEXT,
  phone TEXT,
  email TEXT,
  country TEXT,
  city TEXT,
  category TEXT,
  site TEXT,
  source TEXT NOT NULL DEFAULT 'manual',
  score INTEGER NOT NULL DEFAULT 0,
  weaknesses JSONB NOT NULL DEFAULT '[]',
  suggested_services JSONB NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'new',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS tasks (
  id SERIAL PRIMARY KEY,
  client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'content_writer',
  title TEXT NOT NULL,
  brief TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  draft TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS approvals (
  id SERIAL PRIMARY KEY,
  client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
  channel TEXT NOT NULL DEFAULT 'email',
  subject TEXT,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  decided_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS webhooks (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  direction TEXT NOT NULL DEFAULT 'inbound',
  url TEXT,
  secret TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  events JSONB NOT NULL DEFAULT '["*"]',
  last_delivery JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS bots (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT 'web',
  status TEXT NOT NULL DEFAULT 'draft',
  greeting TEXT,
  conversations INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS activities (
  id SERIAL PRIMARY KEY,
  type TEXT NOT NULL,
  text_ar TEXT NOT NULL,
  text_en TEXT NOT NULL,
  at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_clients_created ON clients (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks (status);
CREATE INDEX IF NOT EXISTS idx_approvals_status ON approvals (status);
CREATE INDEX IF NOT EXISTS idx_activities_at ON activities (at DESC);
`;

type DB = ReturnType<typeof drizzlePglite>;

const g = globalThis as unknown as {
  __abdb?: Promise<DB>;
  __abseeded?: boolean;
};

async function init(): Promise<DB> {
  if (process.env.DATABASE_URL) {
    const pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      max: Number(process.env.DB_POOL_MAX || 5),
      ssl: process.env.DATABASE_URL.includes("sslmode=require")
        ? { rejectUnauthorized: false }
        : undefined,
    });
    for (const stmt of DDL.split(";").map((s) => s.trim()).filter(Boolean)) {
      await pool.query(stmt);
    }
    const db = drizzleNode(pool);
    await seedIfEmpty(db as unknown as DB);
    return db as unknown as DB;
  }

  const dir = process.env.PGLITE_DIR || "data/pglite";
  const pglite = new PGlite(dir);
  await pglite.waitReady;
  await pglite.exec(DDL);
  const db = drizzlePglite(pglite);
  await seedIfEmpty(db);
  return db;
}

export function getDb(): Promise<DB> {
  if (!g.__abdb) g.__abdb = init().catch((e) => {
    g.__abdb = undefined;
    throw e;
  });
  return g.__abdb;
}

/* ------------------------- بيانات أولية (تجريبية) ------------------------- */

const DAY = 86_400_000;
const ago = (d: number) => new Date(Date.now() - d * DAY);

const SEED_CLIENTS = [
  { name: "أحمد الغامدي", company: "مطاعم بيت المندي", country: "SA", city: "الرياض", category: "مطاعم", phone: "+966501112233", email: "ahmed@baytmandi.sa", site: "https://baytmandi.sa", score: 82, weaknesses: ["لا يوجد واتساب على الموقع", "سرعة تحميل بطيئة"], suggestedServices: ["روبوت واتساب", "تحسين الموقع"], status: "contacted" },
  { name: "سارة الحمادي", company: "عيادات نور التجميل", country: "AE", city: "دبي", category: "عيادات", phone: "+971502223344", email: "sara@noorclinic.ae", site: "https://noorclinic.ae", score: 64, weaknesses: ["لا يوجد حجز إلكتروني", "غياب المحتوى"], suggestedServices: ["بوت حجز مواعيد", "إدارة محتوى"], status: "new" },
  { name: "محمد الجبالي", company: "الجبالي بز للتجارة", country: "YE", city: "صنعاء", category: "تجارة", phone: "+967777111222", email: "mohamed@aljabalibiz.com", site: "", score: 91, weaknesses: ["غياب تواجد رقمي"], suggestedServices: ["موقع إلكتروني", "أتمتة تسويق"], status: "client" },
  { name: "فاطمة العلي", company: "أكاديمية مبدع", country: "JO", city: "عمان", category: "تعليم", phone: "+962791234567", email: "fatima@mubde-academy.jo", site: "https://mubde-academy.jo", score: 73, weaknesses: ["لا يوجد تسجيل إلكتروني"], suggestedServices: ["نظام تسجيل", "بوت دعم"], status: "contacted" },
  { name: "خالد النعيمي", company: "مؤسسة النعيمي للمقاولات", country: "SA", city: "جدة", category: "مقاولات", phone: "+966553334455", email: "khaled@alnaimi-contract.sa", site: "https://alnaimi-contract.sa", score: 58, weaknesses: ["تصميم غير متجاوب", "لا يوجد نماذج تواصل"], suggestedServices: ["إعادة تصميم", "نموذج تواصل ذكي"], status: "new" },
  { name: "ليلى بن صالح", company: "متجر لمسة", country: "DZ", city: "الجزائر", category: "تجارة إلكترونية", phone: "+213555667788", email: "laila@lamsa-store.dz", site: "https://lamsa-store.dz", score: 69, weaknesses: ["سلة شراء معقدة", "لا يوجد دعم فوري"], suggestedServices: ["بوت دعم للعملاء", "تحسين المتجر"], status: "new" },
  { name: "عمر الشمري", company: "شركة الشمري للتأمين", country: "SA", city: "الدمام", category: "خدمات مالية", phone: "+966564445566", email: "omar@alshomari-ins.sa", site: "https://alshomari-ins.sa", score: 77, weaknesses: ["الاستمارات ورقية"], suggestedServices: ["أتمتة الاستمارات", "تحليل بيانات"], status: "contacted" },
  { name: "نور الهدى", company: "مخبز حلويات النور", country: "EG", city: "القاهرة", category: "محلات", phone: "+201001234567", email: "nour@noor-sweets.eg", site: "", score: 45, weaknesses: ["لا يوجد موقع", "لا يوجد رقم أعمال"], suggestedServices: ["صفحة هبوط", "حسابات تواصل"], status: "new" },
  { name: "يوسف الطرابلسي", company: "travelly رحلات", country: "TN", city: "تونس", category: "سياحة", phone: "+21622123456", email: "youssef@travelly.tn", site: "https://travelly.tn", score: 66, weaknesses: ["حجز يدوي عبر الهاتف"], suggestedServices: ["بوت حجز", "أتمتة البريد"], status: "new" },
  { name: "ريم القحطاني", company: "عيادة أسنان الابتسامة", country: "SA", city: "أبها", category: "عيادات", phone: "+966578889900", email: "reem@smile-clinic.sa", site: "https://smile-clinic.sa", score: 88, weaknesses: ["تذكير المواعيد يدوي"], suggestedServices: ["بوت تذكير", "ربط واتساب"], status: "client" },
];

const SEED_TASKS = [
  { title: "منشور تعريفي لمطاعم بيت المندي", brief: "منشور إنستغرام يعرض أطباق المندي الموسمية بأسلوب شهي + دعوة للطلب عبر واتساب.", status: "drafted", draft: "🔥 طبق المندي الموسمية وصل! لحم طري على أرز بسمتي مطبوخ على الطريقة الحضرمية... اطلب الآن عبر واتساب ويوصلك ساخناً 📲" },
  { title: "محتوى عيادات نور — قبل/بعد", brief: "سلسلة محتوى تثقيفي عن إجراءات التجميل غير الجراحية.", status: "pending", draft: null },
  { title: "إعلان أكاديمية مبدع — دفعة جديدة", brief: "إعلان عن الدفعة الجديدة لدورات البرمجة للأطفال مع سعر مميز.", status: "pending", draft: null },
  { title: "متجر لمسة — منتج الأسبوع", brief: "إبراز منتج الأسبوع مع خصم 10% وسريع الحماس.", status: "pending", draft: null },
  { title: "شركة الشمري — راحة العميل", brief: "منشور يشرح كيف تؤتمت الشركة استمارات التأمين وتوفر وقت العميل.", status: "done", draft: "📄 لم تعد تحتاج لزيارة الفرع... استمارة التأمين الآن تُعبأ رقمياً خلال دقيقتين فقط!" },
];

const SEED_APPROVALS = [
  { subject: "عرض ترويجي — بيت المندي", body: "مرحباً أحمد، لاحظنا أن موقعك لا يحتوي على رابط واتساب مباشر. نقترح إضافة زر طلب سريع يرفع مبيعات الويك إند بنسبة تُقدّر بـ 20%. هل نرسل لك التفاصيل؟", channel: "email", status: "pending" },
  { subject: "متابعة — عيادات نور", body: "أهلاً سارة، أعددنا نموذج حجز مواعيد ذكياً يربط بواتساب ويذكّر المريض قبل الموعد بساعتين. متى يناسبك عرض توضيحي قصير؟", channel: "email", status: "pending" },
  { subject: "اقتراح أتمتة — الشمري", body: "السلام عليكم، استمارات التأمين الورقية تكلّفك ساعات عمل أسبوعياً. لدينا حل أتمتة يختصرها إلى دقائق. أرسل لك دراسة حالة؟", channel: "whatsapp", status: "approved" },
  { subject: "دعوة تجربة — متجر لمسة", body: "مرحباً ليلى، بوت الدعم الفوري يجيب على استفسارات عملائك 24/7 ويقلل الطلبات الملغاة. تجربة مجانية 7 أيام؟", channel: "whatsapp", status: "pending" },
  { subject: "عرض موقع — مخبز النور", body: "أهلاً نور، غياب الموقع الإلكتروني يخسرك عملاء يبحثون عنك يومياً. نقترح صفحة هبوط احترافية خلال 5 أيام فقط.", channel: "email", status: "sent" },
];

const SEED_BOTS = [
  { name: "بوت واتساب — بيت المندي", platform: "whatsapp", status: "live", greeting: "أهلاً بك في بيت المندي! 🍚 كيف نخدمك اليوم؟", conversations: 412 },
  { name: "بوت الموقع — الجبالي بز", platform: "web", status: "live", greeting: "مرحباً! أنا مساعد الجبالي بز الذكي، اسألني عن خدماتنا.", conversations: 158 },
  { name: "بوت حجز — نور التجميل", platform: "telegram", status: "paused", greeting: "مرحباً 👋 اختر موعدك المناسب:", conversations: 89 },
  { name: "بوت دعم — متجر لمسة", platform: "web", status: "draft", greeting: "أهلاً! تحتاج مساعدة في الطلب؟", conversations: 0 },
];

const SEED_ACTIVITIES = [
  { type: "prospecting", textAr: "اكتملت دورة الاستكشاف: 50 نشاطاً جديداً وتحليلهم", textEn: "Prospecting run completed: 50 new activities analyzed", d: 0 },
  { type: "client", textAr: "تمت إضافة عميل: عيادة أسنان الابتسامة", textEn: "Client added: Smile Dental Clinic", d: 0 },
  { type: "approval", textAr: "تم اعتماد رسالة: عرض ترويجي — بيت المندي", textEn: "Message approved: Promo offer — Bayt Almandi", d: 1 },
  { type: "task", textAr: "تم توليد مسودة بالذكاء الاصطناعي لمنشور بيت المندي", textEn: "AI draft generated for Bayt Almandi post", d: 1 },
  { type: "bot", textAr: "تم تشغيل بوت واتساب — بيت المندي", textEn: "Bot activated: WhatsApp — Bayt Almandi", d: 2 },
  { type: "webhook", textAr: "استقبال عميل جديد عبر الويب هوك (Google Forms)", textEn: "New lead received via inbound webhook (Google Forms)", d: 2 },
  { type: "settings", textAr: "تم تحديث مفاتيح مزودات الذكاء الاصطناعي", textEn: "AI provider keys updated", d: 3 },
  { type: "client", textAr: "تمت إضافة عميل: متجر لمسة", textEn: "Client added: Lamsa Store", d: 4 },
];

const DEFAULT_CONFIG = {
  profile: {
    nameAr: "وكالة الجبالي بز للذكاء الاصطناعي",
    nameEn: "AljabaliBiz AI Agency",
    taglineAr: "نبني حلول الذكاء الاصطناعي التي تنمو بعملك",
    taglineEn: "AI solutions that grow with your business",
    email: "info@aljabalibiz.com",
    phone: "+967777111222",
  },
  providers: {
    geminiKey: "",
    openaiKey: "",
    anthropicKey: "",
    gmailUser: "",
    gmailAppPassword: "",
    placesKey: "",
    resendKey: "",
    resendFrom: "",
    sheetsServiceAccountJson: "",
    sheetId: "",
    sheetName: "العملاء",
  },
  prospecting: {
    dailyTarget: 50,
    countries: ["SA", "AE", "YE", "EG", "JO"],
    categories: ["مطاعم", "عيادات", "محلات", "مقاولات", "تعليم"],
  },
  webhookToken: "",
  lang: "ar",
};

async function seedIfEmpty(db: DB): Promise<void> {
  if (g.__abseeded) return;
  const existing = await db.select().from(settings).where(eq(settings.key, "config"));
  if (existing.length > 0) {
    g.__abseeded = true;
    return;
  }

  const inserted = await db.insert(clients).values(
    SEED_CLIENTS.map((c) => ({
      ...c,
      source: "prospecting",
      weaknesses: c.weaknesses,
      suggestedServices: c.suggestedServices,
      createdAt: ago(Math.floor(Math.random() * 20) + 1),
    })),
  ).returning({ id: clients.id });

  await db.insert(activities).values(
    SEED_ACTIVITIES.map((a) => ({
      type: a.type,
      textAr: a.textAr,
      textEn: a.textEn,
      at: ago(a.d),
    })),
  );

  // مهام وموافقات مرتبطة بالعملاء
  const firstId = inserted[0]?.id ?? null;
  await db.insert(tasks).values(
    SEED_TASKS.map((t, i) => ({ ...t, clientId: inserted[i % inserted.length]?.id ?? firstId })),
  );
  await db.insert(approvals).values(
    SEED_APPROVALS.map((a, i) => ({ ...a, clientId: inserted[i % inserted.length]?.id ?? firstId })),
  );
  await db.insert(bots).values(SEED_BOTS);
  await db.insert(webhooks).values([
    { name: "Google Forms — نموذج الموقع", direction: "inbound", secret: randomToken("in_"), active: true, events: ["lead.created"] },
    { name: "n8n — أتمتة عامة", direction: "outbound", url: "https://example.com/webhook", secret: randomToken("whsec_"), active: false, events: ["lead.created", "approval.decided"] },
  ]);
  await db.insert(settings).values([
    { key: "config", value: { ...DEFAULT_CONFIG, webhookToken: randomToken("in_") } },
  ]);

  g.__abseeded = true;
}

/* ------------------------------ مساعدات إعدادات ------------------------------ */

export type PlatformConfig = typeof DEFAULT_CONFIG;

export async function getConfig(db: DB): Promise<PlatformConfig> {
  const rows = await db.select().from(settings).where(eq(settings.key, "config"));
  const row = rows[0];
  if (!row) return DEFAULT_CONFIG;
  const val = row.value as Partial<PlatformConfig>;
  return {
    ...DEFAULT_CONFIG,
    ...val,
    profile: { ...DEFAULT_CONFIG.profile, ...(val.profile ?? {}) },
    providers: { ...DEFAULT_CONFIG.providers, ...(val.providers ?? {}) },
    prospecting: { ...DEFAULT_CONFIG.prospecting, ...(val.prospecting ?? {}) },
  };
}

export async function saveConfig(db: DB, patch: Partial<PlatformConfig>): Promise<PlatformConfig> {
  const current = await getConfig(db);
  const next: PlatformConfig = {
    ...current,
    ...patch,
    profile: { ...current.profile, ...(patch.profile ?? {}) },
    providers: { ...current.providers, ...(patch.providers ?? {}) },
    prospecting: { ...current.prospecting, ...(patch.prospecting ?? {}) },
  };
  await db
    .insert(settings)
    .values({ key: "config", value: next, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value: next, updatedAt: new Date() },
    });
  return next;
}

/** تشفير الحقول الحساسة قبل الحفظ (تُترك الفارغة كما هي للحفاظ على السر القديم) */
export function encryptProviderFields(providers: PlatformConfig["providers"]): PlatformConfig["providers"] {
  const out = { ...providers };
  const secretKeys: (keyof PlatformConfig["providers"])[] = [
    "geminiKey",
    "openaiKey",
    "anthropicKey",
    "gmailAppPassword",
    "placesKey",
    "resendKey",
    "sheetsServiceAccountJson",
  ];
  for (const k of secretKeys) {
    const v = out[k];
    if (v && !v.startsWith("v1.")) out[k] = encryptSecret(v);
  }
  return out;
}

export { DDL };
