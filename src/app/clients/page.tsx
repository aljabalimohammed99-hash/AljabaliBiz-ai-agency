"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  Globe,
  Users,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { COUNTRIES } from "@/i18n/dictionaries";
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
import type { Client } from "@/db/schema";

type ClientForm = Partial<Client> & { weaknessesText?: string; suggestedText?: string };

const EMPTY: ClientForm = {
  name: "",
  company: "",
  email: "",
  phone: "",
  country: "SA",
  city: "",
  category: "",
  site: "",
  score: 50,
  status: "new",
  notes: "",
};

export default function ClientsPage() {
  const { t, fmtDate, fmtNum, countryName } = useI18n();
  const toast = useToast();

  const [rows, setRows] = useState<Client[] | null>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [form, setForm] = useState<ClientForm>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState<Client | null>(null);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    try {
      setRows(await api<Client[]>("/api/clients"));
    } catch (e) {
      toast(String(e), "err");
      setRows([]);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!rows) return [];
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (status !== "all" && r.status !== status) return false;
      if (!needle) return true;
      return [r.name, r.company, r.email, r.phone, r.city]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(needle));
    });
  }, [rows, q, status]);

  function openAdd() {
    setEditing(null);
    setForm(EMPTY);
    setModal(true);
  }

  function openEdit(c: Client) {
    setEditing(c);
    setForm({
      ...c,
      weaknessesText: (c.weaknesses ?? []).join("، "),
      suggestedText: (c.suggestedServices ?? []).join("، "),
    });
    setModal(true);
  }

  async function save() {
    if (!form.name?.trim()) {
      toast(t("common.required"), "err");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        company: form.company || null,
        email: form.email || null,
        phone: form.phone || null,
        country: form.country || null,
        city: form.city || null,
        category: form.category || null,
        site: form.site || null,
        score: Number(form.score ?? 0),
        status: form.status ?? "new",
        notes: form.notes || null,
        weaknesses: (form.weaknessesText ?? "")
          .split(/[،,]/)
          .map((s) => s.trim())
          .filter(Boolean),
        suggestedServices: (form.suggestedText ?? "")
          .split(/[،,]/)
          .map((s) => s.trim())
          .filter(Boolean),
      };
      if (editing) {
        await api(`/api/clients/${editing.id}`, { method: "PATCH", body: JSON.stringify(payload) });
        toast(t("common.updated"));
      } else {
        await api("/api/clients", { method: "POST", body: JSON.stringify(payload) });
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

  async function remove() {
    if (!confirmDel) return;
    try {
      await api(`/api/clients/${confirmDel.id}`, { method: "DELETE" });
      toast(t("common.deleted"));
      setConfirmDel(null);
      load();
    } catch (e) {
      toast(String(e), "err");
    }
  }

  async function exportExcel() {
    setExporting(true);
    try {
      const lang = document.documentElement.lang === "en" ? "en" : "ar";
      const res = await fetch(`/api/clients/export?lang=${lang}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `aljabalibiz-clients-${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast(t("clients.exported"));
    } catch (e) {
      toast(String(e), "err");
    } finally {
      setExporting(false);
    }
  }

  const statusLabel = (s: string) =>
    ({
      new: t("clients.statusNew"),
      contacted: t("clients.statusContacted"),
      client: t("clients.statusClient"),
      rejected: t("clients.statusRejected"),
    })[s] ?? s;

  const sourceLabel = (s: string) =>
    ({
      manual: t("clients.sourceManual"),
      prospecting: t("clients.sourceProspecting"),
      webhook: t("clients.sourceWebhook"),
      demo: t("clients.sourceDemo"),
    })[s] ?? s;

  return (
    <div className="anim-fade">
      <PageHeader
        title={t("clients.title")}
        subtitle={t("clients.subtitle")}
        actions={
          <>
            <Button variant="secondary" onClick={exportExcel} disabled={exporting}>
              {exporting ? <Spinner size={15} /> : <Download size={16} />}
              {t("common.export")}
            </Button>
            <Button onClick={openAdd}>
              <Plus size={16} />
              {t("clients.add")}
            </Button>
          </>
        }
      />

      {/* أدوات البحث */}
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-56 flex-1 md:max-w-sm">
          <Search
            size={16}
            className="absolute top-1/2 start-3 -translate-y-1/2 text-slate-400"
          />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("clients.searchPlaceholder")}
            className="ps-9"
          />
        </div>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-44">
          <option value="all">{t("clients.statusAll")}</option>
          <option value="new">{t("clients.statusNew")}</option>
          <option value="contacted">{t("clients.statusContacted")}</option>
          <option value="client">{t("clients.statusClient")}</option>
          <option value="rejected">{t("clients.statusRejected")}</option>
        </Select>
        <span className="text-xs font-bold text-slate-400">
          {rows ? t("clients.count", { n: filtered.length }) : "…"}
        </span>
      </div>

      {!rows ? (
        <div className="flex justify-center py-20">
          <Spinner size={28} />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Users size={40} />}
          title={t("clients.empty")}
          hint={t("clients.emptyHint")}
          action={
            <Button onClick={openAdd}>
              <Plus size={16} />
              {t("clients.add")}
            </Button>
          }
        />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-start text-xs font-bold uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 text-start">{t("common.name")}</th>
                <th className="px-4 py-3 text-start">{t("common.country")}</th>
                <th className="px-4 py-3 text-start">{t("clients.category")}</th>
                <th className="px-4 py-3 text-start">{t("clients.score")}</th>
                <th className="px-4 py-3 text-start">{t("common.status")}</th>
                <th className="px-4 py-3 text-start">{t("common.source")}</th>
                <th className="px-4 py-3 text-start">{t("common.createdAt")}</th>
                <th className="px-4 py-3 text-end">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id} className="table-row-hover border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-extrabold text-indigo-600">
                        {c.name.slice(0, 1)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-800">{c.name}</p>
                        <p className="truncate text-xs text-slate-400">
                          {c.company || c.email || "—"}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{countryName(c.country)}</td>
                  <td className="px-4 py-3 text-slate-600">{c.category || "—"}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex min-w-9 justify-center rounded-md px-2 py-0.5 text-xs font-extrabold tabular-nums ${
                        c.score >= 75
                          ? "bg-emerald-50 text-emerald-700"
                          : c.score >= 50
                            ? "bg-amber-50 text-amber-700"
                            : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {fmtNum(c.score)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={statusTone(c.status)}>{statusLabel(c.status)}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={c.source === "demo" ? "cyan" : "slate"}>
                      {sourceLabel(c.source)}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{fmtDate(c.createdAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      {c.site && (
                        <a
                          href={c.site}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                          title={t("clients.site")}
                        >
                          <Globe size={15} />
                        </a>
                      )}
                      <button
                        onClick={() => openEdit(c)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 cursor-pointer"
                        title={t("common.edit")}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        onClick={() => setConfirmDel(c)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        title={t("common.delete")}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* نافذة الإضافة/التعديل */}
      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title={editing ? t("clients.editTitle") : t("clients.addTitle")}
        wide
      >
        <div className="grid gap-3.5 md:grid-cols-2">
          <Field label={t("common.name")} required>
            <Input
              value={form.name ?? ""}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Field>
          <Field label={t("common.company")}>
            <Input
              value={form.company ?? ""}
              onChange={(e) => setForm({ ...form, company: e.target.value })}
            />
          </Field>
          <Field label={t("common.email")}>
            <Input
              type="email"
              dir="ltr"
              value={form.email ?? ""}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </Field>
          <Field label={t("common.phone")}>
            <Input
              dir="ltr"
              value={form.phone ?? ""}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </Field>
          <Field label={t("common.country")}>
            <Select
              value={form.country ?? "SA"}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
            >
              {Object.entries(COUNTRIES).map(([code, c]) => (
                <option key={code} value={code}>
                  {c.ar} — {c.en}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("common.city")}>
            <Input
              value={form.city ?? ""}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
          </Field>
          <Field label={t("clients.category")}>
            <Input
              value={form.category ?? ""}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            />
          </Field>
          <Field label={t("clients.site")}>
            <Input
              dir="ltr"
              placeholder="https://"
              value={form.site ?? ""}
              onChange={(e) => setForm({ ...form, site: e.target.value })}
            />
          </Field>
          <Field label={`${t("clients.score")} (0–100)`}>
            <Input
              type="number"
              min={0}
              max={100}
              value={form.score ?? 0}
              onChange={(e) => setForm({ ...form, score: Number(e.target.value) })}
            />
          </Field>
          <Field label={t("common.status")}>
            <Select
              value={form.status ?? "new"}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="new">{t("clients.statusNew")}</option>
              <option value="contacted">{t("clients.statusContacted")}</option>
              <option value="client">{t("clients.statusClient")}</option>
              <option value="rejected">{t("clients.statusRejected")}</option>
            </Select>
          </Field>
          <Field label={t("clients.weaknesses")} className="md:col-span-2" hint="، ">
            <Textarea
              rows={2}
              value={form.weaknessesText ?? ""}
              onChange={(e) => setForm({ ...form, weaknessesText: e.target.value })}
            />
          </Field>
          <Field label={t("clients.suggested")} className="md:col-span-2">
            <Textarea
              rows={2}
              value={form.suggestedText ?? ""}
              onChange={(e) => setForm({ ...form, suggestedText: e.target.value })}
            />
          </Field>
          <Field label={t("common.notes")} className="md:col-span-2">
            <Textarea
              rows={2}
              value={form.notes ?? ""}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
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
        message={t("clients.deleteConfirm")}
        danger
        confirmLabel={t("common.delete")}
        onConfirm={remove}
        onCancel={() => setConfirmDel(null)}
      />
    </div>
  );
}
