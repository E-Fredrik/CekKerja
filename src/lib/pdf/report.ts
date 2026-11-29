import { strings } from "../i18n.ts";
import { numberLine } from "../legal/number-line.ts";
import type { ResultRequest } from "../mail/result-request.ts";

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

type Of<K extends ResultRequest["kind"]> = Extract<ResultRequest, { kind: K }>;

function contractReport({ lang, result }: Of<"contract">): Report {
  const t = strings[lang];
  const r = t.report;
  const blocks: Block[] = [label(r.contractType, result.contractType), text(result.summary), heading(t.kontrak.findings)];
  for (const clause of result.clauses) {
    blocks.push({ type: "verdict", verdict: clause.verdict, text: `${t.verdict[clause.verdict]}  ${clause.title}` });
    blocks.push({ type: "quote", text: clause.text }, text(clause.explanation));
    blocks.push(label(t.finding.legalBasis, clause.source ?? t.kontrak.noSource));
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
    blocks.push(label(t.finding.legalBasis, flag.source ?? t.lowongan.noSource));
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

export function buildReport(request: ResultRequest): Report {
  if (request.kind === "contract") return contractReport(request);
  if (request.kind === "ad") return adReport(request);
  return interviewReport(request);
}

export const pdfFileName = (kind: ResultRequest["kind"], now = new Date()) => `cek-kerja-${kind}-${now.toISOString().slice(0, 10)}.pdf`;
