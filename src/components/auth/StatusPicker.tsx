"use client";

import { useId } from "react";
import { FieldError } from "@/components/ui/FieldError.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import { USER_STATUSES, type UserStatus } from "@/lib/auth/validate.ts";

type StatusPickerProps = { value: UserStatus | ""; onChange: (value: UserStatus) => void; error?: string };

export function StatusPicker({ value, onChange, error }: StatusPickerProps) {
  const { t } = useLang();
  const a = t.auth;
  const id = useId();

  return (
    <fieldset
      role="radiogroup"
      aria-labelledby={`${id}-label`}
      className="flex flex-col gap-2"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-error` : undefined}
    >
      <legend id={`${id}-label`} className="text-[16px] font-[600] text-ink pb-1.5">{a.status}</legend>
      {USER_STATUSES.map((status) => (
        <label
          key={status}
          className={`flex items-center gap-3 rounded-md border-[1.5px] px-3.5 py-3 text-body text-ink cursor-pointer transition-colors ${
            value === status ? "border-sign-blue bg-brand-wash" : "border-line-strong hover:bg-surface-2"
          }`}
        >
          <input
            type="radio"
            name="status"
            value={status}
            checked={value === status}
            onChange={() => onChange(status)}
            className="size-5 shrink-0 accent-sign-blue cursor-pointer"
          />
          {a.statuses[status]}
        </label>
      ))}
      {error && <FieldError id={`${id}-error`} message={error} />}
    </fieldset>
  );
}
