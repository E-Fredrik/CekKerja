"use client";

import { useState, type FormEvent } from "react";
import { useSession } from "@/components/auth/session.tsx";
import { postAccount } from "@/components/profile/post-account.ts";
import { Button } from "@/components/ui/Button.tsx";
import { Field } from "@/components/ui/Field.tsx";
import { Notice } from "@/components/ui/Notice.tsx";
import { useLang } from "@/components/ui/lang.tsx";

export function DeleteAccount() {
  const { t } = useLang();
  const d = t.profile.deletion;
  const { signOut } = useSession();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messages: Record<string, string> = { ...t.profile.password.errors };

  function close() {
    setOpen(false);
    setPassword("");
    setConfirmed(false);
    setError(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!password || !confirmed) return;
    setPending(true);
    const code = await postAccount("/api/account/delete", { password, confirm: true });
    if (code) {
      setPending(false);
      return setError(code);
    }
    await signOut();
  }

  return (
    <section className="panel flex flex-col items-start gap-3 p-5 sm:p-6" aria-labelledby="delete-title">
      <h2 id="delete-title" className="text-title-2 text-ink">{d.title}</h2>
      <p className="text-callout text-ink-soft">{d.warning}</p>
      {!open ? (
        <Button variant="secondary" onClick={() => setOpen(true)}>{d.start}</Button>
      ) : (
        <form onSubmit={submit} className="flex w-full flex-col gap-4">
          <Field type="password" autoComplete="current-password" label={t.profile.password.current} value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
          <label className="flex cursor-pointer items-start gap-3 text-callout text-ink">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-sign-blue" />
            {d.confirm}
          </label>
          {error && <Notice variant="error">{messages[error] ?? messages.unknown}</Notice>}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant="secondary" disabled={!password || !confirmed} pending={pending}>{d.submit}</Button>
            <Button type="button" variant="quiet" onClick={close} disabled={pending}>{t.profile.cancel}</Button>
          </div>
        </form>
      )}
    </section>
  );
}
