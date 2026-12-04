"use client";

import { useEffect, useId, useState } from "react";
import type { ContractCheck } from "@/lib/ai/analyze.ts";
import type { HistoryDetail, HistoryPage, HistoryRow } from "@/lib/db/history.ts";
import { Notice } from "@/components/ui/Notice.tsx";
import { VerdictSign } from "@/components/ui/VerdictSign.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import { compareAdWithContract, type AdTerms, type TermDifference } from "@/lib/legal/compare.ts";
import { rupiah } from "@/lib/legal/number-line.ts";

const MAX_PAGES = 5;
const MAX_ADS = 20;

type AdRow = HistoryRow & { entry: Extract<HistoryRow["entry"], { kind: "ad" }> };
type AdList = { status: "loading" } | { status: "error" } | { status: "ready"; ads: AdRow[] };
type Promised = { status: "idle" } | { status: "loading" } | { status: "error" } | { status: "old" } | { status: "ready"; terms: AdTerms };

const isAd = (row: HistoryRow): row is AdRow => row.entry.kind === "ad";

async function loadAds(signal: AbortSignal): Promise<AdRow[]> {
  const ads: AdRow[] = [];
  let cursor: HistoryPage["next"] = null;
  for (let page = 0; page < MAX_PAGES && ads.length < MAX_ADS; page++) {
    const query = cursor ? `?${new URLSearchParams({ id: cursor.id, before: cursor.created_at })}` : "";
    const response = await fetch(`/api/history${query}`, { cache: "no-store", signal });
    if (!response.ok) throw new Error("Could not load check history");
    const data: HistoryPage = await response.json();
    ads.push(...data.rows.filter(isAd));
    cursor = data.next;
    if (!cursor) break;
  }
  return ads;
}

async function loadPromised(id: string, signal: AbortSignal): Promise<Promised> {
  const response = await fetch(`/api/history?detail=${encodeURIComponent(id)}`, { cache: "no-store", signal });
  if (!response.ok) throw new Error("Could not load check details");
  const { detail } = (await response.json()) as { detail: HistoryDetail | null };
  if (!detail || detail.kind !== "ad" || detail.result.jobType === undefined) return { status: "old" };
  const { promisedWage, jobType, durationMonths, probationMonths } = detail.result;
  return { status: "ready", terms: { monthlyWage: promisedWage, jobType, durationMonths, probationMonths } };
}

export function AdCompare({ check }: { check: ContractCheck }) {
  const { t, lang } = useLang();
  const c = t.kontrak.compare;
  const headingId = useId();
  const selectId = useId();
  const [list, setList] = useState<AdList>({ status: "loading" });
  const [selected, setSelected] = useState("");
  const [promised, setPromised] = useState<Promised>({ status: "idle" });

  useEffect(() => {
    const controller = new AbortController();
    loadAds(controller.signal)
      .then((ads) => setList({ status: "ready", ads }))
      .catch(() => {
        if (!controller.signal.aborted) setList({ status: "error" });
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    loadPromised(selected, controller.signal)
      .then(setPromised)
      .catch(() => {
        if (!controller.signal.aborted) setPromised({ status: "error" });
      });
    return () => controller.abort();
  }, [selected]);

  function choose(id: string) {
    setSelected(id);
    setPromised(id ? { status: "loading" } : { status: "idle" });
  }

  function show(field: TermDifference["field"], value: number | string): string {
    switch (field) {
      case "wage":
        return `Rp${rupiah(Number(value))}`;
      case "jobType":
        return c.types[value as keyof typeof c.types];
      default:
        return c.months.replace("{n}", String(value));
    }
  }

  const date = new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", { dateStyle: "medium" });
  const differences = promised.status === "ready" ? compareAdWithContract(promised.terms, check) : [];

  return (
    <section className="panel flex flex-col gap-4 p-5 sm:p-7" aria-labelledby={headingId}>
      <div className="flex flex-col gap-1">
        <h2 id={headingId} className="text-title-2 text-ink">
          {c.title}
        </h2>
        <p className="text-callout text-ink-soft">{c.hint}</p>
      </div>

      {list.status === "loading" && (
        <p role="status" className="text-callout text-ink-soft">
          {c.loading}
        </p>
      )}
      {list.status === "error" && <Notice variant="error">{c.loadError}</Notice>}
      {list.status === "ready" && list.ads.length === 0 && <Notice variant="info">{c.none}</Notice>}

      {list.status === "ready" && list.ads.length > 0 && (
        <div className="flex flex-col gap-2">
          <label htmlFor={selectId} className="text-[16px] font-[600] text-ink">
            {c.pick}
          </label>
          <select
            id={selectId}
            value={selected}
            onChange={(event) => choose(event.target.value)}
            className="w-full rounded-md border-[1.5px] border-line-strong bg-surface px-3.5 py-3 text-body text-ink"
          >
            <option value="">{c.choose}</option>
            {list.ads.map((ad) => (
              <option key={ad.id} value={ad.id}>
                {ad.entry.company || ad.entry.role} · {date.format(new Date(ad.created_at))}
              </option>
            ))}
          </select>
        </div>
      )}

      {promised.status === "loading" && (
        <p role="status" className="text-callout text-ink-soft">
          {c.loading}
        </p>
      )}
      {promised.status === "error" && <Notice variant="error">{c.loadError}</Notice>}
      {promised.status === "old" && <Notice variant="info">{c.oldAd}</Notice>}
      {promised.status === "ready" && differences.length === 0 && <Notice variant="info">{c.nothing}</Notice>}

      {differences.length > 0 && (
        <ul className="flex flex-col gap-3">
          {differences.map((difference) => (
            <li key={difference.field} className="flex items-start gap-3 text-body text-ink">
              <span className="mt-0.5 shrink-0">
                <VerdictSign verdict={difference.verdict} size={20} />
              </span>
              <span className="flex flex-col gap-0.5">
                <span>
                  {c.line
                    .replace("{field}", c.fields[difference.field])
                    .replace("{ad}", show(difference.field, difference.ad))
                    .replace("{contract}", show(difference.field, difference.contract))}
                </span>
                <span className="text-callout text-ink-soft">{c[difference.verdict]}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
