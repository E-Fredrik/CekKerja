"use client";

import { useState } from "react";
import { useLang } from "@/components/ui/lang.tsx";
import { VerdictSign, type VerdictKind } from "@/components/ui/VerdictSign.tsx";

const LABEL: Record<VerdictKind, string> = { red: "text-stop-text", yellow: "text-warn-text", green: "text-go-text" };
const WASH: Record<VerdictKind, string> = { red: "bg-stop-wash", yellow: "bg-warn-wash", green: "bg-go-wash" };

export function CaseFile() {
  const { t } = useLang();
  const l = t.landing;
  const [active, setActive] = useState<VerdictKind>("red");
  const clauses: { verdict: VerdictKind; title: string; quote: string; reason: string; basis: string }[] = [
    { verdict: "red", title: l.demoRedTitle, quote: l.demoRedQuote, reason: l.demoRedReason, basis: l.demoRedBasis },
    { verdict: "yellow", title: l.demoYellowTitle, quote: l.demoYellowQuote, reason: l.demoYellowReason, basis: l.demoYellowBasis },
    { verdict: "green", title: l.demoGreenTitle, quote: l.demoGreenQuote, reason: l.demoGreenReason, basis: l.demoGreenBasis },
  ];
  const current = clauses.find((c) => c.verdict === active) ?? clauses[0];

  return (
    <div className="flex flex-col gap-6">
      <div className="panel flex flex-col gap-3 p-4 text-ink sm:p-5 lg:rotate-1">
        <p className="tag">{l.heroPlateLabel}</p>
        <p className="text-callout text-ink-soft">{l.caseHint}</p>
        <ul className="flex flex-col gap-2">
          {clauses.map((c) => {
            const on = c.verdict === active;
            return (
              <li key={c.verdict}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setActive(c.verdict)}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setActive(c.verdict)}
                  className={`flex w-full cursor-pointer items-start gap-3 rounded-md border-[3px] px-3 py-2.5 text-left text-quote transition-colors ${
                    on ? `${WASH[c.verdict]} border-edge` : "border-transparent bg-surface-2 hover:border-edge"
                  }`}
                >
                  <span className="shrink-0 pt-0.5">
                    <VerdictSign verdict={c.verdict} size={24} />
                  </span>
                  <span>{c.quote}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <figure
        key={active}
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
