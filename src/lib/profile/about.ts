import { z } from "zod";

export const ABOUT_LIMITS = { bio: 300, school: 120, city: 80, interests: 10, interest: 40, roles: 5, role: 60, links: 3, link: 150 } as const;

const text = (max: number) => z.string().trim().max(max).catch("").default("");

const list = (items: number, length: number) =>
  z
    .array(z.unknown())
    .catch([])
    .default([])
    .transform((values) =>
      values
        .filter((v): v is string => typeof v === "string")
        .map((v) => v.trim())
        .filter((v) => v !== "" && v.length <= length)
        .slice(0, items),
    );

const isWebLink = (value: string) => {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

export const About = z.object({
  bio: text(ABOUT_LIMITS.bio),
  school: text(ABOUT_LIMITS.school),
  city: text(ABOUT_LIMITS.city),
  interests: list(ABOUT_LIMITS.interests, ABOUT_LIMITS.interest),
  targetRoles: list(ABOUT_LIMITS.roles, ABOUT_LIMITS.role),
  links: list(ABOUT_LIMITS.links, ABOUT_LIMITS.link).transform((links) => links.filter(isWebLink)),
});

export type About = z.infer<typeof About>;

export const EMPTY_ABOUT: About = { bio: "", school: "", city: "", interests: [], targetRoles: [], links: [] };

export function readAbout(value: unknown): About {
  const parsed = About.safeParse(value);
  return parsed.success ? parsed.data : EMPTY_ABOUT;
}

export const hasAbout = (about: About) => Object.values(about).some((v) => v.length > 0);

export type AboutDraft = { bio: string; school: string; city: string; interests: string; targetRoles: string; links: string };

export type AboutListError = "interests" | "targetRoles" | "links";

export const splitList = (value: string) => [...new Set(value.split(/[,\n]/).map((v) => v.trim()).filter(Boolean))];

export const toDraft = (about: About): AboutDraft => ({
  bio: about.bio,
  school: about.school,
  city: about.city,
  interests: about.interests.join(", "),
  targetRoles: about.targetRoles.join(", "),
  links: about.links.join("\n"),
});

export function fromDraft(draft: AboutDraft): { about: About; errors: AboutListError[] } {
  const interests = splitList(draft.interests);
  const targetRoles = splitList(draft.targetRoles);
  const links = draft.links.split(/\s+/).filter(Boolean);
  const fits = (values: string[], items: number, length: number) => values.length <= items && values.every((v) => v.length <= length);
  const errors: AboutListError[] = [];
  if (!fits(interests, ABOUT_LIMITS.interests, ABOUT_LIMITS.interest)) errors.push("interests");
  if (!fits(targetRoles, ABOUT_LIMITS.roles, ABOUT_LIMITS.role)) errors.push("targetRoles");
  if (!fits(links, ABOUT_LIMITS.links, ABOUT_LIMITS.link) || !links.every(isWebLink)) errors.push("links");
  return { about: readAbout({ ...draft, interests, targetRoles, links }), errors };
}

export function aboutText(about: About): string {
  return [
    about.bio && `About: ${about.bio}`,
    about.school && `School: ${about.school}`,
    about.interests.length > 0 && `Interests: ${about.interests.join(", ")}`,
    about.targetRoles.length > 0 && `Target roles: ${about.targetRoles.join(", ")}`,
  ]
    .filter(Boolean)
    .join("\n");
}
