import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { makeT, type Lang, type TKey } from "./i18n";
import { setApiBase } from "./api";

interface Store {
  lang: Lang;
  isRtl: boolean;
  ready: boolean;
  baseUrl: string;
  setLang: (lang: Lang) => void;
  setBaseUrl: (url: string) => void;
  t: (key: TKey) => string;
}

const Ctx = createContext<Store | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("ar");
  const [baseUrl, setBaseUrlState] = useState("http://localhost:3000");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [savedLang, savedUrl] = await Promise.all([
          AsyncStorage.getItem("ab_lang"),
          AsyncStorage.getItem("ab_api"),
        ]);
        if (savedLang === "ar" || savedLang === "en") setLangState(savedLang);
        if (savedUrl) {
          setBaseUrlState(savedUrl);
          setApiBase(savedUrl);
        } else {
          setApiBase("http://localhost:3000");
        }
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const setLang = (next: Lang) => {
    setLangState(next);
    AsyncStorage.setItem("ab_lang", next).catch(() => {});
  };

  const setBaseUrl = (url: string) => {
    const clean = url.trim().replace(/\/+$/, "");
    setBaseUrlState(clean);
    setApiBase(clean);
    AsyncStorage.setItem("ab_api", clean).catch(() => {});
  };

  const value: Store = {
    lang,
    isRtl: lang === "ar",
    ready,
    baseUrl,
    setLang,
    setBaseUrl,
    t: makeT(lang),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): Store {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
