"use client";

import { useLang } from "@/components/ui/lang.tsx";

export function Steps() {
  const { t } = useLang();
  const l = t.landing;
  const steps = [
    [l.howStep1Title, l.howStep1Desc],
    [l.howStep2Title, l.howStep2Desc],
    [l.howStep3Title, l.howStep3Desc],
  ];
  return (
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
  );
}
