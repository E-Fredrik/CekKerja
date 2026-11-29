"use client";

import { VerdictLegend } from "@/components/landing/VerdictLegend.tsx";
import { useLang } from "@/components/ui/lang.tsx";

export function CaseAside() {
  const { t } = useLang();
  const l = t.landing;
  const steps = [
    [l.howStep1Title, l.howStep1Desc],
    [l.howStep2Title, l.howStep2Desc],
    [l.howStep3Title, l.howStep3Desc],
  ];
  return (
    <aside className="flex flex-col gap-6">
      <section className="panel flex flex-col gap-3 p-5 sm:p-6" aria-labelledby="legend-title">
        <h2 id="legend-title" className="text-title-2 text-ink">{l.legendLabel}</h2>
        <VerdictLegend active={null} />
      </section>
      <section className="night halftone flex flex-col gap-4 overflow-hidden rounded-lg border-[3px] border-edge p-5 shadow-(--shadow-surface) sm:p-6" aria-labelledby="steps-title">
        <h2 id="steps-title" className="text-title-2">{l.howHeading}</h2>
        <ol className="flex flex-col gap-4">
          {steps.map(([title, desc], i) => (
            <li key={title} className="flex items-start gap-3">
              <span aria-hidden="true" className="tag shrink-0 tabular-nums">{i + 1}</span>
              <p className="text-callout text-on-shell-soft">
                <span className="block text-body font-[800] text-on-shell">{title}</span>
                {desc}
              </p>
            </li>
          ))}
        </ol>
      </section>
    </aside>
  );
}
