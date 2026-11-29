import type { Ref } from "react";
import { Magnifier } from "@/components/ui/Magnifier.tsx";

type PageHeaderProps = {
  title: string;
  intro?: string;
  titleRef?: Ref<HTMLHeadingElement>;
};

export function PageHeader({ title, intro, titleRef }: PageHeaderProps) {
  return (
    <header className="bleed night halftone speedlines overflow-hidden [--focus-x:85%] [--focus-y:50%]">
      <div className="wrap flex items-center justify-between gap-8 py-7 sm:py-9">
        <div className="flex min-w-0 flex-col items-start gap-4">
          <h1 ref={titleRef} tabIndex={titleRef ? -1 : undefined} className="text-large-title text-balance">
            {title}
          </h1>
          {intro && <p className="panel max-w-[62ch] px-4 py-3 text-body text-ink text-pretty">{intro}</p>}
        </div>
        <Magnifier className="hidden w-44 shrink-0 rotate-6 md:block lg:mr-10 lg:w-52" />
      </div>
    </header>
  );
}
