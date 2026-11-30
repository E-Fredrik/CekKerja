"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/components/auth/session.tsx";
import { AboutForm } from "@/components/profile/AboutForm.tsx";
import { AccountCard } from "@/components/profile/AccountCard.tsx";
import { DeleteAccount } from "@/components/profile/DeleteAccount.tsx";
import { PasswordForm } from "@/components/profile/PasswordForm.tsx";
import { Steps } from "@/components/ui/Steps.tsx";
import { CvUpload } from "@/components/profile/CvUpload.tsx";
import { CvView } from "@/components/profile/CvView.tsx";
import { useCvProfile } from "@/components/profile/cv-store.ts";
import { Button, LINK_BUTTON } from "@/components/ui/Button.tsx";
import { Notice } from "@/components/ui/Notice.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import { IdentityHeader } from "@/components/profile/IdentityHeader.tsx";

const SURFACE = "panel p-5 sm:p-7";

type Status = { state: "idle" | "pending" | "saved" | "removed" | "removeFailed" };

export default function ProfilPage() {
  const { t } = useLang();
  const p = t.profile;
  const { user, ready } = useSession();

  return (
    <div className="wrap flex flex-col gap-8 pb-14">
      <IdentityHeader />

      {!ready ? (
        <p className="text-callout text-ink-soft" role="status">{p.loading}</p>
      ) : !user ? (
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="panel flex flex-col items-start gap-4 p-6 sm:p-8">
            <Notice variant="info">{p.signInNeeded}</Notice>
            <Link href="/masuk" className={`${LINK_BUTTON} bg-sign-blue text-on-sign-blue`}>
              {p.signIn}
            </Link>
          </div>
          <div className="night halftone overflow-hidden rounded-lg border-[3px] border-edge p-6 shadow-(--shadow-surface)">
            <Steps />
          </div>
        </div>
      ) : (
        <div key={user.email} className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-8">
            <AboutForm />
            <CvCard />
            <PasswordForm />
          </div>
          <aside className="flex min-w-0 flex-col gap-8 lg:sticky lg:top-24">
            <AccountCard />
            <DeleteAccount />
          </aside>
        </div>
      )}
    </div>
  );
}

function CvCard() {
  const { t } = useLang();
  const p = t.profile;
  const { cv, loading, loadFailed, saveCv, clearCv } = useCvProfile();
  const [replacing, setReplacing] = useState(false);
  const [status, setStatus] = useState<Status>({ state: "idle" });
  const pending = status.state === "pending";

  async function remove() {
    setStatus({ state: "pending" });
    if (!(await clearCv())) {
      setStatus({ state: "removeFailed" });
      return;
    }
    setReplacing(false);
    setStatus({ state: "removed" });
  }

  if (loading) return <p className="text-callout text-ink-soft" role="status">{p.loading}</p>;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {status.state === "saved" && <Notice variant="success">{p.saved}</Notice>}
      {status.state === "removed" && <Notice variant="info">{p.removed}</Notice>}
      {loadFailed && status.state === "idle" && <Notice variant="error">{p.cvLoadFailed}</Notice>}
      {status.state === "removeFailed" && cv && !replacing && <Notice variant="error">{p.removeFailed}</Notice>}

      {cv && !replacing ? (
        <>
          <section className={SURFACE} aria-label={p.cvTitle}>
            <CvView cv={cv} />
          </section>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => setReplacing(true)}>
              {p.replace}
            </Button>
            <Button variant="quiet" onClick={remove} pending={pending}>
              {p.remove}
            </Button>
          </div>
        </>
      ) : (
        <CvUpload
          className={SURFACE}
          heading={<h2 className="text-title-2 text-ink">{p.cvTitle}</h2>}
          onSaved={(next) => {
            saveCv(next);
            setReplacing(false);
            setStatus({ state: "saved" });
          }}
          onCancel={replacing ? () => setReplacing(false) : undefined}
        />
      )}
    </div>
  );
}
