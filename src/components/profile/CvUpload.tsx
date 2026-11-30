"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button.tsx";
import { FileDrop } from "@/components/ui/FileDrop.tsx";
import { Notice } from "@/components/ui/Notice.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import { NETWORK_FAILURE, failureMessage, readFailure, type Failure } from "@/components/ui/useCheck.ts";

type CvUploadProps = {
  onSaved: (cv: unknown) => void;
  onCancel?: () => void;
  className?: string;
  heading: ReactNode;
};

export function CvUpload({ onSaved, onCancel, className, heading }: CvUploadProps) {
  const { t, lang } = useLang();
  const p = t.profile;
  const [file, setFile] = useState<File | null>(null);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);

  async function read(e: FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!file) return;
    setPending(true);
    setFailure(null);
    const form = new FormData();
    form.append("file", file);
    form.append("lang", lang);
    try {
      const res = await fetch("/api/cv", { method: "POST", body: form });
      if (!res.ok) {
        setFailure(await readFailure(res));
        return;
      }
      const data = await res.json().catch(() => ({}));
      onSaved(data?.cv);
    } catch {
      setFailure(NETWORK_FAILURE);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={read} className={`flex flex-col gap-4 ${className ?? ""}`}>
      {heading}
      <p className="text-[16px] font-[600] text-ink">{p.pick}</p>
      <FileDrop onFile={setFile} disabled={pending} />
      <p className="text-callout text-ink-soft">{p.privacy}</p>
      {failure && <Notice variant="error">{failureMessage(t, failure)}</Notice>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="secondary" disabled={!file} pending={pending}>
          {p.read}
        </Button>
        {onCancel && (
          <Button type="button" variant="quiet" onClick={onCancel}>
            {p.cancel}
          </Button>
        )}
      </div>
    </form>
  );
}
