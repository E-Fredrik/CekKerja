export function FieldError({ id, message }: { id?: string; message: string }) {
  return (
    <p id={id} className="flex items-center gap-1.5 text-callout font-[600] text-stop-text animate-[riseIn_200ms_cubic-bezier(0.16,1,0.3,1)_both] motion-reduce:animate-none">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0">
        <circle cx="8" cy="8" r="7" stroke="var(--stop)" strokeWidth="1.5" fill="var(--stop-wash)" />
        <line x1="8" y1="4.5" x2="8" y2="8.5" stroke="var(--stop)" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="8" cy="11" r="0.75" fill="var(--stop)" />
      </svg>
      {message}
    </p>
  );
}
