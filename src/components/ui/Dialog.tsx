"use client";

import { useCallback, useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

type DialogProps = { title: string; onClose: () => void; children: ReactNode };

export function Dialog({ title, onClose, children }: DialogProps) {
  const titleId = useId();
  const opener = useRef<Element | null>(null);

  const showModal = useCallback((node: HTMLDialogElement | null) => {
    if (!node || node.open) return;
    opener.current = document.activeElement;
    node.showModal();
  }, []);

  useEffect(() => {
    const previous = opener;
    return () => {
      if (previous.current instanceof HTMLElement) previous.current.focus();
    };
  }, []);

  return createPortal(
    <dialog
      ref={showModal}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="dialog panel m-auto max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100%-2rem))] overflow-y-auto p-5 text-ink backdrop:bg-shell/80 sm:p-7"
    >
      <div className="flex flex-col gap-4">
        <h2 id={titleId} className="text-title-2 text-ink">{title}</h2>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}
