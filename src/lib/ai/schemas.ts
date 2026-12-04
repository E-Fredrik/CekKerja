import { z } from "zod";

export const Verdict = z.enum(["red", "yellow", "green"]);

export const Flag = z.object({
  quote: z.string().describe("Exact text from the job ad this flag is about"),
  verdict: Verdict,
  ruleId: z.string().describe("Rule id from the provided list, or 'other' if none fits"),
  explanation: z.string().describe("Plain-language explanation for a student"),
  questionToAsk: z.string().describe("A polite question the candidate can ask the employer"),
});

export const AdResult = z.object({
  summary: z.string(),
  role: z.string(),
  company: z.string(),
  flags: z.array(Flag),
  inclusiveRewrite: z.string().describe("The ad rewritten without exclusionary criteria"),
  monthlyWage: z.number().nullable().describe("Lowest monthly pay the ad states, in rupiah, else null"),
  wageQuote: z.string().nullable().describe("Exact text from the job ad that states that pay, else null"),
  province: z.string().nullable().describe("Indonesian province of the work location, in Indonesian, else null"),
  jobType: z
    .enum(["PKWT", "PKWTT", "magang", "unknown"])
    .describe("Employment type the ad promises: PKWT fixed term, PKWTT permanent, magang internship, else unknown")
    .catch("unknown"),
  durationMonths: z.number().nullable().describe("Length in months the ad states for the contract or internship, else null").catch(null),
  probationMonths: z.number().nullable().describe("Length in months of the probation the ad states, else null").catch(null),
});

export const Clause = z.object({
  title: z.string().describe("Short name of the clause, e.g. 'Masa percobaan'"),
  text: z.string().describe("The clause text exactly as written in the contract"),
  verdict: Verdict,
  ruleId: z.string().describe("Rule id from the provided list, or 'other' if none fits"),
  explanation: z.string(),
  questionToAsk: z.string().describe("A polite question for HR about this clause; empty for green clauses"),
});

export const ContractResult = z.object({
  contractType: z.enum(["PKWT", "PKWTT", "magang", "unknown"]),
  summary: z.string(),
  monthlyWage: z.number().nullable().describe("Monthly wage in rupiah if the contract states an amount, else null. Pay that is only to be agreed later is null, not 0"),
  city: z.string().nullable().describe("Work location city if stated, else null"),
  province: z.string().nullable().describe("Province of the work location as written, or the province the stated city is in, else null"),
  durationMonths: z.number().nullable().describe("Contract or internship length in months if stated, else null"),
  probationMonths: z.number().nullable().describe("Length of the probation period in months if the contract requires one, else null"),
  weeklyHours: z.number().nullable().describe("Normal working hours per week excluding breaks and overtime, only if the contract states hours per week or hours per day with days per week, else null"),
  annualLeaveDays: z.number().nullable().describe("Days of paid annual leave per year if the contract states a number, else null"),
  clauses: z.array(Clause),
  negotiationMessage: z.string().describe("Polite message to HR about the red and yellow clauses"),
});

export const InterviewQuestion = z.object({
  question: z.string(),
  category: z.enum(["role", "behavioral", "company", "cv", "portfolio"]),
  whyTailored: z.string().describe("Why this question fits this candidate and job"),
  source: z.string().describe("URL of the scraped source it came from, or 'generated'"),
  answerTips: z.string(),
});

export const InterviewResult = z.object({
  role: z.string(),
  company: z.string(),
  candidateSnapshot: z.string().describe("2-3 sentences: strengths and gaps vs the job"),
  questions: z.array(InterviewQuestion),
  questionsToAskThem: z.array(z.string()).describe("Questions the candidate should ask, incl. contract and rights"),
});

export type Verdict = z.infer<typeof Verdict>;
export type Flag = z.infer<typeof Flag>;
export type AdResult = z.infer<typeof AdResult>;
export type Clause = z.infer<typeof Clause>;
export type ContractResult = z.infer<typeof ContractResult>;
export type InterviewQuestion = z.infer<typeof InterviewQuestion>;
export type InterviewResult = z.infer<typeof InterviewResult>;
