"use client";

import { useCallback, useEffect, useState } from "react";
import { Bot, MessageCircle, Pencil, Plus, Send, Trash2, Zap } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  Spinner,
  Textarea,
  api,
  statusTone,
  useToast,
} from "@/components/ui";

interface BotRow {
  id: number;
  name: string;
  platform: string;
  status: string;
  greeting: string | null;
  conversations: number;
  createdAt: string;
}

const PLATFORM_ICON: Record<string, typeof Bot> = {
  web: Bot,
  whatsapp: MessageCircle,
  telegram: Send,
  messenger: MessageCircle,
};

export default function BotsPage() {
  const { t, fmtNum } = useI18n();
  const toast = useToast();

  const [rows, setRows] = useState<BotRow[] | null>(null);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<BotRow | null>(null);
  const [form, setForm] = useState({ name: "", platform: "web", greeting: "", status: "draft" });
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState<BotRow | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setRows(await api<BotRow[]>("/api/bots"));
    } catch (e) {
      toast(String(e), "err");
      setRows([]);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const platformLabel = (p: string) =>
    ({
      web: t("bots.web"),
      whatsapp: t("bots.whatsapp"),
      telegram: t("bots.telegram"),
      messenger: t("bots.messenger"),
    })[p] ?? p;

  const statusLabel = (s: string) =>
    ({ live: t("common.live"), paused: t("common.paused"), draft: t("common.draft") })[s] ?? s;

  async function save() {
    if (!form.name.trim()) return toast(t("common.required"), "err");
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        platform: form.platform,
        greeting: form.greeting,
        status: form.status,
      };
      if (editing) {
        await api(`/api/bots/${editing.id}`, { method: "PATCH", body: JSON.stringify(payload) });
        toast(t("common.updated"));
      } else {
        await api("/api/bots", { method: "POST", body: JSON.stringify(payload) });
        toast(t("common.created"));
      }
      setModal(false);
      load();
    } catch (e) {
      toast(String(e), "err");
    } finally {
      setSaving(false);
    }
  }

  async function setStatus(bot: BotRow, status: string) {
    setBusyId(bot.id);
    try {
      await api(`/api/bots/${bot.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      toast(
        status === "live" ? t("bots.activated", { name: bot.name }) : t("bots.deactivated", { name: bot.name }),
      );
      load();
    } catch (e) {
      toast(String(e), "err");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="anim-fade">
      <PageHeader
        title={t("bots.title")}
        subtitle={t("bots.subtitle")}
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setForm({ name: "", platform: "web", greeting: "", status: "draft" });
              setModal(true);
            }}
          >
            <Plus size={16} />
            {t("bots.add")}
          </Button>
        }
      />

      {!rows ? (
        <div className="flex justify-center py-20">
          <Spinner size={28} />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<Bot size={42} />}
          title={t("bots.empty")}
          hint={t("bots.emptyHint")}
          action={
            <Button
              onClick={() => {
                setEditing(null);
                setForm({ name: "", platform: "web", greeting: "", status: "draft" });
                setModal(true);
              }}
            >
              <Plus size={16} />
              {t("bots.add")}
            </Button>
          }
        />
      ) : (
        <div className="stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((bot) => {
            const Icon = PLATFORM_ICON[bot.platform] ?? Bot;
            return (
              <div key={bot.id} className="card flex flex-col p-4">
                <div className="mb-3 flex items-start justify-between gap-2">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                      bot.status === "live"
                        ? "bg-emerald-100 text-emerald-600"
                        : bot.status === "paused"
                          ? "bg-slate-100 text-slate-500"
                          : "bg-amber-100 text-amber-600"
                    }`}
                  >
                    <Icon size={19} />
                  </span>
                  <Badge tone={statusTone(bot.status)}>{statusLabel(bot.status)}</Badge>
                </div>
                <h3 className="text-sm font-extrabold text-slate-800">{bot.name}</h3>
                <p className="mt-0.5 text-xs font-semibold text-slate-400">
                  {platformLabel(bot.platform)}
                </p>
                {bot.greeting && (
                  <p className="mt-2 line-clamp-2 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-500">
                    “{bot.greeting}”
                  </p>
                )}
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                    <Zap size={13} className="text-cyan-500" />
                    {fmtNum(bot.conversations)} {t("bots.conversations")}
                  </div>
                  <div className="flex gap-1">
                    {bot.status !== "live" ? (
                      <Button
                        variant="success"
                        className="!px-2.5 !py-1.5 text-xs"
                        disabled={busyId === bot.id}
                        onClick={() => setStatus(bot, "live")}
                      >
                        {t("common.live")}
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        className="!px-2.5 !py-1.5 text-xs"
                        disabled={busyId === bot.id}
                        onClick={() => setStatus(bot, "paused")}
                      >
                        {t("common.paused")}
                      </Button>
                    )}
                    <button
                      onClick={() => {
                        setEditing(bot);
                        setForm({
                          name: bot.name,
                          platform: bot.platform,
                          greeting: bot.greeting ?? "",
                          status: bot.status,
                        });
                        setModal(true);
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 cursor-pointer"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      onClick={() => setConfirmDel(bot)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title={editing ? t("bots.editTitle") : t("bots.addTitle")}
      >
        <div className="flex flex-col gap-3.5">
          <Field label={t("common.name")} required>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3.5">
            <Field label={t("bots.platform")}>
              <Select
                value={form.platform}
                onChange={(e) => setForm({ ...form, platform: e.target.value })}
              >
                <option value="web">{t("bots.web")}</option>
                <option value="whatsapp">{t("bots.whatsapp")}</option>
                <option value="telegram">{t("bots.telegram")}</option>
                <option value="messenger">{t("bots.messenger")}</option>
              </Select>
            </Field>
            <Field label={t("common.status")}>
              <Select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="draft">{t("common.draft")}</option>
                <option value="paused">{t("common.paused")}</option>
                <option value="live">{t("common.live")}</option>
              </Select>
            </Field>
          </div>
          <Field label={t("bots.greeting")}>
            <Textarea
              rows={3}
              value={form.greeting}
              onChange={(e) => setForm({ ...form, greeting: e.target.value })}
            />
          </Field>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setModal(false)}>
            {t("common.cancel")}
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? <Spinner size={15} /> : null}
            {t("common.save")}
          </Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDel)}
        title={t("common.delete")}
        message={t("bots.deleteConfirm")}
        danger
        confirmLabel={t("common.delete")}
        onConfirm={async () => {
          if (!confirmDel) return;
          try {
            await api(`/api/bots/${confirmDel.id}`, { method: "DELETE" });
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
