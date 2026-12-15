import { StyleSheet, Text, View, type ViewStyle } from "react-native";
import { colors, statusColors } from "./theme";
import { useApp } from "./store";

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Badge({ status, label }: { status: string; label?: string }) {
  const c = statusColors(status);
  return (
    <View style={[s.badge, { backgroundColor: c.bg }]}>
      <Text style={[s.badgeText, { color: c.fg }]}>{label ?? status}</Text>
    </View>
  );
}

export function StatCard({ value, label }: { value: string | number; label: string }) {
  return (
    <Card style={s.stat}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </Card>
  );
}

export function Chip({ text }: { text: string }) {
  return (
    <View style={s.chip}>
      <Text style={s.chipText}>{text}</Text>
    </View>
  );
}

/** صف معلومة: تسمية + قيمة باتجاه اللغة الحالية */
export function InfoRow({ label, value }: { label: string; value?: string | null }) {
  const { isRtl } = useApp();
  if (!value) return null;
  return (
    <View style={[s.infoRow, { flexDirection: isRtl ? "row-reverse" : "row" }]}>
      <Text style={s.infoLabel}>{label}</Text>
      <Text
        style={[s.infoValue, { textAlign: isRtl ? "right" : "left" }]}
        numberOfLines={2}
      >
        {value}
      </Text>
    </View>
  );
}

export function EmptyText({ text }: { text: string }) {
  return (
    <View style={s.empty}>
      <Text style={s.emptyText}>{text}</Text>
    </View>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useApp();
  return (
    <View style={s.error}>
      <Text style={s.errorText}>{message}</Text>
      <Text style={s.retry} onPress={onRetry}>
        ↻ {t("retry")}
      </Text>
    </View>
  );
}

export const listStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: 16, gap: 12 },
});

const s = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    alignSelf: "flex-start",
  },
  badgeText: { fontSize: 12, fontWeight: "700" },
  stat: { flex: 1, minWidth: "45%" },
  statValue: { fontSize: 26, fontWeight: "800", color: colors.text },
  statLabel: { fontSize: 12, color: colors.sub, marginTop: 2 },
  chip: {
    backgroundColor: colors.chip,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginEnd: 6,
    marginBottom: 6,
  },
  chipText: { color: colors.chipText, fontSize: 12, fontWeight: "600" },
  infoRow: { justifyContent: "space-between", paddingVertical: 6, gap: 12 },
  infoLabel: { color: colors.sub, fontSize: 13, flexShrink: 0 },
  infoValue: { color: colors.text, fontSize: 13, fontWeight: "600", flex: 1 },
  empty: { padding: 32, alignItems: "center" },
  emptyText: { color: colors.muted, fontSize: 14 },
  error: { padding: 32, alignItems: "center", gap: 10 },
  errorText: { color: colors.bad, fontSize: 14, textAlign: "center" },
  retry: { color: colors.accent, fontSize: 15, fontWeight: "700", padding: 6 },
});
