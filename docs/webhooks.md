# دليل ربط الويب هوك في منصة الجبلي بزنس

توفّر المنصة نوعين من الويب هوك في صفحة **«الويب هوك والتكامل»** (`/webhooks`):

1. **ويب هوك وارد (Inbound):** رابط سري تعطيه للخدمات الخارجية؛ أي طلب `POST` بصيغة عميل ينشئ عميلاً في CRM تلقائياً.
2. **ويب هوك صادر (Outbound):** رابط تحدده أنت (n8n / Make / Zapier / خادمك)؛ ترسل إليه المنصة أحداثها موقّعة بتوقيع HMAC.

استبدل `https://YOUR-DOMAIN` برابط نشرك على Vercel (أو رابط المعاينة). أثناء التطوير المحلي استخدم نفقاً مثل `cloudflared tunnel --url http://localhost:3000`.

---

## 1) الويب هوك الوارد — استقبال عملاء من أي مكان

من صفحة `/webhooks` انسخ الرابط:

```
https://YOUR-DOMAIN/api/webhooks/in/<TOKEN>
```

الرابط نفسه سري؛ من يعرفه يستطيع الإرسال إليه. يمكنك تجديده في أي وقت (يبطل القديم فوراً).

### إنشاء عميل من نموذج أو أتمتة

```bash
curl -X POST 'https://YOUR-DOMAIN/api/webhooks/in/<TOKEN>' \
  -H 'Content-Type: application/json' \
  -d '{
    "event": "lead.created",
    "name": "أحمد محمد",
    "company": "مؤسسة النور",
    "email": "ahmed@example.com",
    "phone": "+966501234567",
    "city": "الرياض",
    "country": "SA",
    "industry": "مطاعم",
    "notes": "جاء من نموذج الموقع"
  }'
```

الاستجابة:

```json
{ "ok": true, "event": "lead.created", "client_id": 12, "deduplicated": false }
```

- تُقبل أيضاً المفاتيح العربية: `الاسم`، `البريد`، `الهاتف`، `الشركة`، `المدينة`، `الدولة`، `النشاط`، `ملاحظات`.
- التكرار: إذا وُجد عميل بنفس البريد أو الهاتف يُحدَّث بدل إنشاء سجل جديد (`deduplicated: true`).
- `event: "ping"` يعيد `{ ok:true, pong:true }` للفحص من أدوات المراقبة (cron-job.org وغيرها).
- `event: "prospecting.run"` يشغّل دورة الاستكشاف اليومي والتحليل والكتابة فوراً (مفيد كبديل لـ Vercel Cron من GitHub Actions أو n8n).

### الربط مع Google Forms / Sheets عبر Apps Script

في ملف Google Sheet المرتبط بالنموذج، افتح **Extensions → Apps Script** والصق:

```javascript
const WEBHOOK_URL = "https://YOUR-DOMAIN/api/webhooks/in/<TOKEN>";

function onFormSubmit(e) {
  const r = e.namedValues;
  const payload = {
    event: "lead.created",
    name: (r["الاسم"] || [""])[0],
    email: (r["البريد الإلكتروني"] || [""])[0],
    phone: (r["الجوال"] || [""])[0],
    city: (r["المدينة"] || [""])[0],
    source: "google-form",
  };
  UrlFetchApp.fetch(WEBHOOK_URL, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });
}
```

ثم من **Triggers** أضف مشغّلاً `onFormSubmit` عند إرسال النموذج.

### الربط مع n8n / Make / Zapier

- **n8n:** استخدم عقدة HTTP Request (أو Webhook → HTTP Request)، الطريقة `POST`، URL هو رابط المنصة، Body JSON كما في المثال.
- **Make:** أضف وحدة HTTP → Make a request، الطريقة POST، واكتب JSON في Body.
- **Zapier:** استخدم إجراء **Webhooks by Zapier → POST**.

---

## 2) الويب هوك الصادر — استقبال أحداث المنصة في نظامك

في صفحة `/webhooks` أضف وجهة باسم ورابط (`https://...`) واختر الأحداث. بعد الإنشاء يظهر **سر التوقيع** `whsec_...` مرة واحدة فقط؛ احفظه في خدمتك.

الترويسات المرسلة:

| الترويسة | المعنى |
|---|---|
| `X-Aljabiz-Event` | اسم الحدث مثل `lead.created` |
| `X-Aljabiz-Timestamp` | وقت الإرسال (ثواني Unix) |
| `X-Aljabiz-Signature` | `sha256=<HMAC-SHA256(secret, timestamp + "." + rawBody)>` |

الجسم:

```json
{ "id": "evt_...", "event": "lead.created", "created_at": "...", "data": { "...": "..." } }
```

الأحداث المتاحة: `lead.created`، `leads.imported`، `prospecting.completed`، `approval.decided`، `message.sent`، `webhook.test`، أو `*` لكل الأحداث.

### التحقق من التوقيع في Node.js / n8n Code

```javascript
const crypto = require("crypto");
function verifyAljabiz(secret, headers, rawBody) {
  const ts = headers["x-aljabiz-timestamp"];
  const sig = headers["x-aljabiz-signature"];
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false; // 5 دقائق
  const expected = "sha256=" + crypto
    .createHmac("sha256", secret)
    .update(`${ts}.${rawBody}`)
    .digest("hex");
  const a = Buffer.from(sig), b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
```

في n8n استخدم عقدة **Code** قبل معالجة الحدث، أو ضع السر في **Credentials** من نوع Header Auth. في Make/Zapier يمكن التحقق داخل خطوة Code/Run JavaScript.

### مثال مستقبل محلي للاختبار

```bash
# في نافذة طرفية: يشغل مستقبلاً على 4099 ويطبع أي طلب
node -e 'require("http").createServer((q,s)=>{let b="";q.on("data",c=>b+=c);q.on("end",()=>{console.log(q.headers["x-aljabiz-event"],q.headers["x-aljabiz-signature"],b);s.end("ok")})}).listen(4099)'
```

ثم أضف وجهة الرابط `http://127.0.0.1:4099/hook` (أو رابط نفاق HTTPS للاختبار من Vercel) واضغط «اختبار». ستظهر التسليمة في جدول «آخر التسليمات الصادرة» مع رمز HTTP ومدة الاستجابة.

---

## ملاحظات أمنية وتشغيلية

- رابط الوارد وسر التوقيع يعاملان ككلمات مرور: لا تضعهما في كود عام أو مستودع Git.
- على Vercel تأكد أن متغير `APP_URL` أو رابط المشروع هو نفسه المستخدم في أي إعداد خارجي (مثل Google OAuth redirect).
- الويب هوك الصادر ينتظر 7 ثوانٍ كحد أقصى ويسجّل النتيجة؛ فشل الوجهة لا يوقف عملية المنصة الأساسية (اعتماد، إرسال، استيراد).
- لإرسال رسائل بريد حقيقية يبقى شرط الموافقة قائماً؛ الويب هوك لا يتجاوز بوابة الاعتماد.
- إشعارات Gmail الواردة عبر Google Pub/Sub تحتاج إعداد موضوع Pub/Sub واشتراك push إلى رابط الوارد مع الحدث `gmail-pubsub`؛ تكامل Gmail الحالي في المنصة مخصص للإرسال عبر كلمة مرور التطبيقات أو OAuth بصلاحية `gmail.send` فقط، ولا يقرأ صندوق الوارد.
