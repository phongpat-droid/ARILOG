"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { en, type Dictionary } from "@/lib/i18n/en";
import { th } from "@/lib/i18n/th";
import type { Language } from "@/types/arilog";

const STORAGE_KEY = "arilog_lang";
const DICTS: Record<Language, Dictionary> = { en, th };

interface I18nContextValue {
  lang: Language;
  t: Dictionary;
  setLang: (lang: Language) => void;
  format: (template: string, vars: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: "en",
  t: en,
  setLang: () => {},
  format: (tpl) => tpl,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  // Default language is always English ("en") for Global market
  const [lang, setLangState] = useState<Language>("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "en" || saved === "th") {
        setLangState(saved);
      }
    } catch {
      // ignore
    }
  }, []);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      document.documentElement.lang = next;
    } catch {
      // ignore
    }
  }, []);

  const format = useCallback(
    (template: string, vars: Record<string, string | number>) => {
      return template.replace(/\{(\w+)\}/g, (_, key) =>
        vars[key] !== undefined ? String(vars[key]) : `{${key}}`
      );
    },
    []
  );

  return (
    <I18nContext.Provider value={{ lang, t: DICTS[lang], setLang, format }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
