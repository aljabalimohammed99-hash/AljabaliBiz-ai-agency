"use client";

import { useI18n } from "@/i18n/provider";

/** أعمدة أفقية — مثالية لقائمة دول/فئات */
export function BarRows({
  data,
  color = "bg-indigo-500",
  max: maxProp,
}: {
  data: { label: string; value: number }[];
  color?: string;
  max?: number;
}) {
  const { fmtNum } = useI18n();
  const max = maxProp ?? Math.max(1, ...data.map((d) => d.value));
  if (!data.length) return null;
  return (
    <div className="flex flex-col gap-3">
      {data.map((d) => (
        <div key={d.label} className="grid grid-cols-[minmax(70px,auto)_1fr_auto] items-center gap-3">
          <span className="truncate text-xs font-semibold text-slate-600">{d.label}</span>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full ${color} transition-all duration-700`}
              style={{ width: `${Math.max(4, (d.value / max) * 100)}%` }}
            />
          </div>
          <span className="w-8 text-start text-xs font-bold tabular-nums text-slate-500">
            {fmtNum(d.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

/** دائرة مئوية — لدرجة الحضور المتوسطة */
export function ScoreRing({ score, size = 120 }: { score: number; size?: number }) {
  const { fmtNum, t } = useI18n();
  const r = 44;
  const c = 2 * Math.PI * r;
  const pct = Math.min(100, Math.max(0, score));
  const color = pct >= 75 ? "#10b981" : pct >= 50 ? "#f59e0b" : "#f43f5e";
  const band = pct >= 75 ? t("overview.highScore") : pct >= 50 ? t("overview.midScore") : t("overview.lowScore");
  return (
    <div className="flex flex-col items-center gap-1" style={{ width: size }}>
      <svg width={size} height={size} viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={r} fill="none" stroke="#e2e8f0" strokeWidth="9" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (pct / 100) * c}
          transform="rotate(-90 50 50)"
          style={{ transition: "stroke-dashoffset 0.9s cubic-bezier(0.22,1,0.36,1)" }}
        />
        <text
          x="50"
          y="49"
          textAnchor="middle"
          className="fill-slate-800"
          style={{ fontSize: 20, fontWeight: 800 }}
        >
          {fmtNum(Math.round(pct))}
        </text>
        <text
          x="50"
          y="64"
          textAnchor="middle"
          className="fill-slate-400"
          style={{ fontSize: 8, fontWeight: 600 }}
        >
          {band}
        </text>
      </svg>
    </div>
  );
}

/** دائرة مقطوعة — لتوزيع الحالات */
export function Donut({
  slices,
  size = 140,
}: {
  slices: { label: string; value: number; color: string }[];
  size?: number;
}) {
  const { fmtNum } = useI18n();
  const total = slices.reduce((s, x) => s + x.value, 0);
  const r = 40;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex flex-wrap items-center justify-center gap-5">
      <svg width={size} height={size} viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={r} fill="none" stroke="#f1f5f9" strokeWidth="12" />
        {total > 0 &&
          slices.map((s) => {
            const frac = s.value / total;
            const dash = frac * c;
            const el = (
              <circle
                key={s.label}
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth="12"
                strokeDasharray={`${dash} ${c - dash}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 50 50)"
              />
            );
            offset += dash;
            return el;
          })}
        <text
          x="50"
          y="47"
          textAnchor="middle"
          className="fill-slate-800"
          style={{ fontSize: 16, fontWeight: 800 }}
        >
          {fmtNum(total)}
        </text>
        <text
          x="50"
          y="61"
          textAnchor="middle"
          className="fill-slate-400"
          style={{ fontSize: 7.5, fontWeight: 600 }}
        >
          {total > 0 ? "✓" : ""}
        </text>
      </svg>
      <div className="flex flex-col gap-2">
        {slices.map((s) => (
          <div key={s.label} className="flex items-center gap-2 text-xs">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
            <span className="font-semibold text-slate-600">{s.label}</span>
            <span className="font-bold tabular-nums text-slate-800">{fmtNum(s.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** بطاقات إحصائية */
export function StatCard({
  label,
  value,
  icon,
  accent = "indigo",
  sub,
}: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  accent?: "indigo" | "emerald" | "amber" | "rose" | "cyan" | "violet";
  sub?: string;
}) {
  const accents: Record<string, string> = {
    indigo: "bg-indigo-50 text-indigo-600",
    emerald: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
    rose: "bg-rose-50 text-rose-600",
    cyan: "bg-cyan-50 text-cyan-600",
    violet: "bg-violet-50 text-violet-600",
  };
  return (
    <div className="card flex items-start gap-3.5 p-4 transition-shadow hover:shadow-md">
      <div className={`rounded-xl p-2.5 ${accents[accent]}`}>{icon}</div>
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-slate-500">{label}</p>
        <p className="mt-0.5 text-2xl font-extrabold tabular-nums tracking-tight text-slate-900">
          {value}
        </p>
        {sub && <p className="mt-0.5 truncate text-[11px] text-slate-400">{sub}</p>}
      </div>
    </div>
  );
}
