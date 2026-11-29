"use client";

import Link from "next/link";
import { useLang } from "@/components/ui/lang.tsx";

export default function Footer() {
  const { t } = useLang();
  const links = [
    { href: "/kontrak", label: t.nav.kontrak },
    { href: "/lowongan", label: t.nav.lowongan },
    { href: "/interview", label: t.nav.interview },
    { href: "/premium", label: t.nav.premium },
  ];
  return (
    <footer className="night halftone mt-auto border-t-[3px] border-edge">
      <div className="wrap flex flex-col gap-4 py-7 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-2">
          <p className="text-title-1">{t.nav.brand}</p>
          <p className="max-w-[60ch] text-callout text-on-shell-soft">{t.footer.disclaimer}</p>
        </div>
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-callout font-[800]">
          {links.map(({ href, label }) => (
            <li key={href}>
              <Link href={href} className="underline-offset-4 hover:underline">
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
