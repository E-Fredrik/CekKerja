"use client";

import { ReadableSites } from "@/components/ui/ReadableSites.tsx";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { AdCheck, CheckedFlag } from "@/lib/ad/analyze-ad.ts";
import type { Verdict } from "@/lib/ai/schemas.ts";
import { Button } from "@/components/ui/Button.tsx";
import { FileDrop } from "@/components/ui/FileDrop.tsx";
import { Field } from "@/components/ui/Field.tsx";
import { Finding } from "@/components/ui/Finding.tsx";
import { CheckError } from "@/components/ui/CheckError.tsx";
import { Notice } from "@/components/ui/Notice.tsx";
import { QuickSummary } from "@/components/ui/QuickSummary.tsx";
import { SummaryPlate } from "@/components/ui/SummaryPlate.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import { useCheck } from "@/components/ui/useCheck.ts";
import { ExportResult } from "@/components/ui/ExportResult.tsx";
import type { CvMatch } from "@/lib/match/match.ts";
import { summarizeResult } from "@/lib/summary/summarize.ts";
import { CvMatchSection } from "./cv-match.tsx";
import { PageHeader } from "@/components/ui/PageHeader.tsx";

const VERDICT_ORDER: Record<Verdict, number> = { red: 0, yellow: 1, green: 2 };

const AD_RULES = ["equal-opportunity", "age-limit", "appearance", "disability", "marriage-pregnancy", "job-seeker-fee", "document-holding", "minimum-wage", "unpaid-internship", "internship-length", "working-hours"] as const;

const SURFACE = "panel p-5 sm:p-7";

export default function LowonganPage() {
  const { t, lang } = useLang();
  const { state, run, reset } = useCheck<AdCheck>("/api/check-ad");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [portfolio, setPortfolio] = useState<File | null>(null);
  const [adFile, setAdFile] = useState<File | null>(null);
  const pending = state.status === "pending";
  const titleRef = useRef<HTMLHeadingElement>(null);
  const waitRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (pending) waitRef.current?.scrollIntoView({ block: "nearest" });
  }, [pending]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const fields = { text: text.trim(), url: url.trim(), lang, mode: "fast" };
    if (!adFile) return run(fields);
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) if (value) form.append(key, value);
    form.append("file", adFile);
    run(form);
  }

  function startOver() {
    setText("");
    setUrl("");
    setPortfolio(null);
    setAdFile(null);
    reset();
    titleRef.current?.focus();
  }

  return (
    <div className="wrap flex flex-col gap-8 pb-14">
      <PageHeader scene="ad" title={t.lowongan.title} intro={t.lowongan.intro} titleRef={titleRef} />

      {state.status === "done" ? (
        <Result check={state.result} portfolioFile={portfolio} onAgain={startOver} />
      ) : (
        <>
        <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div className={`${SURFACE} flex flex-col`}>
            <Field
              as="textarea"
              label={t.lowongan.textLabel}
              hint={t.lowongan.textHint}
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={14}
              disabled={pending}
              className="flex-1"
              inputClassName="flex-1"
            />
          </div>
          <div className="flex flex-col gap-8">
            <div className={`${SURFACE} flex flex-col gap-5`}>
              <Field
                type="url"
                inputMode="url"
                label={t.lowongan.urlLabel}
                hint={t.lowongan.urlHint}
                placeholder="https://"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                disabled={pending}
              />
              <ReadableSites />
              <fieldset className="flex flex-col gap-2" disabled={pending}>
                <legend className="pb-1 text-[16px] font-[600] text-ink">{t.lowongan.fileLabel}</legend>
                <p className="text-callout text-ink-soft">{t.lowongan.fileHint}</p>
                <FileDrop onFile={setAdFile} disabled={pending} />
              </fieldset>
              <fieldset className="flex flex-col gap-2" disabled={pending}>
                <legend className="pb-1 text-[16px] font-[600] text-ink">{t.lowongan.portfolioLabel}</legend>
                <p className="text-callout text-ink-soft">{t.lowongan.portfolioHint}</p>
                <FileDrop onFile={setPortfolio} disabled={pending} />
              </fieldset>
            </div>
            {pending && (
              <div ref={waitRef}>
                <Notice variant="info">{t.lowongan.pendingHint}</Notice>
              </div>
            )}
            {state.status === "error" && <CheckError message={state.message} upgrade={state.upgrade} />}
            <div className="flex flex-col">
              <Button type="submit" disabled={!text.trim() && !url.trim() && !adFile} pending={pending}>
                {t.lowongan.submit}
              </Button>
            </div>
          </div>
        </form>
        <section className="night halftone flex flex-col gap-4 overflow-hidden rounded-lg border-[3px] border-edge p-5 shadow-(--shadow-surface) sm:p-7" aria-labelledby="checks-title">
          <h2 id="checks-title" className="text-title-1">{t.lowongan.checksTitle}</h2>
          <ul className="flex flex-wrap gap-3">
            {AD_RULES.map((id) => (
              <li key={id} className="tag">{t.lowongan.rules[id]}</li>
            ))}
          </ul>
        </section>
        </>
      )}
    </div>
  );
}

function Result({ check, portfolioFile, onAgain }: { check: AdCheck; portfolioFile: File | null; onAgain: () => void }) {
  const { t, lang } = useLang();
  const [copied, setCopied] = useState<boolean | null>(null);
  const [match, setMatch] = useState<CvMatch | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  const flags = check.flags
    .map((f, i) => ({ f, i }))
    .sort((a, b) => VERDICT_ORDER[a.f.verdict] - VERDICT_ORDER[b.f.verdict] || a.i - b.i)
    .map(({ f }) => f);
  const count = (v: Verdict) => flags.filter((f) => f.verdict === v).length;
  const toAsk = count("red") + count("yellow");
  const headline =
    toAsk === 0 ? t.lowongan.headlineNone : (toAsk === 1 ? t.lowongan.headlineOne : t.lowongan.headlineSome).replace("{count}", String(toAsk));

  async function copy() {
    try {
      await navigator.clipboard.writeText(check.inclusiveRewrite);
      setCopied(true);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <h2 ref={headingRef} tabIndex={-1} className="sr-only">
        {t.lowongan.resultTitle}
      </h2>
      <SummaryPlate
        headline={headline}
        documentLabel={[check.role, check.company].filter(Boolean).join(" · ")}
        red={count("red")}
        yellow={count("yellow")}
        green={count("green")}
      />

      <QuickSummary summary={summarizeResult({ kind: "ad", lang, result: { ...check, match: match ?? undefined } })} />

      <div className={`grid items-start gap-8 ${flags.length > 0 ? "lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]" : ""}`}>

      {flags.length > 0 && (
        <section className={SURFACE} aria-labelledby="flags-title">
          <h2 id="flags-title" className="text-title-2 text-ink mb-6">
            {t.lowongan.findings}
          </h2>
          {flags.map((f, i) => (
            <FlagFinding key={i} flag={f} code={`L-${String(i + 1).padStart(2, "0")}`} />
          ))}
        </section>
      )}

      <div className="flex min-w-0 flex-col gap-8">
      <CvMatchSection adText={check.adText} portfolioFile={portfolioFile} onResult={setMatch} />
      {check.inclusiveRewrite && (
        <section className={`${SURFACE} flex flex-col gap-3`} aria-labelledby="rewrite-title">
          <h2 id="rewrite-title" className="text-title-2 text-ink">
            {t.lowongan.rewriteTitle}
          </h2>
          <p className="text-callout text-ink-soft">{t.lowongan.rewriteHint}</p>
          <p className="bg-surface-2 text-quote text-ink rounded-md px-4 py-3 whitespace-pre-line wrap-anywhere">{check.inclusiveRewrite}</p>
        </section>
      )}

      </div>
      </div>

      <ExportResult kind="ad" result={{ ...check, match: match ?? undefined }} />

      <div className="flex flex-wrap gap-3">
        {check.inclusiveRewrite && (
          <Button onClick={copy}>
            {t.lowongan.copy}
          </Button>
        )}
        <Button variant="secondary" onClick={onAgain}>
          {t.lowongan.again}
        </Button>
        <span role="status" className="self-center text-callout text-ink-soft">
          {copied === null ? "" : copied ? t.lowongan.copied : t.lowongan.copyFailed}
        </span>
      </div>
    </div>
  );
}

function FlagFinding({ flag, code }: { flag: CheckedFlag; code: string }) {
  const { t } = useLang();
  const titles: Record<string, string> = t.lowongan.rules;
  return (
    <Finding
      verdict={flag.verdict}
      code={code}
      title={titles[flag.ruleId] ?? t.lowongan.rules.other}
      quote={flag.quote}
      reason={flag.explanation}
      legalBasis={flag.source ?? t.lowongan.noSource}
      question={flag.questionToAsk || undefined}
    />
  );
}
