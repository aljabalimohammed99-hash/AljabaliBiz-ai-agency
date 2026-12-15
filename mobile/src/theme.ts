/** ألوان موحّدة مع النسخة الويب (Tailwind slate) */
export const colors = {
  bg: "#f8fafc",
  card: "#ffffff",
  text: "#0f172a",
  sub: "#64748b",
  muted: "#94a3b8",
  border: "#e2e8f0",
  primary: "#0f172a",
  accent: "#2563eb",
  accentSoft: "#eff6ff",
  good: "#16a34a",
  goodSoft: "#f0fdf4",
  warn: "#d97706",
  warnSoft: "#fffbeb",
  bad: "#dc2626",
  badSoft: "#fef2f2",
  chip: "#eef2ff",
  chipText: "#4338ca",
};

export function statusColors(status: string): { fg: string; bg: string } {
  switch (status) {
    case "approved":
    case "sent":
      return { fg: colors.good, bg: colors.goodSoft };
    case "rejected":
      return { fg: colors.bad, bg: colors.badSoft };
    case "pending":
      return { fg: colors.warn, bg: colors.warnSoft };
    default:
      return { fg: colors.sub, bg: "#f1f5f9" };
  }
}
