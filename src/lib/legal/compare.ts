import type { Verdict } from "../ai/schemas.ts";

export type AdTerms = {
  monthlyWage?: number | null;
  jobType?: string;
  durationMonths?: number | null;
  probationMonths?: number | null;
};

export type ContractTerms = {
  monthlyWage: number | null;
  contractType: string;
  durationMonths: number | null;
  probationMonths: number | null;
};

export type TermField = "wage" | "jobType" | "duration" | "probation";
export type TermDifference = { field: TermField; ad: number | string; contract: number | string; verdict: Verdict };

const SECURITY: Record<string, number> = { magang: 1, PKWT: 2, PKWTT: 3 };

const isAmount = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;
const isMonths = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;

export function compareAdWithContract(ad: AdTerms, contract: ContractTerms): TermDifference[] {
  const found: TermDifference[] = [];
  if (isAmount(ad.monthlyWage) && isAmount(contract.monthlyWage)) {
    found.push({ field: "wage", ad: ad.monthlyWage, contract: contract.monthlyWage, verdict: contract.monthlyWage < ad.monthlyWage ? "red" : "green" });
  }
  const adRank = SECURITY[ad.jobType ?? ""];
  const contractRank = SECURITY[contract.contractType];
  if (adRank && contractRank) {
    found.push({ field: "jobType", ad: ad.jobType as string, contract: contract.contractType, verdict: contractRank < adRank ? "red" : "green" });
  }
  if (isAmount(ad.durationMonths) && isAmount(contract.durationMonths)) {
    found.push({ field: "duration", ad: ad.durationMonths, contract: contract.durationMonths, verdict: ad.durationMonths === contract.durationMonths ? "green" : "yellow" });
  }
  if (isMonths(ad.probationMonths) && isMonths(contract.probationMonths)) {
    found.push({ field: "probation", ad: ad.probationMonths, contract: contract.probationMonths, verdict: contract.probationMonths > ad.probationMonths ? "yellow" : "green" });
  }
  return found;
}
