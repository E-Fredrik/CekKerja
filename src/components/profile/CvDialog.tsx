"use client";

import { useCallback, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CvUpload } from "@/components/profile/CvUpload.tsx";
import { Button } from "@/components/ui/Button.tsx";
import { useLang } from "@/components/ui/lang.tsx";

type CvDialogProps = { onSaved: (cv: unknown) => void; disabled?: boolean };

export function CvDialog({ onSaved, disabled }: CvDialogProps) {
  const { t } = useLang();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const titleId = useId();

  const showModal = useCallback((node: HTMLDialogElement | null) => {
    dialog.current = node;
    if (node && !node.open) node.showModal();
  }, []);

  return (
    <>
      <Button type="button" variant="secondary" className="self-start" disabled={disabled} onClick={() => setOpen(true)}>
        {t.profile.uploadCv}
      </Button>
      {open &&
        createPortal(
          <dialog
            ref={showModal}
            aria-labelledby={titleId}
            onClose={() => setOpen(false)}
            className="panel m-auto max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100%-2rem))] overflow-y-auto p-5 text-ink backdrop:bg-shell/80 sm:p-7"
          >
            <CvUpload
              heading={<h2 id={titleId} className="text-title-2 text-ink">{t.profile.uploadCv}</h2>}
              onSaved={(cv) => {
                dialog.current?.close();
                onSaved(cv);
              }}
              onCancel={() => dialog.current?.close()}
            />
          </dialog>,
          document.body,
        )}
    </>
  );
}
