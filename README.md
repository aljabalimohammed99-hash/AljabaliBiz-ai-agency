# AljabaliBiz AI Agency — منصة الجبالي بز للذكاء الاصطناعي

> **Aljabiz Marketing Platform** — Next.js 16 + PostgreSQL (Drizzle ORM) + Tailwind CSS 4
> منصة إدارة وكالة الذكاء الاصطناعي: ثنائية اللغة (عربي 🇾🇪 / إنجليزي 🇬🇧) مع دعم RTL كامل.

لوحة تحكم متكاملة لإدارة عملاء الوكالة وخدمات الذكاء الاصطناعي وروبوتات المحادثة.

## ✨ المميزات / Features

| الصفحة | الوصف |
|---|---|
| **نظرة عامة / Overview** | مؤشرات فورية: العملاء، الموافقات، المهام، الروبوتات، درجة الحضور الرقمي + رسوم بيانية |
| **العملاء / Clients** | CRM كامل: بحث، فلترة، إضافة/تعديل/حذف، تصدير **Excel** (exceljs) |
| **الاستكشاف / Discovery** | دورة يومية (50 نشاطاً) عبر Google Places مع تحليل الحضور الرقمي — ووضع تجريبي بدون مفتاح |
| **الموافقات / Approvals** | بوابة: لا يُرسل أي شيء للعملاء دون موافقتك الصريحة |
| **مهام المحتوى / Content Tasks** | مسودات المنشورات + توليد بالذكاء الاصطناعي (Gemini / OpenAI) |
| **الويب هوك / Webhooks** | استقبال عملاء من أي نموذج (يدعم المفاتيح العربية) + إرسال أحداث موقّعة HMAC-SHA256 |
| **الروبوتات / Chatbots** | بوتات واتساب/موقع/تيليجرام مع إحصائيات المحادثات |
| **الإعدادات / Providers** | مفاتيح Gemini/OpenAI/Claude/Gmail/Places/Resend/Sheets **مشفّرة AES-256-GCM** |

### تكاملات / Integrations
- **ويب هوك وارد:** `POST /api/webhooks/in/<TOKEN>` — أحداث `lead.created` (عربي/إنجليزي)، `ping`، `prospecting.run`
- **ويب هوك صادر:** توقيع `X-Aljabiz-Signature = sha256=HMAC(secret, ts + "." + body)` —
  يُرسل الأحداث **تلقائياً** بعد كل حدث: `lead.created`، `approval.decided`، `message.sent`، `prospecting.completed`
- **إرسال بريد فعلي:** من صفحة الموافقات عبر Resend (HTTPS) أو Gmail SMTP — بعد الاعتماد فقط، وفشل الإرسال لا يغيّر الحالة
- **Google Sheets:** زر `⇪ مزامنة Sheets` يضيف الصفوف الناقصة بوضع RAW (حساب خدمي من الإعدادات)
- **Cron:** `/api/cron/prospecting` (04:00 UTC) و `/api/cron/agents` (05:30 UTC) — محمية بـ `CRON_SECRET`
- **صحة النظام:** `GET /api/health` → `{"ok":true}`

## 🚀 التشغيل السريع / Quick Start

```bash
npm install
npm run dev        # http://localhost:3000
```

- **بدون تسجيل دخول** (منصة مالك واحد — حماية الرابط عبر Vercel Deployment Protection عند النشر).
- **قاعدة البيانات:** بدون `DATABASE_URL` يعمل التطبيق على **Postgres مدمج (PGlite)** في `data/pglite/`
  ويُزرع ببيانات تجريبية ثنائية اللغة تلقائياً. مع `DATABASE_URL` (Neon/Supabase) يستخدم Postgres الحقيقي.

```bash
# للنشر على Vercel — انظر docs/deploy-vercel.md
DATABASE_URL="postgresql://…?sslmode=require" npx drizzle-kit push
```

## ⚙️ الإعدادات / Environment

انسخ `.env.example` إلى `.env`:

| المفتاح | الوصف |
|---|---|
| `DATABASE_URL` | رابط Postgres (اختياري محلياً — إلزامي على Vercel) |
| `ENCRYPTION_KEY` | سر تشفير مفاتيح المزودات — **لا تغيّره بعد الحفظ** |
| `CRON_SECRET` | سر مهام Vercel Cron (بدونها ترفض المهام التنفيذ) |
| `GEMINI_API_KEY` / `OPENAI_API_KEY` / … | اختياري — يمكن إدخالها من `/settings` |

## 📚 التوثيق / Docs

- [`docs/deploy-vercel.md`](docs/deploy-vercel.md) — دليل النشر الكامل (Neon + Vercel + Sheets)
- [`docs/webhooks.md`](docs/webhooks.md) — ربط الويب هوك مع n8n / Make / Zapier / Google Forms
- [`docs/gmail.md`](docs/gmail.md) — ربط Gmail بكلمة مرور التطبيقات أو OAuth
- [`docs/publish.md`](docs/publish.md) — ملاحظات النشر والمعاينة
- [`docs/recovered/`](docs/recovered/) — ملفات الإعدادات الأصلية المستعادة من Google Drive
- [`vercel/schema.sql`](vercel/schema.sql) — مخطط Postgres للإنتاج

## 🗂️ البنية / Structure

```
src/
├── app/                 # الصفحات + مسارات API (Route Handlers)
│   ├── page.tsx         # نظرة عامة
│   ├── clients|prospecting|approvals|tasks|webhooks|bots|settings/
│   └── api/             # health, stats, clients(+export), settings(+test),
│                        # approvals, tasks, webhooks(in/out), bots,
│                        # prospecting/run, cron/{prospecting,agents}
├── components/          # shell (Sidebar/Topbar), ui (Modal/Badge/Toast), charts
├── db/schema.ts         # مخطط Drizzle
├── i18n/                # قواميس عربي/إنجليزي + مزوّد اللغة (RTL)
└── lib/                 # db (PGlite/Postgres), crypto (AES-256), ai, prospecting, api
```

## 🧪 الاختبارات السريعة

```bash
curl localhost:3000/api/health
curl -X POST localhost:3000/api/prospecting/run
curl -X POST localhost:3000/api/webhooks/in/in_… -H 'Content-Type: application/json' \
  -d '{"event":"lead.created","الاسم":"اختبار","الهاتف":"+966500000000"}'
```

---

صُنع بواسطة **فريق AljabaliBiz** — الوكالة تعمل على حلول الذكاء الاصطناعي للشركات العربية.
