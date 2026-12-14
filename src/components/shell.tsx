"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  Bot,
  ClipboardCheck,
  Compass,
  FileText,
  LayoutDashboard,
  Menu,
  Settings,
  Users,
  Webhook,
  X,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { Spinner } from "./ui";
import type { DictKey } from "@/i18n/dictionaries";

const NAV: { href: string; key: DictKey; icon: typeof Users }[] = [
  { href: "/", key: "nav.overview", icon: LayoutDashboard },
  { href: "/clients", key: "nav.clients", icon: Users },
  { href: "/prospecting", key: "nav.prospecting", icon: Compass },
  { href: "/approvals", key: "nav.approvals", icon: ClipboardCheck },
  { href: "/tasks", key: "nav.tasks", icon: FileText },
  { href: "/webhooks", key: "nav.webhooks", icon: Webhook },
  { href: "/bots", key: "nav.bots", icon: Bot },
  { href: "/settings", key: "nav.settings", icon: Settings },
];

function titleKeyFor(pathname: string): DictKey {
  const hit = NAV.find((n) => (n.href === "/" ? pathname === "/" : pathname.startsWith(n.href)));
  return hit?.key ?? "nav.overview";
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { t } = useI18n();
  return (
    <nav className="flex flex-col gap-1 px-3">
      {NAV.map(({ href, key, icon: Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
              active
                ? "bg-indigo-500/15 text-white shadow-inner shadow-indigo-500/10"
                : "text-slate-400 hover:bg-white/5 hover:text-slate-100"
            }`}
          >
            <Icon size={18} className={active ? "text-indigo-300" : ""} />
            {t(key)}
            {active && (
              <span className="ms-auto h-1.5 w-1.5 rounded-full bg-indigo-400" aria-hidden />
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function Brand({ compact }: { compact?: boolean }) {
  const { lang } = useI18n();
  return (
    <div className={`flex items-center gap-2.5 ${compact ? "px-1" : "px-2"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="AljabaliBiz" className="h-9 w-9 rounded-xl shadow-sm" />
      <div className="min-w-0">
        <p className="truncate text-sm font-extrabold text-white">
          {lang === "ar" ? "الجبالي بز" : "AljabaliBiz"}
        </p>
        <p className="truncate text-[11px] text-slate-400">
          {lang === "ar" ? "وكالة الذكاء الاصطناعي" : "AI Agency"}
        </p>
      </div>
    </div>
  );
}

function HealthDot() {
  const { t } = useI18n();
  const [state, setState] = useState<"ok" | "fail" | "load">("load");
  useEffect(() => {
    let alive = true;
    const check = async () => {
      try {
        const res = await fetch("/api/health");
        const body = await res.json();
        if (alive) setState(body?.ok ? "ok" : "fail");
      } catch {
        if (alive) setState("fail");
      }
    };
    check();
    const iv = setInterval(check, 60_000);
    return () => {
      alive = false;
      clearInterval(iv);
    };
  }, []);
  return (
    <div
      className="hidden items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 md:flex"
      title={state === "ok" ? t("topbar.systemOk") : t("topbar.systemFail")}
    >
      {state === "load" ? (
        <Spinner size={12} />
      ) : (
        <span
          className={`h-2 w-2 rounded-full ${state === "ok" ? "bg-emerald-500" : "bg-rose-500"}`}
        />
      )}
      {state === "ok" ? t("topbar.systemOk") : t("topbar.systemFail")}
    </div>
  );
}

function LangToggle() {
  const { lang, toggle, t } = useI18n();
  return (
    <button
      onClick={toggle}
      title={t("topbar.language")}
      className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
    >
      🌐 {lang === "ar" ? "EN" : "عربي"}
    </button>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { t } = useI18n();
  const [drawer, setDrawer] = useState(false);

  useEffect(() => setDrawer(false), [pathname]);

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* الشريط الجانبي — سطح المكتب */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-slate-900 lg:flex">
        <div className="px-4 py-5">
          <Brand />
        </div>
        <NavLinks />
        <div className="mt-auto px-6 py-4 text-[11px] text-slate-500">
          v1.0 · Next.js 16
        </div>
      </aside>

      {/* درج الجوال */}
      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setDrawer(false)}>
          <div className="absolute inset-0 bg-slate-900/50 anim-fade" />
          <aside
            className="absolute inset-y-0 start-0 flex w-64 flex-col bg-slate-900 anim-slide"
            style={{ animationName: "ab-slide-up" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-4">
              <Brand compact />
              <button
                onClick={() => setDrawer(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label={t("nav.closeMenu")}
              >
                <X size={18} />
              </button>
            </div>
            <NavLinks onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}

      {/* المحتوى */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white/85 px-4 py-3 backdrop-blur md:px-6">
          <button
            onClick={() => setDrawer(true)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
            aria-label={t("nav.openMenu")}
          >
            <Menu size={20} />
          </button>
          {/* شعار الجوال */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" className="h-7 w-7 rounded-lg lg:hidden" />
          <h2 className="truncate text-sm font-bold text-slate-800 md:text-base">
            {t(titleKeyFor(pathname))}
          </h2>
          <div className="ms-auto flex items-center gap-2">
            <HealthDot />
            <LangToggle />
          </div>
        </header>
        <main className="min-w-0 flex-1 px-4 py-5 md:px-6 md:py-6">{children}</main>
      </div>
    </div>
  );
}
