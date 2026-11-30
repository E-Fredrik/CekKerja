"use client";

import { useRef, useState, type DragEvent, type ChangeEvent } from "react";
import { Button } from "@/components/ui/Button.tsx";
import { useLang } from "@/components/ui/lang.tsx";

const ACCEPTED_TYPES = ["application/pdf", "image/png", "image/jpeg", "image/webp"];
const ACCEPTED_EXTENSIONS = ".pdf,.png,.jpg,.jpeg,.webp";
const MAX_BYTES = 8 * 1024 * 1024;

const extensionOf = (name: string) => name.split(".").pop()?.slice(0, 4).toUpperCase() ?? "";

const sizeOf = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`);

type FileDropProps = {
  onFile: (file: File | null) => void;
  disabled?: boolean;
};

export function FileDrop({ onFile, disabled = false }: FileDropProps) {
  const { t } = useLang();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [selected, setSelected] = useState<File | null>(null);
  const dropRef = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState<"errorType" | "errorSize" | null>(null);

  function validate(file: File): "errorType" | "errorSize" | null {
    if (!ACCEPTED_TYPES.includes(file.type)) return "errorType";
    if (file.size > MAX_BYTES) return "errorSize";
    return null;
  }

  function handleFile(file: File) {
    const err = validate(file);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setSelected(file);
    onFile(file);
  }

  function remove() {
    setSelected(null);
    setError(null);
    onFile(null);
    requestAnimationFrame(() => dropRef.current?.focus());
  }

  function onDragOver(e: DragEvent) {
    e.preventDefault();
    if (!disabled) setDragging(true);
  }

  function onDragLeave() {
    setDragging(false);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  function onChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = "";
  }

  return (
    <div data-plain-cursor className="flex flex-col gap-1.5">
      {selected ? (
        <div
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          className={`flex min-h-[168px] w-full flex-col justify-center gap-4 rounded-md border-[3px] border-edge p-4 animate-[popIn_280ms_cubic-bezier(0.16,1,0.3,1)_both] motion-reduce:animate-none sm:p-5 ${
            dragging ? "bg-brand-wash" : "bg-surface-2"
          }`}
        >
          <div role="status" className="flex items-center gap-4">
            <FileIcon label={extensionOf(selected.name)} />
            <div className="flex min-w-0 flex-col items-start gap-1">
              <p className="tag">{dragging ? t.fileDrop.active : t.fileDrop.ready}</p>
              <p className="max-w-full text-headline text-ink wrap-anywhere">{selected.name}</p>
              <p className="text-footnote text-ink-soft tabular-nums">{sizeOf(selected.size)}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button type="button" variant="secondary" size="small" disabled={disabled} onClick={() => inputRef.current?.click()}>
              {t.fileDrop.change}
            </Button>
            <Button type="button" variant="quiet" size="small" disabled={disabled} onClick={remove}>
              {t.fileDrop.remove}
            </Button>
          </div>
        </div>
      ) : (
        <button
          ref={dropRef}
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          aria-label={t.fileDrop.idle}
          className={[
            "flex flex-col items-center justify-center gap-2 w-full min-h-[168px] rounded-md",
            "border-[3px] border-dashed border-edge px-4 py-6",
            "text-callout text-ink-soft cursor-pointer transition-colors",
            "focus-visible:outline-3 focus-visible:outline-sign-blue focus-visible:outline-offset-2",
            dragging
              ? "border-sign-blue bg-brand-wash text-sign-blue"
              : "bg-surface-2 hover:border-sign-blue hover:bg-brand-wash hover:text-sign-blue",
            disabled ? "opacity-50 cursor-not-allowed pointer-events-none" : "",
          ].join(" ")}
        >
          <UploadIcon />
          <span className="font-[500]">{dragging ? t.fileDrop.active : t.fileDrop.idle}</span>
          <span className="text-footnote">{t.fileDrop.hint}</span>
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_EXTENSIONS}
        onChange={onChange}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />

      {error && (
        <p role="alert" className="flex items-center gap-1.5 text-callout font-[600] text-stop-text">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0">
            <circle cx="8" cy="8" r="7" stroke="var(--stop)" strokeWidth="1.5" fill="var(--stop-wash)" />
            <line x1="8" y1="4.5" x2="8" y2="8.5" stroke="var(--stop)" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="8" cy="11" r="0.75" fill="var(--stop)" />
          </svg>
          {t.fileDrop[error]}
        </p>
      )}
    </div>
  );
}

function UploadIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path
        d="M16 22V10M16 10l-5 5M16 10l5 5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6 24a4 4 0 0 1-1-7.874A8 8 0 0 1 24 14a6 6 0 0 1 2 11.646"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function FileIcon({ label }: { label: string }) {
  return (
    <svg width="56" height="68" viewBox="0 0 56 68" fill="none" aria-hidden="true" className="shrink-0">
      <path d="M3 3h34l16 16v46H3z" fill="var(--surface)" stroke="var(--edge)" strokeWidth="4" />
      <path d="M37 3v16h16" stroke="var(--edge)" strokeWidth="4" />
      <rect x="9" y="34" width="38" height="18" fill="var(--sign-blue)" />
      <text x="28" y="47" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--on-sign-blue)">
        {label}
      </text>
    </svg>
  );
}
