"use client";

import Link from "next/link";
import { CaseFile } from "@/components/landing/CaseFile.tsx";
import { CountUp } from "@/components/landing/CountUp.tsx";
import { VerdictLegend } from "@/components/landing/VerdictLegend.tsx";
import { LINK_BUTTON } from "@/components/ui/Button.tsx";
import { Finding } from "@/components/ui/Finding.tsx";
import { Magnifier } from "@/components/ui/Magnifier.tsx";
import { SummaryPlate } from "@/components/ui/SummaryPlate.tsx";
import { useLang } from "@/components/ui/lang.tsx";

const NIGHT_PANEL = "night halftone overflow-hidden rounded-lg border-[3px] border-edge shadow-(--shadow-surface)";

export default function Home() {
  const { t, lang } = useLang();
  const l = t.landing;
  const locale = lang === "id" ? "id-ID" : "en-US";

  const steps = [
    [l.howStep1Title, l.howStep1Desc],
    [l.howStep2Title, l.howStep2Desc],
    [l.howStep3Title, l.howStep3Desc],
  ];
  const tools = [
    { href: "/kontrak", title: l.toolContractTitle, desc: l.toolContractDesc, cta: l.ctaContract },
    { href: "/lowongan", title: l.toolAdTitle, desc: l.toolAdDesc, cta: l.ctaAd },
    { href: "/interview", title: l.toolInterviewTitle, desc: l.toolInterviewDesc, cta: l.ctaInterview },
  ];

  return (
    <div className="flex flex-col gap-14 pb-14 sm:gap-16">
      <section className="night halftone speedlines overflow-hidden border-b-[3px] border-edge [--focus-x:72%]">
        <div className="wrap grid items-center gap-10 py-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:py-14">
          <header className="flex flex-col items-start gap-6">
            <h1 className="text-large-title text-balance">{l.title}</h1>
            <p className="panel max-w-[34rem] px-5 py-4 text-body text-ink">{l.subtitle}</p>
            <div className="flex flex-wrap gap-4">
              <Link href="/kontrak" className={`${LINK_BUTTON} bg-spot text-on-spot`}>
                {l.ctaContract}
              </Link>
              <Link href="/lowongan" className={`${LINK_BUTTON} bg-surface text-ink`}>
                {l.ctaAd}
              </Link>
            </div>
            <div className="flex items-center gap-5">
              <Magnifier className="hidden w-28 shrink-0 -rotate-6 sm:block" />
              <p className="max-w-[26rem] text-callout text-on-shell-soft">{l.trustNote}</p>
            </div>
          </header>
          <CaseFile />
        </div>
      </section>

      <section className="wrap flex flex-col gap-6" aria-labelledby="how-title">
        <h2 id="how-title" className="text-title-1 text-ink">{l.howHeading}</h2>
        <ol className="panel grid overflow-hidden md:grid-cols-3">
          {steps.map(([title, desc], i) => (
            <li key={title} className="flex flex-col gap-3 border-edge p-5 not-last:border-b-[3px] sm:p-6 md:not-last:border-r-[3px] md:not-last:border-b-0">
              <span aria-hidden="true" className="tag text-title-2 tabular-nums">{i + 1}</span>
              <h3 className="text-title-2 text-ink">{title}</h3>
              <p className="text-body text-ink-soft">{desc}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="wrap flex flex-col gap-6" aria-labelledby="tools-title">
        <h2 id="tools-title" className="text-title-1 text-ink">{l.toolsHeading}</h2>
        <div className="grid gap-6 lg:grid-cols-2">
          {tools.map((tool, i) => (
            <article
              key={tool.href}
              className={
                i === 0
                  ? `${NIGHT_PANEL} speedlines flex flex-col items-start justify-between gap-6 p-6 sm:p-8 lg:row-span-2`
                  : "panel flex flex-col items-start justify-between gap-4 p-5 sm:p-6"
              }
            >
              <div className="flex flex-col gap-3">
                <h3 className={i === 0 ? "text-large-title" : "text-title-2 text-ink"}>{tool.title}</h3>
                <p className={i === 0 ? "panel px-4 py-3 text-body text-ink" : "text-body text-ink-soft"}>{tool.desc}</p>
              </div>
              {i === 0 && <Magnifier className="w-40 self-center rotate-6" />}
              <Link href={tool.href} className={`${LINK_BUTTON} ${i === 0 ? "bg-spot text-on-spot" : "bg-sign-blue text-on-sign-blue"}`}>
                {tool.cta}
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="wrap flex flex-col gap-6" aria-labelledby="demo-title">
        <div className="flex flex-col gap-2">
          <h2 id="demo-title" className="text-title-1 text-ink">{l.demoHeading}</h2>
          <p className="text-body text-ink-soft">{l.demoSubheading}</p>
        </div>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
          <div className="flex flex-col gap-6 lg:sticky lg:top-24">
            <SummaryPlate headline={l.heroPlateHeadline} documentLabel={l.heroPlateLabel} red={1} yellow={1} green={1} />
            <div className="panel p-5">
              <VerdictLegend active={null} />
            </div>
          </div>
          <div className="panel p-5 sm:p-7">
            <Finding verdict="red" code={l.demoRedCode} title={l.demoRedTitle} quote={l.demoRedQuote} reason={l.demoRedReason} legalBasis={l.demoRedBasis} question={l.demoRedQuestion} />
            <Finding verdict="yellow" code={l.demoYellowCode} title={l.demoYellowTitle} quote={l.demoYellowQuote} reason={l.demoYellowReason} legalBasis={l.demoYellowBasis} question={l.demoYellowQuestion} />
            <Finding verdict="green" code={l.demoGreenCode} title={l.demoGreenTitle} quote={l.demoGreenQuote} reason={l.demoGreenReason} legalBasis={l.demoGreenBasis} />
          </div>
        </div>
      </section>

      <section className="wrap" aria-labelledby="evidence-title">
        <div className={`${NIGHT_PANEL} speedlines flex flex-col gap-6 p-6 sm:p-8`}>
          <h2 id="evidence-title" className="text-title-1">{l.evidenceHeading}</h2>
          <div className="grid gap-6 sm:grid-cols-2">
            {[
              [66.3, l.evidenceStat1Label] as const,
              [38.8, l.evidenceStat2Label] as const,
            ].map(([value, label]) => (
              <div key={label} className="bubble flex flex-col gap-2 p-5">
                <span className="text-large-title tabular-nums">
                  <CountUp to={value} decimals={1} suffix="%" locale={locale} />
                </span>
                <p className="text-body">{label}</p>
              </div>
            ))}
          </div>
          <p className="text-footnote text-on-shell-soft">{l.evidenceSource}</p>
        </div>
      </section>
    </div>
  );
}
