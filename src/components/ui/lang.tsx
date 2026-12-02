"use client";

import {
  createContext,
  useContext,
  useCallback,
  useSyncExternalStore,
  useEffect,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { strings, type Lang, type Dict } from "@/lib/i18n.ts";
import { pageTitle } from "@/lib/page-title.ts";

const STORAGE_KEY = "ck-lang";
const DEFAULT_LANG: Lang = "id";

function getServerSnapshot(): Lang {
  return DEFAULT_LANG;
}

let memoryLang: Lang | null = null;

function readStoredLang(): Lang | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === "id" || stored === "en" ? stored : null;
  } catch {
    return null;
  }
}

function getSnapshot(): Lang {
  if (typeof window === "undefined") return DEFAULT_LANG;
  return memoryLang ?? readStoredLang() ?? DEFAULT_LANG;
}

const listeners = new Set<() => void>();

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function setStoredLang(lang: Lang): void {
  memoryLang = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {}
  listeners.forEach((cb) => cb());
}

type LangContextValue = {
  lang: Lang;
  t: Dict;
  setLang: (lang: Lang) => void;
};

const LangContext = createContext<LangContextValue | null>(null);

export function LangProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setLang = useCallback((next: Lang) => {
    setStoredLang(next);
  }, []);

  const pathname = usePathname();

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = pageTitle(pathname, lang);
  }, [lang, pathname]);

  return (
    <LangContext.Provider value={{ lang, t: strings[lang], setLang }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLang(): LangContextValue {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error("useLang must be used inside LangProvider");
  return ctx;
}
