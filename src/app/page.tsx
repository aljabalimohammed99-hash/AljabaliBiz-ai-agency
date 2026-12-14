"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Bot,
  ClipboardCheck,
  Compass,
  FileText,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { Badge, Button, EmptyState, PageHeader, Spinner, statusTone } from "@/components/ui";
import { BarRows, Donut, ScoreRing, StatCard } from "@/components/charts";

interface Stats {
  clients: {
    total: number;
    newToday: number;
    byCountry: { code: string; value: number }[];
    avgScore: number;
    scoreBands: { weak: number; mid: number; strong: number };
  };
  approvals: {
    pending: number;
    recent: {
      id: number;
      subject: string | null;
      channel: string;
      createdAt: string;
      clientName: string | null;
    }[];
  };
  tasks: { pending: number; drafted: number };
  bots: { live: number };
  prospecting: { target: number; newToday: number };
  activities: { id: number; type: string; textAr: string; textEn: string; at: string }[];
}

export default function OverviewPage() {
  const { t, lang, fmtNum, fmtDateTime, countryName } = useI18n();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/stats")
      .then((r) => r.json())
      .then((body) => {
        if (!alive) return;
        if (body.error) setError(body.error);
        else setStats(body);
      })
      .catch((e) => alive && setError(String(e)));
    return () => {
      alive = false;
    };
  }, []);

  if (error) {
    return (
      <EmptyState
        icon={<Zap size={40} />}
        title={t("common.error")}
        hint={error}
        action={
          <Button onClick={() => location.reload()}>{t("common.retry")}</Button>
        }
      />
    );
  }

  if (!stats) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner size={28} />
      </div>
    );
  }

  const targetPct = Math.min(
    100,
    Math.round((stats.prospecting.newToday / Math.max(1, stats.prospecting.target)) * 100),
  );
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;

  return (
    <div className="anim-fade">
      <PageHeader
        title={t("overview.title")}
        subtitle={t("overview.subtitle")}
        actions={
          <Link href="/prospecting">
            <Button>
              <Compass size={16} />
              {t("overview.runProspecting")}
            </Button>
          </Link>
        }
      />

      {/* بطاقات المؤشرات */}
      <div className="stagger grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label={t("overview.statClients")}
          value={fmtNum(stats.clients.total)}
          icon={<Users size={20} />}
          accent="indigo"
        />
        <StatCard
          label={t("overview.statNewToday")}
          value={fmtNum(stats.clients.newToday)}
          icon={<Compass size={20} />}
          accent="cyan"
          sub={`${t("overview.todayTarget")}: ${fmtNum(stats.prospecting.target)}`}
        />
        <StatCard
          label={t("overview.statApprovals")}
          value={fmtNum(stats.approvals.pending)}
          icon={<ClipboardCheck size={20} />}
          accent="amber"
        />
        <StatCard
          label={t("overview.statTasks")}
          value={fmtNum(stats.tasks.pending)}
          icon={<FileText size={20} />}
          accent="violet"
          sub={`${t("common.draft")}: ${fmtNum(stats.tasks.drafted)}`}
        />
        <StatCard
          label={t("overview.statBots")}
          value={fmtNum(stats.bots.live)}
          icon={<Bot size={20} />}
          accent="emerald"
        />
        <StatCard
          label={t("overview.statAvgScore")}
          value={fmtNum(stats.clients.avgScore)}
          icon={<Sparkles size={20} />}
          accent="rose"
        />
      </div>

      {/* شريط هدف اليوم */}
      <div className="card mt-4 flex flex-wrap items-center gap-4 p-4">
        <div className="min-w-40">
          <p className="text-xs font-bold text-slate-500">{t("overview.todayTarget")}</p>
          <p className="text-lg font-extrabold text-slate-800">
            {fmtNum(stats.prospecting.newToday)} / {fmtNum(stats.prospecting.target)}
          </p>
        </div>
        <div className="min-w-48 flex-1">
          <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-400">
            <span>{t("overview.completion")}</span>
            <span>{fmtNum(targetPct)}%</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all duration-1000"
              style={{ width: `${Math.max(3, targetPct)}%` }}
            />
          </div>
        </div>
        <Link href="/prospecting" className="ms-auto">
          <Button variant="secondary">
            {t("overview.viewAll")}
            <Arrow size={15} />
          </Button>
        </Link>
      </div>

      {/* الرسوم والقوائم */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-1">
          <h3 className="mb-4 text-sm font-extrabold text-slate-700">
            {t("overview.chartClients")}
          </h3>
          <BarRows
            data={stats.clients.byCountry.map((c) => ({
              label: countryName(c.code),
              value: c.value,
            }))}
          />
        </div>

        <div className="card flex flex-col items-center justify-center gap-3 p-5 lg:col-span-1">
          <h3 className="text-sm font-extrabold text-slate-700">
            {t("overview.chartScore")}
          </h3>
          <ScoreRing score={stats.clients.avgScore} />
          <Donut
            slices={[
              { label: t("overview.highScore"), value: stats.clients.scoreBands.strong, color: "#10b981" },
              { label: t("overview.midScore"), value: stats.clients.scoreBands.mid, color: "#f59e0b" },
              { label: t("overview.lowScore"), value: stats.clients.scoreBands.weak, color: "#f43f5e" },
            ]}
            size={110}
          />
        </div>

        <div className="card flex flex-col p-5 lg:col-span-1">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-700">
              {t("overview.recentApprovals")}
            </h3>
            <Link
              href="/approvals"
              className="text-xs font-bold text-indigo-600 hover:underline"
            >
              {t("overview.viewAll")}
            </Link>
          </div>
          {stats.approvals.recent.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">{t("approvals.empty")}</p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {stats.approvals.recent.map((a) => (
                <li
                  key={a.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-700">
                      {a.subject ?? "—"}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">
                      {a.clientName ?? "—"} · {fmtDateTime(a.createdAt)}
                    </p>
                  </div>
                  <Badge tone={statusTone(a.channel === "whatsapp" ? "contacted" : "pending")}>
                    {a.channel === "whatsapp" ? t("approvals.whatsapp") : t("approvals.email")}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* النشاط + إجراءات */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <div className="mb-3 flex items-center gap-2">
            <Activity size={16} className="text-indigo-500" />
            <h3 className="text-sm font-extrabold text-slate-700">
              {t("overview.recentActivity")}
            </h3>
          </div>
          {stats.activities.length === 0 ? (
            <p className="py-4 text-sm text-slate-400">{t("overview.noActivity")}</p>
          ) : (
            <ul className="relative flex flex-col gap-3 ps-4">
              <span className="absolute inset-y-1 start-0 w-px bg-slate-200" aria-hidden />
              {stats.activities.map((a) => (
                <li key={a.id} className="relative">
                  <span
                    className="absolute -start-[calc(var(--spacing)*4)+2px] top-1.5 h-2 w-2 rounded-full bg-indigo-400 ring-4 ring-indigo-100"
                    aria-hidden
                  />
                  <p className="text-sm text-slate-600">{lang === "ar" ? a.textAr : a.textEn}</p>
                  <p className="text-[11px] text-slate-400">{fmtDateTime(a.at)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card p-5">
          <h3 className="mb-3 text-sm font-extrabold text-slate-700">
            {t("overview.quickActions")}
          </h3>
          <div className="flex flex-col gap-2.5">
            <Link href="/clients">
              <Button variant="secondary" className="w-full justify-start">
                <Users size={16} />
                {t("overview.viewClients")}
              </Button>
            </Link>
            <Link href="/tasks">
              <Button variant="secondary" className="w-full justify-start">
                <FileText size={16} />
                {t("overview.viewTasks")}
              </Button>
            </Link>
            <Link href="/bots">
              <Button variant="secondary" className="w-full justify-start">
                <Bot size={16} />
                {t("nav.bots")}
              </Button>
            </Link>
            <Link href="/settings">
              <Button variant="secondary" className="w-full justify-start">
                <Sparkles size={16} />
                {t("nav.settings")}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
