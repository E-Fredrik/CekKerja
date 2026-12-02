"use client";

import { useLang } from "@/components/ui/lang.tsx";
import { NEVER_READ, READABLE, UNREADABLE } from "@/lib/scraper/readable-sites.ts";

type RowProps = { heading: string; names: string; note?: string };

function Row({ heading, names, note }: RowProps) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="font-[800] text-ink">{heading}</dt>
      <dd className="text-ink">{names}</dd>
      {note && <dd className="text-ink-soft">{note}</dd>}
    </div>
  );
}

export function ReadableSites() {
  const { t } = useLang();
  const n = t.readableSites;
  return (
    <details className="rounded-md bg-surface-2 px-4 py-3 text-callout">
      <summary className="cursor-pointer font-[650] text-sign-blue">{n.title}</summary>
      <div className="mt-3 flex flex-col gap-3">
        <p className="text-ink-soft">{n.lead}</p>
        <dl className="flex flex-col gap-3">
          <Row heading={n.readable} names={READABLE.join(", ")} note={n.readableNote} />
          <Row heading={n.partly} names={n.jobstreet} />
          <Row
            heading={n.unreadable}
            names={UNREADABLE.map((site) => `${site.name}: ${n.reasons[site.reason]}`).join("; ")}
          />
          <Row heading={n.never} names={NEVER_READ.map((site) => site.label).join(", ")} note={n.neverNote} />
          <Row heading={n.files} names={n.filesNote} />
        </dl>
        <p className="text-ink">{n.fallback}</p>
        <p className="text-footnote text-ink-soft">{n.tested}</p>
      </div>
    </details>
  );
}
