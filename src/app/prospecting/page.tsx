"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Compass, Play, RefreshCw, Sparkles, Target } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import {
  Badge,
  Button,
  PageHeader,
  Spinner,
  api,
  useToast,
} from "@/components/ui";
import { StatCard } from "@/components/charts";
import type { Client } from "@/db/schema";

interface SettingsResp {
  prospecting: { dailyTarget: number; countries: string[]; categories: string[] };
}

interface RunResult {
  mode: "live" | "demo";
  found: number;
  added: number;
  skipped: number;
  message?: string;
}

export default function ProspectingPage() {
  const { t, fmtDate, countryName } = useI18n();
  const toast = useToast();

  const [config, setConfig] = useState<SettingsResp["prospecting"] | null>(null);
  const [recent, setRecent] = useState<Client[]>([]);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [lastRun, setLastRun] = useState<string | null>(null);

  useEffect(() => {
    setLastRun(localStorage.getItem("ab_last_run"));
  }, []);

  const load = useCallback(async () => {
    try {
      const [s, clients] = await Promise.all([
        api<SettingsResp>("/api/settings"),
        api<Client[]>("/api/clients"),
      ]);
      setConfig(s.prospecting);
      setRecent(
        clients
          .filter((c) => c.source === "demo" || c.source === "prospecting")
          .slice(0, 12),
      );
    } catch (e) {
      toast(String(e), "err");
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function run() {
    setRunning(true);
    try {
      const res = await api<RunResult>("/api/prospecting/run", { method: "POST" });
      setResult(res);
      if (res.message === "TARGET_REACHED") {
        toast(t("overview.todayTarget") + " ✓");
      } else {
        toast(t("prospecting.added", { n: res.added }));
      }
      const stamp = new Date().toISOString();
      localStorage.setItem("ab_last_run", stamp);
      setLastRun(stamp);
      load();
    } catch (e) {
      toast(String(e), "err");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="anim-fade">
      <PageHeader
        title={t("prospecting.title")}
        subtitle={t("prospecting.subtitle")}
        actions={
          <Button onClick={run} disabled={running}>
            {running ? <Spinner size={15} /> : <Play size={16} />}
            {running ? t("prospecting.running") : t("prospecting.run")}
          </Button>
        }
      />

      <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={t("prospecting.target")}
          value={config ? config.dailyTarget : "…"}
          icon={<Target size={20} />}
          accent="indigo"
          sub={t("overview.todayTarget")}
        />
        <StatCard
          label={t("prospecting.lastRun")}
          value={lastRun ? fmtDate(lastRun) : t("prospecting.never")}
          icon={<RefreshCw size={20} />}
          accent="cyan"
          sub={t("prospecting.runsToday")}
        />
        <StatCard
          label={t("prospecting.countries")}
          value={config ? config.countries.length : "…"}
          icon={<Compass size={20} />}
          accent="violet"
          sub={t("prospecting.share")}
        />
        <StatCard
          label={t("prospecting.categories")}
          value={config ? config.categories.length : "…"}
          icon={<Sparkles size={20} />}
          accent="amber"
        />
      </div>

      {/* تنبيه الوضع التجريبي */}
      <div className="mt-4 flex flex-wrap items-start gap-3 rounded-xl border border-cyan-200 bg-cyan-50 p-4 text-sm text-cyan-900">
        <Badge tone="cyan">{t("common.demoBadge")}</Badge>
        <div className="min-w-52 flex-1">
          <p className="font-semibold">{t("prospecting.requiresKey")}</p>
          <p className="mt-0.5 text-xs opacity-80">{t("prospecting.demoNote")}</p>
        </div>
      </div>

      {/* نتيجة آخر تشغيل */}
      {result && result.message !== "TARGET_REACHED" && (
        <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 anim-slide">
          <CheckCircle2 size={18} />
          <span className="font-bold">{t("prospecting.found", { n: result.found })}</span>
          <span>· {t("prospecting.added", { n: result.added })}</span>
          {result.skipped > 0 && <span>· {t("prospecting.skipped", { n: result.skipped })}</span>}
          <Badge tone={result.mode === "live" ? "emerald" : "cyan"}>
            {result.mode === "live" ? "Live" : t("common.demoBadge")}
          </Badge>
        </div>
      )}

      {/* الإعدادات المستهدفة */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h3 className="mb-3 text-sm font-extrabold text-slate-700">
            {t("prospecting.countries")}
          </h3>
          <div className="flex flex-wrap gap-2">
            {config?.countries.map((c) => (
              <span
                key={c}
                className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 ring-1 ring-inset ring-indigo-200"
              >
                {countryName(c)} {c === "SA" && <span className="opacity-70">· 50%</span>}
              </span>
            ))}
          </div>
          <h3 className="mb-3 mt-5 text-sm font-extrabold text-slate-700">
            {t("prospecting.categories")}
          </h3>
          <div className="flex flex-wrap gap-2">
            {config?.categories.map((c) => (
              <span
                key={c}
                className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700 ring-1 ring-inset ring-amber-200"
              >
                {c}
              </span>
            ))}
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-3.5">
            <h3 className="text-sm font-extrabold text-slate-700">
              {t("common.results")} — {t("nav.prospecting")}
            </h3>
          </div>
          {recent.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-400">
              {t("prospecting.noResults")}
            </p>
          ) : (
            <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
              {recent.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cyan-50 text-xs font-extrabold text-cyan-700">
                    {c.company?.slice(0, 1) ?? c.name.slice(0, 1)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-700">
                      {c.company || c.name}
                    </p>
                    <p className="truncate text-xs text-slate-400">
                      {c.category} · {countryName(c.country)}
                    </p>
                  </div>
                  <span
                    className={`rounded-md px-2 py-0.5 text-xs font-extrabold ${
                      c.score >= 75
                        ? "bg-emerald-50 text-emerald-700"
                        : c.score >= 50
                          ? "bg-amber-50 text-amber-700"
                          : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {c.score}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
