"use client";

import Link from "next/link";
import { Notice } from "@/components/ui/Notice.tsx";
import { useLang } from "@/components/ui/lang.tsx";

export const UPGRADE_CODES = ["limitReached", "premiumRequired"];

export function CheckError({ message, upgrade = false }: { message: string; upgrade?: boolean }) {
  const { t } = useLang();
  if (!upgrade) return <Notice variant="error">{message}</Notice>;
  return (
    <Notice variant="limit">
      {message}{" "}
      <Link href="/premium" className="font-[650] text-sign-blue underline underline-offset-4 hover:no-underline">
        {t.check.toPremium}
      </Link>
    </Notice>
  );
}
