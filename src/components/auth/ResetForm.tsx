"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { EmailField } from "@/components/auth/EmailField.tsx";
import { PasswordStrength } from "@/components/auth/PasswordStrength.tsx";
import { useEmailCheck } from "@/components/auth/useEmailCheck.ts";
import { Button, LINK_BUTTON } from "@/components/ui/Button.tsx";
import { Field } from "@/components/ui/Field.tsx";
import { Notice } from "@/components/ui/Notice.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import { plural } from "@/lib/i18n.ts";
import { newPasswordError } from "@/lib/auth/password-change.ts";
import { apiAuthError } from "@/lib/auth/session-user.ts";
import { EMAIL_PATTERN, normalizeCode, waitDuration } from "@/lib/auth/validate.ts";

const RESEND_SECONDS = 60;
const EMPTY = { email: "", code: "", password: "", repeat: "" };
const LINK = "font-[650] text-sign-blue underline underline-offset-4 hover:no-underline";

export function ResetForm() {
  const { t, lang } = useLang();
  const a = t.auth;
  const r = t.reset;
  const formRef = useRef<HTMLFormElement>(null);
  const [input, setInput] = useState(EMPTY);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [tried, setTried] = useState(false);
  const [pending, setPending] = useState(false);
  const [wait, setWait] = useState(0);
  const [failure, setFailure] = useState<{ code: ReturnType<typeof apiAuthError>; attemptsLeft: number; seconds: number } | null>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((left) => left - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const emailCheck = useEmailCheck(input.email, !challengeId, "registered");
  const weak = newPasswordError("", input.password);
  const errors = {
    email: tried && !EMAIL_PATTERN.test(input.email.trim()) ? a.errors.emailInvalid : undefined,
    code: tried && !normalizeCode(input.code) ? a.errors.codeInvalid : undefined,
    password: tried && weak && weak !== "passwordSame" ? a.errors[weak] : undefined,
    repeat: tried && input.repeat !== input.password ? a.errors.passwordMismatch : undefined,
  };

  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) => setInput((i) => ({ ...i, [key]: e.target.value }));

  async function post(url: string, body: object): Promise<Record<string, unknown> | null> {
    setPending(true);
    setFailure(null);
    try {
      const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (res.ok) return data;
      const seconds = typeof data.retryAfterSeconds === "number" ? data.retryAfterSeconds : 0;
      if (seconds) setWait(seconds);
      setFailure({ code: apiAuthError(data.error), attemptsLeft: typeof data.attemptsLeft === "number" ? data.attemptsLeft : 0, seconds });
      return null;
    } catch {
      setFailure({ code: "unknown", attemptsLeft: 0, seconds: 0 });
      return null;
    } finally {
      setPending(false);
    }
  }

  async function sendCode() {
    const data = await post("/api/account/reset/request", { email: input.email.trim(), lang });
    if (typeof data?.challengeId !== "string") return;
    setChallengeId(data.challengeId);
    setWait(RESEND_SECONDS);
    setInput((i) => ({ ...i, code: "" }));
    setTried(false);
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLInputElement>("input[name=code]")?.focus());
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    setTried(true);
    if (!challengeId) {
      if (EMAIL_PATTERN.test(input.email.trim()) && !(await emailCheck.confirm())) await sendCode();
      return;
    }
    if (!normalizeCode(input.code) || weak || input.repeat !== input.password) return;
    if (await post("/api/account/reset/confirm", { challengeId, code: input.code, newPassword: input.password })) setDone(true);
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="panel flex w-full flex-col gap-5 p-5 sm:p-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-title-1 text-ink">{r.title}</h1>
        <p className="text-callout text-ink-soft">{challengeId ? r.codeLead.replace("{email}", input.email.trim()) : r.lead}</p>
      </header>

      {done ? (
        <>
          <Notice variant="success">{r.done}</Notice>
          <Link href="/masuk" className={`${LINK_BUTTON} bg-sign-blue text-on-sign-blue`}>{a.login}</Link>
        </>
      ) : (
        <>
          {!challengeId ? (
            <EmailField value={input.email} onChange={(value) => setInput((i) => ({ ...i, email: value }))} expect="registered" status={emailCheck.status} blocked={emailCheck.blocked} error={errors.email} />
          ) : (
            <>
              <input type="email" name="username" autoComplete="username" value={input.email.trim()} readOnly hidden />
              <Field label={a.code} name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} hint={a.codeHint} value={input.code} onChange={set("code")} error={errors.code} inputClassName="text-title-2 tracking-[0.4em] tabular-nums" />
              <div className="flex flex-col gap-2">
                <Field label={t.profile.password.next} type="password" autoComplete="new-password" value={input.password} onChange={set("password")} error={errors.password} />
                <PasswordStrength password={input.password} />
              </div>
              <Field label={t.profile.password.repeat} type="password" autoComplete="new-password" value={input.repeat} onChange={set("repeat")} error={errors.repeat} />
              <Button type="button" variant="quiet" size="small" className="-ml-3 self-start" disabled={wait > 0 || pending} onClick={() => void sendCode()}>
                {wait > 0 ? a.resendIn.replace("{s}", waitDuration(wait, a.waitUnits)) : a.resend}
              </Button>
            </>
          )}

          {failure && (
            <Notice variant={failure.code === "rateLimited" || failure.code === "resendWait" ? "limit" : "error"}>
              {plural(a.serverErrors[failure.code], failure.attemptsLeft).replace("{n}", String(failure.attemptsLeft)).replace("{s}", waitDuration(failure.seconds || RESEND_SECONDS, a.waitUnits))}
            </Notice>
          )}

          <div className="flex items-center justify-between gap-3">
            <Link href="/masuk" className={`text-callout ${LINK}`}>{r.back}</Link>
            <Button type="submit" pending={pending} disabled={!challengeId && emailCheck.blocked}>{challengeId ? r.save : r.send}</Button>
          </div>
        </>
      )}
    </form>
  );
}
