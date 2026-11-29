"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "@/components/auth/session.tsx";
import { Button } from "@/components/ui/Button.tsx";
import { Segmented } from "@/components/ui/Segmented.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import type { PlanStatus } from "@/lib/billing/plan.ts";
import type { Lang } from "@/lib/i18n.ts";

const LINK = "text-callout font-[800] text-sign-blue underline underline-offset-4 hover:no-underline";

export function AccountCard() {
  const { t, lang, setLang } = useLang();
  const a = t.profile.account;
  const { user, signOut } = useSession();
  const [plan, setPlan] = useState<PlanStatus | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/pay", { cache: "no-store", signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setPlan(data?.plan ?? null))
      .catch(() => null);
    return () => controller.abort();
  }, []);

  const until = plan?.premiumUntil
    ? new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", { dateStyle: "long" }).format(new Date(plan.premiumUntil))
    : "";

  return (
    <section className="night halftone flex flex-col items-start gap-4 overflow-hidden rounded-lg border-[3px] border-edge p-5 shadow-(--shadow-surface) sm:p-6" aria-labelledby="account-title">
      <h2 id="account-title" className="text-title-2">{a.title}</h2>
      <div className="panel flex w-full flex-col gap-3 p-4 text-ink">
        <p className="text-headline break-all">{user?.email}</p>
        {plan && (
          <p className="text-callout">
            <span className="tag mr-2">{plan.isPremium ? t.premium.premiumName : t.premium.freeName}</span>
            {plan.isPremium
              ? t.premium.premiumActiveUntil.replace("{date}", until)
              : t.premium.freeUsage.replace("{used}", String(Math.min(plan.checksThisMonth, plan.monthlyLimit))).replace("{limit}", String(plan.monthlyLimit))}
          </p>
        )}
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          <Link href="/premium" className={LINK}>{a.managePlan}</Link>
          <Link href="/riwayat" className={LINK}>{a.history}</Link>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <p className="text-callout font-[800]">{a.language}</p>
        <Segmented
          label={a.language}
          inverse
          value={lang}
          onChange={setLang}
          options={[
            { value: "id" as Lang, label: t.lang.id },
            { value: "en" as Lang, label: t.lang.en },
          ]}
        />
      </div>
      <Button variant="inverse" onClick={signOut}>{t.nav.keluar}</Button>
    </section>
  );
}
