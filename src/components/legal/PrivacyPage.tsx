"use client";

import { useLang } from "@/components/ui/lang.tsx";

export function PrivacyPage() {
  const { t } = useLang();
  const p = t.privacy;
  return (
    <div className="wrap flex flex-col gap-6 py-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-title-1 text-balance text-ink sm:text-large-title">{p.title}</h1>
        <p className="max-w-2xl text-body text-ink-soft">{p.intro}</p>
      </header>
      <div className="grid gap-5 lg:grid-cols-2">
        {p.sections.map((section) => (
          <section key={section.title} className="panel flex flex-col gap-2 p-5 sm:p-6">
            <h2 className="text-title-2 text-ink">{section.title}</h2>
            <p className="text-body text-ink">{section.body}</p>
          </section>
        ))}
      </div>
      <p className="text-callout text-ink-soft">{p.note}</p>
    </div>
  );
}
