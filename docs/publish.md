# نشر منصة الجبلي بزنس (Aljabali Biz)

## لماذا لا يعمل رابط المعاينة للعامة؟
بيئة المعاينة الحالية محمية ببوابة وصول تُرجع `403` لأي زائر لا يملك رمز الوصول (هذا سلوك البوابة وليس خطأ في التطبيق). الرابط العام الدائم يحتاج نشر المشروع على Vercel.

## نشر دائم على Vercel (خطوات دقيقة)

1. **أنشئ قاعدة بيانات سحابية** (Neon المجانية أو Vercel Postgres):
   - انسخ رابط الاتصال **Pooled** مع `?sslmode=require`.
   - نفّذ محتوى `vercel/schema.sql` في محرر SQL لإنشاء 25 جدولاً.

2. **ارفع المشروع إلى GitHub**:
   ```bash
   git remote add origin https://github.com/<USER>/<REPO>.git
   git push -u origin main
   ```

3. **استورد المشروع في Vercel**: <https://vercel.com/new> ← Import ← Framework: Next.js.

4. **أضف متغيرات البيئة** (Project → Settings → Environment Variables):

   | المفتاح | القيمة | إلزامي |
   |---|---|---|
   | `DATABASE_URL` | رابط Postgres السحابي Pooled | ✅ |
   | `ENCRYPTION_KEY` | `openssl rand -base64 32` (ثابت لا يتغير) | ✅ |
   | `CRON_SECRET` | `openssl rand -hex 32` (تشغيل الاستكشاف والوكلاء اليومي) | ✅ |
   | `APP_URL` | `https://<project>.vercel.app` | يُنصح |
   | `GEMINI_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` | مفاتيح AI (اختياري: كتابة الوكلاء تعمل بدونها) | اختياري |
   | `GMAIL_USER` + `GMAIL_APP_PASSWORD` أو `RESEND_API_KEY` | إرسال البريد بعد الاعتماد | اختياري |
   | `GOOGLE_PLACES_API_KEY` | استكشاف العملاء | اختياري |

5. **Deploy** ثم افتح `https://<project>.vercel.app/api/health` وتأكد من `{"ok":true}`.
6. من **الإعدادات والمزودات** اضغط «فحص جميع المزودات» وأدخل مفاتيحك (تُشفَّر في قاعدة البيانات).

## ما يعمل تلقائياً بعد النشر
- `/api/cron/prospecting` يومياً 04:00 UTC: استكشاف 50 عميلاً (السعودية 50%).
- `/api/cron/agents` يومياً 05:30 UTC: تقديم خط الوكلاء حتى بوابة الموافقة.
- **لا يُرسل أي بريد أو رسالة خارجية إلا بعد اعتمادك** في صفحة الموافقات.

## بديل: نشر يدوي عبر CLI
```bash
npm i -g vercel
vercel login
vercel link
vercel env add DATABASE_URL production
vercel env add ENCRYPTION_KEY production
vercel env add CRON_SECRET production
vercel --prod
```

> ملاحظة: بيئة العمل الحالية لا تحتوي على رمز Vercel أو مستودع GitHub مرتبط (فحص `api.vercel.com/v2/user` يعيد 403 بدون مصادقة)، لذلك يلزم تنفيذ الخطوتين 2 و3 بحسابك.
