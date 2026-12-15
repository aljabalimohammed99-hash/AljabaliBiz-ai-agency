"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/provider";

/** يسجّل service worker ليعمل التطبيق دون اتصال ويُثبَّت على الشاشة */
export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    // بعد تحميل الصفحة بقليل — لا يتعارض مع HMR في التطوير
    const timer = window.setTimeout(() => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* التسجيل اختياري — لا نعطل التطبيق عند الفشل */
      });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, []);
  return null;
}

interface BIPEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** زر «ثبّت التطبيق»: Chrome/Android وmacOS عبر beforeinstallprompt، وiOS عبر إرشيد الإضافة */
export function InstallPwaButton() {
  const { lang } = useI18n();
  const [deferred, setDeferred] = useState<BIPEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [isIos, setIsIos] = useState(false);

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

    // iOS Safari لا يدعم beforeinstallprompt — نعرض إرشيد «مشاركة»
    const ua = window.navigator.userAgent;
    const ios =
      /iphone|ipad|ipod/i.test(ua) &&
      !/crios|fxios|edg/i.test(ua) &&
      typeof (window.navigator as unknown as { standalone?: boolean }).standalone === "undefined";
    setIsIos(ios);

    // مثبَّت مسبقاً؟ (Chrome: display-mode standalone)
    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed || (!deferred && !isIos)) return null;

  const ar = lang !== "en";

  if (showIosHelp) {
    return (
      <div
        role="dialog"
        aria-label={ar ? "طريقة التثبيت" : "How to install"}
        className="fixed bottom-4 inset-x-4 z-50 mx-auto max-w-sm rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl sm:inset-x-auto sm:right-4"
      >
        <p className="text-sm font-semibold text-slate-900">
          {ar ? "تثبيت على iPhone / iPad" : "Install on iPhone / iPad"}
        </p>
        <ol className="mt-2 list-decimal space-y-1 pe-4 text-xs leading-6 text-slate-600" dir={ar ? "rtl" : "ltr"}>
          <li>{ar ? "اضغط زر «مشاركة» في شريط المتصفح" : "Tap the Share button in the Safari toolbar"}</li>
          <li>{ar ? "اختر «إضافة إلى الشاشة الرئيسية»" : "Choose “Add to Home Screen”"}</li>
          <li>{ar ? "اضغط «إضافة»" : "Tap “Add”"}</li>
        </ol>
        <div className="mt-3 flex justify-end gap-2">
          <button
            onClick={() => setShowIosHelp(false)}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            {ar ? "لاحقاً" : "Later"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      onClick={async () => {
        if (deferred) {
          await deferred.prompt();
          await deferred.userChoice;
          setDeferred(null);
        } else {
          setShowIosHelp(true);
        }
      }}
      className="fixed bottom-4 z-50 inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-2xl hover:bg-slate-700 active:scale-95"
      style={{ insetInlineStart: "1rem", insetInlineEnd: "auto" }}
    >
      <span aria-hidden>📲</span>
      {ar ? "ثبّت التطبيق" : "Install app"}
    </button>
  );
}
