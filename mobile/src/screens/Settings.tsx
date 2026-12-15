import { useState } from "react";
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { checkHealth, getApiBase } from "../api";
import { useApp } from "../store";
import { colors } from "../theme";
import { Card } from "../ui";

export default function Settings() {
  const { t, lang, isRtl, baseUrl, setBaseUrl, setLang } = useApp();
  const [url, setUrl] = useState(baseUrl);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<"ok" | "fail" | null>(null);
  const dir = (isRtl ? "row-reverse" : "row") as "row" | "row-reverse";

  const test = async () => {
    setTesting(true);
    setResult(null);
    try {
      setBaseUrl(url);
      const ok = await checkHealth();
      setResult(ok ? "ok" : "fail");
    } catch {
      setResult("fail");
    } finally {
      setTesting(false);
    }
  };

  const openWeb = async () => {
    try {
      await Linking.openURL(getApiBase());
    } catch {
      Alert.alert(t("error"), t("apiHint"));
    }
  };

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <Text style={s.title}>{t("tabSettings")}</Text>

      <Card>
        <Text style={s.label}>{t("language")}</Text>
        <View style={[s.row, { flexDirection: dir }]}>
          {(["ar", "en"] as const).map((l) => (
            <TouchableOpacity
              key={l}
              style={[s.langBtn, lang === l && s.langActive]}
              onPress={() => setLang(l)}
            >
              <Text style={[s.langText, lang === l && s.langTextActive]}>
                {l === "ar" ? "العربية" : "English"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </Card>

      <Card>
        <Text style={s.label}>{t("apiBase")}</Text>
        <TextInput
          style={[s.input, { textAlign: isRtl ? "right" : "left" }]}
          value={url}
          onChangeText={(v) => {
            setUrl(v);
            setResult(null);
          }}
          placeholder="https://…"
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />
        <Text style={s.hint}>{t("apiHint")}</Text>
        <View style={[s.row, { flexDirection: dir, gap: 8 }]}>
          <TouchableOpacity style={[s.btn, s.btnPrimary]} onPress={() => setBaseUrl(url)}>
            <Text style={s.btnPrimaryText}>{t("save")}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[s.btn, s.btnGhost]} onPress={() => void test()} disabled={testing}>
            <Text style={s.btnGhostText}>
              {testing ? "…" : `🩺 ${t("testConnection")}`}
            </Text>
          </TouchableOpacity>
        </View>
        {result === "ok" && <Text style={s.ok}>✓ {t("connected")}</Text>}
        {result === "fail" && <Text style={s.fail}>✗ {t("notConnected")}</Text>}
      </Card>

      <Card>
        <Text style={s.label}>{t("about")}</Text>
        <Text style={s.body}>{t("aboutBody")}</Text>
        <TouchableOpacity style={[s.btn, s.btnGhost, { marginTop: 10 }]} onPress={() => void openWeb()}>
          <Text style={s.btnGhostText}>🌐 {t("openWeb")}</Text>
        </TouchableOpacity>
        <Text style={s.hint}>{t("pwaHint")}</Text>
      </Card>

      <Text style={s.version}>AljabaliBiz · v1.0.0</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  title: { fontSize: 22, fontWeight: "800", color: colors.text },
  label: { fontSize: 14, fontWeight: "800", color: colors.text, marginBottom: 10 },
  row: { gap: 8, alignItems: "center" },
  langBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  langActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  langText: { fontWeight: "700", fontSize: 14, color: colors.sub },
  langTextActive: { color: "#fff" },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
  },
  hint: { fontSize: 11, color: colors.muted, marginTop: 6, lineHeight: 17 },
  btn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 10,
  },
  btnPrimary: { backgroundColor: colors.primary },
  btnPrimaryText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  btnGhost: { backgroundColor: colors.accentSoft },
  btnGhostText: { color: colors.accent, fontWeight: "800", fontSize: 13 },
  ok: { color: colors.good, fontWeight: "700", marginTop: 8, fontSize: 13 },
  fail: { color: colors.bad, fontWeight: "700", marginTop: 8, fontSize: 13 },
  body: { fontSize: 13, color: colors.sub, lineHeight: 21, textAlign: "right" },
  version: { textAlign: "center", color: colors.muted, fontSize: 12, marginTop: 8 },
});
