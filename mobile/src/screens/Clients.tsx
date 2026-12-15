import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { apiFetch } from "../api";
import { useApp } from "../store";
import { colors } from "../theme";
import type { Client, ClientDetail } from "../types";
import { Badge, Card, Chip, EmptyText, ErrorBox, InfoRow } from "../ui";

export default function Clients() {
  const { t, isRtl } = useApp();
  const [clients, setClients] = useState<Client[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const rows = await apiFetch<Client[]>("/api/clients");
      setClients(rows);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) =>
      [c.name, c.company, c.country, c.city, c.email]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [clients, query]);

  if (loading) {
    return (
      <View style={s.center}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }
  if (error) return <ErrorBox message={error} onRetry={() => void load()} />;

  if (selected !== null) {
    return <ClientDetailScreen id={selected} onBack={() => setSelected(null)} />;
  }

  return (
    <View style={s.page}>
      <View style={[s.header, { flexDirection: isRtl ? "row-reverse" : "row" }]}>
        <Text style={s.title}>{t("tabClients")}</Text>
        <Text style={s.count}>{clients.length}</Text>
      </View>
      <TextInput
        style={[s.search, { textAlign: isRtl ? "right" : "left" }]}
        placeholder={t("searchPlaceholder")}
        placeholderTextColor={colors.muted}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
      />
      <FlatList
        data={filtered}
        keyExtractor={(c) => String(c.id)}
        contentContainerStyle={s.list}
        ListEmptyComponent={<EmptyText text={t("noResults")} />}
        renderItem={({ item }) => (
          <TouchableOpacity activeOpacity={0.7} onPress={() => setSelected(item.id)}>
            <Card style={s.card}>
              <View style={[s.cardTop, { flexDirection: isRtl ? "row-reverse" : "row" }]}>
                <View style={{ flex: 1 }}>
                  <Text style={s.name}>{item.name}</Text>
                  {!!item.company && <Text style={s.sub}>{item.company}</Text>}
                </View>
                <View style={[s.score, { backgroundColor: scoreBg(item.score) }]}>
                  <Text style={[s.scoreText, { color: scoreFg(item.score) }]}>{item.score}</Text>
                </View>
              </View>
              <View style={[s.cardBottom, { flexDirection: isRtl ? "row-reverse" : "row" }]}>
                <Text style={s.meta}>
                  {[item.city, item.country].filter(Boolean).join("، ") || "—"}
                </Text>
                <Text style={s.source}>{item.source}</Text>
              </View>
            </Card>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

function ClientDetailScreen({ id, onBack }: { id: number; onBack: () => void }) {
  const { t, lang, isRtl } = useApp();
  const [detail, setDetail] = useState<ClientDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        setDetail(await apiFetch<ClientDetail>(`/api/clients/${id}`));
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, [id]);

  const rowDir = { flexDirection: (isRtl ? "row-reverse" : "row") as "row" | "row-reverse" };

  return (
    <View style={s.page}>
      <View style={[s.header, rowDir]}>
        <TouchableOpacity onPress={onBack} hitSlop={12}>
          <Text style={s.back}>{isRtl ? "→" : "←"} {t("back")}</Text>
        </TouchableOpacity>
      </View>
      {error && <ErrorBox message={error} onRetry={onBack} />}
      {!detail && !error && (
        <View style={s.center}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      )}
      {detail && (
        <ScrollView contentContainerStyle={s.list}>
          <Card>
            <View style={[s.cardTop, rowDir]}>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{detail.client.name}</Text>
                {!!detail.client.company && <Text style={s.sub}>{detail.client.company}</Text>}
              </View>
              <Badge status={detail.client.status} label={detail.client.status} />
            </View>
          </Card>

          <Card>
            <InfoRow label={t("email")} value={detail.client.email} />
            <InfoRow label={t("phone")} value={detail.client.phone} />
            <InfoRow label={t("country")} value={detail.client.country} />
            <InfoRow label={t("city")} value={detail.client.city} />
            <InfoRow label={t("category")} value={detail.client.category} />
            <InfoRow label={t("site")} value={detail.client.site} />
            <InfoRow label={t("source")} value={detail.client.source} />
            <InfoRow label={t("score")} value={String(detail.client.score)} />
            <InfoRow
              label={t("created")}
              value={new Date(detail.client.createdAt).toLocaleDateString(
                lang === "en" ? "en-US" : "ar-EG"
              )}
            />
            <InfoRow label={t("notes")} value={detail.client.notes} />
          </Card>

          {detail.client.weaknesses.length > 0 && (
            <Card>
              <Text style={s.section}>{t("weaknesses")}</Text>
              <View style={s.chips}>
                {detail.client.weaknesses.map((w, i) => (
                  <Chip key={`w${i}`} text={w} />
                ))}
              </View>
            </Card>
          )}

          {detail.client.suggestedServices.length > 0 && (
            <Card>
              <Text style={s.section}>{t("suggested")}</Text>
              <View style={s.chips}>
                {detail.client.suggestedServices.map((x, i) => (
                  <Chip key={`s${i}`} text={x} />
                ))}
              </View>
            </Card>
          )}

          <Card>
            <Text style={s.section}>{t("linkedTasks")}</Text>
            {detail.tasks.length === 0 ? (
              <Text style={s.muted}>{t("noLinked")}</Text>
            ) : (
              detail.tasks.map((task) => (
                <View key={task.id} style={s.linkRow}>
                  <Text style={s.linkTitle} numberOfLines={1}>
                    {task.title}
                  </Text>
                  <Badge status={task.status} label={task.status} />
                </View>
              ))
            )}
          </Card>

          <Card>
            <Text style={s.section}>{t("linkedApprovals")}</Text>
            {detail.approvals.length === 0 ? (
              <Text style={s.muted}>{t("noLinked")}</Text>
            ) : (
              detail.approvals.map((a) => (
                <View key={a.id} style={s.linkRow}>
                  <Text style={s.linkTitle} numberOfLines={1}>
                    {a.subject ?? `#${a.id}`}
                  </Text>
                  <Badge status={a.status} label={a.status} />
                </View>
              ))
            )}
          </Card>
        </ScrollView>
      )}
    </View>
  );
}

function scoreBg(score: number): string {
  if (score >= 75) return colors.goodSoft;
  if (score >= 50) return colors.warnSoft;
  return colors.badSoft;
}
function scoreFg(score: number): string {
  if (score >= 75) return colors.good;
  if (score >= 50) return colors.warn;
  return colors.bad;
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
    color: colors.accent,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: "hidden",
  },
  back: { fontSize: 16, fontWeight: "700", color: colors.accent, padding: 4 },
  search: {
    margin: 16,
    marginBottom: 4,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
  },
  list: { padding: 16, gap: 10, paddingBottom: 32 },
  card: { gap: 8 },
  cardTop: { alignItems: "center", gap: 10 },
  cardBottom: { justifyContent: "space-between", gap: 8 },
  name: { fontSize: 15, fontWeight: "800", color: colors.text, textAlign: "right" },
  sub: { fontSize: 12, color: colors.sub, textAlign: "right", marginTop: 2 },
  meta: { fontSize: 12, color: colors.sub },
  source: { fontSize: 11, color: colors.muted, textTransform: "uppercase" },
  score: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  scoreText: { fontSize: 15, fontWeight: "800" },
  section: { fontSize: 14, fontWeight: "800", color: colors.text, marginBottom: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap" },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingVertical: 8,
    gap: 8,
  },
  linkTitle: { fontSize: 13, fontWeight: "600", color: colors.text, flex: 1, textAlign: "right" },
  muted: { color: colors.muted, fontSize: 13 },
});
