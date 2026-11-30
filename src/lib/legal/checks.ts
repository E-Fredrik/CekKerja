import type { ContractResult, Verdict } from "../ai/schemas.ts";

export type NumberFinding = { ruleId: string; verdict: Verdict; found: number; limit: number; basis?: string };

export const INTERNSHIP_MAX_MONTHS = 6;
export const PKWT_MAX_MONTHS = 24;
export const PROBATION_MAX_MONTHS = 3;
export const WEEKLY_MAX_HOURS = 40;
export const ANNUAL_LEAVE_MIN_DAYS = 12;
export const LEAVE_AFTER_MONTHS = 12;

const known = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

const finding = (ruleId: string, found: number, limit: number, ok: boolean): NumberFinding => ({
  ruleId,
  verdict: ok ? "green" : "red",
  found,
  limit,
});

export function checkWage(
  monthlyWage: number | null,
  minimumWage: number | null,
  basis?: string,
  cityLevel = false,
): NumberFinding | null {
  const statedWage = typeof monthlyWage === "number" && Number.isFinite(monthlyWage) && monthlyWage >= 0;
  if (!statedWage || !known(minimumWage)) return null;
  const result = finding("minimum-wage", monthlyWage, minimumWage, monthlyWage >= minimumWage);
  const verdict = result.verdict === "green" && !cityLevel ? "yellow" : result.verdict;
  return basis ? { ...result, verdict, basis } : { ...result, verdict };
}

type Terms = Pick<ContractResult, "contractType" | "durationMonths" | "probationMonths" | "weeklyHours" | "annualLeaveDays">;

export function checkTerms({ contractType, durationMonths, probationMonths, weeklyHours, annualLeaveDays }: Terms): NumberFinding[] {
  const found: NumberFinding[] = [];
  if (known(probationMonths)) {
    if (contractType === "PKWT") found.push(finding("pkwt-probation", probationMonths, 0, false));
    if (contractType === "PKWTT" && probationMonths > PROBATION_MAX_MONTHS) found.push(finding("probation-length", probationMonths, PROBATION_MAX_MONTHS, false));
  }
  if (contractType === "magang") return found;
  if (known(weeklyHours) && weeklyHours > WEEKLY_MAX_HOURS) found.push({ ...finding("working-hours", weeklyHours, WEEKLY_MAX_HOURS, false), verdict: "yellow" });
  const leaveDue = !known(durationMonths) || durationMonths >= LEAVE_AFTER_MONTHS;
  if (leaveDue && typeof annualLeaveDays === "number" && annualLeaveDays >= 0 && annualLeaveDays < ANNUAL_LEAVE_MIN_DAYS) {
    found.push({ ...finding("annual-leave", annualLeaveDays, ANNUAL_LEAVE_MIN_DAYS, false), verdict: "yellow" });
  }
  return found;
}

export function checkDuration(contractType: ContractResult["contractType"], months: number | null): NumberFinding | null {
  if (!known(months)) return null;
  if (contractType === "magang") return finding("internship-length", months, INTERNSHIP_MAX_MONTHS, months <= INTERNSHIP_MAX_MONTHS);
  if (contractType === "PKWT") return finding("pkwt-length", months, PKWT_MAX_MONTHS, months <= PKWT_MAX_MONTHS);
  return null;
}
