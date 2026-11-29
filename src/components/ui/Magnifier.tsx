export function Magnifier({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 160" fill="none" aria-hidden="true" className={className}>
      <path d="M100 100l46 46" stroke="var(--on-spot)" strokeWidth="28" strokeLinecap="square" />
      <path d="M102 102l42 42" stroke="var(--spot)" strokeWidth="14" strokeLinecap="square" />
      <circle cx="68" cy="68" r="55" fill="var(--surface)" stroke="var(--on-spot)" strokeWidth="20" />
      <circle cx="68" cy="68" r="55" stroke="var(--spot)" strokeWidth="8" />
      <rect x="49" y="28" width="38" height="80" rx="12" fill="var(--housing)" />
      <circle cx="68" cy="43" r="10" fill="var(--stop)" />
      <circle cx="68" cy="68" r="10" fill="var(--warn)" />
      <circle cx="68" cy="93" r="10" fill="var(--go)" />
      <path d="M34 55a37 37 0 0 1 12-17" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}
