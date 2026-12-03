"use client";

import { useLang } from "@/components/ui/lang.tsx";
import type { FailedSource } from "@/lib/scraper/interview-sources.ts";

const REASON_KEYS = ["site_not_allowed", "robots_disallowed", "site_blocked", "timeout", "http_error", "network"] as const;

type ReasonKey = (typeof REASON_KEYS)[number];

const isReasonKey = (code: string | undefined): code is ReasonKey => REASON_KEYS.some((key) => key === code);

const isLinkedIn = (url: string) => /^https?:\/\/([a-z]+\.)?linkedin\.com\//i.test(url);

export function UnreadSources({ sources }: { sources: FailedSource[] }) {
  const { t } = useLang();
  const reasons = t.interview.unreadReasons;
  const reasonOf = ({ url, code }: FailedSource) => {
    if (code === "site_blocked" && isLinkedIn(url)) return reasons.linkedin;
    return isReasonKey(code) ? reasons[code] : reasons.other;
  };
  return (
    <div className="flex flex-col gap-1 wrap-anywhere">
      <p>{t.interview.unread}</p>
      <ul className="flex flex-col gap-1">
        {sources.map((source) => (
          <li key={source.url}>
            {source.url}: {reasonOf(source)}
          </li>
        ))}
      </ul>
    </div>
  );
}
