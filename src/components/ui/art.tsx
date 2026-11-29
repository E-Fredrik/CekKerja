import type { ReactNode } from "react";

function Frame({ children, className }: { children: ReactNode; className: string }) {
  return (
    <svg viewBox="0 0 200 160" fill="none" aria-hidden="true" className={className}>
      {children}
    </svg>
  );
}

const INK = "var(--on-spot)";

export function ContractArt({ className = "" }: { className?: string }) {
  return (
    <Frame className={className}>
      <path d="M30 8h92l24 24v120H30z" fill="var(--surface)" stroke={INK} strokeWidth="5" />
      <path d="M122 8v24h24" stroke={INK} strokeWidth="5" />
      <path d="M46 44h60M46 62h84M46 116h84M46 134h56" stroke="var(--line-strong)" strokeWidth="6" />
      <rect x="40" y="74" width="96" height="28" fill="var(--spot)" stroke={INK} strokeWidth="3" />
      <path d="M48 88h76" stroke={INK} strokeWidth="6" />
      <path d="M150 116l32 32" stroke={INK} strokeWidth="14" />
      <circle cx="136" cy="102" r="28" stroke={INK} strokeWidth="10" />
      <circle cx="136" cy="102" r="28" stroke="var(--spot)" strokeWidth="4" />
    </Frame>
  );
}

export function ClippingArt({ className = "" }: { className?: string }) {
  return (
    <Frame className={className}>
      <path d="M22 34l104-16 16 112-104 16z" fill="var(--surface-2)" stroke="var(--edge)" strokeWidth="4" />
      <path d="M62 14h112v124H62z" fill="var(--surface)" stroke="var(--edge)" strokeWidth="5" />
      <rect x="76" y="30" width="84" height="22" fill="var(--sign-blue)" />
      <path d="M76 68h84M76 84h64M76 100h84M76 116h48" stroke="var(--line-strong)" strokeWidth="6" />
      <circle cx="118" cy="14" r="11" fill="var(--spot)" stroke="var(--edge)" strokeWidth="4" />
    </Frame>
  );
}

export function BubblesArt({ className = "" }: { className?: string }) {
  return (
    <Frame className={className}>
      <path d="M10 14h118v68H54L30 106V82H10z" fill="var(--shell)" stroke={INK} strokeWidth="5" />
      <path d="M52 34a18 14 0 1 1 22 14c-5 2-6 4-6 10M68 68v2" stroke="var(--spot)" strokeWidth="7" />
      <path d="M86 70h104v60h-22v24l-24-24H86z" fill="#ffffff" stroke={INK} strokeWidth="5" />
      <path d="M106 90h64M106 108h44" stroke={INK} strokeWidth="6" />
    </Frame>
  );
}

export function FolderArt({ className = "" }: { className?: string }) {
  return (
    <Frame className={className}>
      <path d="M20 28h56l14 16h90v102H20z" fill="var(--sign-blue)" stroke="var(--edge)" strokeWidth="5" />
      <path d="M38 30h112v60H38z" fill="var(--surface)" stroke="var(--edge)" strokeWidth="4" />
      <path d="M52 46h76M52 60h56" stroke="var(--line-strong)" strokeWidth="6" />
      <path d="M12 70h168l-12 76H24z" fill="var(--spot)" stroke="var(--edge)" strokeWidth="5" />
    </Frame>
  );
}

export function TicketArt({ className = "" }: { className?: string }) {
  return (
    <Frame className={className}>
      <path d="M12 44h176v26a14 14 0 0 0 0 28v26H12V98a14 14 0 0 0 0-28z" fill="var(--spot)" stroke={INK} strokeWidth="5" />
      <path d="M142 50v68" stroke={INK} strokeWidth="4" strokeDasharray="8 7" />
      <path d="M74 60l8 17 19 3-14 13 3 19-16-9-17 9 3-19-14-13 19-3z" fill="var(--surface)" stroke={INK} strokeWidth="4" />
    </Frame>
  );
}
