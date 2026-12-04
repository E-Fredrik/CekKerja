import { z } from "zod";

export const MAX_ITEMS = 80;
export const MAX_MATCH_ITEMS = 20;
export const MAX_CLAUSES = 400;

const verdict = z.enum(["red", "yellow", "green"]);
const text = (max: number) => z.string().max(max);
const line = (max: number) => z.string().max(max).regex(/^[^\r\n]*$/, "single line only");
const source = z.string().max(300).nullable().optional();
const seal = z.string().max(64).optional();

const numberCheck = z.object({ ruleId: line(80), verdict, found: z.number(), limit: z.number(), basis: line(200).optional() });

const contractResult = z.object({
  contractType: line(40),
  summary: text(3000),
  clauses: z
    .array(
      z.object({
        title: line(200),
        text: text(6000),
        verdict,
        ruleId: line(80),
        explanation: text(3000),
        source,
        questionToAsk: text(1000).optional(),
      }),
    )
    .max(MAX_CLAUSES),
  numberChecks: z.array(numberCheck).max(MAX_MATCH_ITEMS).optional().catch(undefined),
  negotiationMessage: text(6000).optional(),
  seal,
});

const match = z.object({
  score: z.number().min(0).max(100).nullable(),
  summary: text(3000),
  suitability: z.object({
    level: z.enum(["strong", "possible", "weak"]),
    why: z.array(text(1000)).max(MAX_MATCH_ITEMS),
    whyNot: z.array(text(1000)).max(MAX_MATCH_ITEMS),
  }),
  requirements: z
    .array(
      z.object({
        requirement: text(1000),
        status: z.enum(["met", "partial", "missing"]),
        evidence: text(1000),
        tip: text(1000),
      }),
    )
    .max(MAX_MATCH_ITEMS),
  seal,
});

const adResult = z.object({
  role: line(200),
  company: line(200),
  summary: text(3000),
  flags: z
    .array(
      z.object({
        quote: text(3000),
        verdict,
        ruleId: line(80),
        explanation: text(3000),
        source,
        questionToAsk: text(1000),
      }),
    )
    .max(MAX_ITEMS),
  inclusiveRewrite: text(8000).optional(),
  promisedWage: z.number().nullable().optional().catch(undefined),
  jobType: line(40).optional().catch(undefined),
  durationMonths: z.number().nullable().optional().catch(undefined),
  probationMonths: z.number().nullable().optional().catch(undefined),
  match: match.optional(),
  seal,
});

const interviewResult = z.object({
  role: line(200),
  company: line(200).default(""),
  candidateSnapshot: text(3000),
  questions: z
    .array(
      z.object({
        question: text(1000),
        category: line(40),
        whyTailored: text(2000),
        answerTips: text(3000),
      }),
    )
    .max(MAX_ITEMS),
  questionsToAskThem: z.array(text(1000)).max(MAX_ITEMS).optional(),
  seal,
});

export const SEALED_SHAPES = { ad: adResult, contract: contractResult, interview: interviewResult, match };

const contract = z.object({ kind: z.literal("contract"), result: contractResult });
const ad = z.object({ kind: z.literal("ad"), result: adResult });
const interview = z.object({ kind: z.literal("interview"), result: interviewResult });
const lang = { lang: z.enum(["id", "en"]) };
const to = { ...lang, to: z.string().trim().max(254).email() };

export const ResultRequest = z.discriminatedUnion("kind", [contract.extend(lang), ad.extend(lang), interview.extend(lang)]);
export const EmailRequest = z.discriminatedUnion("kind", [contract.extend(to), ad.extend(to), interview.extend(to)]);

export type ResultRequest = z.infer<typeof ResultRequest>;
export type EmailRequest = z.infer<typeof EmailRequest>;
export type ResultKind = ResultRequest["kind"];
