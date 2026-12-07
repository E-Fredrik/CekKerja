"use client";

import { ReadableSites } from "@/components/ui/ReadableSites.tsx";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { InterviewPrep } from "@/lib/interview/prepare-interview.ts";
import type { Mode } from "@/lib/ai/generate.ts";
import type { InterviewQuestion } from "@/lib/ai/schemas.ts";
import { Button } from "@/components/ui/Button.tsx";
import { Field } from "@/components/ui/Field.tsx";
import { ExportResult } from "@/components/ui/ExportResult.tsx";
import { FileDrop } from "@/components/ui/FileDrop.tsx";
import { CheckError } from "@/components/ui/CheckError.tsx";
import { Notice } from "@/components/ui/Notice.tsx";
import { Segmented } from "@/components/ui/Segmented.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import { useCheck } from "@/components/ui/useCheck.ts";
import { useSession } from "@/components/auth/session.tsx";
import { MAX_PROFILE_CHARS } from "@/lib/profile/limits.ts";
import { aboutText } from "@/lib/profile/about.ts";
import { CvDialog } from "@/components/profile/CvDialog.tsx";
import { useCvProfile } from "@/components/profile/cv-store.ts";
import { PageHeader } from "@/components/ui/PageHeader.tsx";
import { QuickSummary } from "@/components/ui/QuickSummary.tsx";
import { UnreadSources } from "@/components/ui/UnreadSources.tsx";
import { summarizeResult } from "@/lib/summary/summarize.ts";
import { useFreePlan } from "@/components/ui/useFreePlan.ts";

const SURFACE = "panel p-5 sm:p-7";

const EMPTY = { role: "", company: "", jobText: "", jobUrl: "", companyUrl: "", profile: "", portfolioUrl: "", linkedinUrl: "" };

const LINK = "text-callout font-[650] text-sign-blue underline underline-offset-4 hover:no-underline";

function webHost(url: string): string | null {
  if (!/^https?:\/\//i.test(url)) return null;
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

export default function InterviewPage() {
  const { t, lang } = useLang();
  const { state, run, reset } = useCheck<InterviewPrep>("/api/interview");
  const [form, setForm] = useState(EMPTY);
  const [mode, setMode] = useState<Mode>("fast");
  const free = useFreePlan();
  const [portfolioFile, setPortfolioFile] = useState<File | null>(null);
  const { cv, signedIn, loadFailed, loading: cvLoading, saveCv } = useCvProfile();
  const { user } = useSession();
  const about = user?.about;
  const pending = state.status === "pending";
  const titleRef = useRef<HTMLHeadingElement>(null);
  const waitRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (pending) waitRef.current?.scrollIntoView({ block: "nearest" });
  }, [pending]);

  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  function submit(e: FormEvent) {
    e.preventDefault();
    const body = new FormData();
    for (const [key, value] of Object.entries(form)) if (value.trim()) body.append(key, value.trim());
    if (cv) body.append("cv", JSON.stringify(cv));
    const profile = [form.profile.trim(), about ? aboutText(about) : ""].filter(Boolean).join("\n").slice(0, MAX_PROFILE_CHARS);
    if (profile) body.set("profile", profile);
    if (portfolioFile) body.append("portfolio", portfolioFile);
    body.append("lang", lang);
    body.append("mode", mode);
    run(body);
  }

  function startOver() {
    setForm(EMPTY);
    setPortfolioFile(null);
    reset();
    titleRef.current?.focus();
  }

  return (
    <div className="wrap flex flex-col gap-8 pb-14">
      <PageHeader scene="interview" title={t.interview.title} intro={t.interview.intro} titleRef={titleRef} />

      {state.status === "done" ? (
        <Result prep={state.result} onAgain={startOver} />
      ) : (
        <form onSubmit={submit} className="grid gap-8 lg:grid-cols-3">
          <div className={`${SURFACE} flex flex-col gap-5`}>
          <StepTitle step={1} title={t.interview.stepRole} />
          <Field label={t.interview.roleLabel} placeholder={t.interview.rolePlaceholder} value={form.role} onChange={set("role")} required disabled={pending} />
          {about && about.targetRoles.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-callout text-ink-soft">{t.interview.targetRoles}</span>
              {about.targetRoles.map((role) => (
                <Button key={role} type="button" variant="secondary" size="small" disabled={pending} onClick={() => setForm({ ...form, role })}>
                  {role}
                </Button>
              ))}
            </div>
          )}
          </div>
          <div className={`${SURFACE} flex flex-col gap-5`}>
          <StepTitle step={2} title={t.interview.stepJob} />
          <Field label={t.interview.companyLabel} value={form.company} onChange={set("company")} disabled={pending} />
          <Field as="textarea" label={t.interview.jobTextLabel} hint={t.interview.jobTextHint} value={form.jobText} onChange={set("jobText")} rows={6} disabled={pending} />
          <Field type="url" inputMode="url" label={t.interview.jobUrlLabel} placeholder="https://" value={form.jobUrl} onChange={set("jobUrl")} disabled={pending} />
          <Field type="url" inputMode="url" label={t.interview.companyUrlLabel} hint={t.interview.companyUrlHint} placeholder="https://" value={form.companyUrl} onChange={set("companyUrl")} disabled={pending} />
          <ReadableSites />
          </div>
          <div className={`${SURFACE} flex flex-col gap-5`}>
          <StepTitle step={3} title={t.interview.stepYou} />
          <Field as="textarea" label={t.interview.profileLabel} hint={t.interview.profileHint} value={form.profile} onChange={set("profile")} rows={4} disabled={pending} />
          {about && <p className="text-callout text-ink-soft">{t.interview.aboutUsed}</p>}
          <p className="text-callout text-ink-soft">
            {cvLoading ? (
              t.profile.loading
            ) : cv ? (
              <>
                {t.interview.cvUsed} <span className="text-ink">{cv.headline || cv.name}</span>{" "}
                <Link href="/profil" className={LINK}>
                  {t.interview.toProfile}
                </Link>
              </>
            ) : loadFailed ? (
              t.profile.cvLoadFailed
            ) : signedIn ? (
              t.interview.cvMissing
            ) : (
              <>
                {t.interview.cvSignIn}{" "}
                <Link href="/masuk" className={LINK}>
                  {t.interview.toSignIn}
                </Link>
              </>
            )}
          </p>
          {signedIn && !cvLoading && !cv && !loadFailed && <CvDialog onSaved={saveCv} disabled={pending} />}
          <Field type="url" inputMode="url" label={t.interview.linkedinLabel} hint={t.interview.linkedinHint} placeholder="https://www.linkedin.com/in/" value={form.linkedinUrl} onChange={set("linkedinUrl")} disabled={pending} />
          <fieldset className="flex flex-col gap-3" disabled={pending}>
            <legend className="text-headline text-ink mb-1">{t.interview.portfolioTitle}</legend>
            <p className="text-callout text-ink-soft">{t.interview.portfolioHint}</p>
            <FileDrop onFile={setPortfolioFile} disabled={pending} />
            <Field type="url" inputMode="url" label={t.interview.portfolioUrlLabel} placeholder="https://" value={form.portfolioUrl} onChange={set("portfolioUrl")} disabled={pending} />
          </fieldset>
          </div>
          <div className="night halftone flex flex-col gap-4 overflow-hidden rounded-lg border-[3px] border-edge p-5 shadow-(--shadow-surface) sm:p-7 lg:col-span-3">
          <div className="flex flex-col items-start gap-2">
            <Segmented
              inverse
              label={t.mode.label}
              value={mode}
              onChange={setMode}
              options={[
                { value: "fast", label: t.mode.fast },
                { value: "smart", label: t.mode.smart, disabled: free },
              ]}
            />
            <p className="text-callout text-on-shell-soft">{t.mode.hint}</p>
            {free && <CheckError message={t.check.errors.premiumRequired} upgrade />}
          </div>
          {pending && (
            <div ref={waitRef}>
              <Notice variant="info">{t.interview.pendingHint}</Notice>
            </div>
          )}
          {state.status === "error" && <CheckError message={state.message} upgrade={state.upgrade} />}
          <div>
            <Button type="submit" variant="inverse" disabled={form.role.trim().length < 2 || cvLoading} pending={pending}>
              {t.interview.submit}
            </Button>
          </div>
          </div>
        </form>
      )}
    </div>
  );
}

function StepTitle({ step, title }: { step: number; title: string }) {
  return (
    <h2 className="flex items-center gap-3 text-title-2 text-ink">
      <span aria-hidden="true" className="tag tabular-nums">{step}</span>
      {title}
    </h2>
  );
}

function Result({ prep, onAgain }: { prep: InterviewPrep; onAgain: () => void }) {
  const { t, lang } = useLang();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div className="lg:col-span-2">
        <QuickSummary summary={summarizeResult({ kind: "interview", lang, result: prep })} />
      </div>

      <section className={`${SURFACE} flex flex-col gap-3 lg:col-span-2`} aria-labelledby="snapshot-title">
        <h2 id="snapshot-title" ref={headingRef} tabIndex={-1} className="text-title-2 text-ink">
          {[prep.role, prep.company].filter(Boolean).join(" · ")}
        </h2>
        <p className="text-body text-ink">{prep.candidateSnapshot}</p>
      </section>

      <section className="flex min-w-0 flex-col gap-4" aria-labelledby="questions-title">
        <h2 id="questions-title" className="text-title-1 text-ink">
          {t.interview.questionsTitle}
        </h2>
        <ol className="flex flex-col gap-4">
          {prep.questions.map((q, i) => (
            <QuestionItem key={i} question={q} code={`Q-${String(i + 1).padStart(2, "0")}`} />
          ))}
        </ol>
      </section>

      <div className="flex min-w-0 flex-col gap-8">
      {prep.questionsToAskThem.length > 0 && (
        <section className={`${SURFACE} flex flex-col gap-3`} aria-labelledby="ask-title">
          <h2 id="ask-title" className="text-title-2 text-ink">
            {t.interview.askThemTitle}
          </h2>
          <p className="text-callout text-ink-soft">{t.interview.askThemHint}</p>
          <ul className="list-disc pl-5 flex flex-col gap-2 text-body text-ink">
            {prep.questionsToAskThem.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </section>
      )}

      {prep.unreadSources.length > 0 && (
        <Notice variant="info">
          <UnreadSources sources={prep.unreadSources} />
        </Notice>
      )}

      <ExportResult kind="interview" result={prep} />

      <div>
        <Button variant="secondary" onClick={onAgain}>
          {t.interview.again}
        </Button>
      </div>
      </div>
    </div>
  );
}

function QuestionItem({ question, code }: { question: InterviewQuestion; code: string }) {
  const { t } = useLang();
  const host = webHost(question.source);
  return (
    <li className="bubble mt-3 flex flex-col gap-3 px-5 py-4 even:sm:ml-10 odd:sm:mr-10">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-callout text-ink-soft">{t.interview.categories[question.category]}</span>
        <span className="text-code text-ink-soft shrink-0 tabular-nums">{code}</span>
      </div>
      <h3 className="text-headline text-ink">{question.question}</h3>
      <p className="text-body text-ink">
        <span className="text-ink-soft">{t.interview.why}</span> {question.whyTailored}
      </p>
      <p className="text-body text-ink">
        <span className="text-ink-soft">{t.interview.tips}</span> {question.answerTips}
      </p>
      <p className="text-callout text-ink-soft">
        {t.interview.source}{" "}
        {host ? (
          <a href={question.source} target="_blank" rel="noopener noreferrer" className="underline text-sign-blue break-all">
            {host}
            <span className="sr-only"> {t.interview.newTab}</span>
          </a>
        ) : (
          t.interview.generated
        )}
      </p>
    </li>
  );
}
