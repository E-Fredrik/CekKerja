"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { CheckedClause, ContractCheck } from "@/lib/ai/analyze.ts";
import type { Verdict } from "@/lib/ai/schemas.ts";
import type { Mode } from "@/lib/ai/generate.ts";
import { AdCompare } from "./ad-compare.tsx";
import { DocumentView } from "./document-view.tsx";
import { Button } from "@/components/ui/Button.tsx";
import { ExportResult } from "@/components/ui/ExportResult.tsx";
import { FileDrop } from "@/components/ui/FileDrop.tsx";
import { Finding } from "@/components/ui/Finding.tsx";
import { CheckError } from "@/components/ui/CheckError.tsx";
import { Notice } from "@/components/ui/Notice.tsx";
import { QuickSummary } from "@/components/ui/QuickSummary.tsx";
import { Segmented } from "@/components/ui/Segmented.tsx";
import { SummaryPlate } from "@/components/ui/SummaryPlate.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import { plural } from "@/lib/i18n.ts";
import { VerdictSign } from "@/components/ui/VerdictSign.tsx";
import type { NumberFinding } from "@/lib/legal/checks.ts";
import { numberLine } from "@/lib/legal/number-line.ts";
import { summarizeResult } from "@/lib/summary/summarize.ts";
import { UMP_SOURCE_URL } from "@/lib/legal/wages.ts";
import { useCheck } from "@/components/ui/useCheck.ts";
import { PageHeader } from "@/components/ui/PageHeader.tsx";
import { Steps } from "@/components/ui/Steps.tsx";
import { VerdictLegend } from "@/components/landing/VerdictLegend.tsx";
import { useFreePlan } from "@/components/ui/useFreePlan.ts";

const VERDICT_ORDER: Record<Verdict, number> = { red: 0, yellow: 1, green: 2 };

const SURFACE = "panel p-5 sm:p-7";

export default function KontrakPage() {
  const { t, lang } = useLang();
  const { state, run, reset } = useCheck<ContractCheck>("/api/check-contract");
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<Mode>("fast");
  const free = useFreePlan();
  const titleRef = useRef<HTMLHeadingElement>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    form.append("lang", lang);
    form.append("mode", mode);
    run(form);
  }

  function startOver() {
    setFile(null);
    reset();
    titleRef.current?.focus();
  }

  return (
    <div className="wrap flex flex-col gap-8 pb-14">
      <PageHeader scene="contract" title={t.kontrak.title} intro={t.kontrak.intro} titleRef={titleRef} />

      {state.status === "done" ? (
        <Result check={state.result} file={file} onAgain={startOver} />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-8">
        <form onSubmit={submit} className={`${SURFACE} flex flex-col gap-4`}>
          <p className="text-[16px] font-[600] text-ink">{t.kontrak.upload}</p>
          <FileDrop onFile={setFile} disabled={state.status === "pending"} />
          <div className="flex flex-col gap-1.5">
            <p className="text-[16px] font-[600] text-ink">{t.mode.label}</p>
            <div>
              <Segmented
                label={t.mode.label}
                value={mode}
                onChange={setMode}
                options={[
                  { value: "fast", label: t.mode.fast },
                  { value: "smart", label: t.mode.smart, disabled: free },
                ]}
              />
            </div>
            <p className="text-callout text-ink-soft">{t.mode.hint}</p>
            {free && <CheckError message={t.check.errors.premiumRequired} upgrade />}
          </div>
          {state.status === "error" && <CheckError message={state.message} upgrade={state.upgrade} />}
          <div>
            <Button type="submit" disabled={!file} pending={state.status === "pending"}>
              {t.kontrak.submit}
            </Button>
          </div>
        </form>
        <section className="panel flex flex-col gap-3 p-5 sm:p-6" aria-labelledby="legend-title">
          <h2 id="legend-title" className="text-title-2 text-ink">{t.landing.legendLabel}</h2>
          <VerdictLegend active={null} row />
        </section>
        </div>
        <aside className="night halftone flex flex-col gap-5 overflow-hidden rounded-lg border-[3px] border-edge p-5 shadow-(--shadow-surface) sm:p-7" aria-labelledby="steps-title">
          <h2 id="steps-title" className="text-title-1">{t.landing.howHeading}</h2>
          <Steps />
          <p className="mt-auto text-callout text-on-shell-soft">{t.landing.trustNote}</p>
        </aside>
        </div>
      )}

      {state.status === "pending" && <Skeleton mode={mode} />}
    </div>
  );
}

function Result({ check, file, onAgain }: { check: ContractCheck; file: File | null; onAgain: () => void }) {
  const { t, lang } = useLang();
  const fileName = file?.name ?? "";
  const { document: reviewed, ...exported } = check;
  const [copied, setCopied] = useState<boolean | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  const clauses = check.clauses
    .map((c, i) => ({ c, i }))
    .sort((a, b) => VERDICT_ORDER[a.c.verdict] - VERDICT_ORDER[b.c.verdict] || a.i - b.i)
    .map(({ c }) => c);
  const count = (v: Verdict) => clauses.filter((c) => c.verdict === v).length;
  const toAsk = count("red") + count("yellow");
  const typeLabel = {
    PKWT: t.kontrak.typePKWT,
    PKWTT: t.kontrak.typePKWTT,
    magang: t.kontrak.typeMagang,
    unknown: t.kontrak.typeUnknown,
  }[check.contractType];

  async function copy() {
    try {
      await navigator.clipboard.writeText(check.negotiationMessage);
      setCopied(true);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <h2 ref={headingRef} tabIndex={-1} className="sr-only">
        {t.kontrak.resultTitle}
      </h2>
      <SummaryPlate
        headline={toAsk > 0 ? plural(t.kontrak.headlineSome, toAsk).replace("{count}", String(toAsk)) : t.kontrak.headlineNone}
        documentLabel={[fileName, typeLabel].filter(Boolean).join(" · ")}
        red={count("red")}
        yellow={count("yellow")}
        green={count("green")}
      />

      <QuickSummary summary={summarizeResult({ kind: "contract", lang, result: check })} />

      {reviewed && file ? (
        <DocumentView file={file} document={reviewed} clauses={check.clauses} numberChecks={check.numberChecks} />
      ) : (
        <Notice variant="limit">{t.kontrak.doc.noHighlight}</Notice>
      )}

      <div className={`grid items-start gap-8 ${reviewed ? "" : "lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]"}`}>
      {!reviewed && (
      <section className={SURFACE} aria-labelledby="findings-title">
        <h2 id="findings-title" className="text-title-2 text-ink mb-6">
          {t.kontrak.findings}
        </h2>
        {clauses.map((c, i) => (
          <ClauseFinding key={i} clause={c} code={`K-${String(i + 1).padStart(2, "0")}`} />
        ))}
      </section>
      )}

      <div className="flex min-w-0 flex-col gap-8">
      {check.numberChecks.length > 0 && <NumberChecks findings={check.numberChecks} />}

      <AdCompare check={check} />

      {check.negotiationMessage && (
        <section className={`${SURFACE} flex flex-col gap-3`} aria-labelledby="hr-title">
          <h2 id="hr-title" className="text-title-2 text-ink">
            {t.kontrak.hrTitle}
          </h2>
          <p className="text-callout text-ink-soft">{t.kontrak.hrHint}</p>
          <p className="bg-surface-2 text-quote text-ink rounded-md px-4 py-3 whitespace-pre-line">{check.negotiationMessage}</p>
        </section>
      )}

      <ExportResult kind="contract" result={{ ...exported, clauses: check.clauses.map((c) => ({ ...c, citations: [], related: null })) }} />

      <div className="flex flex-wrap gap-3">
        {check.negotiationMessage && (
          <Button onClick={copy}>
            {t.kontrak.copy}
          </Button>
        )}
        <Button variant="secondary" onClick={onAgain}>
          {t.kontrak.again}
        </Button>
        <span role="status" className="self-center text-callout text-ink-soft">
          {copied === null ? "" : copied ? t.kontrak.copied : t.lowongan.copyFailed}
        </span>
      </div>
      </div>
      </div>
    </div>
  );
}

function NumberChecks({ findings }: { findings: NumberFinding[] }) {
  const { t } = useLang();
  const k = t.kontrak;
  return (
    <section className={`${SURFACE} flex flex-col gap-4`} aria-labelledby="numbers-title">
      <div className="flex flex-col gap-1">
        <h2 id="numbers-title" className="text-title-2 text-ink">
          {k.numbersTitle}
        </h2>
        <p className="text-callout text-ink-soft">{k.numbersHint}</p>
      </div>
      <ul className="flex flex-col gap-3">
        {findings.map((f) => (
          <li key={f.ruleId} className="flex items-start gap-3 text-body text-ink">
            <span className="shrink-0 mt-0.5">
              <VerdictSign verdict={f.verdict} size={20} />
            </span>
            <span>{numberLine(f, k)}</span>
          </li>
        ))}
      </ul>
      {findings.some((f) => f.ruleId === "minimum-wage") && (
        <a href={UMP_SOURCE_URL} target="_blank" rel="noopener noreferrer" className="text-footnote text-sign-blue underline underline-offset-4 hover:no-underline self-start">
          {k.wageSource}
        </a>
      )}
    </section>
  );
}

function ClauseFinding({ clause, code }: { clause: CheckedClause; code: string }) {
  const { t } = useLang();
  return (
    <Finding
      verdict={clause.verdict}
      code={code}
      title={clause.title}
      quote={clause.text}
      reason={clause.explanation}
      legalBasis={clause.source ?? t.kontrak.noSource}
      articles={clause.related ? [clause.related] : clause.citations}
      related={clause.related !== null}
      question={clause.verdict === "green" ? undefined : clause.questionToAsk || undefined}
    />
  );
}

function Skeleton({ mode }: { mode: Mode }) {
  const { t } = useLang();
  return (
    <div className={`${SURFACE} flex flex-col gap-6`}>
      <div role="status" className="flex flex-col gap-1">
        <p className="text-headline text-ink">{t.mode.analyzing}</p>
        <p className="text-callout text-ink-soft">{mode === "smart" ? t.mode.analyzingSmart : t.mode.analyzingFast}</p>
      </div>
      <div className="flex flex-col gap-6" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex gap-3 animate-pulse motion-reduce:animate-none">
          <div className="w-[26px] h-[26px] rounded-full bg-surface-2 shrink-0" />
          <div className="flex-1 flex flex-col gap-2">
            <div className="h-4 w-1/3 rounded-sm bg-surface-2" />
            <div className="h-12 rounded-md bg-surface-2" />
            <div className="h-4 w-2/3 rounded-sm bg-surface-2" />
          </div>
        </div>
      ))}
      </div>
    </div>
  );
}
