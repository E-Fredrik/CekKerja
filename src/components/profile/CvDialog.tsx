"use client";

import { useState } from "react";
import { CvUpload } from "@/components/profile/CvUpload.tsx";
import { Button } from "@/components/ui/Button.tsx";
import { Dialog } from "@/components/ui/Dialog.tsx";
import { useLang } from "@/components/ui/lang.tsx";

type CvDialogProps = { onSaved: (cv: unknown) => void; disabled?: boolean };

export function CvDialog({ onSaved, disabled }: CvDialogProps) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button type="button" variant="secondary" className="self-start" disabled={disabled} onClick={() => setOpen(true)}>
        {t.profile.uploadCv}
      </Button>
      {open && (
        <Dialog title={t.profile.uploadCv} onClose={() => setOpen(false)}>
          <CvUpload
            heading={null}
            onSaved={(cv) => {
              setOpen(false);
              onSaved(cv);
            }}
            onCancel={() => setOpen(false)}
          />
        </Dialog>
      )}
    </>
  );
}
