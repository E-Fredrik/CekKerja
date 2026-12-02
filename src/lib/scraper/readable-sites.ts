export const TESTED_ON = "2026-12-02";

export const READABLE = ["LinkedIn", "Glints", "Kalibrr", "Dealls"];

export const UNREADABLE = [
  { name: "TopKarir", reason: "robots" },
  { name: "UrbanHire", reason: "robots" },
  { name: "Jooble", reason: "blocksBots" },
  { name: "Karirhub", reason: "script" },
] as const;

export const NEVER_READ = [
  { label: "Indeed", url: "https://id.indeed.com/viewjob?jk=abc" },
  { label: "Glassdoor", url: "https://www.glassdoor.com/Job/index.htm" },
  { label: "Instagram", url: "https://www.instagram.com/p/abc/" },
  { label: "Facebook", url: "https://www.facebook.com/jobs" },
  { label: "X", url: "https://x.com/user/status/1" },
  { label: "TikTok", url: "https://www.tiktok.com/@user" },
  { label: "YouTube", url: "https://www.youtube.com/watch?v=1" },
  { label: "Reddit", url: "https://www.reddit.com/r/jobs" },
  { label: "Quora", url: "https://www.quora.com/q" },
  { label: "Threads", url: "https://www.threads.net/@user" },
  { label: "Pinterest", url: "https://www.pinterest.com/pin/1" },
] as const;
