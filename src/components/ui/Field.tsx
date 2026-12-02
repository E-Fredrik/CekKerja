"use client";

import { type InputHTMLAttributes, type TextareaHTMLAttributes, useId, useState } from "react";
import { FieldError } from "@/components/ui/FieldError.tsx";
import { useLang } from "@/components/ui/lang.tsx";

type FieldBaseProps = {
  label: string;
  hint?: string;
  error?: string;
  inputClassName?: string;
};

export type InputFieldProps = FieldBaseProps &
  InputHTMLAttributes<HTMLInputElement> & {
    as?: "input";
    success?: string;
  };

export type TextareaFieldProps = FieldBaseProps &
  TextareaHTMLAttributes<HTMLTextAreaElement> & {
    as: "textarea";
  };

export type FieldProps = InputFieldProps | TextareaFieldProps;

const TONES = {
  idle: "border-edge focus:border-sign-blue focus:ring-brand-wash",
  error: "border-stop focus:border-stop focus:ring-stop-wash",
  passed: "border-go focus:border-go focus:ring-go-wash",
};

export function Field(props: FieldProps) {
  const generatedId = useId();
  const { t } = useLang();
  const [revealed, setRevealed] = useState(false);

  if (props.as === "textarea") {
    const { label, hint, error, as, id = generatedId, className = "", inputClassName = "", ...rest } = props;
    const hintId = hint ? `${id}-hint` : undefined;
    const errorId = error ? `${id}-error` : undefined;
    const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

    return (
      <div className={`flex flex-col gap-1.5 ${className}`}>
        <label htmlFor={id} className="text-[16px] font-[600] text-ink leading-snug">
          {label}
        </label>
        <textarea
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={[
            "w-full bg-surface text-ink text-body rounded-md border-2",
            "px-[14px] py-[11px] min-h-[120px] leading-snug resize-y",
            "placeholder:text-ink-soft",
            "focus:outline-none focus:ring-4",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            TONES[error ? "error" : "idle"],
            inputClassName,
          ].join(" ")}
          {...rest}
        />
        {hint && !error && (
          <p id={hintId} className="text-callout text-ink-soft">
            {hint}
          </p>
        )}
        {error && <FieldError id={errorId} message={error} />}
      </div>
    );
  }

  const { label, hint, error, success, as, id = generatedId, className = "", inputClassName = "", type = "text", ...rest } = props;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const isPassword = type === "password";
  const passed = success && !error;
  const successId = passed ? `${id}-success` : undefined;
  const describedBy = [hintId, errorId, successId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-[16px] font-[600] text-ink leading-snug">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={isPassword && revealed ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={[
            "w-full bg-surface text-ink text-body rounded-md border-2",
            "px-[14px] py-[11px] min-h-[46px] leading-snug",
            "placeholder:text-ink-soft",
            "focus:outline-none focus:ring-4",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            isPassword ? "pr-12" : "",
            TONES[error ? "error" : passed ? "passed" : "idle"],
            inputClassName,
          ].join(" ")}
          {...rest}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((shown) => !shown)}
            aria-label={revealed ? t.field.hidePassword : t.field.showPassword}
            className="absolute inset-y-0 right-0 grid w-12 cursor-pointer place-items-center rounded-r-md text-ink-soft transition-colors hover:text-ink focus-visible:outline-3 focus-visible:outline-offset-[-3px] focus-visible:outline-sign-blue"
          >
            <EyeIcon crossed={revealed} />
          </button>
        )}
      </div>
      {passed && (
        <p id={successId} className="flex items-center gap-1.5 text-callout font-[600] text-go-text">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0">
            <rect x="1" y="1" width="14" height="14" rx="3" fill="var(--go)" />
            <path d="M4.5 8l2.5 2.5 4.5-5" stroke="var(--on-go)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {success}
        </p>
      )}
      {hint && !error && (
        <p id={hintId} className="text-callout text-ink-soft">
          {hint}
        </p>
      )}
      {error && <FieldError id={errorId} message={error} />}
    </div>
  );
}

function EyeIcon({ crossed }: { crossed: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
      <path d="M4 4l16 16" className="origin-center transition-[stroke-dashoffset] duration-200" strokeDasharray="23" strokeDashoffset={crossed ? 0 : 23} />
    </svg>
  );
}
