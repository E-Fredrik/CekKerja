"use client";

import { TrafficLight } from "@/components/ui/TrafficLight.tsx";

type SummaryPlateProps = {
  headline: string;
  documentLabel: string;
  red: number;
  yellow: number;
  green: number;
};

export function SummaryPlate({ headline, documentLabel, red, yellow, green }: SummaryPlateProps) {
  return (
    <div className="night halftone speedlines overflow-hidden rounded-lg border-[3px] border-edge p-6 shadow-(--shadow-surface) animate-[plateWipe_520ms_cubic-bezier(0.16,1,0.3,1)_both] motion-reduce:animate-none sm:p-7">
      <div className="flex flex-wrap items-center gap-6">
        <div className="min-w-0 flex-[1_1_16rem]">
          <h2 className="text-title-1">{headline}</h2>
          <p className="tag mt-3 max-w-full truncate">{documentLabel}</p>
        </div>
        <div className="shrink-0">
          <TrafficLight red={red} yellow={yellow} green={green} orientation="horizontal" />
        </div>
      </div>
    </div>
  );
}
