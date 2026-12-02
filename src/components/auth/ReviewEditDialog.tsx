"use client";

import { useState, type FormEvent } from "react";
import { EmailField } from "@/components/auth/EmailField.tsx";
import { StatusPicker } from "@/components/auth/StatusPicker.tsx";
import { useEmailCheck } from "@/components/auth/useEmailCheck.ts";
import { Button } from "@/components/ui/Button.tsx";
import { Dialog } from "@/components/ui/Dialog.tsx";
import { Field } from "@/components/ui/Field.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import { validateAuth, type AuthInput } from "@/lib/auth/validate.ts";

export type ReviewField = "email" | "name" | "status";

type ReviewEditDialogProps = {
  field: ReviewField;
  input: AuthInput;
  onSave: (field: ReviewField, value: string) => void;
  onClose: () => void;
};

export function ReviewEditDialog({ field, input, onSave, onClose }: ReviewEditDialogProps) {
  const { t } = useLang();
  const a = t.auth;
  const [draft, setDraft] = useState<string>(input[field]);
  const [tried, setTried] = useState(false);
  const [pending, setPending] = useState(false);
  const changed = field !== "email" || draft.trim().toLowerCase() !== input.email.trim().toLowerCase();
  const emailCheck = useEmailCheck(draft, field === "email" && changed, "free");

  const code = validateAuth("signup", { ...input, [field]: draft } as AuthInput)[field];
  const error = tried && code ? a.errors[code] : undefined;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    setTried(true);
    if (code) return;
    setPending(true);
    const rejected = field === "email" && changed && (await emailCheck.confirm());
    setPending(false);
    if (rejected) return;
    onSave(field, draft.trim());
    onClose();
  }

  return (
    <Dialog title={a.editField.replace("{field}", a[field].toLowerCase())} onClose={onClose}>
      <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-5">
        {field === "email" && <EmailField value={draft} onChange={setDraft} expect="free" status={changed ? emailCheck.status : "idle"} blocked={changed && emailCheck.blocked} error={error} links={false} />}
        {field === "name" && <Field label={a.name} name="name" autoComplete="name" autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} error={error} />}
        {field === "status" && <StatusPicker value={draft as AuthInput["status"]} onChange={setDraft} error={error} />}
        <div className="flex items-center justify-end gap-3">
          <Button type="button" variant="quiet" onClick={onClose}>{a.cancel}</Button>
          <Button type="submit" pending={pending} disabled={changed && emailCheck.blocked}>{a.save}</Button>
        </div>
      </form>
    </Dialog>
  );
}
