import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { apiFetch } from "../api";
import type { TKey } from "../i18n";
import { useApp } from "../store";
import { colors } from "../theme";
import type { Approval } from "../types";
import { Badge, Card, EmptyText, ErrorBox } from "../ui";

type Filter = "pending" | "approved" | "rejected" | "all";

export default function Approvals() {
  const { t, lang, isRtl } = useApp();
  const [rows, setRows] = useState<Approval[]>([]);
  const [filter, setFilter] = useState<Filter>("pending");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setRows(await apiFetch<Approval[]>("/api/approvals"));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = (row: Approval, status: "approved" | "rejected" | "sent") => {
    if (status === "sent") {
      Alert.alert(t("confirmTitle"), t("confirmSend"), [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("ok"),
          onPress: () => void run(),
        },
      ]);
    } else {
      void run();
    }

    async function run() {
      setBusyId(row.id);
      try {
        await apiFetch(`/api/approvals/${row.id}`, {
          method: "PATCH",
          body: JSON.stringify({ status }),
        });
        await load();
      } catch (e) {
        Alert.alert(t("error"), e instanceof Error ? e.message : String(e));
      } finally {
        setBusyId(null);
      }
    }
  };

  if (loading) {
    return (
      <View style={s.center}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }
  if (error) return <ErrorBox message={error} onRetry={() => void load()} />;

  const filters: Filter[] = ["pending", "approved", "rejected", "all"];
  const visible = filter === "all" ? rows : rows.filter((r) => r.status === filter);

  return (
    <View style={s.page}>
      <View style={[s.header, { flexDirection: isRtl ? "row-reverse" : "row" }]}>
        <Text style={s.title}>{t("tabApprovals")}</Text>
        <Text style={s.count}>{rows.filter((r) => r.status === "pending").length}</Text>
      </View>

      <View style={[s.filters, { flexDirection: isRtl ? "row-reverse" : "row" }]}>
        {filters.map((f) => (
          <TouchableOpacity
            key={f}
            onPress={() => setFilter(f)}
            style={[s.filter, filter === f && s.filterActive]}
          >
            <Text style={[s.filterText, filter === f && s.filterTextActive]}>{t(f)}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={visible}
        keyExtractor={(a) => String(a.id)}
        contentContainerStyle={s.list}
        ListEmptyComponent={<EmptyText text={t("noResults")} />}
        renderItem={({ item }) => (
          <Card>
            <View style={[s.cardTop, { flexDirection: isRtl ? "row-reverse" : "row" }]}>
              <Text style={s.subject} numberOfLines={1}>
                {item.subject ?? `#${item.id}`}
              </Text>
              <Badge status={item.status} label={t(item.status as TKey)} />
            </View>
            {!!item.clientName && <Text style={s.client}>{item.clientName}</Text>}
            <Text style={s.body} numberOfLines={3}>
              {item.body}
            </Text>
            <View style={[s.meta, { flexDirection: isRtl ? "row-reverse" : "row" }]}>
              <Text style={s.metaText}>{item.channel}</Text>
              <Text style={s.metaText}>
                {new Date(item.createdAt).toLocaleDateString(
                  lang === "en" ? "en-US" : "ar-EG"
                )}
              </Text>
            </View>

            <View style={[s.actions, { flexDirection: isRtl ? "row-reverse" : "row" }]}>
              {item.status === "pending" && (
                <>
                  <TouchableOpacity
                    style={[s.btn, s.btnGood]}
                    disabled={busyId === item.id}
                    onPress={() => decide(item, "approved")}
                  >
                    <Text style={s.btnGoodText}>✓ {t("approve")}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.btn, s.btnBad]}
                    disabled={busyId === item.id}
                    onPress={() => decide(item, "rejected")}
                  >
                    <Text style={s.btnBadText}>✗ {t("reject")}</Text>
                  </TouchableOpacity>
                </>
              )}
              {item.status === "approved" && (
                <TouchableOpacity
                  style={[s.btn, s.btnAccent]}
                  disabled={busyId === item.id}
                  onPress={() => decide(item, "sent")}
                >
                  <Text style={s.btnAccentText}>➤ {t("send")}</Text>
                </TouchableOpacity>
              )}
              {busyId === item.id && <ActivityIndicator size="small" color={colors.accent} />}
            </View>
          </Card>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    alignItems: "center",
    gap: 8,
  },
  title: { fontSize: 22, fontWeight: "800", color: colors.text },
  count: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.warn,
    backgroundColor: colors.warnSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: "hidden",
  },
  filters: { paddingHorizontal: 16, paddingTop: 12, gap: 8 },
  filter: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterText: { fontSize: 12, fontWeight: "700", color: colors.sub },
  filterTextActive: { color: "#fff" },
  list: { padding: 16, gap: 10, paddingBottom: 32 },
  cardTop: { alignItems: "center", gap: 8 },
  subject: { fontSize: 15, fontWeight: "800", color: colors.text, flex: 1, textAlign: "right" },
  client: { fontSize: 12, color: colors.accent, fontWeight: "700", textAlign: "right" },
  body: { fontSize: 13, color: colors.sub, lineHeight: 20, textAlign: "right" },
  meta: { justifyContent: "space-between", gap: 8 },
  metaText: { fontSize: 11, color: colors.muted, textTransform: "capitalize" },
  actions: { gap: 8, marginTop: 4, alignItems: "center" },
  btn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: "center",
  },
  btnGood: { backgroundColor: colors.goodSoft },
  btnGoodText: { color: colors.good, fontWeight: "800", fontSize: 13 },
  btnBad: { backgroundColor: colors.badSoft },
  btnBadText: { color: colors.bad, fontWeight: "800", fontSize: 13 },
  btnAccent: { backgroundColor: colors.accent },
  btnAccentText: { color: "#fff", fontWeight: "800", fontSize: 13 },
});
