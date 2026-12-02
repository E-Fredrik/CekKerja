"use client";

import Link from "next/link";
import type { EmailExpectation, EmailStatus } from "@/components/auth/useEmailCheck.ts";
import { Field } from "@/components/ui/Field.tsx";
import { useLang } from "@/components/ui/lang.tsx";

const LINK = "font-[650] text-sign-blue underline underline-offset-4 hover:no-underline";

type EmailFieldProps = {
  value: string;
  onChange: (value: string) => void;
  expect: EmailExpectation;
  status: EmailStatus;
  blocked: boolean;
  error?: string;
  links?: boolean;
};

export function EmailField({ value, onChange, expect, status, blocked, error, links = true }: EmailFieldProps) {
  const { t } = useLang();
  const a = t.auth;
  const wantsFree = expect === "free";
  const passed = !error && status === (wantsFree ? "free" : "taken");
  const passedText = wantsFree ? a.emailFree : a.emailFound;
  const rejection = wantsFree ? a.serverErrors.emailTaken : a.emailNotFound;

  return (
    <div className="flex flex-col gap-2">
      <Field
        label={a.email}
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        error={error ?? (blocked ? rejection : undefined)}
        success={passed ? passedText : undefined}
      />
      <p role="status" className={status === "checking" && !error ? "text-callout text-ink-soft" : "sr-only"}>
        {status === "checking" ? a.emailChecking : ""}
      </p>
      {blocked && links && (
        <p className="text-callout text-ink-soft">
          {wantsFree ? (
            <>
              <Link href="/masuk" className={LINK}>{a.login}</Link>
              {" · "}
              <Link href="/lupa-sandi" className={LINK}>{a.forgot}</Link>
            </>
          ) : (
            <Link href="/daftar" className={LINK}>{a.signup}</Link>
          )}
        </p>
      )}
    </div>
  );
}
