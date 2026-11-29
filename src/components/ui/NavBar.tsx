"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import { useState } from "react";
import { useSession } from "@/components/auth/session.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import { Segmented } from "@/components/ui/Segmented.tsx";
import type { Lang } from "@/lib/i18n.ts";

const TEXT_LINK =
  "inline-flex items-center h-9 px-2.5 rounded-sm hover:text-on-shell text-[14px] font-[650] leading-none whitespace-nowrap transition-colors focus-visible:outline-3 focus-visible:outline-on-shell focus-visible:outline-offset-2";

const ACCOUNT_BUTTON =
  "inline-flex items-center h-9 px-4 rounded-sm border-2 border-on-spot bg-spot text-on-spot text-[14px] font-[800] leading-none whitespace-nowrap cursor-pointer hover:-translate-y-0.5 active:scale-[0.98] transition-all focus-visible:outline-3 focus-visible:outline-on-shell focus-visible:outline-offset-2";

function LogoMark() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" fill="none" aria-hidden="true">
      <path d="M21 21l10 10" stroke="var(--spot)" strokeWidth="6" strokeLinecap="square" />
      <circle cx="14" cy="14" r="12" fill="var(--housing)" stroke="var(--spot)" strokeWidth="3" />
      <circle cx="14" cy="8" r="2.8" fill="var(--stop)" />
      <circle cx="14" cy="14" r="2.8" fill="var(--warn)" />
      <circle cx="14" cy="20" r="2.8" fill="var(--go)" />
    </svg>
  );
}

function NavLinks({ links, pathname }: { links: { href: string; label: string }[]; pathname: string }) {
  return links.map(({ href, label }) => {
    const current = pathname === href || pathname.startsWith(href + "/");
    return (
      <Link
        key={href}
        href={href}
        aria-current={current ? "page" : undefined}
        className={`rounded-sm border-2 px-3 py-1.5 text-[15px] font-[800] whitespace-nowrap transition-colors focus-visible:outline-spot ${
          current ? "border-on-spot bg-spot text-on-spot -rotate-2" : "border-transparent text-on-shell-soft hover:text-on-shell"
        }`}
      >
        {label}
      </Link>
    );
  });
}

export function NavBar() {
  const { lang, t, setLang } = useLang();
  const { scrollY } = useScroll();
  const reduceMotion = useReducedMotion();
  const [hidden, setHidden] = useState(false);

  useMotionValueEvent(scrollY, "change", (y) => {
    setHidden(y > 80 && y > (scrollY.getPrevious() ?? 0));
  });
  const pathname = usePathname();
  const { user, ready, signOut } = useSession();

  const links = user
    ? [
        { href: "/lowongan", label: t.nav.lowongan },
        { href: "/kontrak", label: t.nav.kontrak },
        { href: "/interview", label: t.nav.interview },
        { href: "/riwayat", label: t.nav.riwayat },
        { href: "/premium", label: t.nav.premium },
      ]
    : [{ href: "/premium", label: t.nav.premium }];

  const langOptions = [
    { value: "id" as Lang, label: t.lang.id },
    { value: "en" as Lang, label: t.lang.en },
  ];

  return (
    <motion.header
      className="bg-shell sticky top-0 z-40 w-full border-b-[3px] border-edge"
      animate={{ y: hidden ? "-100%" : "0%" }}
      transition={{ duration: reduceMotion ? 0 : 0.28, ease: [0.16, 1, 0.3, 1] }}
      onFocusCapture={() => setHidden(false)}
    >
      <div className="mx-auto max-w-[76rem] px-3 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-2 shrink-0 focus-visible:outline-on-shell"
            aria-label={t.nav.brand}
          >
            <LogoMark />
            <span className="hidden min-[420px]:inline text-on-shell font-display text-[19px] leading-none">
              {t.nav.brand}
            </span>
          </Link>

          <nav
            aria-label="Navigasi utama"
            className="hidden min-[720px]:flex min-w-0 items-center gap-1 overflow-x-auto py-1"
          >
            <NavLinks links={links} pathname={pathname} />
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Segmented
              options={langOptions}
              value={lang}
              onChange={setLang}
              inverse
              label="Pilih bahasa / Choose language"
            />
            {!ready ? null : user ? (
              <>
                <Link
                  href="/profil"
                  aria-current={pathname === "/profil" ? "page" : undefined}
                  className={`${TEXT_LINK} ${pathname === "/profil" ? "text-on-shell" : "text-on-shell-soft"}`}
                >
                  {t.nav.profil}
                </Link>
                <button type="button" onClick={signOut} className={ACCOUNT_BUTTON}>
                  {t.nav.keluar}
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/masuk"
                  aria-current={pathname === "/masuk" ? "page" : undefined}
                  className={`${TEXT_LINK} text-on-shell-soft`}
                >
                  {t.nav.masuk}
                </Link>
                <Link
                  href="/daftar"
                  aria-current={pathname === "/daftar" ? "page" : undefined}
                  className={ACCOUNT_BUTTON}
                >
                  {t.nav.daftar}
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {links.length > 0 && (
      <nav aria-label="Navigasi utama" className="min-[720px]:hidden overflow-x-auto border-t border-on-shell/20">
        <div className="flex w-max items-center gap-1 px-4 py-2">
          <NavLinks links={links} pathname={pathname} />
        </div>
      </nav>
      )}
    </motion.header>
  );
}
