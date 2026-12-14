"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  RefreshCw,
  Send,
  Trash2,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import {
  Badge,
  Button,
  ConfirmDialog,
  CopyButton,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Spinner,
  api,
  useToast,
} from "@/components/ui";

interface WebhookRow {
  id: number;
  name: string;
  direction: "inbound" | "outbound";
  url: string | null;
  secret: string;
  active: boolean;
  events: string[];
  lastDelivery: { at: string; status?: number; ms?: number } | null;
  createdAt: string;
}

export default function WebhooksPage() {
  const { t, fmtDateTime } = useI18n();
  const toast = useToast();

  const [rows, setRows] = useState<WebhookRow[] | null>(null);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ name: "", url: "", events: "lead.created" });
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState<WebhookRow | null>(null);
  const [testingId, setTestingId] = useState<number | null>(null);
  const [rotateConfirm, setRotateConfirm] = useState(false);

  const load = useCallback(async () => {
    try {
      setRows(await api<WebhookRow[]>("/api/webhooks"));
    } catch (e) {
      toast(String(e), "err");
      setRows([]);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const inbound = rows?.find((r) => r.direction === "inbound" && r.active) ?? rows?.find((r) => r.direction === "inbound");
  const outbound = (rows ?? []).filter((r) => r.direction === "outbound");

  const inboundUrl = inbound
    ? `${location.origin}/api/webhooks/in/${inbound.secret}`
    : "";

  async function save() {
    if (!form.name.trim()) return toast(t("common.required"), "err");
    setSaving(true);
    try {
      await api("/api/webhooks", {
        method: "POST",
        body: JSON.stringify({
          name: form.name,
          direction: "outbound",
          url: form.url,
          events: form.events
            .split(/[,\s]+/)
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      toast(t("common.created"));
      setModal(false);
      load();
    } catch (e) {
      toast(String(e), "err");
    } finally {
      setSaving(false);
    }
  }

  async function rotate() {
    if (!inbound) return;
    try {
      await api(`/api/webhooks/${inbound.id}`, {
        method: "PATCH",
        body: JSON.stringify({ rotate: true }),
      });
      toast(t("webhooks.rotatedActivity"));
      setRotateConfirm(false);
      load();
    } catch (e) {
      toast(String(e), "err");
    }
  }

  async function test(hook: WebhookRow) {
    setTestingId(hook.id);
    try {
      const res = await api<{ ok: boolean; status: number; ms: number }>(
        `/api/webhooks/out/${hook.id}/test`,
        { method: "POST" },
      );
      toast(res.ok ? t("webhooks.testOk") : t("webhooks.testFail"), res.ok ? "ok" : "err");
      load();
    } catch {
      toast(t("webhooks.testFail"), "err");
    } finally {
      setTestingId(null);
    }
  }

  return (
    <div className="anim-fade">
      <PageHeader
        title={t("webhooks.title")}
        subtitle={t("webhooks.subtitle")}
        actions={
          <Button
            onClick={() => {
              setForm({ name: "", url: "", events: "lead.created" });
              setModal(true);
            }}
          >
            <Plus size={16} />
            {t("webhooks.addDest")}
          </Button>
        }
      />

      {/* الوارد */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-gradient-to-r from-indigo-50 to-cyan-50 px-5 py-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <ArrowDownLeft size={18} />
          </span>
          <div className="min-w-48 flex-1">
            <h3 className="text-sm font-extrabold text-slate-800">{t("webhooks.inbound")}</h3>
            <p className="text-xs text-slate-500">{t("webhooks.inboundDesc")}</p>
          </div>
          <Badge tone="indigo">POST</Badge>
        </div>
        <div className="p-5">
          <div className="flex flex-wrap items-center gap-2">
            <code
              dir="ltr"
              className="min-w-0 flex-1 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700"
            >
              {inboundUrl || "—"}
            </code>
            <CopyButton value={inboundUrl} />
            <Button variant="secondary" onClick={() => setRotateConfirm(true)}>
              <RefreshCw size={15} />
              {t("webhooks.rotate")}
            </Button>
          </div>
          <p className="mt-3 text-xs text-slate-400">{t("webhooks.howto")}</p>
        </div>
      </div>

      {/* الصادر */}
      <h3 className="mb-3 mt-6 flex items-center gap-2 text-sm font-extrabold text-slate-700">
        <ArrowUpRight size={16} className="text-cyan-600" />
        {t("webhooks.outbound")}
        <span className="text-xs font-medium text-slate-400">— {t("webhooks.outboundDesc")}</span>
      </h3>

      {!rows ? (
        <div className="flex justify-center py-10">
          <Spinner size={26} />
        </div>
      ) : outbound.length === 0 ? (
        <EmptyState
          icon={<Send size={38} />}
          title={t("webhooks.empty")}
          hint={t("webhooks.emptyHint")}
          action={
            <Button
              onClick={() => {
                setForm({ name: "", url: "", events: "lead.created" });
                setModal(true);
              }}
            >
              <Plus size={16} />
              {t("webhooks.addDest")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {outbound.map((h) => (
            <div key={h.id} className="card p-4 anim-slide">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="truncate text-sm font-extrabold text-slate-800">{h.name}</h4>
                  <p dir="ltr" className="truncate text-xs text-slate-400">
                    {h.url}
                  </p>
                </div>
                <Badge tone={h.active ? "emerald" : "slate"}>
                  {h.active ? t("common.active") : t("common.paused")}
                </Badge>
              </div>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {h.events.map((ev) => (
                  <span
                    key={ev}
                    className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-500"
                  >
                    {ev}
                  </span>
                ))}
              </div>
              <p className="mb-3 text-[11px] text-slate-400">
                {t("webhooks.lastDelivery")}:{" "}
                {h.lastDelivery
                  ? `${fmtDateTime(h.lastDelivery.at)} · HTTP ${h.lastDelivery.status ?? "?"} · ${h.lastDelivery.ms ?? "?"}ms`
                  : t("webhooks.noDelivery")}
              </p>
              <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <Button
                  variant="secondary"
                  disabled={testingId === h.id}
                  onClick={() => test(h)}
                >
                  {testingId === h.id ? <Spinner size={14} /> : <Send size={14} />}
                  {testingId === h.id ? t("webhooks.testing") : t("webhooks.test")}
                </Button>
                <Button
                  variant="secondary"
                  onClick={async () => {
                    try {
                      await api(`/api/webhooks/${h.id}`, {
                        method: "PATCH",
                        body: JSON.stringify({ active: !h.active }),
                      });
                      load();
                    } catch (e) {
                      toast(String(e), "err");
                    }
                  }}
                >
                  {h.active ? t("common.paused") : t("common.active")}
                </Button>
                <Button variant="ghost" onClick={() => setConfirmDel(h)}>
                  <Trash2 size={15} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* إضافة وجهة */}
      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title={t("webhooks.addTitle")}
      >
        <div className="flex flex-col gap-3.5">
          <Field label={t("webhooks.destination")} required>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="n8n — أتمتة العملاء"
            />
          </Field>
          <Field label={t("webhooks.url")} required>
            <Input
              dir="ltr"
              value={form.url}
              onChange={(e) => setForm({ ...form, url: e.target.value })}
              placeholder="https://n8n.example/webhook"
            />
          </Field>
          <Field label={t("webhooks.events")} hint="lead.created, approval.decided, webhook.test, *">
            <Input
              dir="ltr"
              value={form.events}
              onChange={(e) => setForm({ ...form, events: e.target.value })}
            />
          </Field>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setModal(false)}>
            {t("common.cancel")}
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? <Spinner size={15} /> : <Plus size={15} />}
            {t("common.add")}
          </Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={rotateConfirm}
        title={t("webhooks.rotate")}
        message={t("webhooks.rotateConfirm")}
        onConfirm={rotate}
        onCancel={() => setRotateConfirm(false)}
      />

      <ConfirmDialog
        open={Boolean(confirmDel)}
        title={t("common.delete")}
        message={t("common.confirmDelete")}
        danger
        confirmLabel={t("common.delete")}
        onConfirm={async () => {
          if (!confirmDel) return;
          try {
            await api(`/api/webhooks/${confirmDel.id}`, { method: "DELETE" });
            toast(t("common.deleted"));
            setConfirmDel(null);
            load();
          } catch (e) {
            toast(String(e), "err");
          }
        }}
        onCancel={() => setConfirmDel(null)}
      />
    </div>
  );
}
