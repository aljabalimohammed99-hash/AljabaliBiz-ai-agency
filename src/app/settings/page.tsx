"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bot,
  Building2,
  CheckCircle2,
  Database,
  KeyRound,
  Mail,
  MapPin,
  RefreshCw,
  Search,
  Server,
  Shield,
  Sparkles,
  XCircle,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import {
  Badge,
  Button,
  Field,
  Input,
  PageHeader,
  Spinner,
  Textarea,
  api,
  useToast,
} from "@/components/ui";

interface SettingsResp {
  profile: {
    nameAr: string;
    nameEn: string;
    taglineAr: string;
    taglineEn: string;
    email: string;
    phone: string;
  };
  providers: Record<string, string | null>;
  prospecting: { dailyTarget: number; countries: string[]; categories: string[] };
  system: {
    dbType: string;
    encryptionConfigured: boolean;
    cronConfigured: boolean;
    hasGeminiEnv: boolean;
    node: string;
  };
}

type ProviderDef = {
  key: string;
  labelKey: Parameters<ReturnType<typeof useI18n>["t"]>[0];
  icon: typeof Sparkles;
  isSecret: boolean;
  needsGmailUser?: boolean;
};

const PROVIDERS: ProviderDef[] = [
  { key: "geminiKey", labelKey: "settings.gemini", icon: Sparkles, isSecret: true },
  { key: "openaiKey", labelKey: "settings.openai", icon: Sparkles, isSecret: true },
  { key: "anthropicKey", labelKey: "settings.anthropic", icon: Sparkles, isSecret: true },
  { key: "gmailUser", labelKey: "settings.gmailUser", icon: Mail, isSecret: false },
  { key: "gmailAppPassword", labelKey: "settings.gmailAppPassword", icon: Mail, isSecret: true, needsGmailUser: true },
  { key: "placesKey", labelKey: "settings.places", icon: Search, isSecret: true },
  { key: "resendKey", labelKey: "settings.resend", icon: Mail, isSecret: true },
  { key: "resendFrom", labelKey: "settings.resendFrom", icon: Mail, isSecret: false },
  { key: "sheetsServiceAccountJson", labelKey: "settings.sheetsJson", icon: Database, isSecret: true },
  { key: "sheetId", labelKey: "settings.sheetId", icon: Database, isSecret: false },
  { key: "sheetName", labelKey: "settings.sheetName", icon: Database, isSecret: false },
];

export default function SettingsPage() {
  const { t, lang } = useI18n();
  const toast = useToast();

  const [tab, setTab] = useState<"providers" | "profile" | "system">("providers");
  const [data, setData] = useState<SettingsResp | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [profile, setProfile] = useState<SettingsResp["profile"] | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, { ok: boolean; message: string }>>({});
  const [health, setHealth] = useState<{ ok: boolean; db?: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const s = await api<SettingsResp>("/api/settings");
      setData(s);
      setProfile(s.profile);
      setDraft({});
      const h = await fetch("/api/health").then((r) => r.json()).catch(() => ({ ok: false }));
      setHealth(h);
    } catch (e) {
      toast(String(e), "err");
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function saveProviders() {
    setSaving(true);
    try {
      const providers: Record<string, string> = {};
      for (const [k, v] of Object.entries(draft)) {
        if (v.trim()) providers[k] = v.trim(); // الفارغة تُترك للمحفوظ
      }
      await api("/api/settings", { method: "PUT", body: JSON.stringify({ providers }) });
      toast(t("common.saved"));
      setDraft({});
      load();
    } catch (e) {
      toast(String(e), "err");
    } finally {
      setSaving(false);
    }
  }

  async function saveProfile() {
    if (!profile) return;
    setSaving(true);
    try {
      await api("/api/settings", { method: "PUT", body: JSON.stringify({ profile }) });
      toast(t("common.saved"));
      load();
    } catch (e) {
      toast(String(e), "err");
    } finally {
      setSaving(false);
    }
  }

  async function testProvider(p: ProviderDef) {
    setTesting(p.key);
    try {
      const res = await api<{ ok: boolean; message: string }>("/api/settings/test", {
        method: "POST",
        body: JSON.stringify({ provider: p.key, value: draft[p.key] || undefined }),
      });
      setTestResults((prev) => ({ ...prev, [p.key]: res }));
      toast(res.message, res.ok ? "ok" : "err");
    } catch (e) {
      setTestResults((prev) => ({ ...prev, [p.key]: { ok: false, message: String(e) } }));
      toast(String(e), "err");
    } finally {
      setTesting(null);
    }
  }

  const tabs = [
    { id: "providers", label: t("settings.tabProviders"), icon: KeyRound },
    { id: "profile", label: t("settings.tabProfile"), icon: Building2 },
    { id: "system", label: t("settings.tabSystem"), icon: Server },
  ] as const;

  return (
    <div className="anim-fade">
      <PageHeader title={t("settings.title")} subtitle={t("settings.subtitle")} />

      <div className="mb-5 flex flex-wrap gap-1.5">
        {tabs.map((tabDef) => (
          <button
            key={tabDef.id}
            onClick={() => setTab(tabDef.id)}
            className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition cursor-pointer ${
              tab === tabDef.id
                ? "bg-indigo-600 text-white shadow-sm"
                : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            <tabDef.icon size={14} />
            {tabDef.label}
          </button>
        ))}
      </div>

      {!data ? (
        <div className="flex justify-center py-20">
          <Spinner size={28} />
        </div>
      ) : tab === "providers" ? (
        <div>
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-semibold leading-relaxed text-amber-800">
            <Shield size={14} className="me-1.5 inline" />
            {t("settings.subtitle")} — {t("settings.encryptionStable")}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {PROVIDERS.map((p) => {
              const saved = data.providers[p.key];
              const result = testResults[p.key];
              return (
                <div key={p.key} className="card p-4">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-extrabold text-slate-700">
                      <p.icon size={16} className="text-indigo-500" />
                      {t(p.labelKey)}
                    </span>
                    {result && (
                      <Badge tone={result.ok ? "emerald" : "rose"}>
                        {result.ok ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                        {result.ok ? t("settings.testOk") : t("settings.testFail")}
                      </Badge>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      type={p.isSecret ? "password" : "text"}
                      dir="ltr"
                      autoComplete="off"
                      placeholder={
                        saved && saved !== "__DECRYPT_FAILED__"
                          ? t("settings.masked", { value: saved })
                          : saved === "__DECRYPT_FAILED__"
                            ? "⚠ فك التشفير فشل — أعد إدخال المفتاح"
                            : t("settings.notConfigured")
                      }
                      value={draft[p.key] ?? ""}
                      onChange={(e) => setDraft({ ...draft, [p.key]: e.target.value })}
                      className="flex-1"
                    />
                    <Button
                      variant="secondary"
                      disabled={testing === p.key}
                      onClick={() => testProvider(p)}
                      title={t("settings.test")}
                    >
                      {testing === p.key ? <Spinner size={14} /> : t("settings.test")}
                    </Button>
                  </div>
                  {p.isSecret && (
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      {t("settings.leaveBlankKeep")}
                    </p>
                  )}
                  {result && !result.ok && (
                    <p dir="auto" className="mt-1.5 break-words text-[11px] text-rose-500">
                      {result.message}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="sticky bottom-4 mt-4 flex justify-end">
            <Button onClick={saveProviders} disabled={saving} className="shadow-lg">
              {saving ? <Spinner size={15} /> : <KeyRound size={15} />}
              {t("settings.save")}
            </Button>
          </div>
        </div>
      ) : tab === "profile" && profile ? (
        <div className="card max-w-2xl p-5">
          <div className="grid gap-3.5 md:grid-cols-2">
            <Field label={t("settings.nameAr")}>
              <Input
                value={profile.nameAr}
                onChange={(e) => setProfile({ ...profile, nameAr: e.target.value })}
              />
            </Field>
            <Field label={t("settings.nameEn")}>
              <Input
                dir="ltr"
                value={profile.nameEn}
                onChange={(e) => setProfile({ ...profile, nameEn: e.target.value })}
              />
            </Field>
            <Field label={t("settings.taglineAr")} className="md:col-span-2">
              <Textarea
                rows={2}
                value={profile.taglineAr}
                onChange={(e) => setProfile({ ...profile, taglineAr: e.target.value })}
              />
            </Field>
            <Field label={t("settings.taglineEn")} className="md:col-span-2">
              <Textarea
                dir="ltr"
                rows={2}
                value={profile.taglineEn}
                onChange={(e) => setProfile({ ...profile, taglineEn: e.target.value })}
              />
            </Field>
            <Field label={t("common.email")}>
              <Input
                dir="ltr"
                value={profile.email}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
              />
            </Field>
            <Field label={t("common.phone")}>
              <Input
                dir="ltr"
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
              />
            </Field>
          </div>
          <div className="mt-5 flex justify-end">
            <Button onClick={saveProfile} disabled={saving}>
              {saving ? <Spinner size={15} /> : null}
              {t("common.save")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-700">
              <Server size={16} className="text-indigo-500" />
              {t("settings.system")}
            </h3>
            <ul className="flex flex-col gap-2.5 text-sm">
              <li className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-500">{t("settings.dbType")}</span>
                <Badge tone={data.system.dbType === "postgres" ? "emerald" : "cyan"}>
                  {data.system.dbType === "postgres"
                    ? t("settings.dbPostgres")
                    : t("settings.dbPglite")}
                </Badge>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-500">{t("settings.health")}</span>
                <Badge tone={health?.ok ? "emerald" : "rose"}>
                  {health?.ok ? "✓ OK" : "✕ FAIL"}
                </Badge>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-500">{t("settings.encryption")}</span>
                <Badge tone={data.system.encryptionConfigured ? "emerald" : "amber"}>
                  {data.system.encryptionConfigured ? "ENCRYPTION_KEY" : "derived"}
                </Badge>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-500">Node.js</span>
                <Badge tone="slate">{data.system.node}</Badge>
              </li>
            </ul>
            <Button variant="secondary" className="mt-4" onClick={load}>
              <RefreshCw size={15} />
              {t("common.refresh")}
            </Button>
          </div>

          <div className="card p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-700">
              <Bot size={16} className="text-cyan-500" />
              {t("settings.cron")}
            </h3>
            <ul className="flex flex-col gap-2.5 text-sm">
              <li className="flex items-center justify-between gap-2">
                <span className="text-slate-500">{t("settings.cronProspecting")}</span>
                <Badge tone={data.system.cronConfigured ? "emerald" : "rose"}>
                  {data.system.cronConfigured ? "✓" : "✕"}
                </Badge>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="text-slate-500">{t("settings.cronAgents")}</span>
                <Badge tone={data.system.cronConfigured ? "emerald" : "rose"}>
                  {data.system.cronConfigured ? "✓" : "✕"}
                </Badge>
              </li>
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              {t("settings.cronSecret")}:{" "}
              {data.system.cronConfigured ? "•••• (env)" : t("settings.cronMissing")}
            </p>
            <p className="mt-2 text-xs text-slate-400">{t("settings.docs")}</p>
          </div>

          <div className="card p-5 md:col-span-2">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-700">
              <MapPin size={16} className="text-amber-500" />
              {t("prospecting.countries")} / {t("prospecting.categories")}
            </h3>
            <div className="flex flex-wrap gap-2">
              {data.prospecting.countries.map((c) => (
                <Badge key={c} tone="indigo">
                  {c}
                </Badge>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {data.prospecting.categories.map((c) => (
                <Badge key={c} tone="amber">
                  {c}
                </Badge>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-400">
              {t("prospecting.target")}: {data.prospecting.dailyTarget} · lang={lang}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
