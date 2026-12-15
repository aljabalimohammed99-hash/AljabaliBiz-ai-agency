import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { apiFetch } from "../api";
import { useApp } from "../store";
import { colors } from "../theme";
import type { Stats } from "../types";
import { Card, ErrorBox, StatCard } from "../ui";

export default function Dashboard() {
  const { t, lang, isRtl } = useApp();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await apiFetch<Stats>("/api/stats");
      setStats(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <View style={s.center}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={s.loading}>{t("loading")}</Text>
      </View>
    );
  }

  if (error || !stats) {
    return <ErrorBox message={error ?? t("error")} onRetry={() => void load()} />;
  }

  const row = { flexDirection: (isRtl ? "row-reverse" : "row") as "row" | "row-reverse" };

  return (
    <ScrollView
      style={s.page}
      contentContainerStyle={s.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            void load();
          }}
          tintColor={colors.accent}
        />
      }
    >
      <Text style={s.title}>{t("tabDashboard")}</Text>

      <View style={[s.grid, row]}>
        <StatCard value={stats.clients.total} label={t("totalClients")} />
        <StatCard value={stats.clients.newToday} label={t("newToday")} />
      </View>
      <View style={[s.grid, row]}>
        <StatCard value={stats.clients.avgScore} label={t("avgScore")} />
        <StatCard value={stats.approvals.pending} label={t("pendingApprovals")} />
      </View>
      <View style={[s.grid, row]}>
        <StatCard value={stats.tasks.pending} label={t("pendingTasks")} />
        <StatCard value={stats.bots.live} label={t("liveBots")} />
      </View>

      <Card>
        <Text style={s.section}>{t("recentActivities")}</Text>
        {stats.activities.length === 0 ? (
          <Text style={s.muted}>—</Text>
        ) : (
          stats.activities.map((a) => (
            <View key={a.id} style={s.activity}>
              <Text style={s.activityText} numberOfLines={2}>
                {lang === "en" ? a.textEn : a.textAr}
              </Text>
              <Text style={s.activityTime}>
                {new Date(a.at).toLocaleString(lang === "en" ? "en-US" : "ar-EG", {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </Text>
            </View>
          ))
        )}
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  loading: { color: colors.sub, fontSize: 14 },
  title: { fontSize: 22, fontWeight: "800", color: colors.text },
  grid: { gap: 12 },
  section: { fontSize: 15, fontWeight: "800", color: colors.text, marginBottom: 8 },
  activity: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingVertical: 8,
    gap: 2,
  },
  activityText: { fontSize: 13, color: colors.text, textAlign: "right" },
  activityTime: { fontSize: 11, color: colors.muted, textAlign: "right" },
  muted: { color: colors.muted },
});
