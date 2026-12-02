import { strings, type Lang } from "./i18n.ts";

const TITLES: Record<string, (t: (typeof strings)[Lang]) => string> = {
  "/lowongan": (t) => t.nav.lowongan,
  "/kontrak": (t) => t.nav.kontrak,
  "/interview": (t) => t.nav.interview,
  "/riwayat": (t) => t.nav.riwayat,
  "/profil": (t) => t.nav.profil,
  "/masuk": (t) => t.nav.masuk,
  "/daftar": (t) => t.nav.daftar,
  "/premium": (t) => t.nav.premium,
  "/lupa-sandi": (t) => t.reset.title,
  "/privasi": (t) => t.privacy.title,
};

export function pageTitle(pathname: string, lang: Lang): string {
  const t = strings[lang];
  const page = TITLES[pathname.replace(/\/+$/, "")]?.(t);
  return page ? `${page} · ${t.nav.brand}` : t.nav.brand;
}
