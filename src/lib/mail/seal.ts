import { createHmac, timingSafeEqual } from "node:crypto";
import { serverSecret } from "../db/admin.ts";
import { SEALED_SHAPES, type ResultRequest } from "./result-request.ts";

export type SealedKind = keyof typeof SEALED_SHAPES;

function signature(kind: SealedKind, result: unknown, secret: string): string | null {
  const parsed = SEALED_SHAPES[kind].safeParse(result);
  if (!parsed.success) return null;
  const content = JSON.stringify({ ...parsed.data, seal: undefined, match: undefined });
  return createHmac("sha256", `${secret}:result-seal`).update(`${kind}:${content}`).digest("hex");
}

export function sealed<T extends object>(kind: SealedKind, result: T, secret = serverSecret()): T & { seal?: string } {
  const seal = secret ? signature(kind, result, secret) : null;
  return seal ? { ...result, seal } : result;
}

function matches(kind: SealedKind, result: { seal?: string }, secret: string): boolean {
  const expected = Buffer.from(signature(kind, result, secret) ?? "");
  const given = Buffer.from(result.seal ?? "");
  return expected.length > 0 && expected.length === given.length && timingSafeEqual(expected, given);
}

export function isUnchanged(request: ResultRequest, secret = serverSecret()): boolean {
  if (!secret) return true;
  if (!matches(request.kind, request.result, secret)) return false;
  return request.kind !== "ad" || !request.result.match || matches("match", request.result.match, secret);
}
