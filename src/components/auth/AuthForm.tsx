"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { EmailField } from "@/components/auth/EmailField.tsx";
import { PasswordStrength } from "@/components/auth/PasswordStrength.tsx";
import { ReviewEditDialog, type ReviewField } from "@/components/auth/ReviewEditDialog.tsx";
import { StatusPicker } from "@/components/auth/StatusPicker.tsx";
import { useEmailCheck } from "@/components/auth/useEmailCheck.ts";
import { Button } from "@/components/ui/Button.tsx";
import { Checkbox } from "@/components/ui/Checkbox.tsx";
import { Field } from "@/components/ui/Field.tsx";
import { FieldError } from "@/components/ui/FieldError.tsx";
import { Notice } from "@/components/ui/Notice.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import { plural } from "@/lib/i18n.ts";
import { safeNextPath } from "@/lib/auth/routes.ts";
import { apiAuthError, type AuthServerError } from "@/lib/auth/session-user.ts";
import {
  AUTH_STEPS,
  validateStep,
  waitDuration,
  type AuthErrors,
  type AuthInput,
  type AuthMode,
} from "@/lib/auth/validate.ts";

const SURFACE = "panel p-5 sm:p-7";

const EMPTY: AuthInput = { email: "", password: "", confirmPassword: "", name: "", status: "", consent: false, code: "" };

const RESEND_SECONDS = 60;

type ServerError = { code: AuthServerError; attemptsLeft?: number; retryAfterSeconds?: number };

async function postJson(url: string, body: unknown): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: res.ok, data };
  } catch {
    return { ok: false, data: {} };
  }
}

const toServerError = (data: Record<string, unknown>): ServerError => ({
  code: apiAuthError(data.error),
  attemptsLeft: typeof data.attemptsLeft === "number" ? data.attemptsLeft : undefined,
  retryAfterSeconds: typeof data.retryAfterSeconds === "number" ? data.retryAfterSeconds : undefined,
});

export function AuthForm({ mode }: { mode: AuthMode }) {
  const { t, lang } = useLang();
  const reduceMotion = useReducedMotion();
  const a = t.auth;
  const signup = mode === "signup";
  const consentId = useId();
  const rememberId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [input, setInput] = useState<AuthInput>(EMPTY);
  const [tried, setTried] = useState(false);
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [editing, setEditing] = useState<ReviewField | null>(null);
  const [pending, setPending] = useState(false);
  const [serverError, setServerError] = useState<ServerError | null>(null);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [remember, setRemember] = useState(false);
  const [resendLeft, setResendLeft] = useState(0);
  const [resent, setResent] = useState(false);
  const steps = AUTH_STEPS[mode];
  const current = steps[step];
  const last = step === steps.length - 1;
  const shows = (key: keyof AuthInput) => current.fields.includes(key);
  const checksEmail = current.name === "email";
  const emailCheck = useEmailCheck(input.email, checksEmail, signup ? "free" : "registered");

  const errors: AuthErrors = tried ? validateStep(mode, step, input) : {};
  const message = (key: keyof AuthInput) => (errors[key] ? a.errors[errors[key]] : undefined);

  function update<K extends keyof AuthInput>(key: K, value: AuthInput[K]) {
    setInput((existing) => ({ ...existing, [key]: value }));
  }

  function focusFirst(selector: string) {
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(selector)?.focus());
  }

  useEffect(() => {
    if (resendLeft <= 0) return;
    const timer = setTimeout(() => setResendLeft((left) => left - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendLeft]);

  function goTo(next: number) {
    setDirection(next >= step ? 1 : -1);
    setTried(false);
    setServerError(null);
    setStep(next);
    focusFirst("[data-step] input:not([hidden])");
  }

  const codeStep = steps.findIndex((s) => s.name === "code");

  async function requestCode() {
    setPending(true);
    setServerError(null);
    const body = signup
      ? { mode, email: input.email.trim(), password: input.password, name: input.name.trim(), status: input.status, lang }
      : { mode, email: input.email.trim(), password: input.password, lang };
    const { ok, data } = await postJson("/api/account/sign-in", body);
    setPending(false);
    if (!ok || typeof data.challengeId !== "string") {
      setServerError(toServerError(data));
      return;
    }
    setChallengeId(data.challengeId);
    setResendLeft(RESEND_SECONDS);
    setResent(false);
    update("code", "");
    goTo(codeStep);
  }

  async function verifyCode() {
    setPending(true);
    setServerError(null);
    const { ok, data } = await postJson("/api/account/verify", { challengeId, code: input.code ?? "", remember: signup || remember });
    if (!ok) {
      setPending(false);
      setServerError(toServerError(data));
      focusFirst("[data-step] input:not([hidden])");
      return;
    }
    window.location.replace(safeNextPath(new URLSearchParams(window.location.search).get("next")));
  }

  async function resendCode() {
    if (!challengeId || resendLeft > 0 || pending) return;
    setPending(true);
    setServerError(null);
    const { ok, data } = await postJson("/api/account/resend", { challengeId, lang });
    setPending(false);
    if (!ok || typeof data.challengeId !== "string") {
      const error = toServerError(data);
      setServerError(error);
      if (error.retryAfterSeconds) setResendLeft(error.retryAfterSeconds);
      return;
    }
    setChallengeId(data.challengeId);
    setResendLeft(RESEND_SECONDS);
    setResent(true);
    update("code", "");
    focusFirst("[data-step] input:not([hidden])");
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    setTried(true);
    if (Object.keys(validateStep(mode, step, input)).length > 0) {
      focusFirst("input[aria-invalid='true'], [aria-invalid='true'] input");
      return;
    }
    if (checksEmail) {
      setPending(true);
      const rejected = await emailCheck.confirm();
      setPending(false);
      if (rejected) {
        focusFirst("input[name=email]");
        return;
      }
    }
    if (last) void verifyCode();
    else if (step === codeStep - 1) void requestCode();
    else goTo(step + 1);
  }

  const review: { field: ReviewField; label: string; value: string }[] = [
    { field: "email", label: a.email, value: input.email.trim() },
    { field: "name", label: a.name, value: input.name.trim() },
    { field: "status", label: a.status, value: input.status ? a.statuses[input.status] : "" },
  ];

  function saveReviewEdit(field: ReviewField, value: string) {
    setInput((existing) => ({ ...existing, [field]: value }));
  }

  function submitLabel(): string {
    if (last) return a.verify;
    if (step !== codeStep - 1) return a.next;
    return signup ? a.createAccount : a.login;
  }

  return (
    <>
    <form ref={formRef} onSubmit={submit} noValidate className={`${SURFACE} flex flex-col gap-5 w-full`}>
      <header className="flex flex-col gap-2">
        <h1 className="text-title-1 text-ink">{signup ? a.signupTitle : a.loginTitle}</h1>
        <p className="text-callout text-ink-soft">{signup ? a.signupLead : a.loginLead}</p>
      </header>

      {signup && (
      <div className="flex flex-col gap-2">
        <p className="text-footnote text-ink-soft">
          {a.stepOf.replace("{step}", String(step + 1)).replace("{total}", String(steps.length))}
        </p>
        <ol className="flex gap-1.5" aria-hidden="true">
          {steps.map((s, i) => (
            <li key={s.name} className="relative h-2.5 flex-1 overflow-hidden border-2 border-edge bg-surface">
              <span className={`absolute inset-0 origin-left bg-sign-blue transition-transform duration-300 ease-out motion-reduce:transition-none ${i <= step ? "scale-x-100" : "scale-x-0"}`} />
            </li>
          ))}
        </ol>
      </div>
      )}

      <motion.div
        key={step}
        data-step
        className="flex flex-col gap-4"
        initial={reduceMotion ? false : { opacity: 0, x: direction * 16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      >
        <h2 className="text-title-2 text-ink" aria-live="polite">
          {!signup && current.name === "email" ? a.login : a.steps[current.name]}
        </h2>

        {!shows("email") && current.name !== "review" && current.name !== "code" && (
          <p className="text-callout text-ink-soft">
            {a.accountFor} <span className="font-[650] text-ink break-all">{input.email.trim()}</span>
          </p>
        )}
        {!shows("email") && (
          <input type="email" name="username" autoComplete="username" value={input.email.trim()} readOnly hidden />
        )}

        {shows("email") && (
          <EmailField
            value={input.email}
            onChange={(value) => update("email", value)}
            expect={signup ? "free" : "registered"}
            status={emailCheck.status}
            blocked={emailCheck.blocked}
            error={message("email")}
          />
        )}

        {shows("password") && (
          <div className="flex flex-col gap-2">
            <Field
              label={a.password}
              name="password"
              type="password"
              autoComplete={signup ? "new-password" : "current-password"}
              hint={signup ? a.passwordHint : undefined}
              value={input.password}
              onChange={(e) => update("password", e.target.value)}
              error={message("password")}
            />
            {signup && <PasswordStrength password={input.password} />}
            {!signup && (
              <Link href="/lupa-sandi" className="self-start text-callout font-[650] text-sign-blue underline underline-offset-4 hover:no-underline">
                {a.forgot}
              </Link>
            )}
            {!signup && (
              <label htmlFor={rememberId} className="flex items-center gap-3 text-callout text-ink cursor-pointer select-none">
                <Checkbox id={rememberId} checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                <span>{a.rememberMe}</span>
              </label>
            )}
          </div>
        )}

        {shows("confirmPassword") && (
          <Field
            label={a.confirmPassword}
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={input.confirmPassword}
            onChange={(e) => update("confirmPassword", e.target.value)}
            error={message("confirmPassword")}
          />
        )}

        {shows("name") && (
          <Field
            label={a.name}
            name="name"
            autoComplete="name"
            value={input.name}
            onChange={(e) => update("name", e.target.value)}
            error={message("name")}
          />
        )}

        {shows("status") && <StatusPicker value={input.status} onChange={(value) => update("status", value)} error={message("status")} />}

        {current.name === "review" && (
          <>
            <p className="text-callout text-ink-soft">{a.reviewLead}</p>
            <dl className="flex flex-col rounded-md bg-surface-2 px-4">
              {review.map((row) => (
                <div key={row.field} className="flex items-center gap-3 py-3 border-b border-line last:border-b-0">
                  <div className="flex-1 min-w-0">
                    <dt className="text-footnote text-ink-soft">{row.label}</dt>
                    <dd className="text-body text-ink break-all">{row.value}</dd>
                  </div>
                  <Button type="button" variant="quiet" size="small" onClick={() => setEditing(row.field)}>
                    {a.edit}
                    <span className="sr-only"> {row.label}</span>
                  </Button>
                </div>
              ))}
            </dl>
          </>
        )}

        {shows("consent") && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={consentId} className="flex items-start gap-3 text-callout text-ink cursor-pointer select-none">
              <Checkbox
                id={consentId}
                checked={input.consent}
                onChange={(e) => update("consent", e.target.checked)}
                aria-invalid={errors.consent ? true : undefined}
                aria-describedby={errors.consent ? `${consentId}-error` : undefined}
              />
              <span className="pt-0.5">{a.consent}</span>
            </label>
            {errors.consent && (
              <div className="pl-9">
                <FieldError id={`${consentId}-error`} message={a.errors[errors.consent]} />
              </div>
            )}
          </div>
        )}
        {shows("code") && (
          <>
            <p className="text-callout text-ink-soft">
              {a.codeSentTo} <span className="font-[650] text-ink break-all">{input.email.trim()}</span>
            </p>
            <Field
              label={a.code}
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              hint={a.codeHint}
              value={input.code ?? ""}
              onChange={(e) => update("code", e.target.value.replace(/[^\d\s-]/g, ""))}
              error={message("code")}
              inputClassName="text-title-2 tracking-[0.4em] tabular-nums"
            />
            {resent && <p className="text-footnote text-ink-soft" aria-live="polite">{a.codeResent}</p>}
            <Button
              type="button"
              variant="quiet"
              size="small"
              className="self-start -ml-3"
              disabled={resendLeft > 0 || pending}
              onClick={() => void resendCode()}
            >
              {resendLeft > 0 ? a.resendIn.replace("{s}", waitDuration(resendLeft, a.waitUnits)) : a.resend}
            </Button>
          </>
        )}
      </motion.div>

      {serverError && (
        <Notice variant={serverError.code === "rateLimited" || serverError.code === "resendWait" ? "limit" : "error"}>
          {plural(a.serverErrors[serverError.code], serverError.attemptsLeft ?? 0)
            .replace("{n}", String(serverError.attemptsLeft ?? 0))
            .replace("{s}", waitDuration(serverError.retryAfterSeconds ?? RESEND_SECONDS, a.waitUnits))}
        </Notice>
      )}

      <div className={`flex items-center gap-3 pt-1 ${step > 0 ? "justify-between" : "justify-end"}`}>
        {step > 0 && (
          <Button type="button" variant="quiet" disabled={pending} onClick={() => goTo(step - 1)}>
            {a.back}
          </Button>
        )}
        <Button type="submit" pending={pending} disabled={(shows("consent") && !input.consent) || (checksEmail && emailCheck.blocked)}>
          {submitLabel()}
        </Button>
      </div>

      <p className="text-callout text-ink-soft text-center">
        {signup ? a.haveAccount : a.noAccount}{" "}
        <Link
          href={signup ? "/masuk" : "/daftar"}
          className="font-[650] text-sign-blue underline underline-offset-4 hover:no-underline"
        >
          {signup ? a.login : a.signup}
        </Link>
      </p>
    </form>
    {editing && <ReviewEditDialog field={editing} input={input} onSave={saveReviewEdit} onClose={() => setEditing(null)} />}
    </>
  );
}
