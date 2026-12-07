import { strings } from "../i18n.ts";
import { numberLine } from "../legal/number-line.ts";
import { ruleById, type Scope } from "../legal/rules.ts";
import type { ResultRequest } from "../mail/result-request.ts";
import { summarizeResult } from "../summary/summarize.ts";

export type Verdict = "red" | "yellow" | "green";

export type Block =
  | { type: "title" | "heading" | "text" | "quote" | "bullet" | "note"; text: string }
  | { type: "verdict"; verdict: Verdict; text: string }
  | { type: "label"; label: string; text: string };

export type Report = { subject: string; blocks: Block[] };

const text = (value: string): Block => ({ type: "text", text: value });
const heading = (value: string): Block => ({ type: "heading", text: value });
const label = (name: string, value: string): Block => ({ type: "label", label: name, text: value });
const bullets = (items: string[]): Block[] => items.map((item) => ({ type: "bullet", text: item }));

function legalBasis(ruleId: string, scope: Scope): string | null {
  const rule = ruleById(ruleId);
  return rule?.scope.includes(scope) ? rule.source : null;
}

type Of<K extends ResultRequest["kind"]> = Extract<ResultRequest, { kind: K }>;

function contractReport({ lang, result }: Of<"contract">): Report {
  const t = strings[lang];
  const r = t.report;
  const blocks: Block[] = [label(r.contractType, result.contractType), text(result.summary), heading(t.kontrak.findings)];
  for (const clause of result.clauses) {
    blocks.push({ type: "verdict", verdict: clause.verdict, text: `${t.verdict[clause.verdict]}  ${clause.title}` });
    blocks.push({ type: "quote", text: clause.text }, text(clause.explanation));
    blocks.push(label(t.finding.legalBasis, legalBasis(clause.ruleId, "contract") ?? t.kontrak.noSource));
    if (clause.questionToAsk && clause.verdict !== "green") blocks.push(label(t.finding.question, clause.questionToAsk));
  }
  if (result.numberChecks?.length) {
    blocks.push(heading(t.kontrak.numbersTitle));
    for (const check of result.numberChecks) {
      blocks.push({ type: "verdict", verdict: check.verdict, text: numberLine(check, t.kontrak) });
    }
  }
  if (result.negotiationMessage) blocks.push(heading(t.kontrak.hrTitle), text(result.negotiationMessage));
  return { subject: r.contractSubject.replace("{type}", result.contractType), blocks };
}

function adReport({ lang, result }: Of<"ad">): Report {
  const t = strings[lang];
  const r = t.report;
  const titles: Record<string, string> = t.lowongan.rules;
  const job = [result.role, result.company].filter(Boolean).join(" · ");
  const blocks: Block[] = [label(r.job, job), text(result.summary)];
  if (result.flags.length > 0) blocks.push(heading(t.lowongan.findings));
  else blocks.push(text(t.lowongan.headlineNone));
  for (const flag of result.flags) {
    blocks.push({ type: "verdict", verdict: flag.verdict, text: `${t.verdict[flag.verdict]}  ${titles[flag.ruleId] ?? titles.other}` });
    blocks.push({ type: "quote", text: flag.quote }, text(flag.explanation));
    blocks.push(label(t.finding.legalBasis, legalBasis(flag.ruleId, "ad") ?? t.lowongan.noSource));
    if (flag.questionToAsk) blocks.push(label(t.finding.question, flag.questionToAsk));
  }
  const match = result.match;
  if (match) {
    blocks.push(heading(t.match.title), { type: "title", text: t.match.suitability[match.suitability.level] });
    if (match.suitability.why.length > 0) blocks.push(label(t.match.why, ""), ...bullets(match.suitability.why));
    if (match.suitability.whyNot.length > 0) blocks.push(label(t.match.whyNot, ""), ...bullets(match.suitability.whyNot));
    if (match.score !== null) blocks.push(text(t.match.score.replace("{score}", String(match.score))), text(match.summary));
    for (const need of match.requirements) {
      blocks.push(label(`${t.match.status[need.status]}:`, need.requirement));
      if (need.evidence) blocks.push(label(t.match.evidence, need.evidence));
      blocks.push(label(t.match.tip, need.tip));
    }
    blocks.push({ type: "note", text: t.match.suitabilityNote });
  }
  if (result.inclusiveRewrite) blocks.push(heading(t.lowongan.rewriteTitle), text(result.inclusiveRewrite));
  return { subject: r.adSubject.replace("{job}", job), blocks };
}

function interviewReport({ lang, result }: Of<"interview">): Report {
  const t = strings[lang];
  const r = t.report;
  const job = [result.role, result.company].filter(Boolean).join(" · ");
  const categories: Record<string, string> = t.interview.categories;
  const blocks: Block[] = [label(r.job, job), text(result.candidateSnapshot), heading(t.interview.questionsTitle)];
  result.questions.forEach((q, i) => {
    blocks.push({ type: "title", text: `${i + 1}. ${q.question}` });
    blocks.push({ type: "note", text: categories[q.category] ?? q.category });
    blocks.push(label(t.interview.why, q.whyTailored), label(t.interview.tips, q.answerTips));
  });
  if (result.questionsToAskThem?.length) blocks.push(heading(t.interview.askThemTitle), ...bullets(result.questionsToAskThem));
  return { subject: r.interviewSubject.replace("{job}", job), blocks };
}

function summaryBlocks({ kind, lang, result }: ResultRequest): Block[] {
  const t = strings[lang];
  const summary = summarizeResult({ kind, lang, result } as Pick<ResultRequest, "kind" | "lang" | "result">);
  return [
    heading(t.summary.title),
    summary.level === "info" ? { type: "title", text: summary.headline } : { type: "verdict", verdict: summary.level, text: summary.headline },
    ...bullets(summary.points),
    label(`${t.summary.nextStep}:`, summary.next),
    { type: "note", text: t.summary.detailsBelow },
  ];
}

export function buildReport(request: ResultRequest): Report {
  const report = request.kind === "contract" ? contractReport(request) : request.kind === "ad" ? adReport(request) : interviewReport(request);
  return { ...report, blocks: [...summaryBlocks(request), ...report.blocks] };
}

const jakartaDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" });

export const pdfFileName = (kind: ResultRequest["kind"], now = new Date()) => `cek-kerja-${kind}-${jakartaDate.format(now)}.pdf`;
