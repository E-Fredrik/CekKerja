export type ScrapeErrorCode =
  | "invalid_url"
  | "blocked_address"
  | "robots_disallowed"
  | "timeout"
  | "too_large"
  | "not_html"
  | "http_error"
  | "site_blocked"
  | "too_many_redirects"
  | "network"
  | "site_not_allowed";

export class ScrapeError extends Error {
  readonly code: ScrapeErrorCode;
  readonly status?: number;

  constructor(code: ScrapeErrorCode, message: string, status?: number) {
    super(message);
    this.name = "ScrapeError";
    this.code = code;
    this.status = status;
  }
}

const BLOCKED_STATUSES = new Set([403, 429, 999]);

export function statusError(status: number): ScrapeError {
  const code = BLOCKED_STATUSES.has(status) || status > 599 ? "site_blocked" : "http_error";
  return new ScrapeError(code, `The page answered with status ${status}`, status);
}
