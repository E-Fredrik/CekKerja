"use client";

import { VerdictLegend } from "@/components/landing/VerdictLegend.tsx";
import Link from "next/link";
import { useLang } from "@/components/ui/lang.tsx";

export default function Footer() {
  const { t } = useLang();
  const f = t.footer;
  return (
    <footer className="night halftone mt-auto border-t-[3px] border-edge">
      <div className="wrap grid gap-6 py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-2">
          <p className="text-title-1">{t.nav.brand}</p>
          <p className="max-w-[48ch] text-callout text-on-shell-soft">{f.disclaimer}</p>
          <Link href="/privasi" className="self-start text-callout text-on-shell underline underline-offset-4 hover:no-underline">
            {f.privacyLink}
          </Link>
        </div>
        <div className="panel p-4 text-ink">
          <VerdictLegend active={null} />
        </div>
        <div className="bubble flex flex-col gap-1.5 p-5">
          <p className="text-headline">{f.helpTitle}</p>
          <p className="text-callout">{f.help}</p>
        </div>
      </div>
    </footer>
  );
}
