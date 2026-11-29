"use client";

import type { ReactNode } from "react";
import { VerdictLegend } from "@/components/landing/VerdictLegend.tsx";
import { Magnifier } from "@/components/ui/Magnifier.tsx";
import { useLang } from "@/components/ui/lang.tsx";

export function AuthShell({ children }: { children: ReactNode }) {
  const { t } = useLang();
  return (
    <div className="wrap grid items-start gap-8 py-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:py-12">
      {children}
      <aside className="night halftone speedlines flex flex-col gap-6 overflow-hidden rounded-lg border-[3px] border-edge p-6 shadow-(--shadow-surface) sm:p-8 lg:order-first">
        <div className="flex items-start justify-between gap-4">
          <p className="text-large-title text-balance">{t.landing.title}</p>
          <Magnifier className="hidden w-28 shrink-0 rotate-6 sm:block" />
        </div>
        <div className="panel p-4">
          <VerdictLegend active={null} />
        </div>
        <p className="text-callout text-on-shell-soft">{t.landing.trustNote}</p>
      </aside>
    </div>
  );
}
