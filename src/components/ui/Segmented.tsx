"use client";

type SegmentedOption<T extends string> = {
  value: T;
  label: string;
  disabled?: boolean;
};

type SegmentedProps<T extends string> = {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  inverse?: boolean;
  label: string;
};

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  inverse = false,
  label,
}: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={[
        "inline-flex items-center rounded-md border-2 p-0.5 gap-0.5",
        inverse ? "bg-shell border-on-shell/50" : "bg-surface border-edge",
      ].join(" ")}
    >
      {options.map((opt) => {
        const checked = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={checked}
            disabled={opt.disabled}
            onClick={() => onChange(opt.value)}
            className={[
              "relative px-3 py-1.5 rounded-sm text-[14px] font-[800] leading-none transition-colors cursor-pointer select-none disabled:cursor-not-allowed disabled:opacity-50",
              inverse ? "inline-flex min-h-11 min-w-11 items-center justify-center" : "",
              checked
                ? inverse
                  ? "bg-spot text-on-spot"
                  : "bg-ink text-surface"
                : inverse
                  ? "text-on-shell-soft hover:text-on-shell"
                  : "text-ink-soft hover:text-ink",
            ].join(" ")}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
