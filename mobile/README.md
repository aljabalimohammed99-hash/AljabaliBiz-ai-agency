# 📱 AljabaliBiz — تطبيق الهاتف (Expo / React Native)

تطبيق أصلي لمنصة **الجبالي بز للذكاء الاصطناعي** — نفس بيانات النسخة الويب عبر الـ API.

## المزايا / Features
- 📊 **اللوحة**: إحصائيات العملاء، الموافقات، المهام، الروبوتات وسجل النشاطات
- 👥 **العملاء**: قائمة مع بحث + بطاقة تفاصيل (نقاط الضعف، الخدمات المقترحة، المهام والرسائل المرتبطة)
- ✅ **الموافقات**: اعتماد / رفض / إرسال فعلي بالبريد — بنفس مسارات الويب
- ⚙️ **الإعدادات**: عنوان النسخة الويب، اختبار الاتصال، تبديل اللغة AR/EN
- 🌐 ثنائي اللغة عربي/إنجليزي مع دعم RTL

## التشغيل المحلي / Run locally
```bash
cd mobile
npm install
npx expo start
```
- امسح رمز QR بتطبيق **Expo Go** (Android/iOS)
- أو `npm run android` / `npm run ios` (محاكي)

## الإعداد الأول / First-time setup
1. شغّل النسخة الويب أولاً (جذر المستودع: `npm run dev`)
2. من تبويب **الإعدادات** أدخل عنوان الويب — الافتراضي `http://localhost:3000`
   - على جهاز آخر في نفس الشبكة: استخدم عنوان IP للحاسوب مثل `http://192.168.1.20:3000`
   - بعد النشر على Vercel: أدخل رابط النشر الكامل
3. اضغط **اختبار الاتصال** ✓

## بناء ملف APK للنشر / Build an APK
> يتطلب حساب Google/Expo وبناء سحابي — لن يُبنى من هذا المستودع تلقائياً.

```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview   # ملف APK جاهز للتثبيت
eas build -p android                     # أو AAB لمتجر Google Play
```

## اختبار أنواع TypeScript / Typecheck
```bash
npx tsc --noEmit
```

---

## 🌐 English

Native mobile app for the **AljabaliBiz AI Agency** platform (Expo SDK 58 / React Native 0.88). It talks to the same Next.js API as the web version.

- **Run:** `cd mobile && npm install && npx expo start` → scan with Expo Go
- **Setup:** Settings tab → enter your web app URL → Test connection
- **APK:** `eas build -p android --profile preview` (requires an Expo account — not built here)
- The installable **web app (PWA)** lives in the main project — open the web version in the phone browser and choose *Add to Home Screen*.
