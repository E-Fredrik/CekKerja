"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button.tsx";
import { ExportResult } from "@/components/ui/ExportResult.tsx";
import { Finding } from "@/components/ui/Finding.tsx";
import { Notice } from "@/components/ui/Notice.tsx";
import { QuickSummary } from "@/components/ui/QuickSummary.tsx";
import { VerdictSign, type VerdictKind } from "@/components/ui/VerdictSign.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import type { HistoryDetail } from "@/lib/db/history.ts";
import { numberLine } from "@/lib/legal/number-line.ts";
import { summarizeResult } from "@/lib/summary/summarize.ts";
import type { NumberFinding } from "@/lib/legal/checks.ts";

const VERDICT_ORDER: Record<VerdictKind, number> = { red: 0, yellow: 1, green: 2 };
const SURFACE = "panel flex flex-col gap-4 p-5 sm:p-7";

type State = { status: "loading" } | { status: "error" } | { status: "done"; detail: HistoryDetail | null };

const worstFirst = <T extends { verdict: VerdictKind }>(items: T[]) => [...items].sort((a, b) => VERDICT_ORDER[a.verdict] - VERDICT_ORDER[b.verdict]);

export function HistoryDetailView({ id }: { id: string }) {
  const { t, lang } = useLang();
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/history?detail=${encodeURIComponent(id)}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load check details");
        const { detail } = (await response.json()) as { detail: HistoryDetail | null };
        setState({ status: "done", detail });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: "error" });
      });
    return () => controller.abort();
  }, [id, attempt]);

  if (state.status === "loading") return <p role="status" className="text-callout text-ink-soft">{t.history.detailLoading}</p>;
  if (state.status === "error")
    return (
      <div className="flex flex-col items-start gap-3">
        <Notice variant="error">{t.history.detailError}</Notice>
        <Button
          variant="secondary"
          size="small"
          onClick={() => {
            setState({ status: "loading" });
            setAttempt(attempt + 1);
          }}
        >
          {t.history.retry}
        </Button>
      </div>
    );
  if (!state.detail) return <Notice variant="info">{t.history.noDetail}</Notice>;
  return (
    <div className="flex flex-col gap-6 wrap-anywhere">
      <QuickSummary summary={summarizeResult({ kind: state.detail.kind, lang, result: state.detail.result } as Parameters<typeof summarizeResult>[0])} />
      <Body detail={state.detail} />
      <ExportResult kind={state.detail.kind} result={state.detail.result} />
    </div>
  );
}

function Body({ detail }: { detail: HistoryDetail }) {
  const { t } = useLang();

  if (detail.kind === "contract") {
    const { clauses, numberChecks = [], negotiationMessage } = detail.result;
    return (
      <>
        {numberChecks.length > 0 && (
          <Section title={t.kontrak.numbersTitle}>
            <ul className="flex flex-col gap-3">
              {(numberChecks as NumberFinding[]).map((f) => (
                <li key={f.ruleId} className="flex items-start gap-3 text-body text-ink">
                  <VerdictSign verdict={f.verdict} size={20} />
                  <span>{numberLine(f, t.kontrak)}</span>
                </li>
              ))}
            </ul>
          </Section>
        )}
        {clauses.length > 0 && (
          <Section title={t.kontrak.findings}>
            <div>
              {worstFirst(clauses).map((c, i) => (
                <Finding
                  key={i}
                  verdict={c.verdict}
                  code={`K-${String(i + 1).padStart(2, "0")}`}
                  title={c.title}
                  quote={c.text}
                  reason={c.explanation}
                  legalBasis={c.source ?? t.kontrak.noSource}
                  question={c.verdict === "green" ? undefined : c.questionToAsk || undefined}
                />
              ))}
            </div>
          </Section>
        )}
        {negotiationMessage && (
          <Section title={t.kontrak.hrTitle}>
            <p className="rounded-md bg-surface-2 px-4 py-3 text-quote whitespace-pre-line text-ink">{negotiationMessage}</p>
          </Section>
        )}
      </>
    );
  }

  if (detail.kind === "ad") {
    const { flags, inclusiveRewrite } = detail.result;
    const titles: Record<string, string> = t.lowongan.rules;
    return (
      <>
        {flags.length > 0 ? (
          <Section title={t.lowongan.findings}>
            <div>
              {worstFirst(flags).map((f, i) => (
                <Finding
                  key={i}
                  verdict={f.verdict}
                  code={`L-${String(i + 1).padStart(2, "0")}`}
                  title={titles[f.ruleId] ?? t.lowongan.rules.other}
                  quote={f.quote}
                  reason={f.explanation}
                  legalBasis={f.source ?? t.lowongan.noSource}
                  question={f.questionToAsk || undefined}
                />
              ))}
            </div>
          </Section>
        ) : (
          <Notice variant="info">{t.lowongan.headlineNone}</Notice>
        )}
        {inclusiveRewrite && (
          <Section title={t.lowongan.rewriteTitle}>
            <p className="rounded-md bg-surface-2 px-4 py-3 text-quote whitespace-pre-line text-ink">{inclusiveRewrite}</p>
          </Section>
        )}
      </>
    );
  }

  const { candidateSnapshot, questions, questionsToAskThem = [] } = detail.result;
  const categories: Record<string, string> = t.interview.categories;
  return (
    <>
      <p className="panel px-5 py-4 text-body text-ink">{candidateSnapshot}</p>
      <Section title={t.interview.questionsTitle}>
        <ol className="flex flex-col">
          {questions.map((q, i) => (
            <li key={i} className="flex flex-col gap-2 border-b-2 border-dashed border-line-strong py-4 first:pt-0 last:border-b-0 last:pb-0">
              <span className="text-callout text-ink-soft">{categories[q.category]}</span>
              <h4 className="text-headline text-ink">{q.question}</h4>
              <p className="text-body text-ink">
                <span className="text-ink-soft">{t.interview.why}</span> {q.whyTailored}
              </p>
              <p className="text-body text-ink">
                <span className="text-ink-soft">{t.interview.tips}</span> {q.answerTips}
              </p>
            </li>
          ))}
        </ol>
      </Section>
      {questionsToAskThem.length > 0 && (
        <Section title={t.interview.askThemTitle}>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-body text-ink">
            {questionsToAskThem.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={SURFACE}>
      <h3 className="text-title-2 text-ink">{title}</h3>
      {children}
    </section>
  );
}
