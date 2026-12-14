"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, FileText, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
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

interface TaskRow {
  id: number;
  clientId: number | null;
  title: string;
  brief: string | null;
  status: string;
  draft: string | null;
  createdAt: string;
  clientName: string | null;
  clientCompany: string | null;
}

interface ClientLite {
  id: number;
  name: string;
  company: string | null;
}

export default function TasksPage() {
  const { t, fmtDate } = useI18n();
  const toast = useToast();

  const [rows, setRows] = useState<TaskRow[] | null>(null);
  const [clients, setClients] = useState<ClientLite[]>([]);
  const [filter, setFilter] = useState("all");
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<TaskRow | null>(null);
  const [form, setForm] = useState({ title: "", brief: "", clientId: "" });
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [viewing, setViewing] = useState<TaskRow | null>(null);
  const [confirmDel, setConfirmDel] = useState<TaskRow | null>(null);

  const load = useCallback(async () => {
    try {
      const [tasks, cls] = await Promise.all([
        api<TaskRow[]>("/api/tasks"),
        api<ClientLite[]>("/api/clients"),
      ]);
      setRows(tasks);
      setClients(cls.map((c) => ({ id: c.id, name: c.name, company: c.company })));
    } catch (e) {
      toast(String(e), "err");
      setRows([]);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = (rows ?? []).filter((r) => (filter === "all" ? true : r.status === filter));

  const statusLabel = (s: string) =>
    ({
      pending: t("tasks.statusPending"),
      drafted: t("tasks.statusDrafted"),
      done: t("tasks.statusDone"),
    })[s] ?? s;

  async function save() {
    if (!form.title.trim()) return toast(t("common.required"), "err");
    setSaving(true);
    try {
      if (editing) {
        await api(`/api/tasks/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify({ title: form.title, brief: form.brief, clientId: form.clientId ? Number(form.clientId) : null }),
        });
      } else {
        await api("/api/tasks", {
          method: "POST",
          body: JSON.stringify({
            title: form.title,
            brief: form.brief,
            clientId: form.clientId ? Number(form.clientId) : null,
          }),
        });
      }
      toast(t("common.saved"));
      setModal(false);
      load();
    } catch (e) {
      toast(String(e), "err");
    } finally {
      setSaving(false);
    }
  }

  async function patch(task: TaskRow, body: Record<string, unknown>, okMsg?: string) {
    setBusyId(task.id);
    try {
      await api(`/api/tasks/${task.id}`, { method: "PATCH", body: JSON.stringify(body) });
      toast(okMsg ?? t("common.saved"));
      load();
      setViewing(null);
    } catch (e) {
      const msg = String(e);
      toast(msg.includes("AI_REQUIRES_KEY") ? t("tasks.aiRequiresKey") : msg, "err");
    } finally {
      setBusyId(null);
    }
  }

  async function generate(task: TaskRow) {
    setBusyId(task.id);
    try {
      await api(`/api/tasks/${task.id}`, { method: "PATCH", body: JSON.stringify({ generate: true }) });
      toast(t("tasks.generated"));
      load();
      setViewing(null);
    } catch (e) {
      const msg = String(e);
      toast(msg.includes("AI_REQUIRES_KEY") ? t("tasks.aiRequiresKey") : msg, "err");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="anim-fade">
      <PageHeader
        title={t("tasks.title")}
        subtitle={t("tasks.subtitle")}
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setForm({ title: "", brief: "", clientId: "" });
              setModal(true);
            }}
          >
            <Plus size={16} />
            {t("tasks.add")}
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {[
          { id: "all", label: t("common.all") },
          { id: "pending", label: t("tasks.statusPending") },
          { id: "drafted", label: t("tasks.statusDrafted") },
          { id: "done", label: t("tasks.statusDone") },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              filter === tab.id
                ? "bg-indigo-600 text-white shadow-sm"
                : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {!rows ? (
        <div className="flex justify-center py-20">
          <Spinner size={28} />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<FileText size={40} />}
          title={t("tasks.empty")}
          hint={t("tasks.emptyHint")}
          action={
            <Button
              onClick={() => {
                setEditing(null);
                setForm({ title: "", brief: "", clientId: "" });
                setModal(true);
              }}
            >
              <Plus size={16} />
              {t("tasks.add")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((task) => (
            <div key={task.id} className="card flex flex-col p-4 anim-slide">
              <div className="mb-2 flex items-start justify-between gap-2">
                <Badge tone={statusTone(task.status)}>{statusLabel(task.status)}</Badge>
                <span className="text-[11px] text-slate-400">{fmtDate(task.createdAt)}</span>
              </div>
              <h3 className="text-sm font-extrabold leading-snug text-slate-800">{task.title}</h3>
              <p className="mt-1 text-xs font-semibold text-slate-400">
                {task.clientName
                  ? `${t("tasks.client")}: ${task.clientName}${task.clientCompany ? ` — ${task.clientCompany}` : ""}`
                  : "—"}
              </p>
              <p className="mt-2 line-clamp-2 flex-1 text-sm text-slate-500">
                {task.brief || t("tasks.noDraft")}
              </p>
              <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <Button variant="secondary" onClick={() => setViewing(task)}>
                  {t("common.view")}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setEditing(task);
                    setForm({
                      title: task.title,
                      brief: task.brief ?? "",
                      clientId: task.clientId ? String(task.clientId) : "",
                    });
                    setModal(true);
                  }}
                >
                  <Pencil size={14} />
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setConfirmDel(task)}
                  title={t("common.delete")}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* نافذة المهمة */}
      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title={editing ? t("tasks.editTitle") : t("tasks.addTitle")}
      >
        <div className="flex flex-col gap-3.5">
          <Field label={t("tasks.titleField")} required>
            <Input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>
          <Field label={t("tasks.client")}>
            <Select
              value={form.clientId}
              onChange={(e) => setForm({ ...form, clientId: e.target.value })}
            >
              <option value="">—</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.company ? ` — ${c.company}` : ""}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("tasks.brief")}>
            <Textarea
              rows={4}
              placeholder={t("tasks.briefPlaceholder")}
              value={form.brief}
              onChange={(e) => setForm({ ...form, brief: e.target.value })}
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

      {/* عرض المهمة + المسودة */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.title ?? ""}
        wide
      >
        {viewing && (
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Badge tone={statusTone(viewing.status)}>{statusLabel(viewing.status)}</Badge>
              {viewing.clientName && (
                <Badge tone="slate">
                  {t("tasks.client")}: {viewing.clientName}
                </Badge>
              )}
            </div>
            {viewing.brief && (
              <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-600">
                <p className="mb-1 text-xs font-bold text-slate-400">{t("tasks.brief")}</p>
                {viewing.brief}
              </div>
            )}
            <p className="mb-1.5 text-xs font-bold text-slate-400">{t("tasks.draft")}</p>
            {viewing.draft ? (
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 text-sm leading-relaxed whitespace-pre-line text-slate-700">
                {viewing.draft}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-400">
                {t("tasks.noDraft")}
              </p>
            )}
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <Button variant="secondary" onClick={() => setViewing(null)}>
                {t("common.close")}
              </Button>
              <Button
                disabled={busyId === viewing.id}
                onClick={() => generate(viewing)}
              >
                {busyId === viewing.id ? <Spinner size={15} /> : <Sparkles size={15} />}
                {t("tasks.generate")}
              </Button>
              {viewing.status === "pending" && (
                <Button
                  variant="success"
                  disabled={busyId === viewing.id || !viewing.draft}
                  onClick={() => patch(viewing, { status: "drafted" }, t("common.updated"))}
                >
                  <Check size={15} />
                  {t("tasks.markDrafted")}
                </Button>
              )}
              {viewing.status !== "done" && (
                <Button
                  variant="primary"
                  disabled={busyId === viewing.id}
                  onClick={() => patch(viewing, { status: "done" }, t("common.done"))}
                >
                  {t("tasks.markDone")}
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDel)}
        title={t("common.delete")}
        message={t("common.confirmDelete")}
        danger
        confirmLabel={t("common.delete")}
        onConfirm={async () => {
          if (!confirmDel) return;
          try {
            await api(`/api/tasks/${confirmDel.id}`, { method: "DELETE" });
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
