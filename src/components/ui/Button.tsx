"use client";

import { type ButtonHTMLAttributes } from "react";
import { useLang } from "@/components/ui/lang.tsx";

type Variant = "primary" | "secondary" | "quiet" | "inverse";
type Size = "default" | "small";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  pending?: boolean;
};

export const RAISED =
  "border-[3px] border-edge shadow-[4px_4px_0_var(--drop)] hover:-translate-0.5 hover:shadow-[6px_6px_0_var(--drop)] active:translate-1 active:shadow-none";

export const LINK_BUTTON = `inline-flex min-h-12 items-center justify-center rounded-md px-6 py-2 text-[16px] font-[800] transition-all ${RAISED}`;

const variantClass: Record<Variant, string> = {
  primary:
    `bg-sign-blue text-on-sign-blue ${RAISED}`,
  secondary:
    `bg-surface text-ink ${RAISED}`,
  quiet: "text-sign-blue hover:bg-brand-wash active:scale-[0.98]",
  inverse:
    `bg-spot text-on-spot ${RAISED}`,
};

const sizeClass: Record<Size, string> = {
  default: "h-12 px-6 text-[16px] font-[800]",
  small: "h-9 px-4 text-[14px] font-[800]",
};

export function Button({
  variant = "primary",
  size = "default",
  pending = false,
  disabled,
  children,
  className = "",
  ...rest
}: ButtonProps) {
  const { t } = useLang();
  const isDisabled = disabled || pending;

  return (
    <button
      {...rest}
      disabled={isDisabled}
      aria-busy={pending || undefined}
      className={[
        "inline-flex items-center justify-center gap-2 rounded-md leading-none whitespace-nowrap transition-all cursor-pointer select-none",
        "focus-visible:outline-3 focus-visible:outline-sign-blue focus-visible:outline-offset-2",
        "disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none",
        variantClass[variant],
        sizeClass[size],
        className,
      ].join(" ")}
    >
      {pending ? (
        <>
          <Spinner />
          {t.button.pending}
        </>
      ) : (
        children
      )}
    </button>
  );
}

function Spinner() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="animate-spin"
    >
      <circle
        cx="8"
        cy="8"
        r="6"
        stroke="currentColor"
        strokeWidth="2"
        strokeOpacity="0.3"
      />
      <path
        d="M8 2a6 6 0 0 1 6 6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
