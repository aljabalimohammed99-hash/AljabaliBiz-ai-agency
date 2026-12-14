"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { ar, en, type DictKey } from "./dictionaries";

export type Lang = "ar" | "en";
type Dir = "rtl" | "ltr";

interface I18nValue {
  lang: Lang;
  dir: Dir;
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  setLang: (l: Lang) => void;
  toggle: () => void;
  fmtDate: (iso: string | Date) => string;
  fmtDateTime: (iso: string | Date) => string;
  fmtNum: (n: number) => string;
  fmtMoney: (n: number) => string;
  countryName: (code?: string | null) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("ar");

  useEffect(() => {
    const m = document.cookie.match(/(?:^|;\s*)ab_lang=(ar|en)\b/);
    const l: Lang = m?.[1] === "en" ? "en" : "ar";
    setLangState(l);
    document.documentElement.lang = l;
    document.documentElement.dir = l === "ar" ? "rtl" : "ltr";
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    document.cookie = `ab_lang=${l}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = l;
    document.documentElement.dir = l === "ar" ? "rtl" : "ltr";
  }, []);

  const toggle = useCallback(() => {
    setLangState((prev) => {
      const next: Lang = prev === "ar" ? "en" : "ar";
      document.cookie = `ab_lang=${next}; path=/; max-age=31536000; samesite=lax`;
      document.documentElement.lang = next;
      document.documentElement.dir = next === "ar" ? "rtl" : "ltr";
      return next;
    });
  }, []);

  const dict = lang === "ar" ? ar : en;

  const t = useCallback(
    (key: DictKey, vars?: Record<string, string | number>) => {
      let s: string = dict[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          s = s.replaceAll(`{${k}}`, String(v));
        }
      }
      return s;
    },
    [dict],
  );

  const locale = lang === "ar" ? "ar-YE" : "en-GB";

  const fmtDate = useCallback(
    (iso: string | Date) => {
      const d = typeof iso === "string" ? new Date(iso) : iso;
      if (Number.isNaN(d.getTime())) return "—";
      return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(d);
    },
    [locale],
  );

  const fmtDateTime = useCallback(
    (iso: string | Date) => {
      const d = typeof iso === "string" ? new Date(iso) : iso;
      if (Number.isNaN(d.getTime())) return "—";
      return new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" }).format(d);
    },
    [locale],
  );

  const fmtNum = useCallback(
    (n: number) => new Intl.NumberFormat(locale).format(n ?? 0),
    [locale],
  );

  const fmtMoney = useCallback(
    (n: number) =>
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      }).format(n ?? 0),
    [locale],
  );

  const countryName = useCallback(
    (code?: string | null) => {
      if (!code) return "—";
      const c = COUNTRIES[code];
      if (!c) return code;
      return lang === "ar" ? c.ar : c.en;
    },
    [lang],
  );

  const value: I18nValue = {
    lang,
    dir: lang === "ar" ? "rtl" : "ltr",
    t,
    setLang,
    toggle,
    fmtDate,
    fmtDateTime,
    fmtNum,
    fmtMoney,
    countryName,
  };

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

import { COUNTRIES } from "./dictionaries";

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
