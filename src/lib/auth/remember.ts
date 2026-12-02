export const SESSION_ONLY_COOKIE = "ck-session-only";

type CookieOptions = {
  path?: string;
  domain?: string;
  maxAge?: number;
  expires?: Date;
  sameSite?: "lax" | "strict" | "none" | boolean;
  secure?: boolean;
  httpOnly?: boolean;
};

export function parseCookieHeader(header: string | null | undefined): { name: string; value: string }[] {
  return (header ?? "").split(";").flatMap((part) => {
    const at = part.indexOf("=");
    if (at < 1) return [];
    try {
      return [{ name: part.slice(0, at).trim(), value: decodeURIComponent(part.slice(at + 1).trim()) }];
    } catch {
      return [];
    }
  });
}

export function isSessionOnly(header: string | null | undefined): boolean {
  return parseCookieHeader(header).some((cookie) => cookie.name === SESSION_ONLY_COOKIE && cookie.value === "1");
}

export function withLifetime<T extends CookieOptions>(options: T, sessionOnly: boolean): T {
  if (!sessionOnly) return options;
  const { maxAge, expires, ...rest } = options;
  const removing = (maxAge !== undefined && maxAge <= 0) || (expires !== undefined && expires.getTime() <= Date.now());
  return (removing ? options : rest) as T;
}

export function serializeCookie(name: string, value: string, options: CookieOptions): string {
  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${options.path ?? "/"}`];
  if (options.domain) parts.push(`Domain=${options.domain}`);
  if (options.maxAge !== undefined) parts.push(`Max-Age=${Math.floor(options.maxAge)}`);
  if (options.expires) parts.push(`Expires=${options.expires.toUTCString()}`);
  if (typeof options.sameSite === "string") parts.push(`SameSite=${options.sameSite[0].toUpperCase()}${options.sameSite.slice(1)}`);
  if (options.secure) parts.push("Secure");
  return parts.join("; ");
}
