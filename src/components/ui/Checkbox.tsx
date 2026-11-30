import { type InputHTMLAttributes } from "react";

export function Checkbox({ className = "", ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  return (
    <span className={`relative inline-flex size-6 shrink-0 ${className}`}>
      <input
        type="checkbox"
        className="peer size-6 cursor-pointer appearance-none rounded-md border-[3px] border-edge bg-surface shadow-[2px_2px_0_var(--drop)] transition-all checked:bg-sign-blue active:translate-0.5 active:shadow-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-sign-blue aria-invalid:border-stop disabled:cursor-not-allowed disabled:opacity-50"
        {...rest}
      />
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="pointer-events-none absolute inset-0 size-6 scale-50 text-on-sign-blue opacity-0 transition-all peer-checked:scale-100 peer-checked:opacity-100">
        <path d="M6 12.5l4 4 8-9" stroke="currentColor" strokeWidth="3.5" strokeLinecap="square" />
      </svg>
    </span>
  );
}
