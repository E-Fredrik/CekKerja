"use client";

import { useState, useCallback } from "react";
import { UPGRADE_CODES } from "@/components/ui/CheckError.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import type { Dict } from "@/lib/i18n.ts";

export type Failure = { code?: string; text?: string };

type CheckState<T> =
  | { status: "idle" }
  | { status: "pending" }
  | { status: "done"; result: T }
  | { status: "error"; message: string; upgrade: boolean };

type StoredState<T> = Exclude<CheckState<T>, { status: "error" }> | { status: "error"; failure: Failure };

type UseCheckReturn<T> = {
  state: CheckState<T>;
  run: (body: Record<string, unknown> | FormData) => Promise<void>;
  reset: () => void;
};

const historyPaths = new Map([
  ["/api/check-ad", "/api/history/ad"],
  ["/api/check-contract", "/api/history/contract"],
  ["/api/interview", "/api/history/interview"],
]);

export const NETWORK_FAILURE: Failure = { code: "network" };

export async function readFailure(res: Response): Promise<Failure> {
  const json = await res.json().catch(() => null);
  return {
    code: typeof json?.code === "string" ? json.code : undefined,
    text: typeof json?.error === "string" ? json.error : undefined,
  };
}

export function failureMessage(t: Dict, failure: Failure): string {
  if (failure.code === "network") return t.check.errorNetwork;
  const { doc } = t.kontrak;
  const links = Object.entries(t.lowongan.errors.scrape).map(([key, text]) => [`link_${key}`, `${t.lowongan.errors.readLink} ${text}`]);
  const codes: Record<string, string> = {
    ...t.check.errors,
    ...Object.fromEntries(links),
    pdfLocked: doc.locked,
    pdfCorrupt: doc.corrupt,
    pdfTooLong: doc.tooLong,
    noClauses: doc.noClauses,
    adTooShort: t.lowongan.errors.tooShort,
    nothingRead: t.match.errors.nothingRead,
  };
  if (failure.code && failure.code in codes) return codes[failure.code];
  return failure.text ?? t.check.errorUnknown;
}

export function useCheck<T>(url: string): UseCheckReturn<T> {
  const { t } = useLang();
  const [stored, setStored] = useState<StoredState<T>>({ status: "idle" });

  const run = useCallback(
    async (body: Record<string, unknown> | FormData) => {
      setStored({ status: "pending" });
      try {
        const isFormData = body instanceof FormData;
        const historyPath = historyPaths.get(url);
        const headers: Record<string, string> = {};
        if (!isFormData) headers["Content-Type"] = "application/json";
        if (historyPath) headers["X-CekKerja-History"] = "1";
        const res = await fetch(historyPath ?? url, {
          method: "POST",
          headers,
          body: isFormData ? body : JSON.stringify(body),
        });

        if (!res.ok) {
          setStored({ status: "error", failure: await readFailure(res) });
          return;
        }

        const result: T = await res.json();
        setStored({ status: "done", result });
      } catch {
        setStored({ status: "error", failure: NETWORK_FAILURE });
      }
    },
    [url],
  );

  const reset = useCallback(() => {
    setStored({ status: "idle" });
  }, []);

  const state: CheckState<T> =
    stored.status === "error"
      ? { status: "error", message: failureMessage(t, stored.failure), upgrade: UPGRADE_CODES.includes(stored.failure.code ?? "") }
      : stored;

  return { state, run, reset };
}
