"use client";

import type { ReactNode } from "react";
import { VerdictLegend } from "@/components/landing/VerdictLegend.tsx";
import { Magnifier } from "@/components/ui/Magnifier.tsx";
import { Steps } from "@/components/ui/Steps.tsx";
import { useLang } from "@/components/ui/lang.tsx";

export function SignUpShell({ children }: { children: ReactNode }) {
  const { t } = useLang();
  return (
    <div className="wrap grid items-start gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:py-12">
      <aside className="night halftone speedlines order-last flex flex-col gap-6 overflow-hidden rounded-lg border-[3px] border-edge p-6 shadow-(--shadow-surface) sm:p-8 lg:order-first">
        <p className="text-large-title text-balance">{t.landing.title}</p>
        <Steps />
        <p className="text-callout text-on-shell-soft">{t.landing.trustNote}</p>
      </aside>
      {children}
    </div>
  );
}

export function SignInShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col pb-12">
      <div className="night speedlines flex justify-center overflow-hidden border-b-[3px] border-edge pt-8 pb-24 [--focus-x:50%] [--focus-y:60%]">
        <Magnifier className="w-36 rotate-6" />
      </div>
      <div className="wrap relative -mt-16 grid max-w-[60rem] items-start gap-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        {children}
        <div className="panel p-5 md:mt-24">
          <VerdictLegend active={null} />
        </div>
      </div>
    </div>
  );
}

export function ResetShell({ children }: { children: ReactNode }) {
  const { t } = useLang();
  return (
    <div className="flex flex-col pb-12">
      <div className="halftone relative isolate border-b-[3px] border-edge bg-spot pt-8 pb-24 text-on-spot">
        <p className="wrap max-w-[60rem] text-title-1">{t.reset.banner}</p>
      </div>
      <div className="wrap relative -mt-16 max-w-[34rem]">{children}</div>
    </div>
  );
}
