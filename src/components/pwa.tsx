"use client";

import { useCallback, useEffect, useState } from "react";
import { useI18n } from "@/i18n/provider";

/** يسجّل service worker ليعمل التطبيق دون اتصال ويُثبَّت على الشاشة */
export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    // نسجّل فوراً: كلما سجّل مبكراً أصبح التطبيق قابلاً للتثبيت أسرع
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* التسجيل اختياري — لا نعطل التطبيق عند الفشل */
    });
  }, []);
  return null;
}

interface BIPEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type Platform = "ios" | "android" | "desktop";

interface Diag {
  /** هل الصفحة داخل إطار (iframe)؟ المتصفح يمنع التثبيت من الإطارات */
  frame: boolean;
  sw: "active" | "pending" | "none" | "unknown";
  manifest: boolean | null;
}

/**
 * زر «ثبّت التطبيق» — ظاهر دائماً (ما لم يكن مثبَّتاً مسبقاً):
 * - متصفح يدعم التثبيت وصفحة مستقلة → نافذة التثبيت الرسمية مباشرة
 * - داخل إطار معاينة أو بدون دعم رسمي → نافذة إرشادات + تشخيص + «فتح في تبويب جديد»
 */
export function InstallPwaButton() {
  const { lang } = useI18n();
  const [deferred, setDeferred] = useState<BIPEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState<Platform>("desktop");
  const [diag, setDiag] = useState<Diag>({ frame: false, sw: "unknown", manifest: null });
  const [copied, setCopied] = useState(false);

  const diagnose = useCallback(async () => {
    let frame = false;
    try {
      frame = window.self !== window.top;
    } catch {
      frame = true; // تعذّر الوصول لـ top ⇒ داخل إطار
    }
    let sw: Diag["sw"] = "none";
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      sw = reg?.active ? "active" : reg ? "pending" : "none";
    } catch {
      sw = "none";
    }
    let manifest: boolean | null = null;
    try {
      manifest = (await fetch("/manifest.json", { method: "HEAD" })).ok;
    } catch {
      manifest = false;
    }
    setDiag({ frame, sw, manifest });
  }, []);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BIPEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    const ua = window.navigator.userAgent;
    const ios =
      /iphone|ipad|ipod/i.test(ua) &&
      !/crios|fxios|edg/i.test(ua) &&
      typeof (window.navigator as unknown as { standalone?: boolean }).standalone === "undefined";
    setPlatform(ios ? "ios" : /android/i.test(ua) ? "android" : "desktop");

    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);
    void diagnose();

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [diagnose]);

  if (installed) return null;

  const ar = lang !== "en";

  const steps: Record<Platform, string[]> = {
    ios: ar
      ? [
          "اضغط زر «مشاركة» في شريط Safari السفلي",
          "اختر «إضافة إلى الشاشة الرئيسية»",
          "اضغط «إضافة» — سيظهر الشعار بين تطبيقاتك",
        ]
      : [
          "Tap the Share button in the Safari toolbar",
          "Choose “Add to Home Screen”",
          "Tap “Add” — the icon appears on your home screen",
        ],
    android: ar
      ? [
          "افتح قائمة المتصفح (⋮) أعلى الشاشة",
          "اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»",
          "اضغط «تثبيت» — يعمل بملء الشاشة بدون شريط المتصفح",
        ]
      : [
          "Open the browser menu (⋮) at the top",
          "Choose “Install app” or “Add to Home screen”",
          "Tap “Install” — it runs full-screen without the browser bar",
        ],
    desktop: ar
      ? [
          "افتح قائمة المتصفح (⋮) أعلى الشاشة",
          "اختر «تثبيت AljabaliBiz…» / «Install app»",
          "سيُثبَّت كنافذة مستقلة في حاسوبك",
        ]
      : [
          "Open the browser menu (⋮) at the top",
          "Choose “Install AljabaliBiz…” / “Install app”",
          "It installs as a standalone window on your computer",
        ],
  };

  const installNow = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const choice = await deferred.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setDeferred(null);
  };

  const handleClick = () => {
    // نفتح النافذة دائماً أولاً — ضمان رد بصري حتى لو باءت النافذة الرسمية بالصمت
    void diagnose().then(() => {
      setOpen(true);
      if (deferred && !diag.frame) void installNow();
    });
  };

  if (open) {
    return (
      <>
        <div
          role="dialog"
          aria-label={ar ? "تثبيت التطبيق" : "Install app"}
          className="fixed bottom-4 z-50 w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl"
          style={{ insetInlineStart: "1rem", insetInlineEnd: "auto" }}
        >
          <p className="text-sm font-semibold text-slate-900">
            {ar ? "تثبيت التطبيق على جهازك" : "Install the app on your device"}
          </p>
          {deferred && !diag.frame && (
            <p className="mt-1 text-xs text-slate-600">
              {ar
                ? "قد تظهر نافذة المتصفح الرسمية (شريط في أسفل الشاشة). إن لم تظهر — اتبع الخطوات أدناه."
                : "The browser's native prompt may appear (bar at the bottom). If it doesn't — follow the steps below."}
            </p>
          )}

          {diag.frame && (
            <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
              <p className="text-xs font-semibold text-amber-800">
                {ar
                  ? "⚠️ أنت داخل إطار معاينة — المتصفح يمنع التثبيت من الإطارات."
                  : "⚠️ You are inside a preview iframe — browsers block installs from iframes."}
              </p>
              <a
                href={typeof window !== "undefined" ? window.location.href : "/"}
                target="_blank"
                rel="noopener"
                className="mt-2 block w-full rounded-lg bg-amber-600 px-3 py-2 text-center text-xs font-bold text-white hover:bg-amber-700"
              >
                {ar ? "↗ افتح الصفحة في تبويب جديد ثم ثبّت" : "↗ Open in a new tab, then install"}
              </a>
              {typeof window !== "undefined" && (
                <div className="mt-2">
                  <p className="text-[11px] font-semibold text-amber-800">
                    {ar
                      ? "لم يفتح التبويب؟ انسخ الرابط وافتحه يدوياً:"
                      : "Tab didn't open? Copy the link and open it manually:"}
                  </p>
                  <div
                    dir="ltr"
                    className="mt-1 select-all overflow-x-auto whitespace-nowrap rounded-lg bg-white px-2 py-1.5 font-mono text-[10px] text-slate-600"
                  >
                    {window.location.href}
                  </div>
                  <button
                    onClick={async () => {
                      try {
                        // الرابط الكامل مع رمز الجلسة — بدونه يعيد الخادم 403
                        await navigator.clipboard.writeText(window.location.href);
                        setCopied(true);
                        window.setTimeout(() => setCopied(false), 2000);
                      } catch {
                        /* حدّ النسخ غير متاح — الرابط محدد أصلاً للنسخ اليدوي */
                      }
                    }}
                    className="mt-1.5 w-full rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-200"
                  >
                    {copied ? (ar ? "✓ تم النسخ" : "✓ Copied") : ar ? "📋 نسخ الرابط" : "📋 Copy link"}
                  </button>
                  <p className="mt-1.5 text-[11px] leading-5 text-amber-800">
                    {ar
                      ? "← ثم افتح تبويباً جديداً في Chrome والصق الرابط، واضغط زر التثبيت هناك."
                      : "← Then open a new Chrome tab, paste it, and tap the install button there."}
                  </p>
                </div>
              )}
              <p className="mt-2 text-[11px] leading-5 text-amber-700">
                {ar
                  ? "💡 ملاحظة: التثبيت يعمل على الروابط العامة فقط (مثل بعد النشر على Vercel) — داخل معاينة Arena استخدم المنصة مباشرة بدون تثبيت."
                  : "💡 Note: installs only work on public URLs (e.g. after deploying to Vercel) — inside Arena's preview, use the platform directly without installing."}
              </p>
            </div>
          )}

          <ol className="mt-2 list-decimal space-y-1 ps-5 text-xs leading-6 text-slate-600">
            {steps[platform].map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>

          <p
            dir="ltr"
            className="mt-3 rounded-lg bg-slate-100 px-2 py-1.5 font-mono text-[10px] text-slate-500"
          >
            SW: {diag.sw} · manifest: {diag.manifest === null ? "?" : diag.manifest ? "✓" : "✗"} ·
            frame: {diag.frame ? "yes" : "no"} · mode: browser
          </p>

          <div className="mt-3 flex flex-wrap justify-end gap-2">
            {deferred && !diag.frame && (
              <button
                onClick={() => void installNow()}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
              >
                {ar ? "تثبيت الآن (رسمي)" : "Install now (native)"}
              </button>
            )}
            <button
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              {ar ? "إغلاق" : "Close"}
            </button>
          </div>
        </div>
        {diag.frame && (
          <div className="fixed inset-0 z-40 bg-slate-900/20" onClick={() => setOpen(false)} />
        )}
      </>
    );
  }

  return (
    <button
      onClick={handleClick}
      className="fixed bottom-4 z-50 inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-2xl hover:bg-slate-700 active:scale-95"
      style={{ insetInlineStart: "1rem", insetInlineEnd: "auto" }}
    >
      <span aria-hidden>📲</span>
      {ar ? "ثبّت التطبيق" : "Install app"}
    </button>
  );
}
