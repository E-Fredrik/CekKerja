import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isSessionOnly, parseCookieHeader, serializeCookie, withLifetime } from "../auth/remember.ts";
import { supabaseConfig } from "./config.ts";

export function browserSupabase(): SupabaseClient | null {
  const config = supabaseConfig();
  if (!config) return null;
  return createBrowserClient(config.url, config.key, {
    cookies: {
      getAll: () => parseCookieHeader(document.cookie),
      setAll(cookiesToSet) {
        const sessionOnly = isSessionOnly(document.cookie);
        cookiesToSet.forEach(({ name, value, options }) => {
          document.cookie = serializeCookie(name, value, withLifetime(options, sessionOnly));
        });
      },
    },
  });
}
