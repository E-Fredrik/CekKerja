"use client";

import Link from "next/link";
import { LINK_BUTTON } from "@/components/ui/Button.tsx";
import { useLang } from "@/components/ui/lang.tsx";

export default function NotFound() {
  const { t } = useLang();
  return (
    <div className="wrap flex flex-col items-start gap-5 py-14">
      <p className="tag">404</p>
      <h1 className="text-title-1 text-balance text-ink sm:text-large-title">{t.notFound.title}</h1>
      <p className="max-w-2xl text-body text-ink-soft">{t.notFound.body}</p>
      <Link href="/" className={`${LINK_BUTTON} bg-sign-blue text-on-sign-blue`}>
        {t.notFound.home}
      </Link>
    </div>
  );
}
