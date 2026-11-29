"use client";

import { useState, type FormEvent } from "react";
import { PasswordStrength } from "@/components/auth/PasswordStrength.tsx";
import { postAccount } from "@/components/profile/post-account.ts";
import { Button } from "@/components/ui/Button.tsx";
import { Field } from "@/components/ui/Field.tsx";
import { Notice } from "@/components/ui/Notice.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import { newPasswordError } from "@/lib/auth/password-change.ts";

const EMPTY = { current: "", next: "", repeat: "" };

export function PasswordForm() {
  const { t } = useLang();
  const p = t.profile.password;
  const [input, setInput] = useState(EMPTY);
  const [tried, setTried] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ saved: true } | { saved: false; code: string } | null>(null);

  const messages: Record<string, string> = { ...t.auth.errors, ...p.errors };
  const nextCode = newPasswordError(input.current, input.next);
  const errors = {
    current: tried && !input.current ? messages.passwordRequired : undefined,
    next: tried && nextCode ? messages[nextCode] : undefined,
    repeat: tried && input.repeat !== input.next ? messages.passwordMismatch : undefined,
  };

  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) => {
    setInput((i) => ({ ...i, [key]: e.target.value }));
    setResult(null);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!input.current || nextCode || input.repeat !== input.next) return;
    setPending(true);
    const code = await postAccount("/api/account/password", { currentPassword: input.current, newPassword: input.next });
    setPending(false);
    if (code) return setResult({ saved: false, code });
    setInput(EMPTY);
    setTried(false);
    setResult({ saved: true });
  }

  return (
    <form onSubmit={submit} noValidate className="panel flex flex-col gap-4 p-5 sm:p-7">
      <h2 className="text-title-2 text-ink">{p.title}</h2>
      <p className="text-callout text-ink-soft">{p.hint}</p>
      <Field type="password" autoComplete="current-password" label={p.current} value={input.current} onChange={set("current")} error={errors.current} />
      <div className="flex flex-col gap-2">
        <Field type="password" autoComplete="new-password" label={p.next} value={input.next} onChange={set("next")} error={errors.next} />
        <PasswordStrength password={input.next} />
      </div>
      <Field type="password" autoComplete="new-password" label={p.repeat} value={input.repeat} onChange={set("repeat")} error={errors.repeat} />
      {result?.saved && <Notice variant="success">{p.saved}</Notice>}
      {result && !result.saved && <Notice variant="error">{messages[result.code] ?? messages.unknown}</Notice>}
      <div>
        <Button type="submit" variant="secondary" pending={pending}>{p.submit}</Button>
      </div>
    </form>
  );
}
