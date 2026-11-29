"use client";

import { useState } from "react";
import { Segmented } from "@/components/ui/Segmented.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import { VerdictSign, type VerdictKind } from "@/components/ui/VerdictSign.tsx";

const LABEL: Record<VerdictKind, string> = { red: "text-stop-text", yellow: "text-warn-text", green: "text-go-text" };
const WASH: Record<VerdictKind, string> = { red: "bg-stop-wash", yellow: "bg-warn-wash", green: "bg-go-wash" };

type Sample = "contract" | "ad";
type Clause = { verdict: VerdictKind; title: string; quote: string; reason: string; basis: string };

export function CaseFile() {
  const { t } = useLang();
  const l = t.landing;
  const [sample, setSample] = useState<Sample>("contract");
  const [active, setActive] = useState<VerdictKind>("red");
  const samples: Record<Sample, { label: string; clauses: Clause[] }> = {
    contract: {
      label: l.heroPlateLabel,
      clauses: [
        { verdict: "red", title: l.demoRedTitle, quote: l.demoRedQuote, reason: l.demoRedReason, basis: l.demoRedBasis },
        { verdict: "yellow", title: l.demoYellowTitle, quote: l.demoYellowQuote, reason: l.demoYellowReason, basis: l.demoYellowBasis },
        { verdict: "green", title: l.demoGreenTitle, quote: l.demoGreenQuote, reason: l.demoGreenReason, basis: l.demoGreenBasis },
      ],
    },
    ad: {
      label: l.adSample.label,
      clauses: [
        { verdict: "red", ...l.adSample.red },
        { verdict: "yellow", ...l.adSample.yellow },
        { verdict: "green", ...l.adSample.green },
      ],
    },
  };
  const shown = samples[sample];
  const current = shown.clauses.find((c) => c.verdict === active) ?? shown.clauses[0];

  return (
    <div className="flex flex-col gap-6">
      <div className="panel overflow-hidden text-ink">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-edge bg-surface-2 px-4 py-3 sm:px-5">
          <p className="text-callout font-[800]">{shown.label}</p>
          <Segmented
            label={l.sampleSwitch}
            value={sample}
            onChange={(next) => {
              setSample(next);
              setActive("red");
            }}
            options={[
              { value: "contract", label: l.sampleContract },
              { value: "ad", label: l.sampleAd },
            ]}
          />
        </div>
        <div className="flex flex-col gap-3 p-4 sm:p-5">
          <p className="text-callout text-ink-soft">{l.caseHint}</p>
          <ul className="flex flex-col gap-2">
            {shown.clauses.map((c) => {
              const on = c.verdict === active;
              return (
                <li key={`${sample}-${c.verdict}`}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => setActive(c.verdict)}
                    onPointerEnter={(e) => e.pointerType === "mouse" && setActive(c.verdict)}
                    className={`flex min-h-[4.5rem] w-full cursor-pointer items-center gap-3 rounded-md border-[3px] px-3 py-2.5 text-left text-quote transition-colors ${
                      on ? `${WASH[c.verdict]} border-edge` : "border-transparent bg-surface-2 hover:border-edge"
                    }`}
                  >
                    <span className="shrink-0">
                      <VerdictSign verdict={c.verdict} size={24} />
                    </span>
                    <span>{c.quote}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <figure
        key={`${sample}-${active}`}
        aria-live="polite"
        className="bubble flex min-h-[12.5rem] flex-col gap-2 px-5 py-4 animate-[popIn_280ms_cubic-bezier(0.16,1,0.3,1)_both] motion-reduce:animate-none"
      >
        <figcaption className="text-headline">
          <span className={`font-[800] ${LABEL[active]}`}>{t.verdict[active]}</span> {current.title}
        </figcaption>
        <p className="text-callout">{current.reason}</p>
        <p className="text-footnote text-ink-soft">
          {t.finding.legalBasis} {current.basis}
        </p>
      </figure>
    </div>
  );
}
