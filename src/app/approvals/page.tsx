"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, ClipboardCheck, Eye, Send, X } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import {
  Badge,
  Button,
  EmptyState,
  Modal,
  PageHeader,
  Spinner,
  api,
  statusTone,
  useToast,
} from "@/components/ui";

interface ApprovalRow {
  id: number;
  clientId: number | null;
  channel: string;
  subject: string | null;
  body: string;
  status: string;
  createdAt: string;
  decidedAt: string | null;
  clientName: string | null;
  clientEmail: string | null;
  clientPhone: string | null;
}

export default function ApprovalsPage() {
  const { t, fmtDateTime } = useI18n();
  const toast = useToast();

  const [rows, setRows] = useState<ApprovalRow[] | null>(null);
  const [filter, setFilter] = useState("pending");
  const [viewing, setViewing] = useState<ApprovalRow | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setRows(await api<ApprovalRow[]>("/api/approvals"));
    } catch (e) {
      toast(String(e), "err");
      setRows([]);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function decide(row: ApprovalRow, status: "approved" | "rejected" | "sent") {
    setBusy(true);
    try {
      await api(`/api/approvals/${row.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      toast(t("approvals.decided"));
      setViewing(null);
      load();
    } catch (e) {
      const msg = String(e);
      toast(
        msg.includes("AI") || msg.includes("approval")
          ? t("approvals.onlyApproved")
          : msg,
        "err",
      );
    } finally {
      setBusy(false);
    }
  }

  const filtered = (rows ?? []).filter((r) => (filter === "all" ? true : r.status === filter));

  const statusLabel = (s: string) =>
    ({
      pending: t("common.pending"),
      approved: t("common.approved"),
      rejected: t("common.rejected"),
      sent: t("common.sent"),
    })[s] ?? s;

  const tabs = [
    { id: "pending", label: t("common.pending") },
    { id: "approved", label: t("common.approved") },
    { id: "sent", label: t("common.sent") },
    { id: "rejected", label: t("common.rejected") },
    { id: "all", label: t("common.all") },
  ];

  return (
    <div className="anim-fade">
      <PageHeader title={t("approvals.title")} subtitle={t("approvals.subtitle")} />

      {/* تبويبات الحالة */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {tabs.map((tab) => (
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
            {tab.id === "pending" && rows && (
              <span className="ms-1.5 rounded-full bg-white/20 px-1.5 py-0.5 text-[10px]">
                {rows.filter((r) => r.status === "pending").length}
              </span>
            )}
          </button>
        ))}
      </div>

      {!rows ? (
        <div className="flex justify-center py-20">
          <Spinner size={28} />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck size={40} />}
          title={t("approvals.empty")}
          hint={t("approvals.emptyHint")}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((r) => (
            <div key={r.id} className="card flex flex-col p-4 anim-slide">
              <div className="mb-2 flex items-start justify-between gap-2">
                <Badge tone={statusTone(r.status)}>{statusLabel(r.status)}</Badge>
                <Badge tone={r.channel === "whatsapp" ? "emerald" : "indigo"}>
                  {r.channel === "whatsapp" ? t("approvals.whatsapp") : t("approvals.email")}
                </Badge>
              </div>
              <h3 className="text-sm font-extrabold text-slate-800">{r.subject ?? "—"}</h3>
              <p className="mt-1 text-xs font-semibold text-slate-400">
                {r.clientName ?? "—"} · {fmtDateTime(r.createdAt)}
              </p>
              <p className="mt-2 line-clamp-3 flex-1 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {r.body}
              </p>
              <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <Button variant="secondary" onClick={() => setViewing(r)}>
                  <Eye size={14} />
                  {t("common.view")}
                </Button>
                {r.status === "pending" && (
                  <>
                    <Button variant="success" disabled={busy} onClick={() => decide(r, "approved")}>
                      <Check size={14} />
                      {t("approvals.approve")}
                    </Button>
                    <Button variant="danger" disabled={busy} onClick={() => decide(r, "rejected")}>
                      <X size={14} />
                      {t("approvals.reject")}
                    </Button>
                  </>
                )}
                {r.status === "approved" && (
                  <Button disabled={busy} onClick={() => decide(r, "sent")}>
                    <Send size={14} />
                    {t("approvals.markSent")}
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* عرض الرسالة كاملة */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.subject ?? t("approvals.title")}
        wide
      >
        {viewing && (
          <div>
            <div className="mb-3 flex flex-wrap gap-2 text-xs text-slate-500">
              <Badge tone={statusTone(viewing.status)}>{statusLabel(viewing.status)}</Badge>
              <Badge tone="slate">
                {viewing.channel === "whatsapp" ? t("approvals.whatsapp") : t("approvals.email")}
              </Badge>
              <span className="font-semibold">
                {viewing.clientName ?? "—"} · {viewing.clientEmail ?? viewing.clientPhone ?? "—"}
              </span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed whitespace-pre-line text-slate-700">
              {viewing.body}
            </div>
            <p className="mt-3 text-xs text-slate-400">
              {t("approvals.sendRequiresMail")} · {t("approvals.sentNote")}
            </p>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <Button variant="secondary" onClick={() => setViewing(null)}>
                {t("common.close")}
              </Button>
              {viewing.status === "pending" && (
                <>
                  <Button variant="danger" disabled={busy} onClick={() => decide(viewing, "rejected")}>
                    {t("approvals.reject")}
                  </Button>
                  <Button variant="success" disabled={busy} onClick={() => decide(viewing, "approved")}>
                    {t("approvals.approve")}
                  </Button>
                </>
              )}
              {viewing.status === "approved" && (
                <Button disabled={busy} onClick={() => decide(viewing, "sent")}>
                  <Send size={14} />
                  {t("approvals.markSent")}
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
