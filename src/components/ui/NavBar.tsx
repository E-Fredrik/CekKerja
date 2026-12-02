"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import { useRef, useState } from "react";
import { useSession } from "@/components/auth/session.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import { Segmented } from "@/components/ui/Segmented.tsx";
import type { Lang } from "@/lib/i18n.ts";

const TEXT_LINK =
  "inline-flex items-center h-11 px-2.5 rounded-sm hover:text-on-shell text-[14px] font-[650] leading-none whitespace-nowrap transition-colors focus-visible:outline-3 focus-visible:outline-on-shell focus-visible:outline-offset-2";

const ACCOUNT_BUTTON =
  "inline-flex items-center h-11 px-4 rounded-sm border-2 border-on-spot bg-spot text-on-spot text-[14px] font-[800] leading-none whitespace-nowrap cursor-pointer hover:-translate-y-0.5 active:scale-[0.98] transition-all focus-visible:outline-3 focus-visible:outline-on-shell focus-visible:outline-offset-2";

const BAR_LINK = "px-3 py-1.5 text-[15px]";
const MENU_LINK = "flex min-h-11 items-center px-3 text-[16px]";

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

function NavLinks({ links, pathname, size }: { links: { href: string; label: string }[]; pathname: string; size: string }) {
  return links.map(({ href, label }) => {
    const current = pathname === href || pathname.startsWith(href + "/");
    return (
      <Link
        key={href}
        href={href}
        aria-current={current ? "page" : undefined}
        className={`rounded-sm border-2 font-[800] whitespace-nowrap transition-colors focus-visible:outline-spot ${size} ${
          current ? "border-on-spot bg-spot text-on-spot" : "border-transparent text-on-shell-soft hover:text-on-shell"
        }`}
      >
        {label}
      </Link>
    );
  });
}

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
      {open ? (
        <path d="M5 5l12 12M17 5L5 17" stroke="currentColor" strokeWidth="2.5" strokeLinecap="square" />
      ) : (
        <path d="M3 6h16M3 11h16M3 16h16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="square" />
      )}
    </svg>
  );
}

export function NavBar() {
  const { lang, t, setLang } = useLang();
  const { scrollY } = useScroll();
  const reduceMotion = useReducedMotion();
  const [hidden, setHidden] = useState(false);
  const pathname = usePathname();
  const [menu, setMenu] = useState({ open: false, path: pathname });
  if (menu.path !== pathname) setMenu({ open: false, path: pathname });
  const menuOpen = menu.open && menu.path === pathname;
  const menuButton = useRef<HTMLButtonElement>(null);
  const { user, ready, signOut } = useSession();

  useMotionValueEvent(scrollY, "change", (y) => {
    setHidden(!menuOpen && y > 80 && y > (scrollY.getPrevious() ?? 0));
  });

  function closeMenu() {
    setMenu({ open: false, path: pathname });
    menuButton.current?.focus();
  }

  const account = (inMenu: boolean) =>
    !ready ? null : user ? (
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
          className={`${TEXT_LINK} ${inMenu ? "text-on-shell" : "text-on-shell-soft"}`}
        >
          {t.nav.masuk}
        </Link>
        <Link href="/daftar" aria-current={pathname === "/daftar" ? "page" : undefined} className={ACCOUNT_BUTTON}>
          {t.nav.daftar}
        </Link>
      </>
    );

  const links = [
    { href: "/lowongan", label: t.nav.lowongan },
    { href: "/kontrak", label: t.nav.kontrak },
    { href: "/interview", label: t.nav.interview },
    { href: "/riwayat", label: t.nav.riwayat },
    { href: "/premium", label: t.nav.premium },
  ];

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
      onKeyDown={(e) => {
        if (e.key === "Escape" && menuOpen) closeMenu();
      }}
    >
      <div className="mx-auto max-w-[76rem] px-3 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-2 sm:gap-4">
          <Link
            href="/"
            className="flex min-h-11 min-w-11 items-center gap-2 shrink-0 focus-visible:outline-on-shell"
            aria-label={t.nav.brand}
          >
            <LogoMark />
            <span className="hidden min-[420px]:inline text-on-shell font-display text-[19px] leading-none">
              {t.nav.brand}
            </span>
          </Link>

          <nav
            aria-label={t.nav.mainLabel}
            className="hidden xl:flex min-w-0 items-center gap-1"
          >
            <NavLinks links={links} pathname={pathname} size={BAR_LINK} />
          </nav>

          <div className="flex items-center gap-2 shrink-0 sm:gap-3">
            <Segmented
              options={langOptions}
              value={lang}
              onChange={setLang}
              inverse
              label="Pilih bahasa / Choose language"
            />
            <div className="hidden items-center gap-3 sm:flex">{account(false)}</div>
            <button
              ref={menuButton}
              type="button"
              aria-expanded={menuOpen}
              aria-controls="site-menu"
              aria-label={menuOpen ? t.nav.closeMenu : t.nav.menu}
              onClick={() => setMenu({ open: !menuOpen, path: pathname })}
              className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-sm border-2 border-on-shell/50 text-on-shell transition-colors hover:border-on-shell focus-visible:outline-3 focus-visible:outline-on-shell focus-visible:outline-offset-2 xl:hidden"
            >
              <MenuIcon open={menuOpen} />
            </button>
          </div>
        </div>
      </div>

      <nav
        id="site-menu"
        hidden={!menuOpen}
        aria-label={t.nav.mainLabel}
        className="xl:hidden border-t border-on-shell/20"
        onClick={(e) => {
          if (e.target instanceof Element && e.target.closest("a")) setMenu({ open: false, path: pathname });
        }}
      >
        <div className="mx-auto flex max-w-[76rem] flex-col gap-1 px-3 py-3 sm:px-6">
          <NavLinks links={links} pathname={pathname} size={MENU_LINK} />
          <div className="mt-2 flex flex-wrap items-center gap-3 border-t border-on-shell/20 pt-3 sm:hidden">{account(true)}</div>
        </div>
      </nav>
    </motion.header>
  );
}
