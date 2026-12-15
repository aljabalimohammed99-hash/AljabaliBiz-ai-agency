"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/provider";

/** يسجّل service worker ليعمل التطبيق دون اتصال ويُثبَّت على الشاشة */
export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    // في الإنتاج نسجّل فوراً (مهم لإطلاق حدث التثبيت)؛ في التطوير نتأخر قليلاً حتى لا يتعارض مع HMR
    const delay = process.env.NODE_ENV === "production" ? 0 : 1500;
    const timer = window.setTimeout(() => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* التسجيل اختياري — لا نعطل التطبيق عند الفشل */
      });
    }, delay);
    return () => window.clearTimeout(timer);
  }, []);
  return null;
}

interface BIPEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type Platform = "ios" | "android" | "desktop";

/**
 * زر «ثبّت التطبيق» — ظاهر دائماً (ما لم يكن مثبَّتاً مسبقاً):
 * 1) عند توفر beforeinstallprompt → يفتح نافذة التثبيت الرسمية
 * 2) وإلا → إرشادات الخطوات اليدوية حسب المنصة (iOS / Android / سطح المكتب)
 */
export function InstallPwaButton() {
  const { lang } = useI18n();
  const [deferred, setDeferred] = useState<BIPEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [platform, setPlatform] = useState<Platform>("desktop");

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

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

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

  if (showHelp) {
    return (
      <div
        role="dialog"
        aria-label={ar ? "طريقة التثبيت" : "How to install"}
        className="fixed bottom-4 z-50 mx-auto w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl"
        style={{ insetInlineStart: "1rem", insetInlineEnd: "auto" }}
      >
        <p className="text-sm font-semibold text-slate-900">
          {ar ? "تثبيت التطبيق على جهازك" : "Install the app on your device"}
        </p>
        <ol className="mt-2 list-decimal space-y-1 ps-5 text-xs leading-6 text-slate-600">
          {steps[platform].map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
        <div className="mt-3 flex justify-end gap-2">
          {!deferred && platform !== "ios" && (
            <button
              onClick={() => setShowHelp(false)}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              {ar ? "جاهز" : "Got it"}
            </button>
          )}
          <button
            onClick={async () => {
              if (deferred) {
                await deferred.prompt();
                await deferred.userChoice;
                setDeferred(null);
                setShowHelp(false);
              } else {
                setShowHelp(false);
              }
            }}
            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
          >
            {deferred ? (ar ? "تثبيت الآن" : "Install now") : ar ? "إغلاق" : "Close"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      onClick={() => {
        if (deferred) void deferred.prompt();
        else setShowHelp(true);
      }}
      className="fixed bottom-4 z-50 inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-2xl hover:bg-slate-700 active:scale-95"
      style={{ insetInlineStart: "1rem", insetInlineEnd: "auto" }}
    >
      <span aria-hidden>📲</span>
      {ar ? "ثبّت التطبيق" : "Install app"}
    </button>
  );
}
