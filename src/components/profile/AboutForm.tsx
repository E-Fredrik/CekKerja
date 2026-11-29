"use client";

import { useState, type FormEvent } from "react";
import { useSession } from "@/components/auth/session.tsx";
import { Button } from "@/components/ui/Button.tsx";
import { Field } from "@/components/ui/Field.tsx";
import { Notice } from "@/components/ui/Notice.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import { USER_STATUSES } from "@/lib/auth/validate.ts";
import { browserSupabase } from "@/lib/db/browser.ts";
import { ABOUT_LIMITS, EMPTY_ABOUT, fromDraft, splitList, toDraft, type AboutDraft, type AboutListError } from "@/lib/profile/about.ts";

function Tags({ value }: { value: string }) {
  const items = splitList(value);
  if (items.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((item) => (
        <li key={item} className="tag wrap-anywhere">{item}</li>
      ))}
    </ul>
  );
}

export function AboutForm() {
  const { t } = useLang();
  const p = t.profile;
  const a = p.about;
  const { user } = useSession();
  const [name, setName] = useState(user?.name ?? "");
  const [status, setStatus] = useState(user?.status ?? "");
  const [draft, setDraft] = useState<AboutDraft>(() => toDraft(user?.about ?? EMPTY_ABOUT));
  const [errors, setErrors] = useState<(AboutListError | "name")[]>([]);
  const [result, setResult] = useState<"idle" | "pending" | "saved" | "failed">("idle");

  const set = (key: keyof AboutDraft) => (e: { target: { value: string } }) => {
    setDraft((d) => ({ ...d, [key]: e.target.value }));
    setResult("idle");
  };

  async function save(e: FormEvent) {
    e.preventDefault();
    const { about, errors: listErrors } = fromDraft(draft);
    const found = name.trim() ? listErrors : (["name", ...listErrors] as const);
    setErrors([...found]);
    if (found.length > 0) return;
    const supabase = browserSupabase();
    if (!supabase) return setResult("failed");
    setResult("pending");
    const { error } = await supabase.auth
      .updateUser({ data: { name: name.trim(), status: status || null, about } })
      .catch(() => ({ error: true }));
    setResult(error ? "failed" : "saved");
  }

  const error = (key: AboutListError | "name") => (errors.includes(key) ? a.errors[key] : undefined);

  return (
    <form onSubmit={save} noValidate className="panel flex flex-col gap-5 p-5 sm:p-7">
      <h2 className="text-title-2 text-ink">{a.title}</h2>
      <p className="text-callout text-ink-soft">{a.hint}</p>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t.auth.name} autoComplete="name" maxLength={200} value={name} onChange={(e) => setName(e.target.value)} error={error("name")} />
        <Field label={a.city} autoComplete="address-level2" maxLength={ABOUT_LIMITS.city} value={draft.city} onChange={set("city")} />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="pb-1.5 text-[16px] font-[600] text-ink">{t.auth.status}</legend>
        <div className="flex flex-wrap gap-2">
          {USER_STATUSES.map((value) => (
            <label key={value} className={`flex cursor-pointer items-center gap-2 rounded-md border-2 border-edge px-3 py-2 text-callout text-ink ${status === value ? "bg-brand-wash font-[800]" : "bg-surface"}`}>
              <input type="radio" name="status" value={value} checked={status === value} onChange={() => setStatus(value)} className="size-4 accent-sign-blue" />
              {t.auth.statuses[value]}
            </label>
          ))}
        </div>
      </fieldset>

      <Field label={a.school} maxLength={ABOUT_LIMITS.school} value={draft.school} onChange={set("school")} />
      <Field as="textarea" label={a.bio} hint={a.bioHint} rows={3} maxLength={ABOUT_LIMITS.bio} value={draft.bio} onChange={set("bio")} />

      <div className="flex flex-col gap-2">
        <Field label={a.interests} hint={a.interestsHint} value={draft.interests} onChange={set("interests")} error={error("interests")} />
        <Tags value={draft.interests} />
      </div>
      <div className="flex flex-col gap-2">
        <Field label={a.targetRoles} hint={a.targetRolesHint} value={draft.targetRoles} onChange={set("targetRoles")} error={error("targetRoles")} />
        <Tags value={draft.targetRoles} />
      </div>

      <Field as="textarea" label={a.links} hint={a.linksHint} rows={3} inputMode="url" value={draft.links} onChange={set("links")} error={error("links")} />

      {result === "saved" && <Notice variant="success">{a.saved}</Notice>}
      {result === "failed" && <Notice variant="error">{a.failed}</Notice>}
      <div>
        <Button type="submit" pending={result === "pending"}>{a.save}</Button>
      </div>
    </form>
  );
}
