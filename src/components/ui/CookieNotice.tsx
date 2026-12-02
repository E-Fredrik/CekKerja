"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/Button.tsx";
import { useLang } from "@/components/ui/lang.tsx";

const STORAGE_KEY = "ck-cookie-notice";
const listeners = new Set<() => void>();

function seen(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function dismiss(): void {
  try {
    localStorage.setItem(STORAGE_KEY, "1");
  } catch {}
  listeners.forEach((listener) => listener());
}

export function CookieNotice() {
  const { t } = useLang();
  const hidden = useSyncExternalStore(subscribe, seen, () => true);
  if (hidden) return null;
  const n = t.cookieNotice;
  return (
    <section aria-label={n.label} className="panel fixed inset-x-3 bottom-3 z-50 flex flex-col gap-3 p-4 sm:left-auto sm:right-4 sm:max-w-md sm:p-5">
      <p className="text-callout text-ink">{n.text}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" size="small" onClick={dismiss}>
          {n.ok}
        </Button>
        <Link href="/privasi" className="text-callout text-sign-blue underline underline-offset-4 hover:no-underline">
          {n.link}
        </Link>
      </div>
    </section>
  );
}
