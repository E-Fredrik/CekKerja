import { plural, strings, type Lang } from "../i18n.ts";
import { numberLine } from "../legal/number-line.ts";
import type { NumberFinding } from "../legal/checks.ts";
import type { ResultRequest } from "../mail/result-request.ts";

export type SummaryLevel = "red" | "yellow" | "green" | "info";
export type QuickSummary = { level: SummaryLevel; headline: string; lead: string; points: string[]; next: string };

export const MAX_POINTS = 3;
const MAX_QUOTE = 90;
const MAX_REASON = 140;

type Verdict = "red" | "yellow" | "green";
type Of<K extends ResultRequest["kind"]> = Extract<ResultRequest, { kind: K }>;

const SEVERITY: Record<Verdict, number> = { red: 0, yellow: 1, green: 2 };
const bySeverity = <T extends { verdict: Verdict }>(items: T[]): T[] => [...items].sort((a, b) => SEVERITY[a.verdict] - SEVERITY[b.verdict]);
const flaggedOnly = <T extends { verdict: Verdict }>(items: T[]): T[] => items.filter((item) => item.verdict !== "green");

function worst(verdicts: Verdict[]): "red" | "yellow" | "green" {
  if (verdicts.includes("red")) return "red";
  return verdicts.includes("yellow") ? "yellow" : "green";
}

function clip(text: string, max: number): string {
  const single = text.replace(/\s+/g, " ").trim();
  return single.length > max ? `${single.slice(0, max - 1).trimEnd()}…` : single;
}

function firstSentence(text: string): string {
  const sentence = text.replace(/\s+/g, " ").trim().match(/^.*?[.!?](?=\s|$)/)?.[0] ?? text;
  return clip(sentence, MAX_REASON);
}

function contractSummary(lang: Lang, result: Of<"contract">["result"]): QuickSummary {
  const t = strings[lang];
  const clauses = bySeverity(flaggedOnly(result.clauses));
  const checks = bySeverity(flaggedOnly(result.numberChecks ?? []));
  const covered = new Set(checks.map((check) => check.ruleId));
  const points = [
    ...checks.map((check) => numberLine(check as NumberFinding, t.kontrak)),
    ...clauses.filter((clause) => !covered.has(clause.ruleId)).map((clause) => `${clause.title}: ${firstSentence(clause.explanation)}`),
  ].slice(0, MAX_POINTS);
  const toAsk = clauses.length;
  return {
    level: worst([...clauses, ...checks].map((item) => item.verdict)),
    headline: toAsk > 0 ? plural(t.kontrak.headlineSome, toAsk).replace("{count}", String(toAsk)) : t.kontrak.headlineNone,
    lead: result.summary,
    points,
    next: toAsk > 0 ? t.summary.contractNext : t.summary.contractClear,
  };
}

function adSummary(lang: Lang, result: Of<"ad">["result"]): QuickSummary {
  const t = strings[lang];
  const titles: Record<string, string> = t.lowongan.rules;
  const flags = bySeverity(flaggedOnly(result.flags));
  const points = flags.slice(0, MAX_POINTS).map((flag) => `${titles[flag.ruleId] ?? titles.other}: “${clip(flag.quote, MAX_QUOTE)}”`);
  const { match } = result;
  if (match) {
    const score = match.score === null ? "" : ` (${match.score}%)`;
    points.push(t.summary.matchPoint.replace("{level}", t.match.suitability[match.suitability.level]).replace("{score}", score));
  }
  const toAsk = flags.length;
  const headline = toAsk === 0 ? t.lowongan.headlineNone : (toAsk === 1 ? t.lowongan.headlineOne : t.lowongan.headlineSome).replace("{count}", String(toAsk));
  return {
    level: worst(flags.map((flag) => flag.verdict)),
    headline,
    lead: result.summary,
    points,
    next: toAsk > 0 ? t.summary.adNext : t.summary.adClear,
  };
}

function interviewSummary(lang: Lang, result: Of<"interview">["result"]): QuickSummary {
  const t = strings[lang];
  const categories: Record<string, string> = t.interview.categories;
  const counts = new Map<string, number>();
  for (const question of result.questions) counts.set(question.category, (counts.get(question.category) ?? 0) + 1);
  const mix = [...counts].map(([category, count]) => `${categories[category] ?? category} ${count}`).join(", ");
  const total = result.questions.length;
  const askThem = result.questionsToAskThem?.length ?? 0;
  const points = [
    mix ? t.summary.interviewMix.replace("{mix}", mix) : "",
    askThem > 0 ? plural(t.summary.interviewAskThem, askThem).replace("{count}", String(askThem)) : "",
  ].filter(Boolean);
  return {
    level: "info",
    headline: plural(t.summary.interviewHeadline, total).replace("{count}", String(total)),
    lead: "",
    points,
    next: t.summary.interviewNext,
  };
}

export function summarizeResult(request: Pick<ResultRequest, "kind" | "lang" | "result">): QuickSummary {
  if (request.kind === "contract") return contractSummary(request.lang, request.result as Of<"contract">["result"]);
  if (request.kind === "ad") return adSummary(request.lang, request.result as Of<"ad">["result"]);
  return interviewSummary(request.lang, request.result as Of<"interview">["result"]);
}
