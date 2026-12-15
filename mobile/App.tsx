import { useState } from "react";
import {
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import { AppProvider, useApp } from "./src/store";
import { colors } from "./src/theme";
import Dashboard from "./src/screens/Dashboard";
import Clients from "./src/screens/Clients";
import Approvals from "./src/screens/Approvals";
import Settings from "./src/screens/Settings";

type TabKey = "dashboard" | "clients" | "approvals" | "settings";

const TABS: { key: TabKey; icon: string; labelKey: "tabDashboard" | "tabClients" | "tabApprovals" | "tabSettings" }[] = [
  { key: "dashboard", icon: "📊", labelKey: "tabDashboard" },
  { key: "clients", icon: "👥", labelKey: "tabClients" },
  { key: "approvals", icon: "✅", labelKey: "tabApprovals" },
  { key: "settings", icon: "⚙️", labelKey: "tabSettings" },
];

function Shell() {
  const { t, isRtl, ready } = useApp();
  const [tab, setTab] = useState<TabKey>("dashboard");

  if (!ready) {
    return (
      <View style={s.splash}>
        <Text style={s.splashText}>AljabaliBiz</Text>
      </View>
    );
  }

  return (
    <View style={[s.root, { paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight ?? 0) : 0 }]}>
      <View style={s.content}>
        {tab === "dashboard" && <Dashboard />}
        {tab === "clients" && <Clients />}
        {tab === "approvals" && <Approvals />}
        {tab === "settings" && <Settings />}
      </View>
      <View style={[s.tabbar, { flexDirection: isRtl ? "row-reverse" : "row" }]}>
        {TABS.map((item) => {
          const active = tab === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              style={s.tab}
              onPress={() => setTab(item.key)}
              activeOpacity={0.7}
            >
              <Text style={[s.tabIcon, active && s.tabIconActive]}>{item.icon}</Text>
              <Text style={[s.tabLabel, active && s.tabLabelActive]}>{t(item.labelKey)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

export default function App() {
  return (
    <AppProvider>
      <ExpoStatusBar style="dark" />
      <Shell />
    </AppProvider>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { flex: 1 },
  splash: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bg,
  },
  splashText: { fontSize: 28, fontWeight: "900", color: colors.text },
  tabbar: {
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingBottom: Platform.OS === "ios" ? 24 : 10,
    paddingTop: 8,
  },
  tab: { flex: 1, alignItems: "center", gap: 2 },
  tabIcon: { fontSize: 20, opacity: 0.5 },
  tabIconActive: { opacity: 1 },
  tabLabel: { fontSize: 11, color: colors.muted, fontWeight: "600" },
  tabLabelActive: { color: colors.text, fontWeight: "800" },
});
