"use client";

import { useId } from "react";
import { VerdictSign } from "@/components/ui/VerdictSign.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import type { QuickSummary as Summary } from "@/lib/summary/summarize.ts";

export function QuickSummary({ summary }: { summary: Summary }) {
  const { t } = useLang();
  const s = t.summary;
  const headingId = useId();
  return (
    <section className="panel flex flex-col gap-4 p-5 sm:p-7" aria-labelledby={headingId}>
      <div className="flex items-center gap-3">
        {summary.level !== "info" && <VerdictSign verdict={summary.level} size={28} />}
        <p className="tag">{s.title}</p>
      </div>
      <h2 id={headingId} className="text-title-2 text-ink">
        {summary.headline}
      </h2>
      {summary.lead && <p className="text-body text-ink wrap-anywhere">{summary.lead}</p>}
      {summary.points.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-headline text-ink">{s.mostImportant}</h3>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-body text-ink wrap-anywhere">
            {summary.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="rounded-md bg-surface-2 px-4 py-3 text-body text-ink wrap-anywhere">
        <strong>{s.nextStep}:</strong> {summary.next}
      </p>
      <p className="text-footnote text-ink-soft">{s.detailsBelow}</p>
    </section>
  );
}
