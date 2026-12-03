import { failureOf, isForbiddenSite, type FailedSource } from "./interview-sources.ts";

export const MAX_PORTFOLIO_CHARS = 8_000;

export async function readPortfolio(url: string, fetch: (url: string) => Promise<{ url: string; text: string }>, failed: FailedSource[], allowLinkedIn?: "profile"): Promise<string> {
  if (isForbiddenSite(url, allowLinkedIn)) {
    failed.push({ url, reason: "This site does not allow automated reading", code: "site_not_allowed" });
    return "";
  }
  try {
    return (await fetch(url)).text.slice(0, MAX_PORTFOLIO_CHARS);
  } catch (e) {
    failed.push(failureOf(url, e));
    return "";
  }
}
