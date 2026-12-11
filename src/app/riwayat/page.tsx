"use client";

import { PageHeader } from "@/components/ui/PageHeader.tsx";
import { FolderArt } from "@/components/ui/art.tsx";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { useSession } from "@/components/auth/session.tsx";
import { Button, LINK_BUTTON } from "@/components/ui/Button.tsx";
import { Notice } from "@/components/ui/Notice.tsx";
import { VerdictSign } from "@/components/ui/VerdictSign.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import { browserSupabase } from "@/lib/db/browser.ts";
import { groupByDay } from "@/lib/history-days.ts";
import { plural } from "@/lib/i18n.ts";
import type { HistoryPage, HistoryRow } from "@/lib/db/history.ts";
import { HistoryDetailView } from "./history-detail.tsx";

type Cursor = HistoryPage["next"];
const verdicts = ["red", "yellow", "green"] as const;

export default function HistoryPage() {
  const { t } = useLang();
  const { ready, user } = useSession();

  return (
    <div className="wrap flex flex-col gap-8 pb-14">
      <PageHeader scene="history" title={t.history.title} />
      {!ready ? (
        <p role="status" className="text-body text-ink-soft">{t.history.loading}</p>
      ) : user ? (
        <HistoryList key={user.email} />
      ) : <SignInLink />}
    </div>
  );
}

function SignInLink() {
  const { t } = useLang();
  return (
    <div className="panel mx-auto flex w-full max-w-xl flex-col items-center gap-4 p-6 text-center sm:p-8">
      <FolderArt className="w-40" />
      <p className="text-title-2 text-ink">{t.auth.loginLead}</p>
      <Link href="/masuk?next=%2Friwayat" className={`${LINK_BUTTON} bg-sign-blue text-on-sign-blue`}>
        {t.nav.masuk}
      </Link>
    </div>
  );
}

async function fetchHistory(cursor: Cursor, signal: AbortSignal): Promise<HistoryPage | null> {
  const params = cursor && new URLSearchParams({ id: cursor.id, before: cursor.created_at });
  const response = await fetch(params ? `/api/history?${params}` : "/api/history", {
    cache: "no-store",
    signal,
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error("Could not load check history");
  return response.json();
}

function HistoryList() {
  const { lang, t } = useLang();
  const [rows, setRows] = useState<HistoryRow[]>([]);
  const [next, setNext] = useState<Cursor>(null);
  const [pending, setPending] = useState(true);
  const [error, setError] = useState<"load" | "signIn" | null>(null);
  const [request, setRequest] = useState<{ cursor: Cursor }>({ cursor: null });

  useEffect(() => {
    const controller = new AbortController();
    fetchHistory(request.cursor, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        if (!page) {
          setRows([]);
          setError("signIn");
          return;
        }
        setRows((previous) => request.cursor ? [...previous, ...page.rows] : page.rows);
        setNext(page.next);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("load");
      })
      .finally(() => {
        if (!controller.signal.aborted) setPending(false);
      });
    return () => controller.abort();
  }, [request]);

  useEffect(() => {
    const supabase = browserSupabase();
    if (!supabase) return;
    const channel = supabase
      .channel("check-history")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "check_history" }, () => {
        fetchHistory(null, new AbortController().signal)
          .then((page) => {
            if (!page) return;
            setRows((previous) => {
              const known = new Set(previous.map((row) => row.id));
              return [...page.rows.filter((row) => !known.has(row.id)), ...previous];
            });
          })
          .catch(() => undefined);
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  function loadNext() {
    setError(null);
    setPending(true);
    setRequest({ cursor: next });
  }

  if (error === "signIn") return <SignInLink />;

  return (
    <div className="flex flex-col items-start gap-6">
      {rows.length > 0 && (
        <ol className="ml-2 flex w-[calc(100%-0.5rem)] flex-col gap-10 border-l-[3px] border-edge pl-6 sm:pl-8">
          {groupByDay(rows).map((group) => (
            <DayGroup key={group.day} rows={group.rows} lang={lang} />
          ))}
        </ol>
      )}
      {pending && <p role="status" className="text-callout text-ink-soft">{t.history.loading}</p>}
      {error === "load" && <Notice variant="error">{t.history.loadError}</Notice>}
      {!pending && !error && rows.length === 0 && !next && (
        <div className="panel flex w-full flex-col items-center gap-4 p-8 text-center">
          <FolderArt className="w-40" />
          <p className="text-title-2 text-ink">{t.history.empty}</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="/kontrak" className={`${LINK_BUTTON} bg-sign-blue text-on-sign-blue`}>{t.landing.ctaContract}</Link>
            <Link href="/lowongan" className={`${LINK_BUTTON} bg-surface text-ink`}>{t.landing.ctaAd}</Link>
          </div>
        </div>
      )}
      {(next || error === "load") && (
        <Button variant="secondary" disabled={pending} onClick={loadNext}>
          {error ? t.history.retry : t.history.more}
        </Button>
      )}
    </div>
  );
}

function DayGroup({ rows, lang }: { rows: HistoryRow[]; lang: "id" | "en" }) {
  const { t } = useLang();
  const day = new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", { dateStyle: "full" }).format(new Date(rows[0].created_at));
  return (
    <li className="relative flex flex-col gap-5">
      <span aria-hidden="true" className="absolute top-2 -left-[2.4rem] size-5 rounded-full border-[3px] border-edge bg-sign-blue sm:-left-[2.9rem]" />
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b-[3px] border-edge pb-2">
        <h2 className="text-title-2 text-ink">{day}</h2>
        <p className="text-callout text-ink-soft">{plural(t.history.entryCount, rows.length).replace("{count}", String(rows.length))}</p>
      </div>
      <ol className="flex flex-col gap-6">
        {rows.map((row) => <HistoryItem key={row.id} row={row} />)}
      </ol>
    </li>
  );
}

function HistoryItem({ row }: { row: HistoryRow }) {
  const { lang, t } = useLang();
  const { entry } = row;
  const [open, setOpen] = useState(false);
  const detailId = useId();
  const title = { ad: t.nav.lowongan, contract: t.nav.kontrak, interview: t.nav.interview }[entry.kind];
  const employer = "role" in entry ? [entry.role, entry.company].filter(Boolean).join(" · ") : "";
  const date = new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(row.created_at));
  const time = new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", { timeStyle: "short" }).format(new Date(row.created_at));

  return (
    <li className="relative">
      <span aria-hidden="true" className="absolute top-3 -left-[2.15rem] size-4 rotate-45 border-[3px] border-edge bg-spot sm:-left-[2.65rem]" />
      <article className="panel relative overflow-hidden">
        <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 bg-sign-blue px-5 py-2 text-on-sign-blue">
          <h3 className="text-headline">{title}</h3>
          <time dateTime={row.created_at} className="text-callout font-[800]">{time}</time>
        </header>
        <div className="relative flex flex-col gap-2 p-5 has-[button:hover]:bg-surface-2">
          {employer && <p className="break-words text-callout font-[800] text-ink">{employer}</p>}
          {"summary" in entry && <p className="break-words text-body text-ink">{entry.summary}</p>}
          {entry.kind === "interview" ? (
            <p className="text-callout text-ink-soft">{plural(t.history.questions, entry.questionCount).replace("{count}", String(entry.questionCount))}</p>
          ) : (
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-footnote text-ink-soft">
              {verdicts.map((verdict) => (
                <li key={verdict} className="flex items-center gap-1">
                  <VerdictSign verdict={verdict} size={16} />
                  {entry.counts[verdict]} {t.verdict[verdict]}
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            aria-expanded={open}
            aria-controls={detailId}
            onClick={() => setOpen(!open)}
            className="cursor-pointer self-start text-callout font-[800] text-sign-blue underline underline-offset-4 after:absolute after:inset-0 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-sign-blue"
          >
            {open ? t.history.hide : t.history.show}
            <span className="sr-only"> {title}, {date}</span>
          </button>
        </div>
        <div id={detailId} hidden={!open} className="border-t-[3px] border-dashed border-edge bg-surface-2 p-4 sm:p-5">
          {open && (
            <div className="flex flex-col gap-4">
              <p className="text-footnote font-[800] text-ink-soft">{t.history.detailOf}: {title} · {time}</p>
              <HistoryDetailView id={row.id} />
            </div>
          )}
        </div>
      </article>
    </li>
  );
}
