"use client";

import { AlertTriangle } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { Button, EmptyState } from "@/components/ui";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useI18n();
  return (
    <EmptyState
      icon={<AlertTriangle size={42} />}
      title={t("error.title")}
      hint={error?.message || t("error.desc")}
      action={
        <div className="flex gap-2">
          <Button onClick={reset}>{t("common.retry")}</Button>
          <Button variant="secondary" onClick={() => location.reload()}>
            {t("error.reload")}
          </Button>
        </div>
      }
    />
  );
}
