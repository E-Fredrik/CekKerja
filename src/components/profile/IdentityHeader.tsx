"use client";

import { useSession } from "@/components/auth/session.tsx";
import { useLang } from "@/components/ui/lang.tsx";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");

export function IdentityHeader() {
  const { t } = useLang();
  const p = t.profile;
  const { user } = useSession();
  const about = user?.about;
  const facts = [user?.status && t.auth.statuses[user.status], about?.school, about?.city].filter(Boolean);

  return (
    <header className="bleed bg-sign-blue text-on-sign-blue">
      <div className="wrap grid items-center gap-8 py-7 sm:py-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          <h1 className="text-large-title text-balance">{p.title}</h1>
          <p className="max-w-[52ch] text-body">{p.intro}</p>
        </div>
        {user && (
          <div className="panel flex items-center gap-4 p-4 text-ink sm:rotate-1 sm:p-5">
            <span aria-hidden="true" className="flex size-20 shrink-0 items-center justify-center rounded-md border-[3px] border-edge bg-spot text-title-1 text-on-spot">
              {initials(user.name)}
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-title-2 wrap-anywhere">{user.name}</p>
              {facts.length > 0 && <p className="text-callout text-ink-soft wrap-anywhere">{facts.join(" · ")}</p>}
              {about && about.targetRoles.length > 0 && (
                <ul className="flex flex-wrap gap-2 pt-1">
                  {about.targetRoles.map((role) => (
                    <li key={role} className="tag wrap-anywhere">{role}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
