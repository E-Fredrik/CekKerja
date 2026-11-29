"use client";

import { useState, type FormEvent } from "react";
import { useSession } from "@/components/auth/session.tsx";
import { Button } from "@/components/ui/Button.tsx";
import { Field } from "@/components/ui/Field.tsx";
import { CheckError } from "@/components/ui/CheckError.tsx";
import { Notice } from "@/components/ui/Notice.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import { useFreePlan } from "@/components/ui/useFreePlan.ts";
import { EMAIL_PATTERN } from "@/lib/auth/validate.ts";
import type { ResultKind } from "@/lib/mail/result-request.ts";

type ErrorCode = keyof ReturnType<typeof useLang>["t"]["emailResult"]["errors"];

type Status = { state: "idle" | "sending" | "downloading" } | { state: "sent"; to: string } | { state: "error"; code: ErrorCode };

export function ExportResult({ kind, result }: { kind: ResultKind; result: unknown }) {
  const { t, lang } = useLang();
  const { user } = useSession();
  const free = useFreePlan();
  const e = t.emailResult;
  const [typed, setTyped] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>({ state: "idle" });
  const email = typed ?? user?.email ?? "";
  const busy = status.state === "sending" || status.state === "downloading";
  const fieldError = status.state === "error" && status.code === "emailInvalid" ? e.errors.emailInvalid : undefined;

  async function post(url: string, body: object, fallback: ErrorCode): Promise<Response | null> {
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, lang, result, ...body }) });
      if (res.ok) return res;
      const data: { error?: string } = await res.json().catch(() => ({}));
      setStatus({ state: "error", code: data.error && data.error in e.errors ? (data.error as ErrorCode) : fallback });
    } catch {
      setStatus({ state: "error", code: "network" });
    }
    return null;
  }

  async function download() {
    setStatus({ state: "downloading" });
    const res = await post("/api/result-pdf", {}, "pdfFailed");
    const file = await res?.blob().catch(() => null);
    if (!file) return setStatus((s) => (s.state === "error" ? s : { state: "error", code: "network" }));
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = res?.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "cek-kerja.pdf";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    setStatus({ state: "idle" });
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    const to = email.trim();
    if (!EMAIL_PATTERN.test(to)) {
      setStatus({ state: "error", code: "emailInvalid" });
      return;
    }
    setStatus({ state: "sending" });
    if (await post("/api/email-result", { to }, "sendFailed")) setStatus({ state: "sent", to });
  }

  return (
    <section className="panel flex flex-col gap-4 p-5 sm:p-7" aria-labelledby="export-title">
      <h2 id="export-title" className="text-title-2 text-ink">{t.report.title}</h2>
      <div>
        <Button type="button" variant="secondary" onClick={download} disabled={busy} aria-busy={status.state === "downloading"}>
          {status.state === "downloading" ? t.report.downloading : t.report.download}
        </Button>
      </div>
      {free ? <CheckError message={e.errors.premiumRequired} upgrade /> : (
      <form onSubmit={send} noValidate className="flex max-w-xl flex-col gap-3">
        <Field
          label={e.label}
          type="email"
          name="email"
          inputMode="email"
          autoComplete="email"
          hint={e.hint}
          value={email}
          onChange={(event) => {
            setTyped(event.target.value);
            if (!busy) setStatus({ state: "idle" });
          }}
          error={fieldError}
        />
        <div>
          <Button type="submit" variant="secondary" disabled={busy} aria-busy={status.state === "sending"}>
            {status.state === "sending" ? e.sending : e.send}
          </Button>
        </div>
      </form>
      )}
      {status.state === "sent" && <Notice variant="success">{e.sent.replace("{email}", status.to)}</Notice>}
      {status.state === "error" && status.code !== "emailInvalid" && (
        <CheckError message={e.errors[status.code]} upgrade={status.code === "premiumRequired"} />
      )}
    </section>
  );
}
