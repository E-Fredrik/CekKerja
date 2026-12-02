"use client";

import { useCallback, useEffect, useState } from "react";
import { EMAIL_PATTERN } from "@/lib/auth/validate.ts";

export type EmailStatus = "idle" | "checking" | "free" | "taken" | "unknown";

export type EmailExpectation = "free" | "registered";

const REJECTED: Record<EmailExpectation, EmailStatus> = { free: "taken", registered: "free" };

const PAUSE_MS = 600;

async function lookUp(email: string, signal?: AbortSignal): Promise<EmailStatus> {
  try {
    const res = await fetch("/api/account/email-check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }), signal });
    const data = res.ok ? await res.json() : null;
    if (typeof data?.taken !== "boolean") return "unknown";
    return data.taken ? "taken" : "free";
  } catch {
    return "unknown";
  }
}

export function useEmailCheck(value: string, enabled: boolean, expect: EmailExpectation) {
  const email = value.trim().toLowerCase();
  const wanted = enabled && EMAIL_PATTERN.test(email);
  const [known, setKnown] = useState<{ email: string; status: EmailStatus } | null>(null);

  useEffect(() => {
    if (!wanted) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const status = await lookUp(email, controller.signal);
      if (!controller.signal.aborted) setKnown({ email, status });
    }, PAUSE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [email, wanted]);

  const current = known?.email === email ? known.status : null;
  const status: EmailStatus = !wanted ? "idle" : (current ?? "checking");

  const confirm = useCallback(async (): Promise<boolean> => {
    if (current && current !== "unknown") return current === REJECTED[expect];
    const found = await lookUp(email);
    setKnown({ email, status: found });
    return found === REJECTED[expect];
  }, [current, email, expect]);

  return { status, blocked: status === REJECTED[expect], confirm };
}
