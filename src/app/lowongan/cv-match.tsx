"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef } from "react";
import type { CvMatch, MatchStatus } from "@/lib/match/match.ts";
import { Button } from "@/components/ui/Button.tsx";
import { CheckError } from "@/components/ui/CheckError.tsx";
import { Notice } from "@/components/ui/Notice.tsx";
import { UnreadSources } from "@/components/ui/UnreadSources.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import { useCheck } from "@/components/ui/useCheck.ts";
import { useSession } from "@/components/auth/session.tsx";
import { CvDialog } from "@/components/profile/CvDialog.tsx";
import { useCvProfile } from "@/components/profile/cv-store.ts";

const SURFACE = "panel p-5 sm:p-7";
const LINK = "self-start text-callout font-[650] text-sign-blue underline underline-offset-4 hover:no-underline";
const STATUS_ORDER: Record<MatchStatus, number> = { missing: 0, partial: 1, met: 2 };

type CvMatchProps = { adText: string; portfolioFile: File | null; onResult: (match: CvMatch | null) => void };

export function CvMatchSection({ adText, portfolioFile, onResult }: CvMatchProps) {
  const { t, lang } = useLang();
  const { cv, signedIn, loadFailed, loading: cvLoading, saveCv } = useCvProfile();
  const { user } = useSession();
  const { state, run } = useCheck<CvMatch>("/api/match-cv");
  const pending = state.status === "pending";
  const about = user?.about;
  const ready = signedIn && !cvLoading && Boolean(cv || portfolioFile || about?.links.length);
  const started = useRef(false);

  const compare = useCallback(() => {
    const form = new FormData();
    form.append("adText", adText);
    if (cv) form.append("cv", JSON.stringify(cv));
    if (about) form.append("about", JSON.stringify(about));
    if (portfolioFile) form.append("portfolio", portfolioFile);
    form.append("lang", lang);
    form.append("mode", "fast");
    run(form);
  }, [adText, cv, about, portfolioFile, lang, run]);

  useEffect(() => {
    onResult(state.status === "done" ? state.result : null);
  }, [state, onResult]);

  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    compare();
  }, [ready, compare]);

  function compareWithUpload(next: unknown) {
    started.current = false;
    saveCv(next);
  }

  return (
    <section className={`${SURFACE} flex flex-col gap-4`} aria-labelledby="match-title">
      <h2 id="match-title" className="text-title-2 text-ink">
        {t.match.title}
      </h2>
      <p className="text-callout text-ink-soft">{t.match.hint}</p>

      {cvLoading ? (
        <p className="text-body text-ink-soft">{t.profile.loading}</p>
      ) : !signedIn ? (
        <>
          <p className="text-body text-ink">{t.match.needSignIn}</p>
          <Link href="/masuk" className={LINK}>
            {t.match.toSignIn}
          </Link>
        </>
      ) : !ready && loadFailed ? (
        <p className="text-body text-ink">{t.profile.cvLoadFailed}</p>
      ) : !ready ? (
        <>
          <p className="text-body text-ink">{t.match.needCv}</p>
          <CvDialog onSaved={compareWithUpload} />
        </>
      ) : (
        <>
          {!cv && !loadFailed && (
            <div className="flex flex-col gap-3">
              <Notice variant="info">{t.match.betterWithCv}</Notice>
              <CvDialog onSaved={compareWithUpload} disabled={pending} />
            </div>
          )}
          {!about && (
            <Link href="/profil" className={LINK}>
              {t.match.addAbout}
            </Link>
          )}
          <p role="status" className="sr-only">
            {state.status === "done" ? t.match.suitability[state.result.suitability.level] : ""}
          </p>
          {state.status === "done" && <MatchList match={state.result} />}
          {pending && <Notice variant="info">{t.match.pending}</Notice>}
          {state.status === "error" && <CheckError message={state.message} upgrade={state.upgrade} />}
          <div>
            <Button variant="secondary" pending={pending} onClick={compare}>
              {state.status === "done" ? t.match.again : t.match.run}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

function Reasons({ title, items }: { title: string; items: string[] }) {
  const { t } = useLang();
  return (
    <div className="flex flex-col gap-2 rounded-md border-2 border-edge bg-surface-2 px-4 py-3">
      <h3 className="text-headline text-ink">{title}</h3>
      {items.length === 0 ? (
        <p className="text-callout text-ink-soft">{t.match.noReasons}</p>
      ) : (
        <ul className="flex list-disc flex-col gap-1 pl-5 text-body text-ink wrap-anywhere">
          {items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MatchList({ match }: { match: CvMatch }) {
  const { t } = useLang();
  const verdict = (
    <div className="flex flex-col gap-3">
      <p className="tag">{t.match.suitability[match.suitability.level]}</p>
      <Reasons title={t.match.why} items={match.suitability.why} />
      <Reasons title={t.match.whyNot} items={match.suitability.whyNot} />
      <p className="text-footnote text-ink-soft">{t.match.suitabilityNote}</p>
      {match.unreadSources.length > 0 && (
        <div className="text-callout text-ink-soft">
          <UnreadSources sources={match.unreadSources} />
        </div>
      )}
    </div>
  );
  if (match.score === null)
    return (
      <div className="flex flex-col gap-4">
        {verdict}
        <p className="text-body text-ink">{t.match.none}</p>
      </div>
    );
  const requirements = [...match.requirements].sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
  return (
    <div className="flex flex-col gap-4">
      {verdict}
      <div className="flex flex-col gap-1">
        <p className="text-title-2 text-ink tabular-nums">{t.match.score.replace("{score}", String(match.score))}</p>
        <p className="text-callout text-ink-soft">{t.match.scoreNote}</p>
      </div>
      <p className="text-body text-ink">{match.summary}</p>
      <ul className="flex flex-col wrap-anywhere">
        {requirements.map((r, i) => (
          <li key={i} className="flex flex-col gap-2 py-4 border-b border-line last:border-b-0">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-headline text-ink">{r.requirement}</h3>
              <span className="text-callout text-ink bg-surface-2 rounded-sm border-2 border-edge px-3 py-0.5 shrink-0">{t.match.status[r.status]}</span>
            </div>
            {r.evidence && (
              <p className="text-body text-ink">
                <span className="text-ink-soft">{t.match.evidence}</span> {r.evidence}
              </p>
            )}
            <p className="text-body text-ink">
              <span className="text-ink-soft">{t.match.tip}</span> {r.tip}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
