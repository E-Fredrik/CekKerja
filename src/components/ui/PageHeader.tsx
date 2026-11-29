import type { ReactNode, Ref } from "react";
import { BubblesArt, ClippingArt, ContractArt, FolderArt, TicketArt } from "@/components/ui/art.tsx";

export type Scene = "contract" | "ad" | "interview" | "history" | "premium";

type PageHeaderProps = {
  scene: Scene;
  title: string;
  intro?: string;
  titleRef?: Ref<HTMLHeadingElement>;
};

type Look = { band: string; row: string; copy: string; intro: string; art: ReactNode };

const ART = "hidden w-52 shrink-0 md:block lg:w-64";

const LOOKS: Record<Scene, Look> = {
  contract: {
    band: "night speedlines [--focus-x:82%]",
    row: "justify-between",
    copy: "items-start",
    intro: "panel px-4 py-3 text-ink",
    art: <ContractArt className={`${ART} rotate-3`} />,
  },
  ad: {
    band: "halftone relative isolate bg-surface text-ink",
    row: "justify-between",
    copy: "items-start",
    intro: "border-y-[3px] border-edge py-3 font-[600]",
    art: <ClippingArt className={`${ART} -rotate-3`} />,
  },
  interview: {
    band: "relative isolate bg-spot text-on-spot halftone",
    row: "justify-between md:flex-row-reverse",
    copy: "items-start md:flex-1",
    intro: "bubble px-5 py-4",
    art: <BubblesArt className={ART} />,
  },
  history: {
    band: "relative isolate bg-surface-2 text-ink",
    row: "justify-start",
    copy: "items-start md:order-2",
    intro: "text-ink-soft",
    art: <FolderArt className="hidden w-36 shrink-0 md:order-1 md:block" />,
  },
  premium: {
    band: "night halftone",
    row: "flex-col justify-center text-center",
    copy: "items-center",
    intro: "text-on-shell-soft",
    art: <TicketArt className="order-first w-40 -rotate-6" />,
  },
};

export function PageHeader({ scene, title, intro, titleRef }: PageHeaderProps) {
  const look = LOOKS[scene];
  return (
    <header className={`bleed overflow-hidden ${look.band}`}>
      <div className={`wrap flex items-center gap-8 py-7 sm:py-9 ${look.row}`}>
        <div className={`flex min-w-0 flex-col gap-4 ${look.copy}`}>
          <h1 ref={titleRef} tabIndex={titleRef ? -1 : undefined} className="text-large-title text-balance">
            {title}
          </h1>
          {intro && <p className={`max-w-[60ch] text-body text-pretty ${look.intro}`}>{intro}</p>}
        </div>
        {look.art}
      </div>
    </header>
  );
}
